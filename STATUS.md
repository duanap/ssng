# SSNG engineering status: 2026-12-14 / stage 18

Development branch only. No substitute original map, generated visual reference, paid GitHub feature, Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented in the current batch

- Mandatory server-side command fences: LAB_START matches the current lobby generation, VOTE matches the current meeting voteDeadline, CANCEL_TASK matches the active sessionId (ordinary or emergency). Obsolete requests fail before committing game actions; errors do not consume the outer action sequence. Exact receipt replay remains supported. Both browser lab and Vue HUD produce the required fields. This is an engineering protocol change; upgrade client and server together.
- Atomic publication of initial match state: all seat projections must initialize and match their identities before a new generation becomes visible. A failed initial projection leaves the lobby unchanged. Voice/socket availability changes advance lobby version only when their boolean capabilities change.
- Optional voice failure isolation: sync failure, closed hub or worker failure disables voice and closes resources, while HTTP and the room continue. In-flight obsolete signaling is refused; no automatic voice restart. Existing real worker path is modified but not exercised with a real media worker in this environment.
- A single local delivery validation runner checks the root suite, scene/HUD builds, Socket.IO build/native test, voice build, Rapier native test, and optional browser lobby. Independent checks continue after FAIL or BLOCKED. It never installs dependencies or deploys and cannot unlock production.
- Updated protocol callers and focused regressions. Original map geometry and the two missing task interactions are still unverified; no placeholder content promoted.

## Actual verification

- Native Node.js 22.16.0: 27/27 pass in a reconstructed subset (18 existing, 5 new runtime-resilience, 4 new delivery-runner). The runtime tests use actual Rooms, HTTP server, crypto and HTTP/NDJSON traffic, with intentionally injected match and voice doubles. Unused CLI fixture import was stubbed locally, not in the repository. No actual media worker was used.
- Connector JS: 60 distinct cases passed across staged candidate revisions, including 4 new command fences with actual fixture modules, 32 room/game regressions, 7 page lifecycle cases (2 new), 8 HUD, 3 socket-room, and 6 voice cases. Deterministic crypto/clone substitutes and DOM/network stubs are used where needed. Command-fence cases were rerun after atomic publication; other regression groups were run at their respective candidate revisions. This is not a final-tree native full-suite pass.
- 87 distinct executed cases, 15 new root cases; 236 root / 239 total declared (including 3 optional). 18 exact local Git blob hashes checked against the candidate. See docs/DELIVERY_VALIDATION.md.
- GitHub clone and npm registry DNS unavailable in the execution environment. Full npm run check, actual delivery runner end-to-end, real browser, Vue/Three.js build, Socket.IO network, WebRTC audio and Rapier WASM acceptance remain unexecuted. Stage 14 native 190/190 is a historical baseline only.

## Remaining

Obtain independently verified original map measurements and missing medicine/restart-experiment interactions; acquire independent/licensed assets; restore dependency access and complete local acceptance. Do not claim a 1:1 playable replica or release readiness.
