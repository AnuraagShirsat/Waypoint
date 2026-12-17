import assert from "node:assert/strict";
import test from "node:test";
import {
  MOCK_INVENTORY_ITEMS,
  MOCK_INVENTORY_LABEL,
} from "../src/components/mockInventory.ts";
import {
  formatDaysOfCover,
  sortInventoryItems,
} from "../src/components/shipmentFormatting.ts";
import { InventoryResponseSchema } from "../src/types/index.ts";

test("MOCK_INVENTORY_ITEMS matches Section 11 InventoryResponseSchema and is labelled MOCK", () => {
  assert.equal(MOCK_INVENTORY_LABEL, "MOCK");
  const parsed = InventoryResponseSchema.safeParse({
    items: MOCK_INVENTORY_ITEMS,
  });
  assert.equal(parsed.success, true);

  const a4 = MOCK_INVENTORY_ITEMS.find((i) => i.sku === "SKU-A4-WHITE");
  assert.ok(a4, "Expected SKU-A4-WHITE example from Section 11");
  assert.equal(a4.on_hand, 120);
  assert.equal(a4.incoming, 40);
  assert.equal(a4.at_risk_quantity, 200);
  assert.equal(a4.days_of_cover, 3.2);
  assert.equal(a4.shortage, true);
  assert.equal(a4.reorder_qty, 490);
});

test("sortInventoryItems puts shortages first, then sorts by SKU ascending", () => {
  const input = [
    { ...MOCK_INVENTORY_ITEMS[1], sku: "SKU-Z", shortage: false },
    { ...MOCK_INVENTORY_ITEMS[1], sku: "SKU-B", shortage: true },
    { ...MOCK_INVENTORY_ITEMS[1], sku: "SKU-A", shortage: false },
    { ...MOCK_INVENTORY_ITEMS[1], sku: "SKU-C", shortage: true },
  ];
  const sorted = sortInventoryItems(input);
  assert.deepEqual(
    sorted.map((i) => i.sku),
    ["SKU-B", "SKU-C", "SKU-A", "SKU-Z"],
  );
});

test("formatDaysOfCover formats numeric cover to 1 decimal and null as infinity", () => {
  assert.equal(formatDaysOfCover(3.2), "3.2");
  assert.equal(formatDaysOfCover(null), "∞");
});
