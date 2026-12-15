# 当前 V1.0 验收入口

现行命令为 npm test、npm run check、npm run verify:delivery -- --browser。以下旧阶段记录仅供历史查阅，其中 test:* 专项命令已退役，不能直接复制执行。Rapier 不再属于 V1.0 交付门禁；可选独立探针仍可单独运行。npm 锁文件中的平台可选依赖允许不安装，但已安装版本及锁文件完整性必须正确，真实构建仍须通过。未构建和未实测项目必须报告阻塞。

# Stage 18: 连续验收与故障隔离

## 执行方式

需要完整仓库和 Node.js 22+。各可选包应先按各自说明安装锁定版本的依赖。本工具不会自动安装。

```sh
npm run test:command-fences
npm run verify:delivery
npm run verify:delivery -- --browser
```

按计划依次执行 root check、scene build、HUD build、Socket.IO build/native、voice build、Rapier native；传入 --browser 时再执行浏览器大厅检查。每个独立步骤记录 PASS、FAIL 或 BLOCKED；缺依赖或某一步失败不会跳过其余独立检查。退出码 0 = 已选步骤全部通过，1 = 存在失败，2 = 无失败但有阻塞。每项有超时。依赖预检检查已安装包的版本，而非仅检查目录存在。浏览器检查不等于真机或真实语音测试。即使全部 PASS，productionAllowed 仍为 false。

## 协议升级

LAB_START 必须携带当前 lobby.lab.generation；VOTE 消息必须携带当前 meeting.deadline 对应的 voteDeadline；CANCEL_TASK 消息必须携带当前 activeTask/activeDefuse.sessionId。三项服务端校验都不可省略。旧工程调用方须同时升级。详见 NETWORK_PROTOCOL.md。

## 本轮执行证据

- Node.js 22.16.0：27/27；既有 18 项（场景资源包 8、明暗牌显示 4、生命周期辅助 6），新增 runtime-resilience 5、delivery-runner 4。实际运行 Node HTTP、NDJSON 和 Rooms，使用故障注入 match/voice double；本地仅为重建子集，未调用的 CLI fixture import 为本地 stub，未上传该 stub。runner 测试为步骤执行注入和实际文件预检，不是全部构建的真实执行。
- 连接器 JS：60 项不重复用例通过。4 项 command-fences（实际 fixture 域模块）、15 项房间/完整任务/扩展房间、12 项预测/实时/对局会话、5 项明暗牌、7 项页面生命周期、8 项 HUD、3 项 socket-room、6 项 voice-room/hub。按本轮候选修订分组执行；新增四项 command-fences 在原子开局修复后复跑。使用确定性随机/哈希/clone 替代和 DOM/fetch/timer 模拟，不计为原生浏览器或真实网络验收。
- 共 87 项不同用例执行通过。新增 15 项根测试，声明 236 根 / 239 含可选。未运行完整根套件；不能将声明数量当作通过数量。

## 本地已核对的 Git blob 哈希

```text
41254332b1faf87bf4394f8d49fb57dfc567cdbc client3d/scene-bundle.mjs
ba693789a3d1b772be51ee0793ab81ec0581ec80 client3d/scene-package.mjs
09ac7b672ff09430c1d2517a1e234cacef164d63 public/exile-mode.js
37947c24d7bd042a0a1bde2a7082f9e5a974b915 public/lab-lifecycle.js
87bfb2206447bf716cc3c3b32441843c58af034d src/lab-stream.mjs
f2ab33f67b17f0e9f687b46bedb8bb917da36840 src/room-stream.mjs
3fcbde746437a3550cb6dc9c788e6f60d98bb241 src/rooms.mjs
b57e32151c64a52a8218545c8b11e0b10811d131 src/rules.mjs
7707af669e4c36ce1bcb7e06eca788b535e0288c src/scene-candidate.mjs
847e10e4a9ac16c38b7b661b26d88a7e5e08431a src/server.mjs
ab9539b9e74205081d07c6384d02d90229b1efd2 src/socket-sessions.mjs
2eb19761ae7cce5f6a915c2201185324109bb2b4 test/delivery-runner.test.mjs
d65e99e877fa43e74e11d7269138b20a792e6a32 test/exile-display.test.mjs
fdda70285e9c08b12f975e9b9148c03527d69b52 test/lab-lifecycle.test.mjs
7e4f172ae3cee1cc62b48bb020ed4d90bc83ef6d test/runtime-resilience.test.mjs
820c455548e746ab7735c4122c03b8223fc1bee4 test/scene-bundle.test.mjs
be8ed8129113cc6cabec1017b9c5f48d5a664900 tools/verify-delivery.mjs
dcc26737da4a95b7579c859e5ecb5769e400ebde tools/verify-scene-package.mjs
```

