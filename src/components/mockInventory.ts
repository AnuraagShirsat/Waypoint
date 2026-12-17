import type { InventoryStatusItem } from "@/types";

export const MOCK_INVENTORY_LABEL = "MOCK";

/**
 * Seeded from Section 11.4 of CONTRACT.md, plus OK rows so sorting
 * (shortages first) and both statuses are visible in MOCK mode.
 */
export const MOCK_INVENTORY_ITEMS: InventoryStatusItem[] = [
  {
    sku: "SKU-A4-WHITE",
    name: "A4 White Paper (ream)",
    on_hand: 120,
    daily_demand: 50,
    lead_time_days: 4,
    safety_stock: 100,
    incoming: 40,
    at_risk_quantity: 200,
    days_of_cover: 3.2,
    shortage: true,
    reorder_qty: 490,
  },
  {
    sku: "SKU-COPIER-PAPER",
    name: "Copier Paper 8.5x11 (ream)",
    on_hand: 450,
    daily_demand: 35,
    lead_time_days: 3,
    safety_stock: 80,
    incoming: 140,
    at_risk_quantity: 0,
    days_of_cover: 16.9,
    shortage: false,
    reorder_qty: 0,
  },
  {
    sku: "SKU-LETTER-20LB",
    name: "Letter 20lb Paper (carton)",
    on_hand: 220,
    daily_demand: 20,
    lead_time_days: 4,
    safety_stock: 60,
    incoming: 50,
    at_risk_quantity: 25,
    days_of_cover: 13.5,
    shortage: false,
    reorder_qty: 10,
  },
];
