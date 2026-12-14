# 谁是内鬼 · SSNG

手机优先的《和平精英》历史八房间内鬼模式网页复刻项目。当前分支是 **独立联机基础验证**，不是完整游戏。正式地图、身份概率、投票和任务机制尚未冻结；禁止把自创场景、临时数值或实验界面当成原版。暂不生成视觉参考图。

## 本地运行

Node.js 22+，无需第三方依赖、数据库、Docker、付费功能或 GitHub Actions。

```sh
npm run check
npm start
```

打开 `http://127.0.0.1:8080`，使用两个独立标签页分别创建/加入房间。局域网测试可用 `HOST=0.0.0.0 npm start`，通过设备访问本机局域网地址。仅限受信网络测试，不面向公网发布。刷新同一标签页可恢复会话；会话在 90 秒不活动后过期。房主迁移、准备、私人身份倾向、分享链接已实现。开局和生产模式始终关闭。

### 开发范围与技术决策

`src/rooms.mjs` 房间服务、`src/server.mjs` 仅供基础验证的 HTTP JSON / NDJSON 适配器、`src/rules.mjs` 历史证据支持的规则原语、`src/movement.mjs` 不依赖地图的移动原语、`public/` 手机优先的功能性测试页、`test/` Node 自动化测试。

NDJSON 房间推送与 HTTP 回退轮询不是最终实时游戏传输；原规划的 Vue/TypeScript/Three.js/Rapier/Socket.IO 和 WebRTC 待依赖可用及规格门禁通过后接入。房间偏好仅存储，不用于未核验的身份概率。未确认投票、技能射程、任务位置、地图几何或胜负优先级不设正式默认。当前不包含 3D 场景、真实语音、正式对局或真机验证。

证据与门禁见 `docs/REPLICA_AUDIT.md`、`docs/RULE_VERIFICATION.md`、`docs/MAP_DESIGN.md`。2021-04 八房间基线与 2021-06 更新分离。后续阶段继续关闭地图/玩法/任务复核项，再接入正式场景及协议。未经批准不合并、不部署。

## Stage 2 engineering update

The lobby now streams authenticated state revisions and falls back to polling. Isolated `meeting`, `tasks`, `round` and `map-reference` modules are exercised by Node tests, but are not connected to public gameplay. See [STATUS.md](STATUS.md) and [baseline research](docs/research/2021-baseline.md).

## Stage 3 (development only)

The isolated server match engine now supports explicit spy promotion and sabotage/defuse timing, five additional task mechanic adapters, role weighting, continuous wall collision, line-of-sight filtering and a position-authoritative `MatchSession`. `MatchSession` requires caller-supplied geometry, roster, stations and policies plus `label: 'ENGINEERING_FIXTURE'` and `productionAllowed: false`. It is intentionally not exposed through the public room START route. The screenshot reference remains non-executable. No visual or production map has been added. See STATUS.md for verification and remaining work.

## Stage 4 (development only)

New policy-driven game abilities: progress-unlocked one-use pistol, private body inspection, passage enter/exit and region population monitor. Meeting communication now has server-owned publish/subscribe epochs, text fallback and private notes; no audio packets are transported yet. See [engineering lab](docs/ENGINEERING_LAB.md) for the opt-in loopback session API and its limitations. Ordinary public START remains disabled. No original geometry or final mobile game UI is supplied by this lab.

## Stage 5: interactive loopback lab

`npm run lab` launches the engineering service on localhost (Node 22+, no dependencies). Open http://127.0.0.1:8080 in two separate tabs; create/join the same room, prepare, then follow **本机联机测试** in each tab. Start the engineering round as host. The responsive test page supports touch movement and yaw input, visible-player position telemetry, wire and emergency meter interactions, meeting/voting, text and notes, and results. Dedicated movement packets and 20 Hz target NDJSON snapshots replace command-by-command movement in this lab. It does not render the official map, a 3D camera, character models or final HUD; it is not publicly playable. See [engineering lab](docs/ENGINEERING_LAB.md).

## Stage 6: scene and voice adapters (experimental)

