# Stage 14 native validation record

2026-12-14. Node.js 22.16.0. All 39 root test files and their dependencies were individually restored from verified Git blobs; the local package.json is minimal ESM metadata, not a full checkout. No earlier derived test subset remains.

```text
node --test
# tests 190
# pass 190
# fail 0
# cancelled 0
# skipped 0
# duration_ms approximately 2734
```

The run exercises real Node HTTP/TCP and server state, plus injected media, Socket.IO, physics and DOM substitutes where appropriate. This is not a throughput benchmark. Full npm run check on a complete checkout, external dependency installation and the three optional real-library tests are still pending.

New takeover regressions: 0/3 before fix, 3/3 after. Old reader receives TRANSPORT_REPLACED and closes; new reader continues on the same seat. Actual lobby app executed in a Node VM stops old page requests and queued work. Already accepted requests may still complete; shared token remains usable, and manual refresh can reclaim the subscription. This is not per-device server access revocation.

## Optional browser smoke test

On a machine with Python Playwright and Chromium installed:

```sh
python3 tools/verify-lobby-browser.py
```

The script uses a temporary loopback server only. The current environment launched Chromium 144.0.7559.96 but rejected the first page.goto with ERR_BLOCKED_BY_ADMINISTRATOR. No actual browser assertions passed. No attempt to bypass the policy was made.

## Exact local Git blob manifest (83 files)

