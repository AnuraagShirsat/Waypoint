import { getDbEnv } from "./env";

export type RestClient = {
  upsert: (table: string, rows: unknown[], onConflict?: string) => Promise<void>;
  deleteAll: (table: string, nonNullColumn: string) => Promise<void>;
};

/** Create a zero-dependency Supabase PostgREST client using the service-role key. */
export function createServiceRestClient(
  env = getDbEnv(),
  fetchImpl: typeof fetch = fetch,
): RestClient {
  const baseUrl = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  const headers = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };

  async function request(path: string, init: RequestInit): Promise<void> {
    const res = await fetchImpl(`${baseUrl}/rest/v1/${path}`, init);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Supabase REST ${init.method ?? "GET"} ${path} failed (${res.status}): ${body}`);
    }
  }

  return {
    async upsert(table: string, rows: unknown[], onConflict = "id"): Promise<void> {
      if (rows.length === 0) return;
      await request(`${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(rows),
      });
    },

    async deleteAll(table: string, nonNullColumn: string): Promise<void> {
      await request(`${table}?${encodeURIComponent(nonNullColumn)}=not.is.null`, {
        method: "DELETE",
        headers: {
          ...headers,
          Prefer: "return=minimal",
        },
      });
    },
  };
}
