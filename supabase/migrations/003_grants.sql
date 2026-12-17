-- Grant schema and table privileges for Supabase PostgREST roles
-- Fixes 403 (42501: permission denied for table ...) when migrations were applied without default service_role/anon grants.

GRANT USAGE ON SCHEMA public TO service_role, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.routes,
  public.trucks,
  public.shipments,
  public.pings,
  public.status_events,
  public.inventory
TO service_role;

GRANT SELECT ON
  public.shipments,
  public.trucks
TO anon;
