# PROJECT_STATUS.md

## Done
- `docs/PROBLEM.md`, `docs/CONTRACT.md`, and root `AGENTS.md` added.
- Repository skeleton (`src/app`, `src/app/api`, `src/components`, `src/lib/db`, `src/types`, `scripts/simulator`, `tests/`) and Next.js (App Router, TypeScript strict) scaffolded.
- Shared types and Zod schemas in `src/types/index.ts` matching `docs/CONTRACT.md`.
- `.env.example` created with variable names from `docs/CONTRACT.md` Section 8; `.env.local` git-ignored.
- CP2 inventory prediction contract tests added in `tests/inventory-prediction.test.ts` (skipped / NOT VERIFIED until backend prediction function merges) and `npm test` wired to `node --test tests/*.test.ts`.

## In progress
- Map library spike (`docs/SPIKE_MAP.md`, Owner: Ivan) to select map provider for `MapRegion`.
- Backend schema, API routes, and simulator (Owner: Anuraag).
- Frontend ControlTower, MapRegion, ShipmentList, and ShipmentDetailPanel (Owner: Ivan).

## Blocked
- None for initial parallel start. (`MapRegion` implementation depends on `docs/SPIKE_MAP.md`.)

## Bug list (ranked by demo impact)
1. **Script name mismatch between `AGENTS.md` and `docs/CONTRACT.md`:** `package.json` implements `seed`, `reset-demo`, `simulate`, `smoke` per `AGENTS.md` and Task A2; `docs/CONTRACT.md` references `demo:reset`, `demo`, `sim`, `watchdog`. Align before Checkpoint 1 demo.
