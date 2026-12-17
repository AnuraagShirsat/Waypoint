# CONTRACT.md: Waypoint, Checkpoint 1 (Real-time shipment tracking)

Project: Waypoint, a live control tower for an operations manager at a paper distributor.
Event: EXCEPTIONS 2026, Path 4 (Dunder Mifflin Supply Chain Disaster).
Checkpoint 1 memo: "Build a real-time shipment tracking system. Track every paper shipment. Status updates as they happen."
Team: Anuraag (backend), Ivan (frontend), Kartik (product and integration).
Stack (fixed): Next.js App Router + TypeScript, Supabase Postgres + Realtime, Zod. Free tiers only. Map library: open item, decided by the map spike.
Convention: anything invented and not given in the brief, PROBLEM.md or the scope is marked **ASSUMPTION**.

---

## 0. Scope map (every artifact traces to a MUST item)

| MUST | Item | Artifacts that serve it |
|---|---|---|
| M1 | Live map (~60% of screen), simulated trucks moving along routes | `trucks`, `routes`, `MapRegion`, simulator, Realtime on `trucks` |
| M2 | Shipment list with status | `shipments`, `GET /api/shipments`, `ShipmentList` |
| M3 | Status updates reach the browser without refresh | Realtime on `shipments` and `trucks`, `POST /api/pings`, `POST /api/sweep` |
| M4 | Detail panel: contents, customer, truck, route, ETA vs promised, last update | `GET /api/shipments/{id}`, `ShipmentDetailPanel` |
| M5 | One scripted incident: a truck stops reporting | simulator scenario, SILENT derivation, `POST /api/sweep`, watchdog |
| M6 | ~20 seeded shipments plus reset-demo command | seed plan (section 9), `POST /api/demo/reset`, `npm run demo:reset` |

Deliberately not built (no MUST item needs them): login or auth screens, user table, customers table (customer is a text field), complaints, inventory, suppliers, AI features, route optimisation, real carrier or GPS feeds, mobile layout, styling and branding, pagination, Realtime on `pings`, `routes` or `status_events`.

---

## 1. Entities and database schema

Database: Supabase Postgres, schema `public`. Timestamps are `timestamptz` (UTC). IDs are human-readable text so the demo and the commit history stay legible (ASSUMPTION).

### 1.1 `routes`

Why it exists: M1 and M4 need a route as a list of coordinates. It is a separate table so the large geometry never travels in the Realtime stream with every shipment update.

| Column | Type | Constraint | Example |
|---|---|---|---|
| id | text | PK | `RT-07` |
| origin_name | text | NOT NULL | `Dunder Mifflin Scranton Branch` |
| destination_name | text | NOT NULL | `Old Forge` |
| path | jsonb | NOT NULL; array of `[lat, lng]`, at least 2 points, vertex spacing at most 100 m | `[[41.4090,-75.6624],[41.4087,-75.6630], ...]` |

### 1.2 `trucks`

Holds the current position so the map reads one small row per truck.

| Column | Type | Constraint | Example |
|---|---|---|---|
| id | text | PK, format `TRK-NN` | `TRK-07` |
| last_lat | double precision | NOT NULL (seeded at the hub) | `41.4045` |
| last_lng | double precision | NOT NULL | `-75.6700` |
| last_ping_at | timestamptz | NULL until the first ping. Server receive time, not the simulator clock (clock-skew safe) | `2026-12-17T06:21:30Z` |

### 1.3 `shipments`

| Column | Type | Constraint | Example |
|---|---|---|---|
| id | text | PK, format `SHP-NNNN` | `SHP-1007` |
| customer_name | text | NOT NULL | `Cooper Insurance Group` |
| contents | text | NOT NULL | `200 reams A4 white, 20 reams legal` |
| truck_id | text | NOT NULL, FK `trucks.id` (not unique; seed is 1 truck per shipment) | `TRK-07` |
| route_id | text | NOT NULL, FK `routes.id` | `RT-07` |
| status | text | NOT NULL, CHECK in (`SCHEDULED`,`IN_TRANSIT`,`LATE`,`SILENT`,`DELIVERED`), default `SCHEDULED` | `SILENT` |
| promised_at | timestamptz | NOT NULL | `2026-12-17T06:36:00Z` |
| eta_at | timestamptz | NULL until the first ping | `2026-12-17T06:30:40Z` |
| updated_at | timestamptz | NOT NULL, set on every applied ping and every status change; used for last-write-wins merging in the browser | `2026-12-17T06:22:05Z` |

Indexes: none beyond PKs (20 rows). FK indexes are not needed at this size.

### 1.4 `pings` (position history)

Why it exists: idempotency key store and evidence for the incident. It is **not** read by the UI in CP1 (no trail drawing).

| Column | Type | Constraint | Example |
|---|---|---|---|
| ping_id | text | PK; the idempotency key, sender-generated | `TRK-07:000031` |
| truck_id | text | NOT NULL, FK `trucks.id` | `TRK-07` |
| lat | double precision | NOT NULL | `41.4045` |
| lng | double precision | NOT NULL | `-75.6700` |
| speed_kmh | real | NOT NULL, CHECK 0 to 150 | `48.0` |
| recorded_at | timestamptz | NOT NULL; sender clock | `2026-12-17T06:21:29Z` |
| received_at | timestamptz | NOT NULL, default `now()`; server clock | `2026-12-17T06:21:30Z` |

Index: `(truck_id, received_at desc)`.

### 1.5 `status_events`

