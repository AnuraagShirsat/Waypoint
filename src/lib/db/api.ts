import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  PingInput,
  type ApiError,
  type LatLng,
  type ShipmentDetail,
  type ShipmentListItem,
  type ShipmentRow,
  type ShipmentStatus,
  type TruckRow,
} from "@/types";
import { getServerConfig, type ServerConfig } from "./config";
import { computeEta, computeRemainingMeters, deriveStatus, isAllowedTransition } from "./status";
import { createServiceRestClient, SupabaseRestError, type RestClient } from "./supabase-rest";

type RouteRow = {
  id: string;
  origin_name: string;
  destination_name: string;
  path: LatLng[];
};

type StatusEventRow = {
  from_status: ShipmentStatus | null;
  to_status: ShipmentStatus;
  reason: string;
  occurred_at: string;
};

type PingIdRow = {
  ping_id: string;
};

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse<ApiError> {
  const errorBody: ApiError["error"] =
    details !== undefined ? { code, message, details } : { code, message };
  return NextResponse.json({ error: errorBody }, { status });
}

/**
 * Constant-time check of `x-api-key` against `WAYPOINT_API_KEY`.
 * Returns a 401 NextResponse when missing or invalid, or null if authorized.
 */
export function requireApiKey(
  request: Request,
  expectedKey = process.env.WAYPOINT_API_KEY,
): NextResponse<ApiError> | null {
  const provided = request.headers.get("x-api-key");
  if (!expectedKey || !provided) {
    return jsonError(401, "UNAUTHORIZED", "Missing or invalid x-api-key");
  }

  const expectedBuf = Buffer.from(expectedKey, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    return jsonError(401, "UNAUTHORIZED", "Missing or invalid x-api-key");
  }
  return null;
}

export async function listShipments(
  client: RestClient = createServiceRestClient(),
): Promise<ShipmentListItem[]> {
  const [shipments, trucks] = await Promise.all([
    client.select<ShipmentRow>(
      "shipments?select=id,customer_name,status,promised_at,eta_at,updated_at,truck_id&order=id.asc",
    ),
    client.select<TruckRow>("trucks?select=id,last_lat,last_lng,last_ping_at"),
  ]);

  const truckById = new Map(trucks.map((t) => [t.id, t]));

  return shipments.map((s) => {
    const truck = truckById.get(s.truck_id);
    if (!truck) {
      throw new Error(`Missing truck ${s.truck_id} for shipment ${s.id}`);
    }
    return {
      id: s.id,
      customer_name: s.customer_name,
      status: s.status,
      promised_at: s.promised_at,
      eta_at: s.eta_at,
      updated_at: s.updated_at,
      truck: {
        id: truck.id,
        last_lat: truck.last_lat,
        last_lng: truck.last_lng,
        last_ping_at: truck.last_ping_at,
      },
    };
  });
}

export async function getShipmentDetail(
  id: string,
  client: RestClient = createServiceRestClient(),
): Promise<ShipmentDetail | null> {
  const encodedId = encodeURIComponent(id);
  const shipments = await client.select<ShipmentRow>(
    `shipments?id=eq.${encodedId}&select=id,customer_name,contents,truck_id,route_id,status,promised_at,eta_at,updated_at&limit=1`,
  );
  const shipment = shipments[0];
  if (!shipment) {
    return null;
  }

  const [trucks, routes, recentEvents] = await Promise.all([
    client.select<TruckRow>(
      `trucks?id=eq.${encodeURIComponent(shipment.truck_id)}&select=id,last_lat,last_lng,last_ping_at&limit=1`,
    ),
    client.select<RouteRow>(
      `routes?id=eq.${encodeURIComponent(shipment.route_id)}&select=id,origin_name,destination_name,path&limit=1`,
    ),
    client.select<StatusEventRow>(
      `status_events?shipment_id=eq.${encodedId}&select=from_status,to_status,reason,occurred_at&order=occurred_at.desc&limit=5`,
    ),
  ]);

  const truck = trucks[0];
  const route = routes[0];
  if (!truck || !route) {
    throw new Error(`Incomplete relations for shipment ${shipment.id}`);
  }

  return {
    id: shipment.id,
    status: shipment.status,
    customer_name: shipment.customer_name,
    contents: shipment.contents,
    promised_at: shipment.promised_at,
    eta_at: shipment.eta_at,
    updated_at: shipment.updated_at,
    truck: {
      id: truck.id,
      last_lat: truck.last_lat,
      last_lng: truck.last_lng,
      last_ping_at: truck.last_ping_at,
    },
    route: {
      id: route.id,
      origin_name: route.origin_name,
      destination_name: route.destination_name,
      path: route.path,
    },
    recent_events: recentEvents.map((e) => ({
      from_status: e.from_status,
      to_status: e.to_status,
      reason: e.reason,
      occurred_at: e.occurred_at,
    })),
  };
}