The original map is still evidence-only. `src/scene-candidate.mjs` checks measured candidate topology, collision clearance, task/station evidence, spawns and passage graph without granting release permission. `public/camera-rig.js` supplies the obstruction-aware third-person boom. Optional `client3d/` implements Vue and Three.js with a reviewed SHA-256 manifest/GLB boundary; no official-map substitute or approved model is included. It is not mounted in the lab or normal game. See [scene package](docs/SCENE_PACKAGE.md).

Optional loopback SFU experiment (dependencies are not required for ordinary `npm run lab`):

```sh
npm --prefix media install
npm --prefix media run build
npm run voice:lab
```

Open the lobby at http://127.0.0.1:8080 in independent tabs, enter the lab, start a test round and enable voice. Microphone capture requires a separate explicit gesture and current speaking permission. See [voice lab](docs/VOICE_LAB.md). Actual dependency installation, worker/audio/media and browser checks are pending; do not expose these endpoints publicly.

## Stage 7: full task interaction lab

`npm run lab` still defaults to the QUICK profile for backward-compatible wire smoke tests. The host can choose FULL in /lab to assign all five implemented ordinary task kinds to each soldier and use the existing separate emergency interaction. Wire connection/disconnection, password digits/confirmation, three-by-three pipe rotation, object search, three timed motor rings, and emergency meter all have interactive test controls. The server continues to decide task completion; stale UI session/sequence actions are dropped. FULL locations, distributions, challenge timing and puzzle content are engineering fixtures, not the original layout or rules. The three unverified task interactions remain pending. See docs/ENGINEERING_LAB.md.

## Stage 8: extended skill lab

The host may select EXTENDED (3–10 seats) in /lab. It exercises one spy, promotion after ordinary impostors are exiled or eliminated, a private uncounted spy task, passage entry/exit, anonymous region counts, private inspection, and the single-use virtual game item. QUICK/FULL remain unchanged. All additional fixture policies, thresholds, locations and role counts are explicitly synthetic engineering controls. No original map, scene or new historical claim is supplied. See docs/ENGINEERING_LAB.md.

## Stage 9: shared mobile client and animation pipeline

The optional Vue mobile HUD now uses the running lab's single authenticated transport and authoritative snapshots, with its own touch controls, six task panels, auxiliary actions and meeting/result overlay. Build locally using Node 22+:

```sh
npm --prefix client3d install
npm --prefix client3d run build:hud
npm run lab
```

Enter a loopback lab round, then click 新版 HUD（需构建）. It works only as an engineering HUD until a reviewed server map binding and real approved assets exist; no substitute geometry or character art is bundled. Voice/text/notes still use the existing lab panel. The optional scene/actor factory source also includes reviewed GLB skeletal-animation loading. Actual Vue/Three.js dependency installation, bundle, browser and WebGL checks remain pending. See docs/MOBILE_CLIENT.md.

## Stage 10: optional Socket.IO realtime lab

The existing authoritative Rooms/MatchSession domain can use Socket.IO for private state, movement and action acknowledgements, with the original HTTP/NDJSON path kept as fallback. The Vue HUD and legacy lab reuse the same connection. Install and build the optional package locally:

```sh
npm --prefix network install
npm --prefix network run build
npm run socket:lab
```

Optional native socket acceptance: `npm --prefix network test`. No public listener, no additional database or paid CI. Actual Socket.IO dependency installation/build/handshake acceptance is pending in the current environment. See docs/SOCKET_LAB.md.

## Stage 11: movement reconciliation and archive interaction

The loopback fixtures now expose their own collision descriptor to the local presentation predictor, and the authoritative server and browser share the same AABB transform. Remote interpolation uses a bounded snapshot timeline. No predicted position is sent to the server. FULL/EXTENDED now include archive unlocking: four sliders aligned to the middle, based on a 2021-04-28 walkthrough description. This brings the engineering interaction count to seven including emergency defuse; exact archive tolerance/layout and two other tasks remain unverified. QUICK remains unchanged.