Why it exists: M3 and M5 need a durable record that a status changed and why (for example the SILENT flag). It also feeds a five-row mini timeline in the detail panel (ASSUMPTION; first cut candidate if time runs short, see section 10).

| Column | Type | Constraint | Example |
|---|---|---|---|
| id | uuid | PK, default `gen_random_uuid()` | `b2c1...` |
| shipment_id | text | NOT NULL, FK `shipments.id` | `SHP-1007` |
| from_status | text | NULL for the first event | `IN_TRANSIT` |
| to_status | text | NOT NULL, same CHECK as `shipments.status` | `SILENT` |
| reason | text | NOT NULL | `no ping for 31s (threshold 30s)` |
| occurred_at | timestamptz | NOT NULL, default `now()` | `2026-12-17T06:22:01Z` |

Index: `(shipment_id, occurred_at desc)`.

### 1.6 Row-level security and Realtime publication

- RLS enabled on all five tables.
- Policy: `anon` may `SELECT` on `shipments` and `trucks` only. Needed so the browser can subscribe with the anon key.
- No `anon` write policies anywhere. All writes go through Next.js route handlers using the service-role key.
- Tables added to the `supabase_realtime` publication: `shipments`, `trucks`. Nothing else.

### 1.7 Shared type definitions

```ts
export const SHIPMENT_STATUSES = [
  "SCHEDULED", "IN_TRANSIT", "LATE", "SILENT", "DELIVERED",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export type LatLng = [number, number]; // [lat, lng]
```

---

## 2. Status model

### 2.1 Statuses

| Status | Meaning |
|---|---|
| SCHEDULED | Loaded, truck has not sent its first ping yet |
| IN_TRANSIT | Moving, pinging, ETA is not later than promised |
| LATE | Pinging, but ETA is later than promised (or the promised time has passed) |
| SILENT | No ping for more than N seconds |
| DELIVERED | Truck reached the end of its route. Terminal |

SILENT and LATE are values of the single `status` column, not separate flags (one column keeps the list, map colouring and Realtime payload simple; ASSUMPTION).

### 2.2 Allowed transitions

| From | To | Trigger |
|---|---|---|
| SCHEDULED | IN_TRANSIT | first ping, ETA within promise |
| SCHEDULED | LATE | first ping, ETA already later than promised |
| IN_TRANSIT | LATE | ping makes ETA later than promised, or the promised time passes |
| LATE | IN_TRANSIT | ping makes ETA no later than promised (and promised time not passed) |
| IN_TRANSIT | SILENT | sweep: no ping for more than N seconds |
| LATE | SILENT | sweep: no ping for more than N seconds |
| SILENT | IN_TRANSIT | recovery ping, ETA within promise |
| SILENT | LATE | recovery ping, ETA later than promised |
| IN_TRANSIT, LATE, SILENT | DELIVERED | arrival ping (rule below) |

Any other transition is rejected by the shared function (never written). `DELIVERED` never changes. `SCHEDULED` never becomes `SILENT` (a truck that has never reported is not "silent", it has not started).

### 2.3 Exact derivation

Config values (names in section 8): `SILENT_AFTER_SECONDS` = N (default 30), `ARRIVAL_RADIUS_M` (default 150), `ETA_MIN_SPEED_KMH` (default 5).

**Route progress (on every ping):** snap the ping to the nearest vertex of `routes.path`; `remaining_m` = distance from the ping to that vertex plus the sum of segment lengths from that vertex to the final vertex (haversine). Vertex spacing of at most 100 m keeps the error small (ASSUMPTION: nearest-vertex snapping is good enough).

**ETA (on every ping):** `eta_at = received_at + remaining_m / max(speed_kmh, ETA_MIN_SPEED_KMH)`. ETA is only recomputed on a ping, so a SILENT shipment keeps its last ETA (stale by definition).

**Arrival:** `remaining_m <= ARRIVAL_RADIUS_M` on a ping, then DELIVERED.

**Status function (single pure function `deriveStatus`, in `lib/status.ts`, used by both ingest and sweep):**

Evaluate in this order and stop at the first match:

1. Current status is DELIVERED, then DELIVERED.
2. Arrival rule true (only evaluated on a ping), then DELIVERED.
3. `trucks.last_ping_at` is NULL, then SCHEDULED.
4. `now - trucks.last_ping_at > N seconds`, then **SILENT**.
5. `eta_at > promised_at` **or** `now > promised_at`, then **LATE**.
6. Otherwise IN_TRANSIT.

So SILENT wins over LATE (a missing truck is the more urgent fact). When a silent truck recovers, step 4 stops matching and step 5 decides.

**LATE, restated:** ETA later than promised date. The extra clause `now > promised_at` is a safety net for the case where the ETA is stale (ASSUMPTION).

### 2.4 Who computes, and how SILENT reaches the browser with no ping