export type IngestPingResult =
  | {
      kind: "ok";
      accepted: true;
      duplicate: boolean;
      shipment_id: string | null;
      status: ShipmentStatus | null;
      eta_at: string | null;
    }
  | { kind: "truck_not_found"; truck_id: string };

function buildPingReason(
  fromStatus: ShipmentStatus,
  toStatus: ShipmentStatus,
  remainingM: number,
  arrivalRadiusM: number,
): string {
  if (toStatus === "DELIVERED") {
    return `within arrival radius (${Math.round(remainingM)}m <= ${arrivalRadiusM}m)`;
  }
  if (fromStatus === "SILENT") {
    return `recovery ping received (${toStatus})`;
  }
  if (toStatus === "LATE") {
    return "ping ETA later than promised_at";
  }
  return "ping received within promised window";
}

export async function ingestPing(
  input: PingInput,
  options?: {
    now?: Date;
    client?: RestClient;
    config?: ServerConfig;
  },
): Promise<IngestPingResult> {
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const client = options?.client ?? createServiceRestClient();
  const config = options?.config ?? getServerConfig();

  const existingPings = await client.select<PingIdRow>(
    `pings?ping_id=eq.${encodeURIComponent(input.ping_id)}&select=ping_id&limit=1`,
  );

  const truckRows = await client.select<TruckRow>(
    `trucks?id=eq.${encodeURIComponent(input.truck_id)}&select=id,last_lat,last_lng,last_ping_at&limit=1`,
  );
  if (truckRows.length === 0) {
    return { kind: "truck_not_found", truck_id: input.truck_id };
  }

  const shipmentRows = await client.select<ShipmentRow>(
    `shipments?truck_id=eq.${encodeURIComponent(input.truck_id)}&select=id,truck_id,route_id,status,promised_at,eta_at,updated_at&limit=1`,
  );
  const shipment = shipmentRows[0] ?? null;

  if (existingPings.length > 0) {
    return {
      kind: "ok",
      accepted: true,
      duplicate: true,
      shipment_id: shipment?.id ?? null,
      status: shipment?.status ?? null,
      eta_at: shipment?.eta_at ?? null,
    };
  }

  let nextStatus: ShipmentStatus | null = shipment?.status ?? null;
  let nextEtaIso: string | null = shipment?.eta_at ?? null;
  let remainingM = 0;

  if (shipment && shipment.status !== "DELIVERED") {
    const routes = await client.select<Pick<RouteRow, "id" | "path">>(
      `routes?id=eq.${encodeURIComponent(shipment.route_id)}&select=id,path&limit=1`,
    );
    const route = routes[0];
    if (!route) {
      throw new Error(`Missing route ${shipment.route_id} for shipment ${shipment.id}`);
    }

    remainingM = computeRemainingMeters(input.lat, input.lng, route.path);
    const etaDate = computeEta(now, remainingM, input.speed_kmh, config.ETA_MIN_SPEED_KMH);
    nextEtaIso = etaDate.toISOString();
    const isArrival = remainingM <= config.ARRIVAL_RADIUS_M;

    nextStatus = deriveStatus({
      currentStatus: shipment.status,
      lastPingAt: now,
      etaAt: etaDate,
      promisedAt: new Date(shipment.promised_at),
      now,
      silentAfterSeconds: config.SILENT_AFTER_SECONDS,
      isArrival,
    });
  }

  await client.update<TruckRow>(
    "trucks",
    `id=eq.${encodeURIComponent(input.truck_id)}`,
    {
      last_lat: input.lat,
      last_lng: input.lng,
      last_ping_at: nowIso,
    },
  );

  if (
    shipment &&
    shipment.status !== "DELIVERED" &&
    nextStatus !== null &&
    isAllowedTransition(shipment.status, nextStatus)
  ) {
    const updated = await client.update<Pick<ShipmentRow, "id">>(
      "shipments",
      `id=eq.${encodeURIComponent(shipment.id)}&status=eq.${encodeURIComponent(shipment.status)}`,
      {
        status: nextStatus,
        eta_at: nextEtaIso,
        updated_at: nowIso,
      },
    );

    if (updated.length > 0 && nextStatus !== shipment.status) {
      await client.insert("status_events", [
        {
          shipment_id: shipment.id,
          from_status: shipment.status,
          to_status: nextStatus,
          reason: buildPingReason(
            shipment.status,
            nextStatus,
            remainingM,
            config.ARRIVAL_RADIUS_M,
          ),
          occurred_at: nowIso,
        },
      ]);
    }
  }

  try {
    await client.insert("pings", [
      {
        ping_id: input.ping_id,
        truck_id: input.truck_id,
        lat: input.lat,
        lng: input.lng,
        speed_kmh: input.speed_kmh,
        recorded_at: input.recorded_at,
        received_at: nowIso,
      },
    ]);
  } catch (err) {
    if (err instanceof SupabaseRestError && err.status === 409) {
      return {
        kind: "ok",
        accepted: true,
        duplicate: true,
        shipment_id: shipment?.id ?? null,
        status: nextStatus,
        eta_at: nextEtaIso,
      };
    }
    throw err;
  }

  return {
    kind: "ok",
    accepted: true,
    duplicate: false,
    shipment_id: shipment?.id ?? null,
    status: nextStatus,
    eta_at: nextEtaIso,
  };
}