```text
18c8636d522ac05895f471d347765cb716b8ecf3 client3d/game-model.mjs
66e93b11916a9548f9d4472f10baca2b6b4b273d client3d/motion.mjs
6614664871d27b3776a12f1134d37e742704f8e6 client3d/scene-package.mjs
07bdf829dd33958ac5a7f87627d49ec660cd4614 docs/data/map.reference.v0.2.json
e04cd054f6791abbf6049e1e593c66f87394334f media/voice-client.mjs
796bc926caa05fa4cba232ed8a8167f079b04cd2 network/client.mjs
d0e999b11335e7f680ba9f938c3889ba7adc6576 physics/rapier-adapter.mjs
0ae384783e903b87fdb6562ae9625bf98cbb6ba3 public/app.js
069c696e9c30ee4b39520995716956ab4308d8a0 public/aux-controls.js
d61de0c4775cc9135d2af25488ef0617d45ad80d public/camera-rig.js
6c5c1b36c909bb5837ff6a5bfd10c2e7fdb525b4 public/client-hud.css
ca9ba2fc3e18723366c4bc655e92b1f7c215c319 public/collision-core.js
8290e082b9e14701133014c2ae5bcee17cec4f91 public/index.html
b6045a686adacda75d25a81719be1def840c80ec public/lab-client.js
32174d61fcb33b185643a941546420f353ae90c6 public/lab.html
e2aa4a56f777bf93e6f59a1c791e6b2d760a8a7c public/prediction.js
b1450d91ab69fec206b853f7c19590806775ffa9 public/stream.js
426cb89874bf73e1a56c2d21aabd9394717d37b9 public/style.css
1629573f2f4e6a1c022097375642c7df1000c83c public/task-controls.js
168e4a1f8ffb26c703840579cf45f20f32211556 public/voice-policy.js
93c719eefb5c497f0ca3f00ac80d785ba252a5c2 src/auxiliary.mjs
5b5ce580ca9b9286f2c0c51a1937999e64d38903 src/collision-candidate.mjs
e7d8922fa811a3c2cd47889075e7c02525ea62c2 src/communication.mjs
34ae776adf71c7f5382578b64c997164747ca105 src/lab-fixture.mjs
87bfb2206447bf716cc3c3b32441843c58af034d src/lab-stream.mjs
954d1d546a7d50ecbbf0b170e94b51d77323ac6c src/lab-task-suite.mjs
b48865d0118963cec9ed9db2dcd74d7d57e8329e src/map-reference.mjs
a395407d0fa034e5a162ffe71a6fdce41bde49b2 src/match-session.mjs
50f3bfaa4fc70ef8d91afd0d40079bf37c37010a src/meeting.mjs
306147cbab967d523886bb2cf794098a7c94c024 src/movement.mjs
f2ab33f67b17f0e9f687b46bedb8bb917da36840 src/room-stream.mjs
c3cdbd68058262659168df7e44a722ee3ee48b0a src/rooms.mjs
d0597e26c6b83e211793b51a55d2842abbd36228 src/round.mjs
b57e32151c64a52a8218545c8b11e0b10811d131 src/rules.mjs
32fb4d230c845699001ad97876ab47af1b40e901 src/sabotage.mjs
7707af669e4c36ce1bcb7e06eca788b535e0288c src/scene-candidate.mjs
3ce11fb1266d4492e1d432f18d37a1df12994dc1 src/server.mjs
ab9539b9e74205081d07c6384d02d90229b1efd2 src/socket-sessions.mjs
83dcdcda64c99daf598c43bb38691162e5d82c49 src/spatial.mjs
49056752e1af58bc8d833f8b6b1be4691e677ca5 src/task-mechanics.mjs
255c410426366d3406d9da35866e03e2a39f03ec src/tasks.mjs
734df1cc4eeea22687c2f662d7cf0974f83d24bd src/voice-hub.mjs
00f7cf63a9787f94411416524749387cf8208607 src/voice-sfu.mjs
73487b482b24b0394f9cc420aa0d7bebbaee6806 test/aux-controls.test.mjs
ebf7001b049202b005a96544da60b320d265bc72 test/auxiliary.test.mjs
bf54dfd6971934ec7bc018807495da68027f5e72 test/communication.test.mjs
910d8e8acf588cf29b8403896a4dc74fcb1f39fd test/extended-lab-http.test.mjs
c4d10247ccf96c362b2cfa176784a63f36d0330f test/extended-lab.test.mjs
7dd35a7e73a3011fbbfb16cbd23769277772fe90 test/foundation.test.mjs
0a1134a83b0133eecfc171eb251883f23b6a6b2a test/full-lab-http.test.mjs
bbc96a8deb4f9403731d73f909f9c76f0d4cfcac test/full-lab.test.mjs
18256727bcc7bdb400a3e7bee9af62fb2445087d test/lab-client.test.mjs
09b2ba588c774ee38a1a4b03467cb1540ce6e5d8 test/lab-http.test.mjs
5d0a834e6170014685398d80d8daec54f1439f42 test/lab-realtime-http.test.mjs
5b629ee3c167261c0961aaab25f08b56b753cb13 test/lab-realtime.test.mjs
8cafa6bc2415ddb6512cbd8eb3785015b5187db5 test/lab-rooms.test.mjs
4ffe31363cc29e5055fee3fc2b87085232bf2070 test/lab-task-suite.test.mjs
f64e31e1879e075bd37cbea569b321c4881f6e2b test/lobby-replacement.test.mjs
de23a9ad2c8365d3c98a7550fccf44f6b4331a3a test/match-session.test.mjs
095daf6fb9652cdfe5297bdc0bd8d3288c7648d7 test/mobile-hud-http.test.mjs
c7fbbd062f628f7d1a1cca3a781a97d818862348 test/mobile-hud-room.test.mjs
8c2ca83985cc6559a7c4797c6e40e099015ab012 test/mobile-hud.test.mjs
796c90d690d28d87935c0982e47a612806053432 test/motion.test.mjs
d13d0d03f397d7a3432f58738347df88942b3ead test/native-http-regression.test.mjs
1753a54a9a581f317d9f94489bff3a43959b6a17 test/prediction-room.test.mjs
02d04acbbbdbcf51c7cc225af3711e9bbcf9dadb test/prediction.test.mjs
0ea1643dc81d8b5af4319bfa371dbf9e9ebb297d test/rapier-probe.test.mjs
131846f4e9d7686d7d5f19d052e54f878ef32340 test/round.test.mjs
30f6bfa4624bfc1adc25194ca90dc7e75a8ee067 test/sabotage.test.mjs
33a3288174322934419f682f439b83add61abaeb test/scene-camera.test.mjs
e5e0b448bbce1bae723aff48616a654603030052 test/scene-package.test.mjs
7a7fd3164b6563cdf8a754ea5bb5acfa171fdc18 test/socket-room.test.mjs
8ef6b49b82547a6070b5990b73c79207c779b8f2 test/socket-sessions.test.mjs
32a5483da853c22c0882253627d0d53ac214fa77 test/spatial.test.mjs
d4d04c43a21bd3695993d0fa1488f6793315e959 test/stream.test.mjs
07a105db0bc7701e52e3f7b2223f4b3d33c0ac0d test/task-mechanics.test.mjs
7ca20b2922ec1a6aed52905c8d4bc5db0c2a26de test/voice-client.test.mjs
bb3255b267a910eb44c34bead8993103d6e8ec55 test/voice-http.test.mjs
053a403a87ad0ef91684204dca0e2bf2dee320c1 test/voice-hub.test.mjs
1263a2fd18964b1d1b4b6a7f1ddfea189bcde8b5 test/voice-lifecycle.test.mjs
2cd75fe86c115b8aced5379c4824c4d71c3ea0b8 test/voice-room.test.mjs
0083e9103e4fc74f13cc78e5004aadff7019d589 test/voice-sfu.test.mjs
e3e0c3b3027c9578f8fe4f8dbace93bdbb903f7c tools/verify-lobby-browser.py
```

All listed blob hashes matched the candidate tree, including every root test file. Browser script was included and hash-verified, but browser acceptance remains blocked. Local package.json excluded from manifest. No game rule/map/asset verification was promoted.
