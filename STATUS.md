# SSNG engineering status: 2026-12-14 / stage 19

Development branch only. No substitute original map, generated reference images, paid GitHub features, Actions, main merge or deployment. Formal START and production startup remain blocked.

## Continuous development batch

1. Independent host-selected spyMode boolean in LAB_START. Omitted mode preserves previous presets (EXTENDED true, other suites false); explicit true or false is independent of task/auxiliary profile. Three-player minimum is an engineering constraint, not historical proof. The spy receives a private non-counted wire challenge in any suite; existing promotion and hidden identity rules retained. UI and Vue HUD show mode, not living role assignments. No new original map/task assumptions.
2. Neutral lastEnd record for host reset, leave, grace expiry, idle cleanup and runtime fault. Public record contains only previous generation and reason; clears on next start. Both lobby and lab show feedback and readiness reset; no player identifier or hidden outcome disclosed. ROOM_IDLE usually deletes the whole room, so no surviving member is promised a notice.
3. Process-local monotonic clock in Rooms and createApp defaults; injected clocks remain supported for deterministic tests. Post-start private projections check both self IDs. A failed projection, tick or connection synchronization safely resets the affected match with RUNTIME_FAILURE. Other rooms remain live. Existing command fences and formal release lock retained. This is targeted runtime containment, not blanket handling of every possible fault.

## Actual verification

- Re-ran the stage 18 reconstructed native subset (27/27); added seven native tests, final **34/34** passing under Node.js 22.16.0. Actual HTTP, room server, crypto, clocks and injected match failures; the unused fixture import is still a local stub. The actual full gameplay engine is not executed in these native tests. 21 exact local Git blobs verified.
- Connector JavaScript: **41/41** distinct cases: five new spy-mode/room tests, 15 existing lab/full/extended room tests, six command-fence and prediction-room cases, seven actual lab-page script cases with DOM/fetch stubs and eight HUD tests. Domain execution uses actual repository modules and deterministic crypto/clone stand-ins. An oversized batch hit the call limit; remaining two groups were rerun successfully in a separate call.
- **75 distinct executed cases** in this batch, 12 new root tests (5 domain + 7 native). Stage 18 declared 236 root + 3 optional: now **248 root / 251 total declared**. Full npm run check and actual delivery runner end-to-end not executed. GitHub clone and npm ping failed DNS again; no third-party builds, real browser, Socket.IO network, audio or Rapier WASM acceptance.
- Original April 2021 announcement confirms an independent room spy mode. No new exact medicine/restart-experiment steps or measured original geometry obtained. Original evidence and release gates remain closed.

See docs/ROOM_RUNTIME.md for test manifest and constraints.
