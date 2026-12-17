import { z } from "zod";
import { SHIPMENT_STATUSES } from "@/types";
import { computeInventoryItem } from "./inventory-core.mjs";
import { createServiceRestClient, type RestClient } from "./supabase-rest";

export const InventoryRowSchema = z
  .object({
    sku: z.string().min(1),
    name: z.string().min(1),
    on_hand: z.number().int().min(0),
    daily_demand: z.number().min(0),
    lead_time_days: z.number().int().min(0),
    safety_stock: z.number().int().min(0),
  })
  .strict();
export type InventoryRow = z.infer<typeof InventoryRowSchema>;

export const InventoryShipmentSchema = z
  .object({
    sku: z.string().min(1).nullable(),
    quantity: z.number().int().positive().nullable(),
    status: z.enum(SHIPMENT_STATUSES),
  })
  .strict();
export type InventoryShipment = z.infer<typeof InventoryShipmentSchema>;

export type InventoryItem = InventoryRow & {
  incoming: number;
  at_risk_quantity: number;
  days_of_cover: number | null;
  shortage: boolean;
  reorder_qty: number;
};

/**
 * Pure shortage & reorder calculation with Zod input validation.
 */
export function predictInventoryShortage(
  rawItem: InventoryRow,
  rawShipments: readonly InventoryShipment[],
): InventoryItem {
  const item = InventoryRowSchema.parse(rawItem);
  const shipments = z.array(InventoryShipmentSchema).parse(rawShipments);
  return computeInventoryItem(item, shipments);
}

/**
 * Load inventory rows and linked shipments from Supabase and compute CP2 metrics.
 * Throws on DB or validation failure (never returns fake data).
 */
export async function listInventory(
  client: RestClient = createServiceRestClient(),
): Promise<InventoryItem[]> {
  const [rawItems, rawShipments] = await Promise.all([
    client.select<unknown>(
      "inventory?select=sku,name,on_hand,daily_demand,lead_time_days,safety_stock&order=sku.asc",
    ),
    client.select<unknown>(
      "shipments?select=sku,quantity,status&sku=not.is.null",
    ),
  ]);

  const items = z.array(InventoryRowSchema).parse(rawItems);
  const shipments = z.array(InventoryShipmentSchema).parse(rawShipments);

  return items.map((item) => computeInventoryItem(item, shipments));
}
