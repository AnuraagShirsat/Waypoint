# PROJECT_STATUS.md

## Done
- `docs/PROBLEM.md`, `docs/CONTRACT.md`, and root `AGENTS.md` added.
- Repository skeleton (`src/app`, `src/app/api`, `src/components`, `src/lib/db`, `src/types`, `scripts/simulator`, `tests/`) and Next.js (App Router, TypeScript strict) scaffolded.
- Shared types and Zod schemas in `src/types/index.ts` matching `docs/CONTRACT.md`.
- `.env.example` created with variable names from `docs/CONTRACT.md` Section 8; `.env.local` git-ignored.
- CP2 inventory prediction contract tests added in `tests/inventory-prediction.test.ts` (skipped / NOT VERIFIED until backend prediction function merges) and `npm test` wired to `node --test tests/*.test.ts`.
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
