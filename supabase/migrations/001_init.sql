-- Waypoint Checkpoint 1 initial schema, RLS policies, and Realtime publication
-- Authority: docs/CONTRACT.md Section 1

CREATE TABLE IF NOT EXISTS public.routes (
  id text PRIMARY KEY,
  origin_name text NOT NULL,
  destination_name text NOT NULL,
  path jsonb NOT NULL CHECK (jsonb_typeof(path) = 'array' AND jsonb_array_length(path) >= 2)
);

CREATE TABLE IF NOT EXISTS public.trucks (
  id text PRIMARY KEY CHECK (id ~ '^TRK-\d{2,3}$'),
  last_lat double precision NOT NULL,
  last_lng double precision NOT NULL,
  last_ping_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.shipments (
  id text PRIMARY KEY CHECK (id ~ '^SHP-\d{4}$'),
  customer_name text NOT NULL,
  contents text NOT NULL,
  truck_id text NOT NULL REFERENCES public.trucks(id),
  route_id text NOT NULL REFERENCES public.routes(id),
  status text NOT NULL DEFAULT 'SCHEDULED'
    CHECK (status IN ('SCHEDULED', 'IN_TRANSIT', 'LATE', 'SILENT', 'DELIVERED')),
  promised_at timestamptz NOT NULL,
  eta_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pings (
  ping_id text PRIMARY KEY,
  truck_id text NOT NULL REFERENCES public.trucks(id),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  speed_kmh real NOT NULL CHECK (speed_kmh >= 0 AND speed_kmh <= 150),
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pings_truck_received_idx
  ON public.pings (truck_id, received_at DESC);

CREATE TABLE IF NOT EXISTS public.status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id text NOT NULL REFERENCES public.shipments(id),
  from_status text
    CHECK (from_status IS NULL OR from_status IN ('SCHEDULED', 'IN_TRANSIT', 'LATE', 'SILENT', 'DELIVERED')),
  to_status text NOT NULL
    CHECK (to_status IN ('SCHEDULED', 'IN_TRANSIT', 'LATE', 'SILENT', 'DELIVERED')),
  reason text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS status_events_shipment_occurred_idx
  ON public.status_events (shipment_id, occurred_at DESC);

-- Section 1.6: Row-level security
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_events ENABLE ROW LEVEL SECURITY;

-- anon may SELECT on shipments and trucks only (browser Realtime + read-only access)
DROP POLICY IF EXISTS "anon_select_shipments" ON public.shipments;
CREATE POLICY "anon_select_shipments"
  ON public.shipments
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "anon_select_trucks" ON public.trucks;
CREATE POLICY "anon_select_trucks"
  ON public.trucks
  FOR SELECT
  TO anon
  USING (true);

-- Section 1.6: Realtime publication limited to shipments and trucks
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shipments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shipments;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'trucks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.trucks;
  END IF;
END
$$;
