/**
 * MOCK: Fictional seed data and reset logic for Waypoint Checkpoint 1 (Scranton, PA).
 * Authority: docs/CONTRACT.md Section 9.
 * Note: The contract schema has no `is_mock` column, so mock origin is marked in code.
 */
export const IS_MOCK_SEED_DATA = true;

export const HUB_NAME = "Dunder Mifflin Scranton Branch";
export const HUB_COORDS = /** @type {const} */ ([41.409, -75.6624]);

/**
 * @param {readonly [number, number]} a
 * @param {readonly [number, number]} b
 * @returns {number}
 */
export function haversineMeters(a, b) {
  const R = 6_371_000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Densify a route between origin and destination so vertex spacing is at most 100 m.
 * @param {readonly [number, number]} origin
 * @param {readonly [number, number]} destination
 * @param {number} [maxSpacingM=95]
 * @returns {Array<[number, number]>}
 */
export function buildDensifiedPath(origin, destination, maxSpacingM = 95) {
  const dist = haversineMeters(origin, destination);
  const segments = Math.max(2, Math.ceil(dist / maxSpacingM));
  /** @type {Array<[number, number]>} */
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push([
      Number((origin[0] + (destination[0] - origin[0]) * t).toFixed(6)),
      Number((origin[1] + (destination[1] - origin[1]) * t).toFixed(6)),
    ]);
  }
  return points;
}

// MOCK: 5 paper SKUs matching docs/CONTRACT.md Section 11 (one warehouse)
export const MOCK_INVENTORY_ITEMS = [
  {
    sku: "SKU-A4-WHITE",
    name: "A4 White Paper (ream)",
    on_hand: 120,
    daily_demand: 50,
    lead_time_days: 4,
    safety_stock: 100,
  },
  {
    sku: "SKU-COPIER",
    name: "Copier Paper (ream)",
    on_hand: 400,
    daily_demand: 40,
    lead_time_days: 5,
    safety_stock: 120,
  },
  {
    sku: "SKU-LETTER-20LB",
    name: "Letter 20lb Paper (carton)",
    on_hand: 15,
    daily_demand: 20,
    lead_time_days: 5,
    safety_stock: 40,
  },
  {
    sku: "SKU-CARDSTOCK",
    name: "Cardstock (box)",
    on_hand: 90,
    daily_demand: 15,
    lead_time_days: 4,
    safety_stock: 30,
  },
  {
    sku: "SKU-RECYCLED",
    name: "Recycled Paper (ream)",
    on_hand: 180,
    daily_demand: 30,
    lead_time_days: 4,
    safety_stock: 60,
  },
];

