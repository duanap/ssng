# SSNG engineering status: 2026-12-14 / stage 7

Development branch only. No original-map substitute, generated visual references, paid GitHub feature, GitHub Actions, main merge or deployment. Formal START and production startup remain blocked.

## Stage 7 implementation

- `src/lab-task-suite.mjs`: optional FULL profile for all five implemented ordinary task adapters and separate emergency meter, with server-owned challenges and private task ownership. QUICK is the unchanged default, retaining previous wire test IDs/layout. FULL uses engineering station positions at each player's fixture spawn, not the original map, task distribution or values.
- Room host chooses QUICK/FULL with LAB_START; server validates profile, retains it in lobby/snapshot, and clears it on reset. All five ordinary tasks must actually be completed to trigger soldier task victory; emergencies remain non-counting.
- `public/task-controls.js`, `lab.js`, `lab.html`, `lab.css`: wire connect/disconnect, password clue/digit/confirmation, pipe rotation, search objects, timed motor rings and emergency meter controls; stale session/sequence and incompatible actions rejected client-side. Current authoritative task snapshots support refresh; display-only clock estimates never decide success.
- Fixed precise meter dwell floating-point boundary (999.9999999999998ms vs 1000ms); 1ms premature completion still rejected.
- Added test-only gated asset and FULL HTTP coverage. No changes to reviewed scene or SFU implementation; previous optional packages remain unbuilt.

## Verification

Stage 6 declared 109 tests. Stage 7 adds 12 cases (7 task suite and UI primitives, 3 full-room integration, 2 native HTTP). **121 declared tests**, not 121 passes.

- **Native Node.js 22.16.0: 7/7 passing** on five exact Git blobs reconstructed locally: src/tasks.mjs `255c410426366d3406d9da35866e03e2a39f03ec`, src/task-mechanics.mjs `b2db0fb26097a28f2fca4b8bf303a31f4dbc2e39`, src/lab-task-suite.mjs `7232beca18fdcaae37206af6d87a45c9751b28e1`, public/task-controls.js `3d02a96b06c4f22d0ae7d3d0bb5b27a1be82840f`, test/lab-task-suite.test.mjs `cc1278d32e3c030078c56e05bb5115e71d860e44`. Verified git hash-object against candidate tree before execution; actual Node crypto and structuredClone, not simulated. Includes 1,000 seeded pipe puzzles and end-to-end TaskBook/client command test for six adapters.
- Connector JavaScript runtime: 3 new full-room cases passed, plus 27 prior cases across lab rooms, communication, realtime, auxiliary and integrated match groups passed. One broader regression call hit tool-call limit after these five groups; do not count unexecuted groups. Deterministic crypto/clone substitutes used for connector tests. Native HTTP tests added but not run.
- Public lab script and server syntax parsed in connector; static HTML/JS ID contract passed (55 IDs). Not a DOM/browser performance or actual touch test.
- Direct GitHub clone/archive and npm DNS still unavailable. The full repo npm run check and optional builds, real browser/mobile/WebGL/WebRTC remain unexecuted. The local subset is not a complete clone or deployment. 

## Remaining

Original same-version measured geometry and three missing tasks (medicine/archive/lab) remain evidence-blocked; no invented rules. T03 visual rendering still paused. All six existing task adapters now have loopback test controls, but original interaction fidelity remains unverified. T04/T07/T14 real Vue/Three.js build, Rapier, Socket.IO and actual 3D gameplay pending. T11 native SFU/media verification and TURN pending. T12–T18 production integration, approved assets, performance/mobile acceptance and deployment pending. See docs/ENGINEERING_LAB.md, docs/SCENE_PACKAGE.md and docs/VOICE_LAB.md.
