/**
 * Pure inventory shortage & reorder calculation per docs/CONTRACT.md Section 11.3.
 *
 * @typedef {{
 *   sku: string;
 *   name: string;
 *   on_hand: number;
 *   daily_demand: number;
 *   lead_time_days: number;
 *   safety_stock: number;
 * }} InventoryRowInput
 *
 * @typedef {{
 *   sku?: string | null;
 *   quantity?: number | null;
 *   status: string;
 * }} InventoryShipmentInput
 *
 * @param {InventoryRowInput} item
 * @param {readonly InventoryShipmentInput[]} shipments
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