// MOCK: 20 Scranton-area shipments matching docs/CONTRACT.md Section 9 & Section 11
export const MOCK_SCENARIO_SPECS = [
  {
    shipmentId: "SHP-1001",
    truckId: "TRK-01",
    routeId: "RT-01",
    customerName: "Vance Refrigeration",
    contents: "40 reams A4 white",
    sku: "SKU-A4-WHITE",
    quantity: 40,
    destinationName: "Dunmore",
    destinationCoords: [41.4198, -75.6001],
    speedKmh: 40,
    departAfterS: 0,
    promisedMinutes: 12,
  },
  {
    shipmentId: "SHP-1002",
    truckId: "TRK-02",
    routeId: "RT-02",
    customerName: "Lackawanna Legal Group",
    contents: "25 cartons letter 20lb",
    sku: "SKU-LETTER-20LB",
    quantity: 25,
    destinationName: "Green Ridge",
    destinationCoords: [41.4342, -75.6378],
    speedKmh: 30,
    departAfterS: 0,
    promisedMinutes: 10,
  },
  {
    shipmentId: "SHP-1003",
    truckId: "TRK-03",
    routeId: "RT-03",
    customerName: "Scranton Business Park",
    contents: "60 reams recycled",
    sku: "SKU-RECYCLED",
    quantity: 60,
    destinationName: "Taylor",
    destinationCoords: [41.3948, -75.7435],
    speedKmh: 45,
    departAfterS: 0,
    promisedMinutes: 13,
  },
  {
    shipmentId: "SHP-1004",
    truckId: "TRK-04",
    routeId: "RT-04",
    customerName: "Prince Family Paper",
    contents: "30 boxes cardstock",
    sku: "SKU-CARDSTOCK",
    quantity: 30,
    destinationName: "Moosic",
    destinationCoords: [41.3515, -75.7195],
    speedKmh: 48,
    departAfterS: 0,
    promisedMinutes: 14,
  },
  {
    shipmentId: "SHP-1005",
    truckId: "TRK-05",
    routeId: "RT-05",
    customerName: "Harper Print Co.",
    contents: "12 rolls newsprint",
    destinationName: "Olyphant",
    destinationCoords: [41.4695, -75.5968],
    speedKmh: 50,
    departAfterS: 0,
    promisedMinutes: 15,
  },
  {
    shipmentId: "SHP-1006",
    truckId: "TRK-06",
    routeId: "RT-06",
    customerName: "Throop Community School",
    contents: "80 reams copier paper",
    sku: "SKU-COPIER",
    quantity: 80,
    destinationName: "Throop",
    destinationCoords: [41.4488, -75.5882],
    speedKmh: 45,
    departAfterS: 0,
    promisedMinutes: 14,
  },
  {
    shipmentId: "SHP-1007",
    truckId: "TRK-07",
    routeId: "RT-07",
    customerName: "Cooper Insurance Group",
    contents: "200 reams A4 white, 20 reams legal",
    sku: "SKU-A4-WHITE",
    quantity: 200,
    destinationName: "Old Forge",
    destinationCoords: [41.3676, -75.7524],
    speedKmh: 48,
    departAfterS: 0,
    promisedMinutes: 16,
    mockEdgeCase: "SILENT_AT_T0_PLUS_90S",
  },
  {
    shipmentId: "SHP-1008",
    truckId: "TRK-08",
    routeId: "RT-08",
    customerName: "Dickson City Library",
    contents: "20 reams copier paper",
    sku: "SKU-COPIER",
    quantity: 20,
    destinationName: "Dickson City",
    destinationCoords: [41.4602, -75.6371],
    speedKmh: 40,
    departAfterS: 0,
    promisedMinutes: 13,
  },
  {
    shipmentId: "SHP-1009",
    truckId: "TRK-09",
    routeId: "RT-09",
    customerName: "Summit Accounting",
    contents: "35 reams A4 white",
    destinationName: "Clarks Summit",
    destinationCoords: [41.4889, -75.7082],
    speedKmh: 55,
    departAfterS: 0,
    promisedMinutes: 15,
  },
  {
    shipmentId: "SHP-1010",
    truckId: "TRK-10",
    routeId: "RT-10",
    customerName: "Penn Ave Print Shop",
    contents: "15 cartons glossy",
    destinationName: "South Scranton",
    destinationCoords: [41.3854, -75.6761],
    speedKmh: 30,
    departAfterS: 0,
    promisedMinutes: 9,
  },
  {
    shipmentId: "SHP-1011",
    truckId: "TRK-11",
    routeId: "RT-11",
    customerName: "Blakely Borough Office",
    contents: "45 reams copier paper",
    sku: "SKU-COPIER",
    quantity: 45,
    destinationName: "Blakely",
    destinationCoords: [41.4801, -75.5954],
    speedKmh: 45,
    departAfterS: 0,
    promisedMinutes: 15,
  },
  {
    shipmentId: "SHP-1012",
    truckId: "TRK-12",
    routeId: "RT-12",
    customerName: "Jessup Auto Parts",
    contents: "30 reams copier paper",
    sku: "SKU-COPIER",
    quantity: 30,
    destinationName: "Jessup",
    destinationCoords: [41.4694, -75.5653],
    speedKmh: 45,
    departAfterS: 0,
    promisedMinutes: 16,
    mockEdgeCase: "LATE_SLOW_0_4X_AT_T0_PLUS_60S",
  },
  {
    shipmentId: "SHP-1013",
    truckId: "TRK-13",
    routeId: "RT-13",
    customerName: "Archbald Logistics",
    contents: "90 reams copier paper",
    sku: "SKU-COPIER",
    quantity: 90,
    destinationName: "Archbald",
    destinationCoords: [41.4967, -75.5378],
    speedKmh: 55,
    departAfterS: 0,
    promisedMinutes: 15,
  },
  {
    shipmentId: "SHP-1014",
    truckId: "TRK-14",
    routeId: "RT-14",
    customerName: "Peckville Dental",
    contents: "18 reams letter",
    destinationName: "Peckville",
    destinationCoords: [41.4783, -75.5759],
    speedKmh: 42,
    departAfterS: 0,
    promisedMinutes: 14,
  },
  {
    shipmentId: "SHP-1015",
    truckId: "TRK-15",
    routeId: "RT-15",
    customerName: "Mayfield Realty",
    contents: "22 boxes envelopes",
    destinationName: "Mayfield",
    destinationCoords: [41.5338, -75.5335],
    speedKmh: 60,
    departAfterS: 0,
    promisedMinutes: 17,
  },
  {
    shipmentId: "SHP-1016",
    truckId: "TRK-16",
    routeId: "RT-16",
    customerName: "West Side Bakery",
    contents: "10 cartons butcher paper",
    destinationName: "West Side",
    destinationCoords: [41.4148, -75.6914],
    speedKmh: 30,
    departAfterS: 0,
    promisedMinutes: 8,
  },
  {
    shipmentId: "SHP-1017",
    truckId: "TRK-17",
    routeId: "RT-17",
    customerName: "Minooka Insurance",
    contents: "28 reams letter",
    destinationName: "Minooka",
    destinationCoords: [41.3756, -75.6808],
    speedKmh: 30,
    departAfterS: 0,
    promisedMinutes: 11,
  },
  {
    shipmentId: "SHP-1018",
    truckId: "TRK-18",
    routeId: "RT-18",
    customerName: "Providence Pharmacy",
    contents: "16 reams letter",
    destinationName: "Providence",
    destinationCoords: [41.4342, -75.6675],
    speedKmh: 30,
    departAfterS: 120,
    promisedMinutes: 11,
  },
  {
    shipmentId: "SHP-1019",
    truckId: "TRK-19",
    routeId: "RT-19",
    customerName: "Hyde Park Tutoring",
    contents: "24 reams copier paper",
    destinationName: "Hyde Park",
    destinationCoords: [41.4041, -75.7029],
    speedKmh: 35,
    departAfterS: 180,
    promisedMinutes: 12,
  },
  {
    shipmentId: "SHP-1020",
    truckId: "TRK-20",
    routeId: "RT-20",
    customerName: "Dalton Township Office",
    contents: "70 reams copier paper",
    destinationName: "Dalton",
    destinationCoords: [41.5356, -75.7351],
    speedKmh: 60,
    departAfterS: 240,
    promisedMinutes: 21,
  },
];

