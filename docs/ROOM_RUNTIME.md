# Stage 19: 独立间谍模式与房间运行恢复

## 原版依据及工程选择

2021-04-14 版本更新预告（https://www.taptap.cn/moment/131040674349845397）确认房间支持双面间谍玩法；同期玩法介绍（https://www.taptap.cn/moment/132154768314336606）列明八个房间与九类任务。间谍身份认知在资料中仍存在冲突，原有工程策略不改。独立模式选项是本轮新增；三人最小开局、人数分配、任务数量和位置、晋升冷却仍为测试参数，不能视作原版确认值。

LAB_START 接受可选 boolean spyMode。省略时保持既有兼容默认（EXTENDED=true，QUICK/FULL=false）；显式 true/false 独立于 suite。EXTENDED 原有最少3人约束不变；任意 suite 开启间谍至少3人。模式随 generation 锁定。真实身份仍仅由服务端分配，客户端只显示模式。任何工程 suite 中的间谍有一项不计团队进度的私人 WIRE 任务。关闭间谍不关闭 EXTENDED 的辅助能力。

## 结束和故障反馈

lobby.lab.lastEnd: {generation, reason} 或 null。generation 是刚结束的代次，reason 为 HOST_RESET、PLAYER_LEFT、PLAYER_EXPIRED、ROOM_IDLE 或 RUNTIME_FAILURE。不包含玩家ID、具体异常、隐藏角色或私人数据；新一局清空。ROOM_IDLE 清理整个房间时可能不存在接收者。准备状态重置与旧代次失效沿用既有逻辑。大厅和工程页均显示中止原因。

服务端默认时间取 node:perf_hooks 的 performance.timeOrigin + performance.now()，不依赖每次 Date.now()，避免墙钟调整使行动计时、连接租期或限流倒退。测试注入时钟不变。后续投影读取验证 round.self.id 与 spatial.self.id；投影异常、tick 失败、连接同步失败只中止对应工程房间，其他房间继续运行。直接读取错误投影返回 503 LAB_RUNTIME_FAILURE；已经由 sweep 中止的请求可能返回 LAB_NOT_STARTED 或 LAB_GENERATION。该措施不能保证任意注入的媒体模块或进程级故障都被隔离。

## 回归记录

```sh
npm run test:room-runtime
npm run verify:delivery
```

Node.js 22.16.0：重构子集27项既有 + 7项新增 = 34/34。原生实际 TCP/HTTP 与 Rooms/crypto，故障测试明确使用 match double；未恢复的 CLI fixture 导入为本地 stub，非远端代码。连接器 JS：5项间谍集成 + 15项房间回归 + 6项指令/预测回归 + 7项页面脚本 + 8项HUD = 41/41。页面使用模拟 DOM 与网络；领域运行使用确定性 crypto/clone 替代。合计75项不同用例。完整 checkout、npm run check、真实浏览器和第三方库验收未完成。

Exact native Git blob manifest:

```text
41254332b1faf87bf4394f8d49fb57dfc567cdbc client3d/scene-bundle.mjs
ba693789a3d1b772be51ee0793ab81ec0581ec80 client3d/scene-package.mjs
09ac7b672ff09430c1d2517a1e234cacef164d63 public/exile-mode.js
37947c24d7bd042a0a1bde2a7082f9e5a974b915 public/lab-lifecycle.js
c0e74f3711e3e5d425f807e84562a4c506c117ab public/lab-summary.js
836af45de0b6a1494fbd04f9c2a5e52285972436 src/clock.mjs
87bfb2206447bf716cc3c3b32441843c58af034d src/lab-stream.mjs
f2ab33f67b17f0e9f687b46bedb8bb917da36840 src/room-stream.mjs
7865ef054438923174277a76fb6a37d47fa45e3d src/rooms.mjs
b57e32151c64a52a8218545c8b11e0b10811d131 src/rules.mjs
7707af669e4c36ce1bcb7e06eca788b535e0288c src/scene-candidate.mjs
c208b6bbc329831e26c12473103943c39d567507 src/server.mjs
ab9539b9e74205081d07c6384d02d90229b1efd2 src/socket-sessions.mjs
2eb19761ae7cce5f6a915c2201185324109bb2b4 test/delivery-runner.test.mjs
d65e99e877fa43e74e11d7269138b20a792e6a32 test/exile-display.test.mjs
fdda70285e9c08b12f975e9b9148c03527d69b52 test/lab-lifecycle.test.mjs
40aed27a9cb7e63d8d431b78c183b3f968714752 test/room-runtime.test.mjs
7e4f172ae3cee1cc62b48bb020ed4d90bc83ef6d test/runtime-resilience.test.mjs
820c455548e746ab7735c4122c03b8223fc1bee4 test/scene-bundle.test.mjs
be8ed8129113cc6cabec1017b9c5f48d5a664900 tools/verify-delivery.mjs
dcc26737da4a95b7579c859e5ecb5769e400ebde tools/verify-scene-package.mjs
```

本地 package.json 和未使用的 fixture stub 不计入哈希清单。完整游戏仍需同版本地图实测、两类任务交互证据、素材及第三方依赖构建；门禁保持。

## Stage 31：实时推送租约

NDJSON / Socket.IO 的 labFrame 在续期前执行目标房间的过期检查（包含所有座位、空闲截止、房主迁移），再次检查代次，再延长当前座位。过期座位不因下一帧复活；其他座位过期导致的旧代次也不会继续推送。正常高频帧不重复同步连接集合；实际在线状态变化才同步。投影异常结束对局时立即更新媒体策略。此为联机工程修正，不改变原版规则。
