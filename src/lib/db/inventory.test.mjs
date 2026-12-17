import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { computeInventoryItem } from "./inventory-core.mjs";

const A4_WHITE = {
  sku: "SKU-A4-WHITE",
  name: "A4 White Paper (ream)",
  on_hand: 120,
  daily_demand: 50,
  lead_time_days: 4,
  safety_stock: 100,
};

test("CP2 P3: SILENT and LATE are excluded from incoming and counted in at_risk_quantity; DELIVERED excluded from both", () => {
  const result = computeInventoryItem(A4_WHITE, [
    { sku: "SKU-A4-WHITE", quantity: 15, status: "SCHEDULED" },
    { sku: "SKU-A4-WHITE", quantity: 25, status: "IN_TRANSIT" },
    { sku: "SKU-A4-WHITE", quantity: 120, status: "SILENT" },
    { sku: "SKU-A4-WHITE", quantity: 80, status: "LATE" },
    { sku: "SKU-A4-WHITE", quantity: 500, status: "DELIVERED" },
    { sku: "SKU-A4-WHITE", quantity: null, status: "IN_TRANSIT" },
    { sku: "SKU-OTHER", quantity: 999, status: "IN_TRANSIT" },
  ]);

  assert.equal(result.incoming, 40);
  assert.equal(result.at_risk_quantity, 200);
  assert.equal(result.days_of_cover, 3.2);
  assert.equal(result.shortage, true);
  assert.equal(result.reorder_qty, 490);
});

test("CP2 P3: daily_demand = 0 yields days_of_cover = null and shortage = false", () => {
  const result = computeInventoryItem(
    {
      sku: "SKU-ZERO",
      name: "Zero Demand Paper",
      on_hand: 10,
      daily_demand: 0,
      lead_time_days: 5,
      safety_stock: 25,
    },
    [{ sku: "SKU-ZERO", quantity: 5, status: "SCHEDULED" }],
  );

  assert.equal(result.incoming, 5);
  assert.equal(result.at_risk_quantity, 0);
  assert.equal(result.days_of_cover, null);
  assert.equal(result.shortage, false);
  assert.equal(result.reorder_qty, 10);
});

test("CP2 P3: days_of_cover >= lead_time_days is not a shortage and reorder_qty floors at 0", () => {
  const result = computeInventoryItem(
    {
      sku: "SKU-PLENTY",
      name: "Plenty Paper",
      on_hand: 1000,
      daily_demand: 20,
      lead_time_days: 4,
      safety_stock: 50,
    },
    [],
  );

  assert.equal(result.days_of_cover, 50);
  assert.equal(result.shortage, false);
  assert.equal(result.reorder_qty, 0);
});

test("CP2 P3: inventory.ts validates with Zod and GET /api/inventory returns real 500 error on failure", () => {
  const inventoryTs = readFileSync(resolve(process.cwd(), "src/lib/db/inventory.ts"), "utf8");
  const routeTs = readFileSync(resolve(process.cwd(), "src/app/api/inventory/route.ts"), "utf8");

  assert.match(inventoryTs, /InventoryRowSchema\.parse/);
  assert.match(inventoryTs, /z\.array\(InventoryShipmentSchema\)\.parse/);
  assert.match(inventoryTs, /computeInventoryItem/);
  assert.match(routeTs, /listInventory\(\)/);
  assert.match(routeTs, /jsonError\(500,\s*"INTERNAL",\s*"Could not load inventory"\)/);
});