/** Build the exact MOCK seed snapshot anchored at `now`. */
export function buildSeedSnapshot(now = new Date()) {
  const nowIso = now.toISOString();

  const routes = MOCK_SCENARIO_SPECS.map((spec) => ({
    id: spec.routeId,
    origin_name: HUB_NAME,
    destination_name: spec.destinationName,
    path: buildDensifiedPath(HUB_COORDS, spec.destinationCoords),
  }));

  const trucks = MOCK_SCENARIO_SPECS.map((spec) => ({
    id: spec.truckId,
    last_lat: HUB_COORDS[0],
    last_lng: HUB_COORDS[1],
    last_ping_at: null,
  }));

  const inventory = MOCK_INVENTORY_ITEMS.map((item) => ({ ...item }));

  const shipments = MOCK_SCENARIO_SPECS.map((spec) => ({
    id: spec.shipmentId,
    customer_name: spec.customerName,
    contents: spec.contents,
    sku: spec.sku ?? null,
    quantity: spec.quantity ?? null,
    truck_id: spec.truckId,
    route_id: spec.routeId,
    status: /** @type {const} */ ("SCHEDULED"),
    promised_at: new Date(now.getTime() + spec.promisedMinutes * 60_000).toISOString(),
    eta_at: null,
    updated_at: nowIso,
  }));

  return {
    isMock: IS_MOCK_SEED_DATA,
    inventory,
    routes,
    trucks,
    shipments,
  };
}