以上 18 个文件均以 git hash-object 对本地原生测试相关源码核验并与候选 Git 树逐项比较。完整仓库下载及 npm 依赖仍受 DNS 阻塞；没有验证真实 WebRTC、Three.js、Socket.IO 或 Rapier 运行。历史浏览器环境存在管理策略阻止启动的问题，本轮未声称重新验收浏览器。

## Stage 25–26：性能回归与验收入口

- `npm run test:performance`：房间认证只检查目标房间，周期 sweep 仍清理全部；任务计数/个人任务索引；轻量 presence（不渲染任务挑战、不携带角色或选票）；重复连接集合不触发权限重建。
- `npm run check:source` 自动发现维护目录下的 JS/MJS/CJS，包括新增测试；排除依赖、生成 bundle 和构建目录；缺目录或意外符号链接即失败。根 check 先运行该检查再执行 node --test。
- `npm run verify:delivery -- --browser` 增加 browser-hud；必须本次 hud-build PASS，否则 BLOCKED。浏览器验证两种手机横屏尺寸、HUD 不渲染未经批准地图、私人笔记隔离、摇杆移动/释放、会议投票与重开前重置。需本机安装 Playwright/Chromium；工具不安装依赖、不启用外部联机、不申请麦克风。
- 原版地图、任务、素材、真机性能、真实语音仍须单独验收。所有自动步骤通过也不代表允许正式发布。

## Stage 32：验收归属与未覆盖项

验收计划增加独立 `replica-readiness` 结构检查。结果记录运行时 Node/平台/架构、检查前后的 Git HEAD、工作树洁净状态和 package 版本。只有同一干净提交、相同版本且所有选定检查 PASS 才标记 selectedChecksComplete；源码未提交、无 Git 工作树、检查期间版本/HEAD 改变等均使归属不成立，退出码 2（存在失败时仍为 1）。所有 FAIL/BLOCKED 项与未选的浏览器项继续出现在 notCovered。这里的 Git 归属不能证明第三方依赖树可重现，也不能替代实际原版、设备及媒体验收。报告仍始终 productionAllowed:false；不启动生产服务、不自动安装依赖、不部署。

## Stage 36：依赖锁文件验收

对声明了 dependencies/devDependencies/optionalDependencies 的可选子包，交付预检要求 npm lockfileVersion 2/3、锁文件根包 name/version 与 package.json 一致、依赖声明精确一致、直接包记录版本与固定版本一致，并继续核对实际 node_modules 直接版本。缺失或损坏 lockfile、声明漂移、直接包版本漂移均 BLOCKED。此检查不代替 `npm ci`、完整 transitive integrity 检查或原生构建；当前可见子包尚无 package-lock.json，因此真实场景/语音/Socket.IO/Rapier 构建将保持 BLOCKED，不能用仅有直接版本号的 package.json 宣称可复现。不会自动生成伪锁文件或联网安装依赖。

锁文件检查同时核对 lock 根包 name/version、dependencies/devDependencies/optionalDependencies 的精确声明，以及所有 node_modules 传递依赖的版本、HTTPS resolved、SRI integrity 及实际安装目录中的包版本。不会将 package-lock 文件存在本身视为完整可复现证明。


## Stage 37：根项目锁文件与离线安装

根项目没有第三方依赖，已由 npm 10 在离线模式生成 v3 `package-lock.json`。交付计划新增 root-lock 步骤，先执行离线干净安装，再执行 root check。锁文件验收对根包也强制执行；可选子包还逐项核对所有 node_modules 锁记录的版本、HTTPS resolved 和 SRI integrity。没有生成第三方依赖的虚构锁文件。

```sh
npm ci --ignore-scripts --offline --no-audit --no-fund
```

根项目离线安装通过不代表 Three.js/Socket.IO/mediasoup/Rapier 子包已经可安装；它们仍因没有真实 package-lock 和 npm Registry 不可达而 BLOCKED。


