# SSNG engineering status: 2026-12-14 / stage 3

This remains an engineering development branch. The public START route and production startup are blocked. No visual rendering, original-map substitute, deployment, paid GitHub feature or GitHub Actions was added.

## Baseline

Stage 2 commit `0ea2713` reports 30 passing Node tests. It implemented the lobby, authenticated NDJSON updates, private task sessions and a standard round/meeting core. Its source and existing tests are preserved, with backward-compatible extensions to the round and task-creation contract.

## Stage 3 implementation

- `src/spatial.mjs`: validated caller-supplied AABB geometry; continuous axis-swept collision, wall sliding, bounds, line-of-sight; monotonic input sequence, normalized movement, expired-input stop, bounded catch-up, meeting pause and per-player visibility projection. Geometry in tests is isolated synthetic fixtures, not an original map.
- `src/sabotage.mjs` + `src/round.mjs`: two server-selected emergency points, separate per-player task sessions, verified point completion, shared cooldown, smoke state, configurable meeting clock/blocking and exact expiry ordering. Spy role initially cannot eliminate/sabotage, ordinary impostors cannot eliminate spy, surviving spy promotes when all ordinary impostors are out. Spy visibility and cooldown are private. Explicit timing policies are not original-game claims.
- `src/task-mechanics.mjs`: password, wire matching, object search, rotating rings and server-timed meter adapters; challenges, gaps, tolerance, submit/miss behavior supplied by server policy. Existing 3x3 pipe definition retained. No client success flag or client clock is trusted. Medicine, archive and lab interactions still require evidence.
- `src/match-session.mjs`: explicit weighted role allocator, integrated authoritative movement and round dispatcher, task/skill/hall/report proximity and LOS checks, dead/hidden player isolation, body position projection, meeting movement stop. Test-only construction gate requires ENGINEERING_FIXTURE and productionAllowed=false. No public gameplay endpoint or formal map is exposed.
- `docs/research/2021-baseline.md`: cross-check original historical sources and inspection timing conflict. Original map evidence and release gates remain unchanged.

## Verification

- Stage 3: 20 added test cases (4 spatial, 5 sabotage/spy, 6 task mechanics, 5 match-session). The exact JavaScript logic was exercised in the connector execution runtime. The 12 existing round/task/map tests were also run against the extended round engine, including 1,000 seeded pipe challenges. New role allocation test exercises 1,000 seeded allocations.
- Node test files are included and `npm run check` includes the new modules. Node/npm are installed in the local container, but GitHub/npm DNS is unavailable and the mounted directory lacks the full repository source. The full Node command, HTTP integration, browser and real-device regression have not been rerun for this commit. No CI result or production acceptance is claimed.
- All rules with unresolved original evidence remain explicit caller-supplied policies; no unverified geometry or settings become formal defaults.

## Remaining

T01/T02 original topology, measured geometry and detailed original rules still need evidence. T03 visualization remains paused. T04/T07 actual Vue/TypeScript/Three.js/Rapier/Socket.IO, real phone 3D and network integration remain pending. T06/T08/T09/T10 are significantly advanced in isolated engineering modules; formal role distribution, remaining three task interactions, passages, pistol, monitor, inspection, room START integration and original comparison remain pending. T11–T18 media transport, final assets, mobile/browser acceptance, production deployment and rollback remain pending. No main merge or deployment.
