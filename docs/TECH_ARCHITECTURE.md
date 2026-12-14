# 技术架构（手机优先）

> v0.2 取证门禁：以 REPLICA_AUDIT.md 为先。当前暂停视觉与正式开发；未核验玩法数值和点位仅为旧试验方案，不是原版已确认规格。

## 1. 选型与边界

| 层 | 选型 | 理由/限制 |
|---|---|---|
| UI | Vue 3 + TypeScript + Vite | 房间、菜单、任务和会议用 DOM，3D 用 Canvas；避免每帧写响应式状态 |
| 3D | Three.js WebGLRenderer + glTF | 小型室内地图与十人角色足够；优先成熟 WebGL 路径，不依赖 WebGPU |
| 碰撞 | Rapier JS/WASM 或经基准验证的同源简化碰撞实现 | 服务端权威与客户端预测使用相同地图数据；真实模型不决定判定 |
| 状态 | Pinia + 非响应式游戏循环 | UI 状态与高频移动、动画分开；快照只投影必要字段 |
| 规则 | 共享 TypeScript 纯逻辑、运行时 schema（如 Zod） | 状态机、时间、投票、任务、配置、序列化测试 |
| 服务端 | Node.js LTS + TypeScript + Socket.IO | 单进程权威房间，内存状态，支持恢复；具体依赖版本在 T04 验证后锁定 |
| 语音 | WebRTC + mediasoup / coturn | SFU 可由服务器强制订阅权限；TURN 覆盖复杂移动网络，先真机验证 |
| 测试 | Vitest、Playwright、协议模拟客户端 | 不依赖付费 CI、浏览器模拟不替代真机 |
| 部署 | Nginx + PM2（单实例）+ coturn | 单机轻量化；HTTPS/WSS，独立媒体端口，不引入 DB/Docker |

不要自行升级到尚未验证的最新主版本。用稳定 Node LTS、实际构建和手机兼容性验证选定 Three.js、Rapier、mediasoup、Socket.IO 版本，保存 lockfile 和 Node 版本文件。WebGL2/WASM、WebRTC 可用性需在目标手机探测；不支持的设备给出明确诊断，不宣称所有浏览器可玩。

## 2. 建议仓库结构

```text
impostor/
  AGENTS.md
  README.md
  docs/preparation/          # 本包，复核记录和设计变更
  apps/
    web/src/
      pages/                 # home, lobby, game, result
      ui/                    # hud, modals, meeting, tasks
      input/                 # touch / keyboard / InputAdapter
      scene/                 # renderer, camera, world, animation
      game/                  # prediction, interpolation, sync, view store
      audio/                 # sound / voice adapters
      net/                   # typed client protocol and reconnect
    server/src/
      rooms/                 # lifecycle, host, admission
      match/                 # authoritative actor, clock, transactions
      physics/               # collision and visibility
      tasks/                 # challenges, validation
      projection/            # per-player public/private projection
      voice/                 # policy + mediasoup adapter
      http/                  # health, readiness, config
      security/              # auth, rate limit, schemas
  packages/
    shared/                  # schemas, public types, config/map parsers
    rules/                   # pure rule transitions; server-only secrets boundary
    physics/                 # shared collision math, no private state
  assets/source/
  tests/{unit,integration,e2e,simulation}/
  scripts/                   # build, verify assets, deploy, smoke
```

使用 npm workspaces 或 pnpm workspaces（二选一，默认 npm 以减依赖）。共享包只导出客户端可知的结构，服务端私有规则、任务解答、随机种子不进入浏览器 bundle。纯规则可在服务端单元测试复用，不等于把所有规则状态发给客户端。ESLint、TypeScript strict、依赖锁定、格式化与本地 `npm run check` 作为交付门禁。

## 3. 模块与数据流

