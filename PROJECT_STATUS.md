# PROJECT_STATUS.md

## Done
- `docs/PROBLEM.md`, `docs/CONTRACT.md`, and root `AGENTS.md` added.
- Repository skeleton (`src/app`, `src/app/api`, `src/components`, `src/lib/db`, `src/types`, `scripts/simulator`, `tests/`) and Next.js (App Router, TypeScript strict) scaffolded.
- Shared types and Zod schemas in `src/types/index.ts` matching `docs/CONTRACT.md`.
- `.env.example` created with variable names from `docs/CONTRACT.md` Section 8; `.env.local` git-ignored.
- CP2 inventory prediction contract tests added in `tests/inventory-prediction.test.ts`, wired to `computeInventoryItem` from `src/lib/db/inventory-core.mjs`, and all 4 contract tests passing (verified via `node --test tests/inventory-prediction.test.ts`).
- `InventoryPanel` switched to `GET /api/inventory` with `?mock=1` fallback (`MOCK` badge only in `?mock=1` mode), `sortInventoryItems` / `formatDaysOfCover` helpers in `src/components/shipmentFormatting.ts`, and unit tests in `tests/p4-inventory-panel.test.mjs` (3/3 passing).
- CP2 integration branch `cp2-integration` created from `origin/main` (which includes P1/P5, P2, and P4 `InventoryPanel`) with `origin/Anuraag-Backend&Simulator` (P3 `GET /api/inventory` and `src/lib/db/inventory*`) merged cleanly.
- Task B3 (Frontend on `MOCK` data): `ControlTower`, `MapRegion` (Leaflet + OpenStreetMap tiles, no API key), `ShipmentList`, `ShipmentDetailPanel`, `mockShipments`, `shipmentFormatting`, and `tests/b3-mock-frontend.test.mjs` implemented and verified.
- Task C3 (Backend): `supabase/migrations/001_init.sql`, `src/lib/db/*` (PostgREST client, env validation, 20-shipment `MOCK` seed data, `resetDemoData`), `scripts/seed.mjs`, `scripts/reset-demo.mjs`, and `src/lib/db/seed.test.mjs`.
- Task C4 (Backend): `scripts/simulator/engine.mjs`, `scripts/simulator/index.mjs`, and `scripts/simulator/simulator.test.mjs` (`npm run simulate` wired in `package.json`).
- Task C6 (Backend): `src/lib/db/status-core.mjs`, `src/lib/db/status.ts`, `src/lib/db/api.ts` transition guard (`ALLOWED_TRANSITIONS` / `isAllowedTransition`), and `src/lib/db/status.test.mjs`.

## In progress
- Backend schema, API routes, and simulator (Owner: Anuraag).
- Wiring frontend hooks (`useLiveShipments`, `useShipmentDetail`) to `/api/*` and Supabase Realtime once backend endpoints exist (Owner: Ivan).

## Blocked
- None for initial parallel start.

## Bug list (ranked by demo impact)
1. **Script name mismatch between `AGENTS.md` and `docs/CONTRACT.md`:** `package.json` implements `seed`, `reset-demo`, `simulate`, `smoke` per `AGENTS.md` and Task A2; `docs/CONTRACT.md` references `demo:reset`, `demo`, `sim`, `watchdog`. Align before Checkpoint 1 demo.
2. **Duplicate `"test"` script in `package.json`:** line 11 (`"test": "node --test tests/*.test.ts"`) is shadowed by line 12 (`"test": "node --test src/lib/db/seed.test.mjs scripts/simulator/simulator.test.mjs"`), so `npm test` skips `tests/*.test.ts` and `src/lib/db/inventory.test.mjs`.
