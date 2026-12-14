# SSNG engineering status: 2026-12-14 / stage 6

Development branch only. No original-map substitute, generated visual reference, paid GitHub feature, GitHub Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Measured map candidate structural validation: eight original room labels, cited scale, room polygons, collision walls, connected clear paths, task/station/spawn/meeting points, directed passage links, independent/licensed GLB manifest. Rejects screenshot-only references; returns STRUCTURAL_ONLY, never opens release. No official geometry produced.
- Third-person camera math: shared yaw convention, pitch clamp, padded 3D box ray checks, immediate inward obstruction response and smooth outward recovery.
- Optional `client3d/` package: Vue component and Three.js renderer source, exact manifest/asset digest review boundary, embedded GLB inspection, role-neutral actor projection and immediate visibility removal, DPR cap and disposal. No approved asset or render route, no actual WebGL run.
- Optional `media/` package and `src/voice-sfu.mjs` / `voice-hub.mjs`: mediasoup-compatible audio-only transport/producer/consumer lifecycle, per-match router, server-owned speaking/subscription permissions, paused consumer and resume handshake, epoch revocation, async stale-resource cleanup. Rooms trusted ACL observer integrated with real game phase transitions, reset and connection lifecycle.
- Browser VoiceClient / optional lab controls: explicit consent for microphone, audio-only capture, server signal events and receive setup, cleanup on permission change/background/leave. `npm run voice:lab` opt-in runtime and build prerequisites; standard lab remains dependency-free. Optional packages are not installed or built in this environment.
- Three additional contemporaneous gameplay video listings recorded as evidence leads, not reviewed frames. Medicine/archive/lab interactions and measured original map remain blocked.

## Verification

Stage 5 declared 81 Node test cases. Stage 6 adds 28: 7 candidate/camera, 4 package/actor, 5 SFU, 3 hub, 4 browser voice, 3 room-voice integration and 2 native HTTP. **109 declared test cases**. 26 new logical/mock cases executed successfully in connector JS; 27 relevant prior room/communication/realtime/match cases rerun successfully against updated source (53 distinct cases total). This is not a native Node/HTTP, installed mediasoup, WebRTC, browser or WebGL result; deterministic crypto/clone stand-ins and fake media interfaces were used. Both new native HTTP cases are written but not executed. GitHub/npx/npm direct DNS and GitHub archive retrieval failed; npm cache empty. Full npm run check, optional dependency builds, actual Node/HTTP, real media, GPU/mobile tests remain unexecuted. No production readiness claimed.

## Remaining

T01/T02: measured same-version geometry, original rule/remaining task evidence. T03: rendering still paused. T04/T07/T14: actual build and integration of optional Vue/Three.js, Rapier, Socket.IO, true third-person gameplay, assets and mobile acceptance. T08: 6/9 verified-interaction mechanic adapters, remaining three not invented. T09/T10/T16: domain and lab functionality implemented, final official policies/UI still pending. T11: SFU signaling/runtime and browser adapter source added; native install, audio forwarding/ICE/DTLS, TURN, network and device verification pending. T12/T13/T15/T17/T18: full acceptance, performance, asset review, deployment and rollback pending. Read docs/SCENE_PACKAGE.md and docs/VOICE_LAB.md.
