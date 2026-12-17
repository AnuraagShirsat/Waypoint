import { resetDemoWithClient } from "./seed-core.mjs";
import { createServiceRestClient, type RestClient } from "./supabase-rest";

export type ResetResult = {
  reset: true;
  is_mock: boolean;
  inventory: number;
  routes: number;
  trucks: number;
  shipments: number;
  reset_at: string;
  duration_ms: number;
};

/**
 * Restore the database to the exact MOCK seed state in place.
 * Deletes pings and status_events, then upserts routes, trucks, and shipments.
 */
export async function resetDemoData(options?: {
  now?: Date;
  client?: RestClient;
}): Promise<ResetResult> {
  const client = options?.client ?? createServiceRestClient();
  return resetDemoWithClient({
    now: options?.now,
    client,
  });
}