```mermaid
flowchart LR
  M[手机触控/界面] --> I[InputAdapter]
  P[桌面键鼠] --> I
  I --> C[客户端预测和消息层]
  C --> S[Socket.IO 接入与验证]
  S --> A[单房间串行事件队列]
  A --> R[权威规则/时钟/碰撞/任务]
  R --> V[逐玩家投影视图]
  V --> C
  C --> G[3D/动画/DOM 界面]
  R --> H[服务端语音权限]
  H --> F[mediasoup SFU]
  F <--> W[WebRTC 音频]
```

每房间由 actor/串行队列保证所有修改原子化；每 tick 执行输入采样、运动、碰撞、时间边界、命令、胜负、按授权发送快照。不能在多个事件监听器分别修改任务、会议和角色数据。语音资源异步变更有 `phaseEpoch` 和 generation 防止旧回调恢复权限。服务端保存必要完整状态；projection 层为客户端构造新对象，禁止把原始 MatchState spread 到网络包。

## 4. 实时移动与渲染

- 服务端 30 Hz 固定步长，15–20 Hz 位置快照；客户端渲染目标 60 FPS（低档 30 FPS），不让 Vue 每帧重建对象；批量处理角色变换和动画。
- 输入只发轴、yaw/pitch、疾跑和序号；服务端限制幅度、输入时间、变化率并做碰撞。客户端立即预测本地，收到 `ackInputSeq` 后重放未确认输入；小误差 100–150ms 平滑纠正，大误差/通道/重置立即对齐。远端位置按 100–150ms 插值缓冲（初始值），不对不可见角色无限外推。
- 慢速移动、相机回缩和碰撞使用灰盒验证。Rapier 不能替代网络一致性；固定地图、固定 dt、服务端结果优先。移动插值不影响权威命中、任务或视线。
- 视野：服务端依据合法玩家位置、相机角、距离、区域及障碍物做视线测试；受限任务玩家收到无活人位置的场景。若视野计算与画面不一致，优先不泄露并调试合法可见性。失去可见性立即移除代理、声音和标签；不能把全部角色发给客户端再隐藏。

## 5. 移动性能与降级

| 项目 | 目标和策略 |
|---|---|
| 低档渲染 | DPR 上限 1.0，动态分辨率、30 FPS 目标、关闭后处理/实时阴影，保留全部必要告警和交互 |
| 中档 | DPR 上限 1.5，60 FPS 目标，烘焙灯光、有限特效；温升/帧率持续下降自动降级，用户可选择画质 |
| 高档 | 可选 DPR 上限 2.0，仅在实测稳定设备开放，不作为首要开发目标 |
| 场景 | frustum/room culling、LOD、静态合批、instancing；KTX2 与 mesh 压缩；避免 10 个角色各自加载一份骨骼资源 |
| 主线程 | 每帧避免 DOM 重排、同步解析大 JSON；模型分段加载、减少 GC，WebGL context loss 触发可恢复重建 |
| 网络 | 位置快照紧凑；常规 HUD 数据事件更新；无视频流；音频独立信道 |
| 后台 | `visibilitychange/pagehide` 清零输入、暂停非必要渲染；游戏时钟继续；恢复完整授权快照并检查音频上下文 |
| 内存 | 退出释放 renderer/scene 资源，重开复用资产；避免每局增加监听器、材质、贴图或语音 transport |

性能按 TEST_PLAN 实机测量；浏览器 WebGL GPU 内存估计并非精确读数，不假称可获取所有设备精确显存。降低画质不允许增加视野、改变碰撞、移除身份相关信息提示或改变任务难度。

## 6. 生命周期与扩展性

内存房间不支持多 PM2 实例自动共享；初版只跑一份游戏进程，SFU worker 按 CPU 容量独立运行。扩容前先测 CPU、tick 延迟、内存和出口带宽，再设计房间分片/黏性路由，而不是提前引入 Redis/数据库。服务端日志不记录完整私有状态；metrics 只聚合房间、tick、连接、拒绝和语音资源数。发布采用版本化静态资源，客户端和服务端协议版本不兼容时禁止入局，提供刷新入口。