- **Single owner: the server** (Next.js route handlers calling `deriveStatus`). The browser never derives status. It only renders the `status` it receives. Relative labels such as "12 s ago" use the browser clock and carry no status logic.
- **Ping path:** `POST /api/pings` recomputes ETA and status for the truck's shipment and writes the result (this covers IN_TRANSIT, LATE, DELIVERED and recovery).
- **Silence path (no ping arrives, so nothing triggers an event):** a **watchdog** calls `POST /api/sweep` every `SWEEP_INTERVAL_SECONDS` (default 5). The sweep loads every shipment in IN_TRANSIT or LATE, runs `deriveStatus(now)`, and writes the new status plus a `status_events` row where it changed. The `shipments` UPDATE is then delivered by Supabase Realtime like any other change. That UPDATE is the event the browser receives; nothing is pushed from a timer in the browser.
- **Where the watchdog runs:** a local script (`npm run watchdog`) started alongside the simulator. Vercel Hobby cron is too coarse (ASSUMPTION), and a Supabase `pg_cron` job would not read the `SILENT_AFTER_SECONDS` env value. Consequence: if the watchdog is not running, SILENT never appears. This is a named risk (section 10).
- **Detection latency:** at most N + sweep interval, about 35 seconds with defaults, plus Realtime delay.
- **Concurrency guard:** every status write is a conditional update (`WHERE id = ? AND status = <status read>`). If ingest and sweep race, the loser does nothing and the next ping or sweep corrects it. A `status_events` row is inserted only if the conditional update changed a row.

---

## 3. API endpoints

Base path `/api`. JSON only. Common error body:

```ts
export type ApiError = {
  error: { code: string; message: string; details?: unknown };
};
```

Machine endpoints (`POST /api/pings`, `POST /api/sweep`, `POST /api/demo/reset`) require header `x-api-key: <WAYPOINT_API_KEY>` (a shared secret, not user login; ASSUMPTION). Read endpoints are open. Missing or wrong key returns 401 with code `UNAUTHORIZED`.

### 3.1 `GET /api/shipments`, list shipments (M2, initial state for M1)

Request: no body, no params. Returns all rows (about 20, no pagination; ASSUMPTION).

Success `200`:

```json
{
  "shipments": [
    {
      "id": "SHP-1007",
      "customer_name": "Cooper Insurance Group",
      "status": "IN_TRANSIT",
      "promised_at": "2026-12-17T06:36:00Z",
      "eta_at": "2026-12-17T06:30:40Z",
      "updated_at": "2026-12-17T06:21:30Z",
      "truck": {
        "id": "TRK-07",
        "last_lat": 41.4045,
        "last_lng": -75.67,
        "last_ping_at": "2026-12-17T06:21:30Z"
      }
    }
  ]
}
```

Error `500`:

```json
{ "error": { "code": "INTERNAL", "message": "Could not load shipments" } }
```

Status codes: 200, 500.

### 3.2 `GET /api/shipments/{id}`, shipment detail (M4)

Request: path param `id`, for example `/api/shipments/SHP-1007`.

Success `200`:

```json
{
  "shipment": {
    "id": "SHP-1007",
    "status": "SILENT",
    "customer_name": "Cooper Insurance Group",
    "contents": "200 reams A4 white, 20 reams legal",
    "promised_at": "2026-12-17T06:36:00Z",
    "eta_at": "2026-12-17T06:30:40Z",
    "updated_at": "2026-12-17T06:22:01Z",
    "truck": {
      "id": "TRK-07",
      "last_lat": 41.4045,
      "last_lng": -75.67,
      "last_ping_at": "2026-12-17T06:21:30Z"
    },
    "route": {
      "id": "RT-07",
      "origin_name": "Dunder Mifflin Scranton Branch",
      "destination_name": "Old Forge",
      "path": [[41.409, -75.6624], [41.4087, -75.663]]
    },
    "recent_events": [
      {
        "from_status": "IN_TRANSIT",
        "to_status": "SILENT",
        "reason": "no ping for 31s (threshold 30s)",
        "occurred_at": "2026-12-17T06:22:01Z"
      }
    ]
  }
}
```

"ETA versus promised" is displayed by the client as `eta_at - promised_at` (no separate server field). "Last update time" is `truck.last_ping_at`. `recent_events` holds up to 5 rows, newest first.

Error `404`:

```json
{ "error": { "code": "SHIPMENT_NOT_FOUND", "message": "No shipment with id SHP-9999" } }
```

Status codes: 200, 404, 500.

### 3.3 `POST /api/pings`, ingest a truck ping (M1, M3, M5)

The only write path for truck data. The simulator uses this exact endpoint, as a real feed would.

Request:

```json
{
  "ping_id": "TRK-07:000031",
  "truck_id": "TRK-07",
  "lat": 41.4045,
  "lng": -75.67,
  "speed_kmh": 48,
  "recorded_at": "2026-12-17T06:21:29Z"
}
```

Zod schema (definition only):

```ts
import { z } from "zod";

export const PingInput = z
  .object({
    ping_id: z.string().min(3).max(64).regex(/^[A-Za-z0-9:_-]+$/),
    truck_id: z.string().regex(/^TRK-\d{2,3}$/),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    speed_kmh: z.number().min(0).max(150),
    recorded_at: z.string().datetime(), // reject if more than 60 s in the future
  })
  .strict();
export type PingInput = z.infer<typeof PingInput>;
```

Success `200` (new ping):

```json
{
  "accepted": true,
  "duplicate": false,
  "shipment_id": "SHP-1007",
  "status": "IN_TRANSIT",
  "eta_at": "2026-12-17T06:30:40Z"
}
```

Success `200` (same `ping_id` seen before, nothing changes; first write wins; ASSUMPTION):

```json
{ "accepted": true, "duplicate": true, "shipment_id": "SHP-1007", "status": "IN_TRANSIT", "eta_at": "2026-12-17T06:30:40Z" }
```

If the truck's shipment is already DELIVERED, the ping is accepted, the truck position updates, status stays DELIVERED. If the truck has no shipment, `shipment_id`, `status` and `eta_at` are `null`.

