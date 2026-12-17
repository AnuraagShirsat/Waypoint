import {
  ShipmentRowSchema,
  TruckRowSchema,
  type ShipmentDetail,
  type ShipmentListItem,
} from "@/types";

/**
 * Returns true if the incoming ISO timestamp is newer than or equal to the current one.
 * Null incoming never overwrites a non-null current timestamp.
 */
export function isNewerOrEqualTimestamp(
  incoming: string | null,
  current: string | null,
): boolean {
  if (incoming === null) {
    return current === null;
  }
  if (current === null) {
    return true;
  }
  const incomingMs = Date.parse(incoming);
  const currentMs = Date.parse(current);
  if (!Number.isNaN(incomingMs) && !Number.isNaN(currentMs)) {
    return incomingMs >= currentMs;
  }
  return incoming >= current;
}

/**
 * Validates a Realtime `public.shipments` row with Zod and merges it into the list
 * using last-write-wins on `updated_at`.
 */
export function applyShipmentRowUpdate(
  items: ShipmentListItem[],
  rawRow: unknown,
): ShipmentListItem[] {
  const parsed = ShipmentRowSchema.safeParse(rawRow);
  if (!parsed.success) {
    return items;
  }
  const row = parsed.data;
  let changed = false;

  const next = items.map((item) => {
    if (item.id !== row.id) {
      return item;
    }
    if (!isNewerOrEqualTimestamp(row.updated_at, item.updated_at)) {
      return item;
    }
    changed = true;
    return {
      ...item,
      customer_name: row.customer_name,
      status: row.status,
      promised_at: row.promised_at,
      eta_at: row.eta_at,
      updated_at: row.updated_at,
    };
  });

  return changed ? next : items;
}

/**
 * Validates a Realtime `public.trucks` row with Zod and merges it into matching
 * shipment list items using last-write-wins on `last_ping_at`.
 */
export function applyTruckRowUpdate(
  items: ShipmentListItem[],
  rawRow: unknown,
): ShipmentListItem[] {
  const parsed = TruckRowSchema.safeParse(rawRow);
  if (!parsed.success) {
    return items;
  }
  const row = parsed.data;
  let changed = false;

  const next = items.map((item) => {
    if (item.truck.id !== row.id) {
      return item;
    }
    if (!isNewerOrEqualTimestamp(row.last_ping_at, item.truck.last_ping_at)) {
      return item;
    }
    changed = true;
    return {
      ...item,
      truck: {
        id: row.id,
        last_lat: row.last_lat,
        last_lng: row.last_lng,
        last_ping_at: row.last_ping_at,
      },
    };
  });

  return changed ? next : items;
}

/**
 * Overlays live list item fields onto a fetched ShipmentDetail so the detail
 * panel updates immediately on Realtime pings and status changes.
 */
export function overlayLiveItemOnDetail(
  detail: ShipmentDetail | null,
  live: ShipmentListItem | undefined,
): ShipmentDetail | null {
  if (!detail || !live || detail.id !== live.id) {
    return detail;
  }

  const shouldUpdateShipment = isNewerOrEqualTimestamp(
    live.updated_at,
    detail.updated_at,
  );
  const shouldUpdateTruck = isNewerOrEqualTimestamp(
    live.truck.last_ping_at,
    detail.truck.last_ping_at,
  );

  if (!shouldUpdateShipment && !shouldUpdateTruck) {
    return detail;
  }

  return {
    ...detail,
    ...(shouldUpdateShipment
      ? {
          customer_name: live.customer_name,
          status: live.status,
          promised_at: live.promised_at,
          eta_at: live.eta_at,
          updated_at: live.updated_at,
        }
      : {}),
    ...(shouldUpdateTruck ? { truck: live.truck } : {}),
  };
}
