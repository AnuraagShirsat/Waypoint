import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  HUB_COORDS,
  IS_MOCK_SEED_DATA,
  MOCK_INVENTORY_ITEMS,
  MOCK_SCENARIO_SPECS,
  buildSeedSnapshot,
  computeInventoryItem,
  createPostgrestClient,
  haversineMeters,
  resetDemoWithClient,
} from "./seed-core.mjs";

const MIGRATION_PATH = resolve(process.cwd(), "supabase/migrations/001_init.sql");
const INVENTORY_MIGRATION_PATH = resolve(process.cwd(), "supabase/migrations/002_inventory.sql");

test("Acceptance 1 & 4: migration defines exact 5 tables, RLS, and Realtime publication", () => {
  const sql = readFileSync(MIGRATION_PATH, "utf8");

  for (const table of ["routes", "trucks", "shipments", "pings", "status_events"]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}\\b`));
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
  }

  // Exact contract columns spot-check
  for (const col of ["origin_name", "destination_name", "path"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }
  for (const col of ["last_lat", "last_lng", "last_ping_at"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }
  for (const col of ["customer_name", "contents", "truck_id", "route_id", "status", "promised_at", "eta_at", "updated_at"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }
  for (const col of ["ping_id", "speed_kmh", "recorded_at", "received_at"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }
  for (const col of ["shipment_id", "from_status", "to_status", "reason", "occurred_at"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }

  // RLS: anon SELECT only on shipments and trucks, no anon writes anywhere
  assert.match(sql, /CREATE POLICY "anon_select_shipments"\s+ON public\.shipments\s+FOR SELECT\s+TO anon/s);
  assert.match(sql, /CREATE POLICY "anon_select_trucks"\s+ON public\.trucks\s+FOR SELECT\s+TO anon/s);
  assert.doesNotMatch(sql, /FOR (INSERT|UPDATE|DELETE|ALL)\s+TO anon/i);
  assert.doesNotMatch(sql, /ON public\.(routes|pings|status_events)\s+FOR SELECT\s+TO anon/i);

  // Realtime publication: shipments and trucks only
  assert.match(sql, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.shipments;/);
  assert.match(sql, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.trucks;/);
  assert.doesNotMatch(sql, /ADD TABLE public\.(routes|pings|status_events)/);
});

test("Acceptance 2: seed snapshot has 20 MOCK shipments/trucks/routes, <=100m spacing, and both edge cases", () => {
  assert.equal(IS_MOCK_SEED_DATA, true);
  const now = new Date("2026-12-17T06:00:00.000Z");
  const snapshot = buildSeedSnapshot(now);

  assert.equal(snapshot.isMock, true);
  assert.equal(snapshot.routes.length, 20);
  assert.equal(snapshot.trucks.length, 20);
  assert.equal(snapshot.shipments.length, 20);

  // Verify edge cases SHP-1007 (silent) and SHP-1012 (late)
  const silentSpec = MOCK_SCENARIO_SPECS.find((s) => s.shipmentId === "SHP-1007");
  const lateSpec = MOCK_SCENARIO_SPECS.find((s) => s.shipmentId === "SHP-1012");
  assert.equal(silentSpec?.mockEdgeCase, "SILENT_AT_T0_PLUS_90S");
  assert.equal(lateSpec?.mockEdgeCase, "LATE_SLOW_0_4X_AT_T0_PLUS_60S");

  for (const route of snapshot.routes) {
    assert.ok(route.path.length >= 2, `${route.id} must have at least 2 points`);
    for (let i = 1; i < route.path.length; i++) {
      const segMeters = haversineMeters(route.path[i - 1], route.path[i]);
      assert.ok(segMeters <= 100, `${route.id} segment ${i} exceeds 100m (${segMeters.toFixed(1)}m)`);
    }
  }

  for (const truck of snapshot.trucks) {
    assert.equal(truck.last_lat, HUB_COORDS[0]);
    assert.equal(truck.last_lng, HUB_COORDS[1]);
    assert.equal(truck.last_ping_at, null);
  }

  for (const shipment of snapshot.shipments) {
    assert.equal(shipment.status, "SCHEDULED");
    assert.equal(shipment.eta_at, null);
    assert.equal(shipment.updated_at, now.toISOString());
    assert.ok(Date.parse(shipment.promised_at) > now.getTime());
  }
});

test("Acceptance 3: resetDemoWithClient clears logs, upserts in place, is repeatable, and finishes under 5s", async () => {
  /** @type {Array<{ method: string, url: string }>} */
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ method: init.method, url: String(url) });
    return new Response(null, { status: 204 });
  };

  const client = createPostgrestClient(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
    },
    fakeFetch,
  );

  const first = await resetDemoWithClient({ client, now: new Date("2026-12-17T06:00:00Z") });
  const second = await resetDemoWithClient({ client, now: new Date("2026-12-17T06:01:00Z") });

  assert.equal(first.reset, true);
  assert.equal(first.is_mock, true);
  assert.equal(first.inventory, 5);
  assert.equal(first.routes, 20);
  assert.equal(first.trucks, 20);
  assert.equal(first.shipments, 20);
  assert.ok(first.duration_ms < 5000);
  assert.equal(second.reset, true);
  assert.equal(calls.length, 12); // 6 REST calls per reset
  assert.deepEqual(
    calls.slice(0, 6).map((c) => `${c.method} ${c.url.split("/rest/v1/")[1].split("?")[0]}`),
    ["DELETE pings", "DELETE status_events", "POST inventory", "POST routes", "POST trucks", "POST shipments"],
  );
});

test("Error handling: createPostgrestClient rejects missing env and non-2xx responses", async () => {
  assert.throws(() => createPostgrestClient({ NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" }));

  const failingClient = createPostgrestClient(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "bad-key",
    },
    async () => new Response("Unauthorized", { status: 401 }),
  );

  await assert.rejects(() => failingClient.deleteAll("pings", "ping_id"), /401/);
});

test("CP2 P2: 002_inventory.sql adds inventory table & shipments cargo without dropping existing data", () => {
  const sql = readFileSync(INVENTORY_MIGRATION_PATH, "utf8");

  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.inventory\b/);
  for (const col of ["sku", "name", "on_hand", "daily_demand", "lead_time_days", "safety_stock"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`));
  }
  assert.match(sql, /ALTER TABLE public\.shipments[\s\S]*ADD COLUMN IF NOT EXISTS sku text REFERENCES public\.inventory\(sku\)/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS quantity integer CHECK \(quantity IS NULL OR quantity > 0\)/);
  assert.match(sql, /ALTER TABLE public\.inventory ENABLE ROW LEVEL SECURITY;/);
  assert.doesNotMatch(sql, /\bDROP\s+(TABLE|COLUMN)\b/i);
  assert.doesNotMatch(sql, /CREATE\s+POLICY\b/i);
  assert.doesNotMatch(sql, /ALTER\s+PUBLICATION\s+supabase_realtime\s+ADD\s+TABLE\s+public\.inventory/i);
});

