# SSNG engineering status: 2026-12-14 / stage 9

Development branch only. No substitute original map, generated visual references or original asset copies; no GitHub paid feature, GitHub Actions, merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Framework-independent mobile HUD model and semantic action resolver, generation / task session+sequence / meeting deadline fencing, freshness gate and per-seat skill projection.
- Optional Vue MobileGame and six task panels integrated with the existing lab connection and input pump. Phone landscape-first source layout, separate move/look gestures, pitch clamp, task/meeting/result overlays, visible errors, voice status and stop control, cleanup on unmount/background/reset. Text/notes and initiating voice remain in existing lab panel. No second connection.
- SceneFrame requires matching trusted REVIEWED_SCENE generation/map ID/manifest and asset digest, in addition to existing measured-map and asset validation. Current fixtures have no scene binding; they only show HUD + engineering coordinate telemetry. No map rendering enabled.
- MotionTracker and locomotion selector, renderer animate hooks, WebGL context loss/restore handling; optional role-neutral reviewed GLB skeletal factory with clone, idle/walk AnimationMixer transitions, instance/shared resource cleanup. No approved actor model or actual GPU animation run.
- Optional build:hud script and local-only assets; normal startup unchanged.

## Verification

Stage 8 declared 135 tests. Stage 9 adds 14: 7 HUD/scene gate, 3 movement/animation math, 3 room/HUD integration, 1 native HTTP asset gate. **149 declared cases**.

- Native Node.js 22.16.0: **22/22 pass**, comprising 10 new logical cases plus 12 prior task/auxiliary cases. Twelve exact source/test blobs were reconstructed locally and verified by git hash-object against candidate tree:
  client3d/game-model.mjs 18c8636d522ac05895f471d347765cb716b8ecf3; client3d/motion.mjs 66e93b11916a9548f9d4472f10baca2b6b4b273d; test/mobile-hud.test.mjs 8c2ca83985cc6559a7c4797c6e40e099015ab012; test/motion.test.mjs 796c90d690d28d87935c0982e47a612806053432; plus the eight exact stage-8 task/auxiliary blobs.
- Three new room/HUD integration cases passed in connector JS against candidate source with deterministic crypto/clone stand-ins; they are not native HTTP/browser tests. Ten new logical tests also run there but not double-counted. New HTTP gate case written but not executed.
- Source syntax/HTML ID contract checked. Direct GitHub clone fails DNS, npm cache empty; full native suite and dependency builds not run. No actual Vue mount, Three.js/WebGL, approved actor assets, phone or WebRTC verification. Total 25 distinct executed cases this round.

## Remaining

Original map measured geometry and medicine/archive/lab task mechanics still evidence-blocked, visual references paused. Formal host connection to approved map/actor assets, full browser build and integration, Rapier/Socket.IO, production speech/TURN, complete native HTTP suite, mobile performance and deployment remain pending. Existing loopback HUD uses the engineering NDJSON transport, not a final production network. See docs/MOBILE_CLIENT.md, docs/SCENE_PACKAGE.md, docs/VOICE_LAB.md.
