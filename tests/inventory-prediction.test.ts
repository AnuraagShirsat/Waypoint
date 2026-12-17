import test from "node:test";
import assert from "node:assert/strict";
import type {
  InventoryItem,
  InventoryStatusItem,
  ShipmentRow,
} from "../src/types/index.ts";

/**
 * Contract-level signature for the CP2 inventory prediction function
 * (docs/CONTRACT.md Section 11.3).
 *
 * NOT VERIFIED: The backend CP2 prediction function is not merged yet.
 * Once merged, replace `predictInventoryStatus` below with the real import
 * and remove the `skip` option on the test cases.
 */
type PredictionShipment = Pick<ShipmentRow, "sku" | "quantity" | "status">;
type PredictInventoryStatusFn = (
  item: InventoryItem,
  shipments: PredictionShipment[],
) => InventoryStatusItem;

const NOT_MERGED_REASON = "CP2 prediction function not merged yet (NOT VERIFIED)";

const predictInventoryStatus: PredictInventoryStatusFn = () => {
  throw new Error(NOT_MERGED_REASON);
};

test(
  "healthy SKU: days_of_cover >= lead_time_days, shortage is false, excludes delivered/null/other-SKU",
  { skip: NOT_MERGED_REASON },
  () => {
    const item: InventoryItem = {
      sku: "SKU-A4-LEGAL",
      name: "Legal Paper (ream)",
      on_hand: 200,
      daily_demand: 25,
      lead_time_days: 4,
      safety_stock: 50,
    };

    const shipments: PredictionShipment[] = [
      { sku: "SKU-A4-LEGAL", quantity: 100, status: "IN_TRANSIT" },
      { sku: "SKU-A4-LEGAL", quantity: 50, status: "DELIVERED" },
      { sku: "SKU-A4-WHITE", quantity: 999, status: "IN_TRANSIT" },
      { sku: "SKU-A4-LEGAL", quantity: null, status: "SCHEDULED" },
    ];

    const result = predictInventoryStatus(item, shipments);

    assert.deepEqual(result, {
      ...item,
      incoming: 100,
      at_risk_quantity: 0,
      days_of_cover: 12,
      shortage: false,
      reorder_qty: 25,
    });
  },
);

test(
  "short SKU: days_of_cover < lead_time_days, shortage is true, SILENT and LATE count as at_risk_quantity",
  { skip: NOT_MERGED_REASON },
  () => {
    const item: InventoryItem = {
      sku: "SKU-A4-WHITE",
      name: "A4 White Paper (ream)",
      on_hand: 120,
      daily_demand: 50,
      lead_time_days: 4,
      safety_stock: 100,
    };

    const shipments: PredictionShipment[] = [
      { sku: "SKU-A4-WHITE", quantity: 40, status: "SCHEDULED" },
      { sku: "SKU-A4-WHITE", quantity: 120, status: "SILENT" },
      { sku: "SKU-A4-WHITE", quantity: 80, status: "LATE" },
    ];

    const result = predictInventoryStatus(item, shipments);

    assert.deepEqual(result, {
      ...item,
      incoming: 40,
      at_risk_quantity: 200,
      days_of_cover: 3.2,
      shortage: true,
      reorder_qty: 490,
    });
  },
);

test(
  "zero demand: days_of_cover is null, shortage is false, reorder_qty uses safety_stock",
  { skip: NOT_MERGED_REASON },
  () => {
    const item: InventoryItem = {
      sku: "SKU-CARDSTOCK",
      name: "Cardstock (box)",
      on_hand: 10,
      daily_demand: 0,
      lead_time_days: 5,
      safety_stock: 25,
    };

    const shipments: PredictionShipment[] = [
      { sku: "SKU-CARDSTOCK", quantity: 5, status: "IN_TRANSIT" },
    ];

    const result = predictInventoryStatus(item, shipments);

    assert.deepEqual(result, {
      ...item,
      incoming: 5,
      at_risk_quantity: 0,
      days_of_cover: null,
      shortage: false,
      reorder_qty: 10,
    });
  },
);

test(
  "shipment turning SILENT causes a shortage and increases reorder_qty",
  { skip: NOT_MERGED_REASON },
  () => {
    const item: InventoryItem = {
      sku: "SKU-ENVELOPE",
      name: "Envelopes (box)",
      on_hand: 50,
      daily_demand: 20,
      lead_time_days: 4,
      safety_stock: 40,
    };

    const before = predictInventoryStatus(item, [
      { sku: "SKU-ENVELOPE", quantity: 60, status: "IN_TRANSIT" },
    ]);

    assert.deepEqual(before, {
      ...item,
      incoming: 60,
      at_risk_quantity: 0,
      days_of_cover: 5.5,
      shortage: false,
      reorder_qty: 150,
    });

    const after = predictInventoryStatus(item, [
      { sku: "SKU-ENVELOPE", quantity: 60, status: "SILENT" },
    ]);

    assert.deepEqual(after, {
      ...item,
      incoming: 0,
      at_risk_quantity: 60,
      days_of_cover: 2.5,
      shortage: true,
      reorder_qty: 210,
    });
  },
);