export type SweepResult = {
  checked: number;
  changed: Array<{
    shipment_id: string;
    from: ShipmentStatus;
    to: ShipmentStatus;
  }>;
};

export async function runSweep(options?: {
  now?: Date;
  client?: RestClient;
  config?: ServerConfig;
}): Promise<SweepResult> {
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const client = options?.client ?? createServiceRestClient();
  const config = options?.config ?? getServerConfig();

  const shipments = await client.select<ShipmentRow>(
    "shipments?status=in.(IN_TRANSIT,LATE)&select=id,truck_id,status,promised_at,eta_at",
  );

  if (shipments.length === 0) {
    return { checked: 0, changed: [] };
  }

  const trucks = await client.select<Pick<TruckRow, "id" | "last_ping_at">>(
    "trucks?select=id,last_ping_at",
  );
  const truckById = new Map(trucks.map((t) => [t.id, t]));

  const changed: SweepResult["changed"] = [];

  for (const shipment of shipments) {
    const truck = truckById.get(shipment.truck_id);
    const lastPingAt = truck?.last_ping_at ? new Date(truck.last_ping_at) : null;
    const nextStatus = deriveStatus({
      currentStatus: shipment.status,
      lastPingAt,
      etaAt: shipment.eta_at ? new Date(shipment.eta_at) : null,
      promisedAt: new Date(shipment.promised_at),
      now,
      silentAfterSeconds: config.SILENT_AFTER_SECONDS,
    });

    if (nextStatus === shipment.status || !isAllowedTransition(shipment.status, nextStatus)) {
      continue;
    }

    const updated = await client.update<Pick<ShipmentRow, "id">>(
      "shipments",
      `id=eq.${encodeURIComponent(shipment.id)}&status=eq.${encodeURIComponent(shipment.status)}`,
      {
        status: nextStatus,
        updated_at: nowIso,
      },
    );

    if (updated.length > 0) {
      const elapsedS = lastPingAt
        ? Math.round((now.getTime() - lastPingAt.getTime()) / 1000)
        : 0;
      const reason =
        nextStatus === "SILENT"
          ? `no ping for ${elapsedS}s (threshold ${config.SILENT_AFTER_SECONDS}s)`
          : "promised_at passed";

      await client.insert("status_events", [
        {
          shipment_id: shipment.id,
          from_status: shipment.status,
          to_status: nextStatus,
          reason,
          occurred_at: nowIso,
        },
      ]);

      changed.push({
        shipment_id: shipment.id,
        from: shipment.status,
        to: nextStatus,
      });
    }
  }

  return { checked: shipments.length, changed };
}

export async function checkDatabaseHealth(
  client: RestClient = createServiceRestClient(),
): Promise<boolean> {
  try {
    await client.select<Pick<RouteRow, "id">>("routes?select=id&limit=1");
    return true;
  } catch {
    return false;
  }
}
