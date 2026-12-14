# Stage 12 native validation record

Node.js 22.16.0 / npm 10.9.2, 2026-12-14. Full Git checkout and dependency installation failed DNS. Individually copied GitHub blobs to a local test directory, checked with git hash-object, then used actual Node ESM and TCP/HTTP, not connector simulation.

Commands on a complete checkout:

```sh
npm run test:native-http
npm run check
```

The new test:native-http command contains six cases, four new plus two existing. Both test files were executed in the reconstructed directory. The complete check has NOT been executed. The local directory used a minimal package.json with type=module, exact source/test files listed below, and one explicitly derived prediction subset test (nine cases, omitted offline compiler case). No optional dependency was loaded.

Observed red/green: before fix test/native-http-regression.test.mjs was 3 passed / 1 failed (expected HTTP 409, actual 200). After fix 4/4. Final node --test in the local directory: 59 tests, 59 pass, 0 fail, 0 skipped. This includes real local HTTP server integration, Node crypto, and real NDJSON readers. A deterministic domain clock and task RNG avoid waiting for game deadlines; stream timing and HTTP requests run on actual Node sockets. No public deployment, performance or native browser claim.

Exact local Git blob manifest (34 files):

```text
18c8636d522ac05895f471d347765cb716b8ecf3 client3d/game-model.mjs
66e93b11916a9548f9d4472f10baca2b6b4b273d client3d/motion.mjs
796bc926caa05fa4cba232ed8a8167f079b04cd2 network/client.mjs
069c696e9c30ee4b39520995716956ab4308d8a0 public/aux-controls.js
ca9ba2fc3e18723366c4bc655e92b1f7c215c319 public/collision-core.js
b6045a686adacda75d25a81719be1def840c80ec public/lab-client.js
e2aa4a56f777bf93e6f59a1c791e6b2d760a8a7c public/prediction.js
1629573f2f4e6a1c022097375642c7df1000c83c public/task-controls.js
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
a9bcfc9aea6159e53c4ce1c431fe68454c43c90f src/server.mjs
ab9539b9e74205081d07c6384d02d90229b1efd2 src/socket-sessions.mjs
83dcdcda64c99daf598c43bb38691162e5d82c49 src/spatial.mjs
49056752e1af58bc8d833f8b6b1be4691e677ca5 src/task-mechanics.mjs
255c410426366d3406d9da35866e03e2a39f03ec src/tasks.mjs
73487b482b24b0394f9cc420aa0d7bebbaee6806 test/aux-controls.test.mjs
c4d10247ccf96c362b2cfa176784a63f36d0330f test/extended-lab.test.mjs
09b2ba588c774ee38a1a4b03467cb1540ce6e5d8 test/lab-http.test.mjs
8cafa6bc2415ddb6512cbd8eb3785015b5187db5 test/lab-rooms.test.mjs
4ffe31363cc29e5055fee3fc2b87085232bf2070 test/lab-task-suite.test.mjs
8c2ca83985cc6559a7c4797c6e40e099015ab012 test/mobile-hud.test.mjs
796c90d690d28d87935c0982e47a612806053432 test/motion.test.mjs
d13d0d03f397d7a3432f58738347df88942b3ead test/native-http-regression.test.mjs
8ef6b49b82547a6070b5990b73c79207c779b8f2 test/socket-sessions.test.mjs
```

Derived local test/prediction-native-subset.test.mjs hash d8fd4e05b2bdb7cae1799d2ae05c1c25daddba7d; not a repository blob. It contains nine unchanged logic cases from test/prediction.test.mjs, without its offline compiler import and final test. Do not count it as an exact file or claim full test suite coverage.

Original references revisited: https://www.taptap.cn/moment/131040674349845397 (2021-04-14 release) and https://www.taptap.cn/moment/132154768314336606 (2021-04-16 explanation). Neither establishes precise medicine or lab restart interactions or measured geometry. No new original evidence promoted.