Offline candidate geometry inspection: `npm run map:inspect -- candidate.json`. Optional real Rapier comparison (not a gameplay replacement):

```sh
npm --prefix physics install
npm run physics:check
```

Actual Rapier WASM installation and acceptance are pending; the engine still uses the tested shared flat collision. See docs/MOVEMENT_PHYSICS.md.

## Stage 12: native HTTP verification and movement channel fix

The actual dependency-free Node HTTP service now has a reproduced-and-fixed movement channel regression. All movement goes through labInput (HTTP /api/lab/input or the Socket.IO input event). LAB_ACTION with MOVE is rejected with USE_INPUT_CHANNEL. `npm run test:native-http` executes six real loopback HTTP tests including ten private streams, full task victory, recovery and release gates. The reconstructed Node.js subset passed 59/59, but the full repository and optional builds remain unverified. See docs/NATIVE_VALIDATION_STAGE12.md.

## Stage 13: voice lifecycle fixes

Voice permissions now require a fresh authenticated game snapshot. Local media is stopped on transport loss/replacement; shared router creation survives an individual seat leaving, and that seat's obsolete in-flight operations are rejected. Six added tests and restored existing voice/communication tests bring the reconstructed native subset to 78/78. Run `npm run test:voice-control` on a complete checkout. This command includes controller mocks, not actual audio transport acceptance. See docs/NATIVE_VALIDATION_STAGE13.md.

## Stage 14: complete dependency-free root regression

Lobby stream takeover now explicitly stops the old client's retry/poll/command queue while retaining the current seat for the new connection. Run `npm run test:lobby` for focused regressions, or `node --test` for the root suite. All 39 root test files were reconstructed and passed 190/190 under Node.js 22.16.0. Optional dependency builds and real browser/WebGL/audio acceptance are not included. An optional Python Playwright lobby smoke script is provided; the current browser environment blocked loopback navigation. See docs/NATIVE_VALIDATION_STAGE14.md.

## Stage 15: open/hidden exile modes

The host can select OPEN or HIDDEN in the loopback engineering lab; server locks it for that generation and projects only the authorized exile result. Both lab and Vue HUD display it without inferring living roles. No task/map/asset release gate changes. Focused test command: `npm run test:exile`. See docs/EXILE_MODE.md and docs/research/2021-baseline.md for source-version limitations and actual validation.

## Stage 16: offline scene and actor bundle intake

Run `npm run scene:verify -- /path/to/candidate` to audit map.json, actor.json and both embedded GLBs. The read-only structural report binds all four actual SHA-256 digests and never authorizes rendering or production. A separate trusted review plus matching server binding is required for the new prepareReviewedScene host adapter. No original map, actor model or approval is included. See docs/SCENE_INTAKE.md.

## Stage 17: lab page lifecycle

Obsolete requests no longer revive a backgrounded/reset/replaced page; live actions and HUD use the matching authenticated generation and seat. Previous meeting vote controls cannot target a later vote. Text drafts survive failed acknowledgements. Run `npm run test:lab-page` for the new focused regressions. See docs/LAB_PAGE_LIFECYCLE.md. No real browser or optional runtime build is claimed.

## 0.18.0-dev 连续验收

`npm run verify:delivery` 一次遍历独立验收步骤，记录 PASS/FAIL/BLOCKED，失败不提前停止其他步骤。可加 `-- --browser`。不自动安装、合并、部署或开放正式游戏。协议升级要求 LAB_START.generation、VOTE.voteDeadline、CANCEL_TASK.sessionId；客户端和服务端须一起更新。实际验证范围见 [DELIVERY_VALIDATION](docs/DELIVERY_VALIDATION.md)。

## Stage 19: independent spy option and room recovery

Host-selected spyMode is independent of task/auxiliary test profiles; omitted value preserves legacy preset behavior. Match termination now exposes a neutral reason, and a failed private projection, clock tick or connection update safely resets the affected room. Default elapsed-time clock uses Node performance. Run `npm run test:room-runtime` on a complete checkout. See docs/ROOM_RUNTIME.md for the exact test scope. No original map or missing task evidence was promoted.
