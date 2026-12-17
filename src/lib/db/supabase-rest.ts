import { getDbEnv } from "./env";

export class SupabaseRestError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(method: string, path: string, status: number, body: string) {
    super(`Supabase REST ${method} ${path} failed (${status}): ${body}`);
    this.name = "SupabaseRestError";
    this.status = status;
    this.body = body;
  }
}

export type RestClient = {
  select: <T>(pathWithQuery: string) => Promise<T[]>;
  insert: <T>(table: string, rows: unknown[]) => Promise<T[]>;
  update: <T>(table: string, filterQuery: string, patch: Record<string, unknown>) => Promise<T[]>;
  upsert: (table: string, rows: unknown[], onConflict?: string) => Promise<void>;
  deleteAll: (table: string, nonNullColumn: string) => Promise<void>;
};

/** Create a zero-dependency Supabase PostgREST client using the service-role key. */
export function createServiceRestClient(
  env = getDbEnv(),
  fetchImpl: typeof fetch = fetch,
): RestClient {
  const baseUrl = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    "Content-Type": "application/json",
  };
  if (!env.SUPABASE_SERVICE_ROLE_KEY.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`;
  }

  async function request(path: string, init: RequestInit): Promise<Response> {
    const res = await fetchImpl(`${baseUrl}/rest/v1/${path}`, init);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new SupabaseRestError(init.method ?? "GET", path, res.status, body);
    }
    return res;
  }

  return {
    async select<T>(pathWithQuery: string): Promise<T[]> {
      const res = await request(pathWithQuery, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      return (await res.json()) as T[];
    },

    async insert<T>(table: string, rows: unknown[]): Promise<T[]> {
      if (rows.length === 0) return [];
      const res = await request(table, {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "return=representation",
        },
        body: JSON.stringify(rows),
      });
      return (await res.json()) as T[];
    },

    async update<T>(
      table: string,
      filterQuery: string,
      patch: Record<string, unknown>,
    ): Promise<T[]> {
      const res = await request(`${table}?${filterQuery}`, {
        method: "PATCH",
        headers: {
          ...headers,
          Prefer: "return=representation",
        },
        body: JSON.stringify(patch),
      });
      return (await res.json()) as T[];
    },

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
