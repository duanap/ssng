# SSNG engineering status: 2026-12-14 / stage 4

Development branch only. Normal START and production startup remain blocked. No generated visuals, original-map substitute, paid GitHub feature, GitHub Actions, merge or deployment.

## Implemented

- `Round` / `MatchSession`: optional progress-unlocked one-use pistol, exclusive server pickup, proximity/LOS checks, explicit friendly-target policy; private body-inspection credits, single grant per actor/body, configurable discovery/report trigger and expiry, private results. Holder-out consumption is an engineering convention; original thresholds, locations and timing are not frozen.
- `src/auxiliary.mjs` / spatial integration: caller-supplied passage graph, validated entry, minimum/maximum travel time, server relocation, private transit view, suppression of movement/skills/visibility while inside, expiry/meeting recovery; population-only monitor with non-overlapping region definitions. No official room dimensions or passage endpoints supplied.
- `src/communication.mjs`: explicit phase/speaker/connection routing, alive/dead isolation, epoch revocation, bounded text fallback, private notebook, reconnect isolation. Integrated in fixture sessions. This is the authority layer for future SFU, not actual WebRTC/audio transmission or an exact original notebook UI.
- `src/rooms.mjs`, `src/server.mjs`, `src/lab-fixture.mjs`: opt-in loopback lab API connecting real room membership to MatchSession, host and readiness checks, per-player private match state, sequence receipts, generation fencing, reconnect recovery, late join lock and safe lab reset. Synthetic coordinate plane and fixture role counts are solely for engineering; normal START never enters lab. HTTP is low-rate test transport.
- `docs/ENGINEERING_LAB.md`: local launch, test API and limits; historical pistol/monitor/inspection evidence updated.

## Verification

Stage 3 baseline had 50 declared Node tests; full suite was not rerun in that stage. Stage 4 adds 19 Node test cases: 7 auxiliary abilities, 5 lab room integration, 5 communication, 2 native HTTP lab. The 17 new synchronous cases were executed successfully against the real source in the connector JavaScript runtime. In the final targeted regression, all 37 synchronous tests from the six extended test groups passed (17 new plus 20 stage-3 tests), including seeded role allocation, proximity, task progress and meeting transitions. The connector runtime uses deterministic crypto/structuredClone stand-ins; these are not native Node/HTTP, browser or device results. Native HTTP lab tests are provided, not yet run. A broader combined connector test attempt exceeded the per-call tool limit before execution. GitHub/npm DNS unavailable in local runtime; no CI or production readiness claimed.

## Remaining

- T01/T02: same-version original map measured geometry, complete original rules, three remaining task interaction recordings and other unresolved parameters.
- T03: rendering paused by user request.
- T04/T07/T14: final Vue/TypeScript/Three.js/Rapier/Socket.IO, actual phone touch/3D, realtime motion and device validation still pending.
- T08: 6 of 9 task mechanic adapters, remaining medicine/archive/lab interactions not invented.
- T09/T10/T16: optional skills, meetings and inspection implemented in domain/test integration; exact official policies and UI still pending.
- T11: server routing and text fallback available, actual WebRTC/SFU/TURN not integrated.
- T12: lab lifecycle/sequence isolation; production reconnect/security acceptance still pending.
- T13/T15/T17/T18: official-map reconstruction with independent assets, full-mode acceptance, performance and deployment pending. Do not release based on synthetic fixtures.
