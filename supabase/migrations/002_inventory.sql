-- Waypoint Checkpoint 2: Inventory schema and shipments cargo extension
-- Authority: docs/CONTRACT.md Section 11
-- Non-destructive: adds inventory table and nullable columns on shipments without dropping existing data.

CREATE TABLE IF NOT EXISTS public.inventory (
  sku text PRIMARY KEY,
  name text NOT NULL,
  on_hand integer NOT NULL CHECK (on_hand >= 0),
  daily_demand double precision NOT NULL CHECK (daily_demand >= 0),
  lead_time_days integer NOT NULL CHECK (lead_time_days >= 0),
  safety_stock integer NOT NULL CHECK (safety_stock >= 0)
);

ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS sku text REFERENCES public.inventory(sku),
  ADD COLUMN IF NOT EXISTS quantity integer CHECK (quantity IS NULL OR quantity > 0);

-- Section 11.1: RLS enabled on inventory; server-only reads/writes (no anon policies, not in supabase_realtime)
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