/**
 * Compute CP2 inventory metrics for a single SKU per docs/CONTRACT.md Section 11.3.
 * @param {{ sku: string, name: string, on_hand: number, daily_demand: number, lead_time_days: number, safety_stock: number }} item
 * @param {Array<{ sku?: string | null, quantity?: number | null, status: string }>} shipments
 */
export function computeInventoryItem(item, shipments) {
  let incoming = 0;
  let at_risk_quantity = 0;

  for (const shipment of shipments) {
    if (shipment.sku !== item.sku || shipment.quantity == null) continue;
    if (shipment.status === "SCHEDULED" || shipment.status === "IN_TRANSIT") {
      incoming += shipment.quantity;
    } else if (shipment.status === "SILENT" || shipment.status === "LATE") {
      at_risk_quantity += shipment.quantity;
    }
  }

  const days_of_cover =
    item.daily_demand > 0 ? (item.on_hand + incoming) / item.daily_demand : null;
  const shortage =
    item.daily_demand > 0 && days_of_cover !== null
      ? days_of_cover < item.lead_time_days
      : false;
  const reorder_qty = Math.max(
    0,
    Math.ceil(
      item.daily_demand * (item.lead_time_days + 7) +
        item.safety_stock -
        item.on_hand -
        incoming,
    ),
  );

  return {
    ...item,
    incoming,
    at_risk_quantity,
    days_of_cover,
    shortage,
    reorder_qty,
  };
}

/**
 * Create a zero-dependency Supabase PostgREST client using the service-role key.
 * @param {{ NEXT_PUBLIC_SUPABASE_URL: string, SUPABASE_SERVICE_ROLE_KEY: string }} env
 * @param {typeof fetch} [fetchImpl=fetch]
 */
export function createPostgrestClient(env, fetchImpl = fetch) {
  if (!env?.NEXT_PUBLIC_SUPABASE_URL || !env?.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment",
    );
  }
  const baseUrl = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  const headers = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };

  /**
   * @param {string} path
   * @param {RequestInit} init
   */
  async function request(path, init) {
    const res = await fetchImpl(`${baseUrl}/rest/v1/${path}`, init);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `Supabase REST ${init.method ?? "GET"} ${path} failed (${res.status}): ${body}`,
      );
    }
  }

  return {
    /**
     * @param {string} table
     * @param {unknown[]} rows
     * @param {string} [onConflict="id"]
     */
    async upsert(table, rows, onConflict = "id") {
      if (rows.length === 0) return;
      await request(`${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(rows),
      });
    },

    /**
     * @param {string} table
     * @param {string} nonNullColumn
     */
    async deleteAll(table, nonNullColumn) {
      await request(`${table}?${encodeURIComponent(nonNullColumn)}=not.is.null`, {
        method: "DELETE",
        headers: {
          ...headers,
          Prefer: "return=minimal",
        },
      });
    },
  };
}

/**
 * Restore the database to the exact MOCK seed state in place.
 * @param {{ now?: Date, client: ReturnType<typeof createPostgrestClient> }} options
 */
export async function resetDemoWithClient(options) {
  const startedAt = Date.now();
  const now = options.now ?? new Date();
  const client = options.client;
  const snapshot = buildSeedSnapshot(now);

  await Promise.all([
    client.deleteAll("pings", "ping_id"),
    client.deleteAll("status_events", "id"),
  ]);

  await Promise.all([
    client.upsert("inventory", snapshot.inventory, "sku"),
    client.upsert("routes", snapshot.routes, "id"),
    client.upsert("trucks", snapshot.trucks, "id"),
  ]);

  await client.upsert("shipments", snapshot.shipments, "id");

  return {
    reset: /** @type {const} */ (true),
    is_mock: snapshot.isMock,
    inventory: snapshot.inventory.length,
    routes: snapshot.routes.length,
    trucks: snapshot.trucks.length,
    shipments: snapshot.shipments.length,
    reset_at: now.toISOString(),
    duration_ms: Date.now() - startedAt,
  };
}