test("CP2 P2: seed has 5 MOCK SKUs with healthy, short, and SILENT-triggered short states", () => {
  const snapshot = buildSeedSnapshot(new Date("2026-12-17T06:00:00.000Z"));
  assert.equal(MOCK_INVENTORY_ITEMS.length, 5);
  assert.equal(snapshot.inventory.length, 5);

  const skuSet = new Set(snapshot.inventory.map((i) => i.sku));
  const linkedSkus = new Set(snapshot.shipments.map((s) => s.sku).filter(Boolean));
  for (const sku of skuSet) {
    assert.ok(linkedSkus.has(sku), `${sku} must be linked to at least one seeded shipment`);
  }

  // Initial state (all SCHEDULED)
  const initialBySku = new Map(
    snapshot.inventory.map((item) => [item.sku, computeInventoryItem(item, snapshot.shipments)]),
  );
  assert.equal(initialBySku.get("SKU-COPIER")?.shortage, false);
  assert.equal(initialBySku.get("SKU-LETTER-20LB")?.shortage, true);
  assert.equal(initialBySku.get("SKU-A4-WHITE")?.shortage, false);
  assert.equal(initialBySku.get("SKU-A4-WHITE")?.incoming, 240);

  // When scripted truck TRK-07 (SHP-1007) goes SILENT, SKU-A4-WHITE becomes short
  const afterSilentShipments = snapshot.shipments.map((s) =>
    s.id === "SHP-1007" ? { ...s, status: "SILENT" } : s,
  );
  const afterSilentA4 = computeInventoryItem(
    snapshot.inventory.find((i) => i.sku === "SKU-A4-WHITE"),
    afterSilentShipments,
  );
  assert.equal(afterSilentA4.incoming, 40);
  assert.equal(afterSilentA4.at_risk_quantity, 200);
  assert.equal(afterSilentA4.days_of_cover, 3.2);
  assert.equal(afterSilentA4.shortage, true);
  assert.equal(afterSilentA4.reorder_qty, 490);
});
