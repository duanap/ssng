# SSNG engineering status: 2026-12-14 / stage 12

Development branch only. No original-map substitute, generated visuals, paid GitHub features, GitHub Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Reconstructed the dependency-free Node HTTP server and its actual Rooms, MatchSession, Round, meeting, tasks, communication and stream modules via individually verified repository blobs. Started the real loopback server and exercised health, create/join, authenticated commands, state and NDJSON streams.
- Fixed a reproduced movement-rate bypass: LAB_ACTION previously accepted MOVE even when the independent labInput channel rejected a second movement request as INPUT_RATE. Now LAB_ACTION rejects MOVE with USE_INPUT_CHANNEL (409), preserving valid generation/sequence precedence. All movement uses labInput via HTTP or the Socket.IO input adapter, with the existing 30ms gate. Rejection does not advance either sequence ledger. Updated three affected older test files.
- Added four native TCP/HTTP regression cases and the test:native-http command. Tests exercise actual Node crypto, server state and transport, with reproducible game clock and task RNG.
- Original task/geometry research: official April 14 release and April 16 explanations confirm medicine and experiment names, not their precise interactions. No new original task or location assumptions; 7/9 engineering interactions remain.

## Actual verification

- Node.js 22.16.0, npm 10.9.2. Direct GitHub clone failed DNS; npm ping returned EAI_AGAIN. No external packages installed.
- Baseline stage-11 subset 41/41; new HTTP regression reproduced 1 failure / 3 passes (wrong-channel MOVE returned 200 instead of 409). After fix, all 4 native HTTP cases pass. After adding the affected previous room and HTTP tests, reconstructed native suite **59/59 pass**, 0 failures, 0 skips. 6 real HTTP cases (4 new, 2 existing), 5 prior room cases and 7 extended-room cases are included. The 41 prior cases include a 9-case local copy of the 10-case prediction suite; the offline compiler case was not run in this subset.
- Native 10-seat FULL test opens ten private real NDJSON streams, verifies 48 private ordinary tasks and role/token separation, replaces one stream, resets all streams, restarts and rejects old-generation input. Two-seat FULL test completes all six ordinary interactions to actual task victory, verifies exact repeated receipts and private active-task recovery. These are short loopback integration tests, not a load test or ten real phones.
- 34 exact local code/test blobs matched candidate tree, including all 17 reconstructed server source modules. See docs/NATIVE_VALIDATION_STAGE12.md for file manifest and reproducibility limitations.
- Stage 11 declared 177 root + 3 optional tests. Stage 12 adds four root cases: 181 root, 184 including optional, declared not all executed. Full repository npm run check remains pending, along with installed Socket.IO, mediasoup, Vue/Three.js, Rapier WASM, WebGL, real audio and device tests.

## Remaining

Finish full native suite from the complete repository and optional dependency builds. Medicine/restart experiment mechanics and measured eight-room map still lack same-version evidence; do not substitute invented geometry or interactions. Approved 3D assets, real WebRTC/TURN, device acceptance and release gates remain outstanding.