Error `400` (validation):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid ping",
    "details": [{ "path": ["lat"], "message": "Number must be less than or equal to 90" }]
  }
}
```

Error `404`:

```json
{ "error": { "code": "TRUCK_NOT_FOUND", "message": "Unknown truck TRK-99" } }
```

Status codes: 200, 400, 401, 404, 500.

**Idempotency and retry safety (processing order):**

1. Validate with Zod, then check the key.
2. If `ping_id` exists in `pings`, return the duplicate response (no writes).
3. Compute `remaining_m`, `eta_at`, `deriveStatus`.
4. Update `trucks` (position, `last_ping_at = now()`).
5. Conditional update of `shipments` (`status`, `eta_at`, `updated_at`), and insert a `status_events` row only if the status changed.
6. **Last:** insert into `pings`.

Because the `pings` insert is last and steps 4 to 5 are repeatable, a request that fails midway can be retried safely and will be fully applied (no lost updates). Pings are applied in arrival order; the simulator sends sequentially per truck (ASSUMPTION: no out-of-order handling in CP1).

### 3.4 `POST /api/sweep`, silence and lateness check (M5)

Internal, called by the watchdog. Request body: none.

Success `200`:

```json
{
  "checked": 17,
  "changed": [{ "shipment_id": "SHP-1007", "from": "IN_TRANSIT", "to": "SILENT" }]
}
```

Error `401`:

```json
{ "error": { "code": "UNAUTHORIZED", "message": "Missing or invalid x-api-key" } }
```

Status codes: 200, 401, 500.

### 3.5 `POST /api/demo/reset`, reset demo (M6)

Restores the seed state in place (see section 9). Rows keep their IDs so connected browsers receive normal UPDATE events and need no reload (ASSUMPTION). Request body: none.

Effect: delete all `pings` and `status_events`; reset every `trucks` row to the hub position with `last_ping_at = NULL`; reset every `shipments` row to `SCHEDULED`, `eta_at = NULL`, `promised_at = now() + offset` from the scenario file, `updated_at = now()`. Upserts missing rows.

Success `200`:

```json
{ "reset": true, "shipments": 20, "trucks": 20, "routes": 20, "reset_at": "2026-12-17T06:00:00Z" }
```

Error `401` as above. Error `500`:

```json
{ "error": { "code": "RESET_FAILED", "message": "Seed upsert failed", "details": "..." } }
```

Status codes: 200, 401, 500.

The command `npm run demo:reset` is a thin wrapper that calls this endpoint. `npm run demo` runs reset, then simulator and watchdog together.

### 3.6 `GET /api/health`

Success `200`:

```json
{ "status": "ok", "db": "ok", "server_time": "2026-12-17T06:00:00Z" }
```

Error `503` (database unreachable):

```json
{ "status": "degraded", "db": "error", "server_time": "2026-12-17T06:00:00Z" }
```

Status codes: 200, 503. No auth.

---

## 4. Realtime

**Channel:** one browser channel, `waypoint-live`, using Supabase Realtime `postgres_changes`.

| Subscription | Table | Events | Used for |
|---|---|---|---|
| 1 | `public.shipments` | UPDATE | status, `eta_at`, `updated_at` in list, detail and marker colour |
| 2 | `public.trucks` | UPDATE | marker position and `last_ping_at` |

Not subscribed: `pings`, `routes`, `status_events` (read through the API when a detail panel opens or when the selected shipment's status changes).

INSERT or DELETE on either table (should not happen because reset updates in place) makes the client refetch `GET /api/shipments`.

**Event payload shape** (the part the client relies on; Supabase wraps the row):

```ts
export type TruckRow = {
  id: string;
  last_lat: number;
  last_lng: number;
  last_ping_at: string | null;
};

export type ShipmentRow = {
  id: string;
  customer_name: string;
  contents: string;
  truck_id: string;
  route_id: string;
  status: ShipmentStatus;
  promised_at: string;
  eta_at: string | null;
  updated_at: string;
};

export type LiveEvent<Row> = {
  schema: "public";
  table: "shipments" | "trucks";
  eventType: "UPDATE";
  commit_timestamp: string;
  new: Row;
  old: { id: string }; // default replica identity: only the primary key
};
```

**Merge rule in the browser (ASSUMPTION):** the client subscribes first, then fetches the list, then applies buffered events. A shipment event replaces local state only if `new.updated_at >= local.updated_at`. A truck event replaces position only if `new.last_ping_at >= local.last_ping_at`.

**Reconnect:** on `CLOSED` or `CHANNEL_ERROR`, show the disconnected state, retry with backoff, and on resubscribe refetch the list (and the open detail).

**Expected delay (target, to be measured):** commit to browser p50 under 500 ms and p95 under 1.5 s. End-to-end from simulator tick to marker movement under 2 s.

**Load:** 20 trucks at a 3 s tick is about 7 pings/s, which produces about 13 Realtime messages/s (one `trucks` and one `shipments` update per ping). This is within the Supabase free-tier limits (ASSUMPTION; verify in the spike, see section 10).

---

## 5. Simulator spec

**Where it runs:** a local Node script on a team laptop (`npm run sim`), **not** a serverless function (ASSUMPTION: serverless cannot hold a loop for the demo duration). It can target either `http://localhost:3000` or the deployed URL through `WAYPOINT_API_URL`.