## Stage 38：完整 HTTP 入口的连接复用回归

新增真实 `createApp` HTTP 测试：同一个 keep-alive socket 连续提交超限 chunked JSON、健康检查、不支持的媒体类型和第二次健康检查。要求 413/415 错误正确返回、请求体排空、同一 socket 继续可用。测试走真实 `node:http`、真实 `Rooms` 和服务端请求处理器，不是独立 parser stub。该测试已纳入 `npm run test:server-hardening`；当前由于无法克隆完整仓库，尚未在本轮本机执行。

Workspace/link package entries are rejected rather than silently skipped; optional packages are expected to resolve from registry tarballs. A future workspace migration must add an explicit reviewed schema and lock validation.


## Stage 40：地图资产许可溯源字段

地图 GLB 候选与角色 GLB 候选统一要求 `licenseRecord`：非空、最多 1024 字符且不含控制字符；结构审计仍要求对应 REVIEW 证据。该字段只保证存在可追溯的审计索引，不把文本声明自动等同于真实许可。现有 JSON-only 测试夹具已明确标注为 synthetic，不作为可发布素材。


## Stage 41：纯几何边界回归

`test/spatial.test.mjs` 增加墙体数量/外边界约束和描述符隔离测试；`test/prediction.test.mjs` 增加 movementDelta 有限输入溢出测试。无需 Rapier/WASM、Three.js 或原版地图即可执行。


## Stage 42：规则与门禁证据台账

`npm run replica:readiness` 在地图覆盖报告后追加 R01–R21/G0–G5 证据台账。该工具校验条目完整、来源引用有效；没有带 SHA-256 的审核证据和测试引用时，不允许规则变为 VERIFIED，也不允许门禁变为 PASSED。台账结构健康与游戏可发布是两个不同结果。


## Stage 43/45：证据包与任务覆盖

`evidence:verify` 对离线资料包执行安全路径、媒体签名、真实 SHA-256、字节数、版本关系及引用 ID 校验；输出 R/G/task coverage，但永远保持 contentReviewed=false、releaseAllowed=false、productionAllowed=false。九类任务分别需要 START、CORRECT_ACTION、INCORRECT_ACTION、COMPLETE、INTERRUPT、TIMEOUT 六类观察。跨版本和未知版本资料不计入目标基线。


## Stage 44/46：拓扑报告与房间 HTTP 合同

- `map:topology` 输出八房间路由邻接、任务分布、出生/会议席位分布和通道图分量；候选房间连通性改为 BFS 校验。所有结果标记 STRUCTURAL_ONLY。
- `test:native-http` 增加 createApp 房间合同：创建/加入、独立 bearer、未授权拒绝、跨 Origin 拒绝、非房主启动拒绝，以及房主 START 被 REPLICA_NOT_VERIFIED 门禁阻止。


## Stage 47–48：手机横屏布局与十人隐私合同

- 可选 Playwright HUD 验收增加横屏断言、根节点无水平溢出、视口高度、safe-area 顶部内边距、摇杆/摇杆钮尺寸、touch-action 和所有可见 HUD 按钮至少 44 CSS px。仍需本机 Playwright/Chromium 和 HUD 构建，未执行不计通过。
- 十人原生 HTTP 流测试进一步验证每个座位只收到自己的任务列表：特种兵六项工程任务、内鬼零项；任务投影只包含 id/type/completed，任意两名玩家的任务 ID 不交叉。仍是工程夹具验收，不代表原版任务分配规则已核验。

Evidence intake also bounds manifest reads before allocation (2 MB) and rejects manifest symlinks; artifact hashing remains streamed with stable-file checks.


## Stages 50–54：请求解析、SFU 生命周期、会议及房间租约

- JSON 请求解析使用 UTF-8 fatal decoder；非法/截断 UTF-8 和 BOM 拒绝为 INVALID_JSON，保留字节大小限制及错误请求体排空策略。原生 HTTP 回归检查 400 后同一 Keep-Alive socket 仍可复用。
- VoiceHub 对 mediasoup router 对象建立独占归属；同一个 router 实例不能被多个房间共享。重复实例会被拒绝，但不得关闭其原房间的 router。房间释放/重置时释放归属。
- VoiceHub 增加席位级 LEAVE 竞态测试：共享 router 初始化期间离开只撤销该席位旧 lease，不影响其他席位；离开后显式重新 JOIN 可获得新 lease。
- Meeting 增加 2–10 人期限矩阵，验证构造参数快照、私有选票、可更改选票、禁用提前结束及精确投票截止。
- Rooms 增加房主转移、离线 grace 与 idle deadline 边界测试；所有断言均使用注入的单调时钟。


