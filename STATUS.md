# SSNG engineering status: 2026-12-14 / stage 8

Development branch only. No original-map substitute, generated visual references, paid GitHub feature, GitHub Actions, main merge or deployment. Formal START and production startup remain blocked.

## Stage 8 implementation

- EXTENDED opt-in fixture profile, 3–10 players, exactly one spy, normal impostor count preserved from prior fixture, private non-counting wire task for spy, promotion after normal impostors are out. QUICK/FULL retain their existing profile rules.
- Existing passages, monitor, inspection and single-use virtual game item are now connected to the room and functional lab UI. All new role distributions, station coordinates, grant policies, timings and thresholds are engineering examples, not claimed original rules.
- Server computes per-seat auxiliary options. Passage state and entry IDs only available to eligible active enemy seats; entering hides the occupant, body/target navigation and other actions. Cooldown, exit timing and relocation remain authoritative. Meeting cancels passage. Optional interactions reject active task conflicts.
- Monitor snapshots expose anonymous region counts only; client strips extra data and clears stale/unauthorized results after five seconds, phase/permission/generation change, disconnect or background. Inspection uses private credits/results and public meeting candidate IDs. Virtual item targets are never filtered by hidden role in projected options.
- Phone-first lab adds role promotion, passage controls, monitor, body discovery, private inspection and item interaction. No rendered scene, map/model, or changes to previous optional 3D/SFU adapter implementation.

## Verification

Stage 7 declared 121 tests. Stage 8 adds 14 (5 auxiliary/client primitives, 7 extended-room integration, 2 HTTP). **135 declared cases**, not 135 executed.

- Native Node.js 22.16.0: 12/12 passing (5 new + 7 existing). Eight exact Git blobs reconstructed locally and verified with git hash-object against the candidate tree:
  - public/aux-controls.js 069c696e9c30ee4b39520995716956ab4308d8a0
  - src/auxiliary.mjs 93c719eefb5c497f0ca3f00ac80d785ba252a5c2
  - test/aux-controls.test.mjs 73487b482b24b0394f9cc420aa0d7bebbaee6806
  - src/lab-task-suite.mjs dbd8c9b95dba97d9bbf5daa39a192f831d9f551c
  - src/tasks.mjs 255c410426366d3406d9da35866e03e2a39f03ec
  - src/task-mechanics.mjs b2db0fb26097a28f2fca4b8bf303a31f4dbc2e39
  - public/task-controls.js 3d02a96b06c4f22d0ae7d3d0bb5b27a1be82840f
  - test/lab-task-suite.test.mjs cc1278d32e3c030078c56e05bb5115e71d860e44
- Connector JavaScript runtime: 7 new extended room cases plus 7 prior auxiliary, 3 full-room and 5 lab-room cases passed (22 distinct). Deterministic crypto and clone stand-ins used for these integration tests; no native HTTP claim.
- Public lab/server parse checks and static DOM ID references passed. Two new native HTTP cases written but not run.
- Direct GitHub DNS/clone still fails and npm cache is empty; complete native npm run check and optional dependency builds were not executed. No browser/mobile/WebGL or real WebRTC verification.

## Remaining

Original same-version measured geometry, remaining three tasks and detailed original policies are still evidence-blocked. No invented original rules; rendering paused. Functional lab now covers existing ordinary/emergency task adapters and optional skill controls. Real Vue/Three.js/Rapier/Socket.IO integration, approved assets and original-map reconstruction, actual WebRTC/TURN and device acceptance remain outstanding. Public release gate stays closed. See docs/ENGINEERING_LAB.md, docs/SCENE_PACKAGE.md and docs/VOICE_LAB.md.
