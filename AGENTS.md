# AGENTS.md - rules for every AI agent in this repository

## Project
Waypoint: a live control tower that shows every paper shipment moving on a map, flags the ones that go silent or run late, and shows the details in one click. Read docs/CONTRACT.md and PROJECT_STATUS.md before any task. The repo is the team's shared memory; you cannot see other agents' conversations.

## Stack (do not add or replace without approval)
Next.js (App Router) + TypeScript strict, Supabase (Postgres + Realtime), Zod. A map library chosen in docs/SPIKE_MAP.md. No CSS framework: default HTML and minimal CSS only. Everything must run on free tiers.

## Commands
npm run dev | npm run lint | npm run typecheck | npm test | npm run seed | npm run reset-demo | npm run simulate | npm run smoke

## Ownership (edit ONLY files in your task's owner area)
Frontend (Member B): src/app (pages), src/components | Backend (Member C): src/app/api, src/lib/db, scripts/simulator, supabase/ | Integration (Member A): tests/, scripts/smoke*, docs/, deploy config, PROJECT_STATUS.md
SHARED (ask first): src/types, docs/CONTRACT.md, package.json, .env*
If a change is needed outside your paths, report NEEDS-OWNER with the exact proposed change.
This includes new or changed tests and PROJECT_STATUS.md lines when your task is not in the Integration area. If a path has no listed owner, ask before editing it.

## Authority
CONTRACT.md > this file > PROJECT_STATUS.md > existing code. Report conflicts; never resolve them silently. If code and docs disagree, trust the code and tell me.
"Trust the code" means treat it as the evidence of current behavior. The order above still decides what the behavior should be. Do not change either side to resolve a mismatch without approval.
Anything not specified is MISSING: ask, do not invent endpoints, fields, env vars, packages or components.

## Phases
Phase 0: read-only orientation. Phase 1: plan (files, steps, tests, risks) and wait for "GO". Phase 2: implement the approved plan only.
Before any change, check git branch --show-current and git status. If the tree has changes that aren't yours, tell me first.

## Scope
- One task at a time. Smallest diff that fully solves it. Reuse existing components and patterns.
- No whole-file rewrites, unrelated refactors, renames or reformatting. Spotted something out of scope? List it under "Noticed"; don't fix it.
- Nothing beautiful: no styling work, animations, themes or design systems unless a task asks for it.

## Ask first (stop and wait for approval)
New or upgraded dependencies; changes to the contract, schema, env, config or auth; deleting files or features; destructive commands (reset --hard, clean -f, force push, dropping data); commit, push, merge, deploy. When asking: what, why, the alternative, the risk, in a few lines.

## Honesty
- Never say something works unless you ran a check this session and saw it pass. Quote the command and the real output.
- If you can't run a check, say so and why. Never infer success.
- Never invent API responses, fields, metrics or test output.
- No swallowed errors, empty catch blocks, fake success responses or hardcoded results presented as real.
- Simulated and seed data is labelled MOCK in code and visibly marked in the UI. A fallback must be visibly labelled as a fallback.
- Separate VERIFIED facts from ASSUMED ones in every report.

## Quality bars
1. Validate every external input (the ping ingest payload above all) with Zod schemas.
2. The page has loading, empty, error and disconnected states. No white screens.
3. No secrets in code, logs or commits. Do not touch .env files or other people's branches.
4. Keep the main demo path (map, live updates, detail panel) working at all times.
5. Commit in small logical steps with prefixes feat(scope), fix(scope), docs, test, chore: the commit history is shown to judges. Propose each commit message and wait for approval before committing.

## Debugging
Reproduce first. Find the root cause from evidence (logs, stack trace, real data) before editing. One hypothesis at a time. If two fix attempts fail, stop and report what you learned and ruled out.

## Stop and report instead of continuing when
A requirement is ambiguous in a way that affects correctness, a contract or credential is missing, the fix needs an "Ask first" action, or the same check has failed twice.

## Efficiency (free quota is limited)
Targeted search and line-range reads, not whole files. Don't re-read unchanged files, print whole files or offer alternative implementations. Keep prose short.

## Definition of done
Acceptance criteria met -> lint, typecheck and relevant tests pass with real output -> feature exercised in the running app -> git diff reviewed, no unrelated changes -> PROJECT_STATUS.md updated.

## Report format (exactly this, keep it short)
**Done:** one line.
**Changed:** files, one-line purpose each.
**Verified:** command -> actual result.
**Not verified / assumptions:**
**Noticed (out of scope):**
**Verify in 3 steps:**
**Next:** the single recommended next step.