## Stage 50–54 verification boundary

The eight new regression tests are committed and included in existing `test:server-hardening`, `test:voice-control`, and `test:room-runtime` scripts. Connector syntax checks are not counted as native test passes. Full Node execution and real mediasoup/HTTP integration remain pending a complete checkout.


## Stages 55–60：语音降级、任务答案保密、十人隐私与发布门禁

- VoiceClient 麦克风权限请求被拒绝时保留已建立的 listen-only 接收会话，允许用户再次请求麦克风；若已经取得音轨后发生发送链路错误，仍执行完整 abort/LEAVE。旧 epoch 传输的迟到 failed 事件不能关闭新 epoch。
- PASSWORD 工程挑战不再在 clues 中逐位输出答案。新线索只给出中间位数字及首尾大小关系；三位数字各不相同，线索可唯一解码。新增 1000 组确定性随机挑战唯一解测试。
- TaskBook 的 definition.view 只能接触 challenge 数据副本，不能通过展示函数修改服务端权威任务状态。
- 十人矩阵新增跨座位任务 ID、任务会话和会议选票隐私测试；每名玩家只能看到自己的任务和 ownVote，不得读取其他座位投票。
- Playwright HUD smoke 改用 FULL 工程任务集，增加密码任务真实交互、服务端序列递增、关闭任务和 44 CSS px 触控目标检查。仍需本机 Playwright/Chromium 与 HUD bundle 执行。
- 发布门禁由单独的 G1–G5 改为完整 24 项：5 个阻塞门禁 + R01–R19 共 19 条关键规则。R20/R21 为非阻塞工程/范围条目。关键规则只有 VERIFIED 且具备完整审核记录才可解除阻塞；G0 只能是 SCOPED，G1–G5 只能在带审核记录时 PASSED。test:release-gate 集中回归门禁与基础服务合同。


## Stages 61–62：任务挑战生成矩阵与会话 TTL

- FULL profile 新增 1000 组固定种子生成测试，逐组检查 WIRE 端点集合、PASSWORD 唯一解、BUG_SEARCH 目标私有性、MOTOR 参数范围、ARCHIVE 值域、PIPE 初始不可解及 BOMB_DEFUSE 参数范围。
- TaskBook 新增 TTL 精确边界合同：expires 前一刻仍有效，expires 时 active 返回 null、step 返回 TASK_EXPIRED；同一时刻允许建立新 session，旧 session ID 不能复活或操作新会话。
- 新增 test:task-invariants，集中运行挑战生成与任务会话边界测试。

## F12 收尾：原生十人及 HTTP 联机验收（2026-12-15）

- 基于 0e24c87 的实际源文件依赖闭包，逐项核验 Git blob；Node 22.16.0 / npm 10.9.2。根 package/lock 离线安装成功。原生 test/ten-seat-matrix.test.mjs 19/19，通过两种任务胜利、明暗牌/间谍、投票、紧急任务、超时、重连和投影隔离；test/native-http-regression.test.mjs 与 test/http-room-contract.test.mjs 合计 6/6，真实 loopback TCP/HTTP 和 NDJSON。加上语音 8 项、键盘音效 3 项，本地重建子集 npm test 36/36，并非完整仓库测试。
- 一次性本地端到端实测：真实 createApp，十个独立 token，FULL 工程对局、明牌、间谍；116 次 HTTP 请求、十路当前状态流（另一次替换连接）、一次任务重连续做并完成、三次会议与投票、间谍晋升，十个客户端 HTTP 状态与 NDJSON 最终结算一致：SOLDIER / ALL_IMPOSTORS_OUT。注入确定性时钟和 RNG；游戏时钟 81300ms。不新增测试文件，不改变正式规则。
- 不等同于十人真人/原版对局；真实 SFU、浏览器完整构建、手机设备、九类原版任务与地图仍待验收。F02/F12/F14 不得据此标为完成。