**Write rule:** it writes **only** by `POST /api/pings` with the `x-api-key` header, exactly as a real feed would. It never touches Supabase directly and never calls `/api/sweep` (that is the watchdog's job).

**Inputs:**

| Input | Source | Default |
|---|---|---|
| Scenario file | `seed/scenario.json` (committed): routes, trucks, per-truck speed, departure delay, scripted events | n/a |
| `WAYPOINT_API_URL` | env | `http://localhost:3000` |
| `WAYPOINT_API_KEY` | env | none |
| `SIM_TICK_SECONDS` | env | `3` |
| `INCIDENT_RECOVER_AFTER_S` | env, optional | unset (no recovery) |

**Routes:** each route is a list of `[lat, lng]` points from the hub to the destination. Authored once (traced on geojson.io or generated once from OSRM, then saved as static JSON; ASSUMPTION) and committed. The same file feeds the seed (`routes.path`) and the simulator, so there is one source of truth. Vertices are densified to at most 100 m apart.

**Movement:** simulated time zero (T0) is when the simulator starts, right after reset. Each tick, for each truck whose `depart_after_s` has passed: advance `speed_kmh x tick` metres along the polyline (interpolating between vertices), then send a ping with `ping_id = "<truck_id>:<seq zero-padded to 6>"` (`seq` starts at 0 each run), `recorded_at = now`, and the current effective speed. On the final vertex it sends one last ping at the destination (which triggers DELIVERED) and stops. Trucks are pinged one after another within a tick, not in one burst (ASSUMPTION). No GPS noise in CP1.

**Scripted events (all in the scenario file):**

| Truck | Shipment | Time from T0 | Event |
|---|---|---|---|
| TRK-07 | SHP-1007 | T0 + 90 s | **Stops reporting.** The truck keeps "driving" internally but sends no pings. |
| TRK-07 | SHP-1007 | never (default) | **Does not recover**, so it stays SILENT through the demo. If `INCIDENT_RECOVER_AFTER_S` is set (for example `120`), reporting resumes that many seconds after the silence starts, from its true current position (the marker jumps ahead), proving SILENT to IN_TRANSIT or LATE. |
| TRK-12 | SHP-1012 | T0 + 60 s | Speed factor drops to 0.4 ("traffic") and stays there, so the ETA slips past the promise and the shipment becomes **LATE** within a few seconds. |

**Expected timeline with defaults (N = 30 s, tick 3 s, sweep 5 s):** last TRK-07 ping at about T0 + 90 s; SILENT written at the first sweep after about T0 + 121 s, so about T0 + 121 to 126 s; visible in the browser within about a second after that. LATE for SHP-1012 appears at the first ping after T0 + 60 s.

**Reset interaction:** `npm run demo` runs reset then starts simulator and watchdog, so promised times (anchored at reset time) line up with simulated time zero. If the simulator is started more than about 60 s after a reset, run `npm run demo:reset` again (otherwise promised-time margins are eaten; ASSUMPTION).

---

## 6. Page and component tree

One route, `app/page.tsx`. Layout (unstyled, structural only): map region on the left at about 60% width and full height; list and detail stacked in the right 40% (ASSUMPTION: list on top, detail below).

```text
app/page.tsx
└── ControlTower            (client component; owns state, no props)
    ├── MapRegion           (about 60% of screen)
    ├── ShipmentList
    └── ShipmentDetailPanel
```

Hooks (not components):

```ts
// Initial fetch + Realtime merge. Source of truth for items and connection state.
useLiveShipments(): {
  items: ShipmentListItem[];
  loadState: LoadState;
  connection: ConnectionState;
  retry: () => void;
};

// Fetches detail on selection; overlays live fields from the matching list item.
useShipmentDetail(id: string | null, live: ShipmentListItem | undefined): {
  detail: ShipmentDetail | null;
  loadState: DetailLoadState;
  retry: () => void;
};
```

Type definitions and props:

```ts
export type LoadState = "loading" | "ready" | "error";
export type DetailLoadState = "idle" | "loading" | "ready" | "error" | "not_found";
export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";

export type TruckSummary = {
  id: string;
  last_lat: number;
  last_lng: number;
  last_ping_at: string | null;
};

export type ShipmentListItem = {
  id: string;
  customer_name: string;
  status: ShipmentStatus;
  promised_at: string;
  eta_at: string | null;
  updated_at: string;
  truck: TruckSummary;
};

export type ShipmentDetail = {
  id: string;
  status: ShipmentStatus;
  customer_name: string;
  contents: string;
  promised_at: string;
  eta_at: string | null;
  updated_at: string;
  truck: TruckSummary;
  route: {
    id: string;
    origin_name: string;
    destination_name: string;
    path: LatLng[];
  };
  recent_events: {
    from_status: ShipmentStatus | null;
    to_status: ShipmentStatus;
    reason: string;
    occurred_at: string;
  }[];
};

// Map-library-agnostic: the spike's library is hidden inside MapRegion.
export type TruckMarker = {
  shipmentId: string;
  truckId: string;
  lat: number;
  lng: number;
  status: ShipmentStatus;
  lastPingAt: string | null;
};

export type MapRegionProps = {
  markers: TruckMarker[];
  selectedShipmentId: string | null;
  selectedRoute: LatLng[] | null; // from detail; null if none selected or not loaded
  loadState: LoadState;
  connection: ConnectionState;
  onSelectShipment: (shipmentId: string) => void;
};

export type ShipmentListProps = {
  items: ShipmentListItem[];
  selectedId: string | null;
  loadState: LoadState;
  connection: ConnectionState;
  onSelect: (shipmentId: string) => void;
  onRetry: () => void;
};

export type ShipmentDetailPanelProps = {
  shipmentId: string | null;
  detail: ShipmentDetail | null;
  loadState: DetailLoadState;
  connection: ConnectionState;
  onRetry: () => void;
};
```

Behaviour notes:

- Selecting a list row or a marker sets `selectedId` in `ControlTower`; both stay in sync.
- Markers must be visibly distinguishable per status (any visible difference, for example a text label or colour variant). Visual styling beyond that is out of scope.
- `ShipmentDetailPanel` shows: contents, customer, truck id, route (origin to destination), promised time, ETA, ETA minus promised (client-computed, signed), last update (`truck.last_ping_at`), status, and up to 5 recent events.
- Sorting of the list: by `id` ascending (ASSUMPTION; no sort controls).

---

## 7. Loading, empty, error and disconnected states

| Region | Loading | Empty | Error | Disconnected |
|---|---|---|---|---|
| Map | Placeholder box with text "Loading map..." until the map library is ready and the first list has loaded | Map renders with no markers and the text "No trucks to show. Run `npm run demo:reset`." | Text "Could not load shipments." with Retry (list fetch failed); if the map library fails to load, text "Map unavailable" and the list still works | Markers stay at last known positions; banner "Live updates lost. Reconnecting..." and markers are marked stale. Cleared on `live` |
| List | Text "Loading shipments..." | Text "No shipments. Run `npm run demo:reset`." | Text "Could not load shipments." with Retry | Rows stay; banner "Live updates lost. Reconnecting..."; Retry refetches when back online |
| Detail | `idle`: text "Select a shipment." While loading: "Loading shipment..." | Not applicable (an unselected panel is the `idle` state) | `error`: "Could not load details." with Retry. `not_found`: "Shipment not found." | Detail stays visible with the banner "Live updates lost. Reconnecting..."; the "last update" value is shown as of the last event received |

Rules: no state may render a blank region. A single `ConnectionState` from `useLiveShipments` drives all three disconnected rows. When `connection` returns to `live`, the hook refetches the list and the open detail.

---

## 8. Environment variables (names only)

| Name | Used in | Side |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser Supabase client (Realtime), server clients | browser + server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser Supabase client (Realtime subscribe, read-only via RLS) | browser |
| `SUPABASE_SERVICE_ROLE_KEY` | route handlers (`/api/*`) for all writes and reads | server only, never `NEXT_PUBLIC_` |
| `WAYPOINT_API_KEY` | route handlers (checks `x-api-key`); simulator, watchdog and reset script (sends it) | server + local scripts |
| `WAYPOINT_API_URL` | simulator, watchdog, `demo:reset` script | local scripts |
| `SILENT_AFTER_SECONDS` | `lib/status.ts` config (N; default 30) | server |
| `ARRIVAL_RADIUS_M` | ingest handler (default 150) | server |
| `ETA_MIN_SPEED_KMH` | ETA calculation (default 5) | server |
| `SWEEP_INTERVAL_SECONDS` | watchdog loop (default 5) | local scripts |
| `SIM_TICK_SECONDS` | simulator (default 3) | local scripts |
| `INCIDENT_RECOVER_AFTER_S` | simulator, optional (unset means never recovers) | local scripts |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | `MapRegion`, **only if** the spike chooses Google Maps | browser |
| `NEXT_PUBLIC_MAP_TILE_URL` | `MapRegion`, **only if** the spike chooses an open library with free tiles (ASSUMPTION) | browser |

Config is parsed and validated once with Zod at server start (`lib/config.ts`) and the app fails fast on missing values. A committed `.env.example` lists names only. Real values are never committed.

---

## 9. Seed data plan

**Anchor (ASSUMPTION):** the hub is "Dunder Mifflin Scranton Branch" at about 41.4090, -75.6624 (Scranton, PA, matching the scenario). All 20 routes start at the hub and end in nearby towns, 2.5 to 14 km long, so trips take 5 to 14 minutes in real time at realistic speeds (no time compression). Customer names, contents and routes are fictional and invented for the demo. Coordinates are authored once (section 5) and committed in `seed/scenario.json`.

`promised` is minutes after reset time. Trucks are `TRK-NN` and routes `RT-NN`, where NN matches the shipment number minus 1000.

| Shipment | Customer | Contents | Destination | Route km | Speed km/h | Depart after (s) | Promised (min) | Note |
|---|---|---|---|---|---|---|---|---|
| SHP-1001 | Vance Refrigeration | 40 reams A4 white | Dunmore | 5.5 | 40 | 0 | 12 | |
| SHP-1002 | Lackawanna Legal Group | 25 cartons letter 20lb | Green Ridge | 3.5 | 30 | 0 | 10 | |
| SHP-1003 | Scranton Business Park | 60 reams recycled | Taylor | 7.0 | 45 | 0 | 13 | |
| SHP-1004 | Prince Family Paper | 30 boxes cardstock | Moosic | 8.0 | 48 | 0 | 14 | |
| SHP-1005 | Harper Print Co. | 12 rolls newsprint | Olyphant | 9.0 | 50 | 0 | 15 | |
| SHP-1006 | Throop Community School | 80 reams copier paper | Throop | 7.5 | 45 | 0 | 14 | |
| **SHP-1007** | **Cooper Insurance Group** | **200 reams A4 white, 20 reams legal** | **Old Forge** | **9.0** | **48** | **0** | **16** | **EDGE CASE 1: goes silent at T0+90 s (the "missing paper")** |
| SHP-1008 | Dickson City Library | 20 reams copier paper | Dickson City | 6.0 | 40 | 0 | 13 | |
| SHP-1009 | Summit Accounting | 35 reams A4 white | Clarks Summit | 10.0 | 55 | 0 | 15 | |
| SHP-1010 | Penn Ave Print Shop | 15 cartons glossy | South Scranton | 3.0 | 30 | 0 | 9 | |
| SHP-1011 | Blakely Borough Office | 45 reams copier paper | Blakely | 8.0 | 45 | 0 | 15 | |
| **SHP-1012** | **Jessup Auto Parts** | **30 reams copier paper** | **Jessup** | **9.0** | **45** | **0** | **16** | **EDGE CASE 2: slows to 0.4x at T0+60 s, becomes LATE** |
| SHP-1013 | Archbald Logistics | 90 reams copier paper | Archbald | 11.0 | 55 | 0 | 15 | |
| SHP-1014 | Peckville Dental | 18 reams letter | Peckville | 7.0 | 42 | 0 | 14 | |
| SHP-1015 | Mayfield Realty | 22 boxes envelopes | Mayfield | 12.0 | 60 | 0 | 17 | |
| SHP-1016 | West Side Bakery | 10 cartons butcher paper | West Side | 2.5 | 30 | 0 | 8 | |
| SHP-1017 | Minooka Insurance | 28 reams letter | Minooka | 4.0 | 30 | 0 | 11 | |
| SHP-1018 | Providence Pharmacy | 16 reams letter | Providence | 3.0 | 30 | 120 | 11 | Starts SCHEDULED |
| SHP-1019 | Hyde Park Tutoring | 24 reams copier paper | Hyde Park | 3.5 | 35 | 180 | 12 | Starts SCHEDULED |
| SHP-1020 | Dalton Township Office | 70 reams copier paper | Dalton | 14.0 | 60 | 240 | 21 | Starts SCHEDULED |

**Planned outcomes at T0 + about 5 minutes:** about 16 IN_TRANSIT or already DELIVERED, 1 LATE (SHP-1012), 1 SILENT (SHP-1007), 3 SCHEDULED until their departures. Durations were estimated from the table by hand (distance divided by speed); verify when the routes are authored and adjust `promised` offsets so that no shipment other than SHP-1012 is LATE.

**Timing check for SHP-1012 (LATE):** route 9.0 km at 45 km/h is about 12 minutes nominal. At T0 + 60 s about 8.25 km remain; at 18 km/h that is about 27.5 more minutes, so the ETA is about T0 + 28.5 min against a promise of T0 + 16 min. Late at the first ping after the slowdown.

**Seed mechanics:** reset upserts 20 `routes`, 20 `trucks` (at the hub, `last_ping_at = NULL`), 20 `shipments` (status `SCHEDULED`, `eta_at = NULL`, `promised_at = reset time + Promised`). It clears `pings` and `status_events`. The seed script reads the same `seed/scenario.json` as the simulator.

---

## 10. Risks and open questions

### Risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | Map library not chosen yet (Google Maps vs open library with free tiles) | Blocks `MapRegion` only | `MapRegionProps` is library-agnostic; spike must decide within the first hour. Check Google's billing and key requirements; open library needs no key but tile usage rules apply |
| R2 | Watchdog not running, so SILENT never appears | The M5 incident fails in the demo | `npm run demo` starts it with the simulator; `/api/sweep` can also be hit by hand; add a pre-demo checklist item |
| R3 | Supabase free-tier Realtime limits and project pausing | Live updates drop or the DB is unreachable | Measure message rate in the spike; keep the tick at 3 s or slower; unpause and run `/api/health` before each checkpoint |
| R4 | `postgres_changes` needs RLS and publication set correctly | Browser connects but receives nothing | Section 1.6 is part of the migration; test with a manual UPDATE |
| R5 | Nearest-vertex snapping gives jumpy ETA near sharp turns | Odd ETA or status flicker | Dense vertices (at most 100 m); ETA uses the reported speed; if still jumpy, smooth with the last 3 pings (ASSUMPTION) |
| R6 | Simulator runs on one laptop; wifi or sleep stops the demo | Trucks freeze and turn SILENT for real | Disable sleep, run `demo:reset` + `demo` just before judging, keep a wired or hotspot fallback |
| R7 | Route files authored by hand are slow to make | Time sink on Day 1 | Generate once from OSRM or trace on geojson.io; allow fewer unique destinations by reusing routes if needed (schema allows shared `route_id`) |
| R8 | Reset during a live demo leaves the simulator running with old sequence numbers | Duplicates ignored, trucks look stuck | Reset is always followed by a simulator restart (`npm run demo`); document it |
| R9 | Clock differences between the simulator laptop and the server | Wrong silence or ETA | Silence and ETA use server `received_at`; `recorded_at` is stored but not used for logic |
| R10 | Shared `x-api-key` could leak in a public repo | Anyone can write pings | Env only, `.env.example` has names only, rotate before the public demo |
| R11 | Time budget: Checkpoint 1 is scoped for Day 1 and "no work outside the schedule" | Overrun | `status_events` timeline and `pings` table are the first cuts (see approval list); neither affects the M1 to M6 flow |

### Open questions

1. Map provider (R1): decided by the spike. Owner: Ivan.
2. Is a manual "recover" trigger wanted during the demo, or is the default of no recovery enough? (Contract default: no recovery; env flag available.)
3. Is `N = 30 s` right for the demo, or should it be shorter (for example 20 s) so the silence shows sooner in a short pitch?
4. Is the detail panel's five-row event timeline wanted? (Marked ASSUMPTION; cheap to drop.)
5. Is a deployed demo required at Checkpoint 2, or is local acceptable? (Contract works for both; the simulator is always local.)
6. Do the organisers allow committing the seed and scenario data and prepared routes during the event? (Routes are authored inside the event window.)

---

## Approval checklist (tick before building)

- [ ] **Scope:** the scope map (section 0) matches the six MUST items, and nothing outside them was added.
- [ ] **Schema:** five tables (`routes`, `trucks`, `shipments`, `pings`, `status_events`) with the columns in section 1 are approved; `pings` and `status_events` are confirmed as kept (or cut).
- [ ] **RLS and Realtime:** anon read on `shipments` and `trucks` only; publication limited to those two tables.
- [ ] **Statuses:** five statuses, transitions table and derivation order (section 2) are approved, including "SILENT beats LATE".
- [ ] **Silence detection:** server-owned `deriveStatus`, watchdog calling `/api/sweep` every 5 s, N = 30 s as `SILENT_AFTER_SECONDS`.
- [ ] **API:** six endpoints (list, detail, pings, sweep, reset, health), error format and status codes are approved; ingest idempotency by `ping_id` and the processing order are approved.
- [ ] **Realtime:** one channel, two subscriptions, merge rule and reconnect behaviour are approved; the delay targets (p50 under 500 ms, p95 under 1.5 s) will be measured.
- [ ] **Simulator:** local script, writes only through `POST /api/pings`, 3 s tick, TRK-07 silent at T0+90 s with no recovery by default, TRK-12 slows at T0+60 s.
- [ ] **UI structure:** one page, three regions (map about 60%), props and types in section 6 are approved; Ivan can build against them with mock data.
- [ ] **States:** the section 7 table is approved (no blank regions in any state).
- [ ] **Env:** variable names in section 8 are approved; `.env.example` committed; service-role key never in the browser.
- [ ] **Seed:** 20 shipments, 3 starting SCHEDULED, edge cases SHP-1007 (silent) and SHP-1012 (late), `npm run demo:reset` and `npm run demo` exist.
- [ ] **Assumptions:** every item marked ASSUMPTION has been read and accepted or struck.
- [ ] **Open items assigned:** map spike owner and deadline set; questions 2 to 6 answered or parked.
- [ ] **Git:** this file is committed as `docs/CONTRACT.md` before any code, so the commit history shows contract first.

---

## 11. Checkpoint 2: Inventory

One warehouse only (no `warehouse_id` column). Extends CP1 with structured SKU tracking and shortage/reorder calculation.

### 11.1 `inventory` table

| Column | Type | Constraint | Example |
|---|---|---|---|
| sku | text | PK | `SKU-A4-WHITE` |
| name | text | NOT NULL | `A4 White Paper (ream)` |
| on_hand | integer | NOT NULL, CHECK `>= 0` | `120` |
| daily_demand | double precision | NOT NULL, CHECK `>= 0` | `50` |
| lead_time_days | integer | NOT NULL, CHECK `>= 0` | `4` |
| safety_stock | integer | NOT NULL, CHECK `>= 0` | `100` |

RLS: enabled on `inventory`. Server-only reads and writes through Next.js route handlers using the service-role key (no `anon` policies, not added to `supabase_realtime`).

### 11.2 `shipments` extension (cargo)

CP1 `shipments` only has free-text `contents`. Add structured cargo fields to `shipments` (keeping `contents` unchanged):

| Column | Type | Constraint | Example |
|---|---|---|---|
| sku | text | NULL, FK `inventory.sku` | `SKU-A4-WHITE` |
| quantity | integer | NULL, CHECK `> 0` | `200` |

Both `sku` and `quantity` are nullable for backward compatibility with CP1 rows without a mapped SKU (ASSUMPTION).

### 11.3 Formulas

For each `inventory` row, aggregate matching `shipments` rows (`shipments.sku = inventory.sku` and `shipments.quantity IS NOT NULL`):

- `incoming`: sum of `shipments.quantity` for undelivered shipments that are not `SILENT` or `LATE` (i.e. `status` in `SCHEDULED`, `IN_TRANSIT`).
- `at_risk_quantity`: sum of `shipments.quantity` for undelivered shipments in `SILENT` or `LATE`.
- `days_of_cover`:
  - If `daily_demand > 0`: `(on_hand + incoming) / daily_demand`
  - If `daily_demand = 0`: `null` (JSON-safe representation of infinite cover; ASSUMPTION)
- `shortage`:
  - If `daily_demand = 0`: `false` (no shortage)
  - Otherwise: `days_of_cover < lead_time_days`
- `reorder_qty`: `max(0, ceil(daily_demand * (lead_time_days + 7) + safety_stock - on_hand - incoming))`

### 11.4 `GET /api/inventory`

Request: no body, no params. No auth (matches CP1 read endpoints).

Success `200`:

```json
{
  "items": [
    {
      "sku": "SKU-A4-WHITE",
      "name": "A4 White Paper (ream)",
      "on_hand": 120,
      "daily_demand": 50,
      "lead_time_days": 4,
      "safety_stock": 100,
      "incoming": 40,
      "at_risk_quantity": 200,
      "days_of_cover": 3.2,
      "shortage": true,
      "reorder_qty": 490
    }
  ]
}
```

Error `500`:

```json
{ "error": { "code": "INTERNAL", "message": "Could not load inventory" } }
```

Status codes: 200, 500.
