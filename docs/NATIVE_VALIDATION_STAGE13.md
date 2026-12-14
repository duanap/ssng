# Stage 13 native validation

Node.js 22.16.0 / npm 10.9.2. Reconstructed stage 12 source/test subset was copied to a new local directory and verified again. Restored VoiceHub, VoiceSfu, and four existing communication/voice test files using exact Git blobs. New voice policy projection and two seat-revocation races tested using Node ESM. Real HTTP for signaling and module access; injected fake media resources for voice controller tests.

Baseline 59 passing. Race regression before fix: 2 failed, 3 passed. After fix five passed. Added sixth case for HTTP asset gate. Final native `node --test`: 78 passing, zero failures/skips. This is not full repository coverage: the full `npm run check`, complete `npm run test:voice-control`, optional dependency builds, browser event lifecycle and actual WebRTC remain pending.

## Exact Git blob manifest (42 files)

```text
18c8636d522ac05895f471d347765cb716b8ecf3 client3d/game-model.mjs
66e93b11916a9548f9d4472f10baca2b6b4b273d client3d/motion.mjs
796bc926caa05fa4cba232ed8a8167f079b04cd2 network/client.mjs
069c696e9c30ee4b39520995716956ab4308d8a0 public/aux-controls.js
ca9ba2fc3e18723366c4bc655e92b1f7c215c319 public/collision-core.js
b6045a686adacda75d25a81719be1def840c80ec public/lab-client.js
e2aa4a56f777bf93e6f59a1c791e6b2d760a8a7c public/prediction.js
1629573f2f4e6a1c022097375642c7df1000c83c public/task-controls.js
168e4a1f8ffb26c703840579cf45f20f32211556 public/voice-policy.js
93c719eefb5c497f0ca3f00ac80d785ba252a5c2 src/auxiliary.mjs
e7d8922fa811a3c2cd47889075e7c02525ea62c2 src/communication.mjs
34ae776adf71c7f5382578b64c997164747ca105 src/lab-fixture.mjs
87bfb2206447bf716cc3c3b32441843c58af034d src/lab-stream.mjs
954d1d546a7d50ecbbf0b170e94b51d77323ac6c src/lab-task-suite.mjs
a395407d0fa034e5a162ffe71a6fdce41bde49b2 src/match-session.mjs
50f3bfaa4fc70ef8d91afd0d40079bf37c37010a src/meeting.mjs
3f9baa3afe4bc126fdea0c92ff176e3f52032ced src/room-stream.mjs
c3cdbd68058262659168df7e44a722ee3ee48b0a src/rooms.mjs
d0597e26c6b83e211793b51a55d2842abbd36228 src/round.mjs
b57e32151c64a52a8218545c8b11e0b10811d131 src/rules.mjs
32fb4d230c845699001ad97876ab47af1b40e901 src/sabotage.mjs
3ce11fb1266d4492e1d432f18d37a1df12994dc1 src/server.mjs
ab9539b9e74205081d07c6384d02d90229b1efd2 src/socket-sessions.mjs
83dcdcda64c99daf598c43bb38691162e5d82c49 src/spatial.mjs
49056752e1af58bc8d833f8b6b1be4691e677ca5 src/task-mechanics.mjs
255c410426366d3406d9da35866e03e2a39f03ec src/tasks.mjs
734df1cc4eeea22687c2f662d7cf0974f83d24bd src/voice-hub.mjs
00f7cf63a9787f94411416524749387cf8208607 src/voice-sfu.mjs
73487b482b24b0394f9cc420aa0d7bebbaee6806 test/aux-controls.test.mjs
bf54dfd6971934ec7bc018807495da68027f5e72 test/communication.test.mjs
c4d10247ccf96c362b2cfa176784a63f36d0330f test/extended-lab.test.mjs
09b2ba588c774ee38a1a4b03467cb1540ce6e5d8 test/lab-http.test.mjs
8cafa6bc2415ddb6512cbd8eb3785015b5187db5 test/lab-rooms.test.mjs
4ffe31363cc29e5055fee3fc2b87085232bf2070 test/lab-task-suite.test.mjs
8c2ca83985cc6559a7c4797c6e40e099015ab012 test/mobile-hud.test.mjs
796c90d690d28d87935c0982e47a612806053432 test/motion.test.mjs
d13d0d03f397d7a3432f58738347df88942b3ead test/native-http-regression.test.mjs
8ef6b49b82547a6070b5990b73c79207c779b8f2 test/socket-sessions.test.mjs
bb3255b267a910eb44c34bead8993103d6e8ec55 test/voice-http.test.mjs
053a403a87ad0ef91684204dca0e2bf2dee320c1 test/voice-hub.test.mjs
1263a2fd18964b1d1b4b6a7f1ddfea189bcde8b5 test/voice-lifecycle.test.mjs
2cd75fe86c115b8aced5379c4824c4d71c3ea0b8 test/voice-room.test.mjs
```

Local package.json is minimal ESM metadata, not repository package.json. The same nine-case derived prediction-native-subset.test.mjs from stage 12 is not part of this manifest. Browser host changes were statically parsed, not executed in a real browser. The client stale-frame guard is not a per-device server voice lease; server still trusts authenticated seat identity and current media policy.
