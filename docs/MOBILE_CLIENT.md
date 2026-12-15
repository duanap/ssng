# 手机客户端与场景集成（0.9.0-dev）

## 运行入口

```sh
npm --prefix client3d install
npm --prefix client3d run build:hud
npm run lab
```

打开 http://127.0.0.1:8080 ，创建或加入同一房间、准备并进入本机工程对局。房主开局后点击「新版 HUD（需构建）」。不需要改变服务器协议或增加第二个快照连接。构建产物 public/client-bundle.js 被 gitignore 排除，仅回环 lab 可读取，普通服务不暴露。未构建时按钮提示失败，原测试页仍可操作。该流程的真实构建和浏览器运行尚未验收。

## 客户端模块

- client3d/game-model.mjs: 将服务器私有快照投影为手机 HUD；角色、晋升、行动计时、团队任务、本人任务、紧急任务、技能、会议及投票结果。命令根据最新 frame、generation、当前任务会话/序号或会议截止时间重新解析；断线、过期（1200ms）或操作进行中拒绝。具体距离及所有完成条件仍由服务端决定。
- client3d/mobile-game.mjs: 横屏优先的 Vue 组件。移动摇杆、独立视角拖动（水平和俯仰）、任务弹窗、会议及结算覆盖层，保留竖屏兼容。指针取消、后台、关闭 HUD、代次变化和禁止移动时释放输入。切回旧测试页可继续语音、文字、私人笔记。若已启用语音，HUD 显示麦克风/接收状态并允许关闭；无需新权限。
- client3d/task-overlay.mjs: 已实现六类工程任务的独立 Vue 操作面板；使用原有 taskCommand、当前服务端挑战与显示时钟。紧急光标的 UPDATE 仍复用宿主现有周期调度。
- client3d/browser-entry.mjs: 可选挂载入口；读取原 /lab 已连接的 SnapshotBuffer 和上下文、调用现有 action、InputState 和 pump，无第二条连接，无第二套权限规则。
- public/client-hud.css: 安全区、44px 触控尺寸、任务/操作两侧栏、场景区和弹窗；仅工程 UI 源码，不是原版视觉参考图。

## 场景与角色

MobileGame 的 scene 输入只允许由可信宿主提供。必须同时满足服务端 frame.state.sceneBinding.kind 为 REVIEWED_SCENE、generation、mapId、manifestSha256、assetSha256 全部匹配审核记录，并通过现有 readReviewedMap 的精确字节校验。当前 server 不提供任何 sceneBinding，所有 QUICK/FULL/EXTENDED 工程夹具均不会加载场景。失去连接、淘汰、会议或通道内，sceneFrame 清空当前可见角色。旧可见玩家立即过滤，角色数据只保留 id/坐标/yaw。该接口不是发布批准，不是防客户端篡改的服务器安全边界。没有原版地图资源。

client3d/motion.mjs 的 MotionTracker 根据渲染位置计算速度平滑、停步、传送重置；locomotion 采用迟滞阈值和播放速度边界。Three.js 渲染器调用角色实例的 animate 接口，处理 WebGL context lost/restored 和销毁清理。client3d/actor-model.mjs 的 prepareActorFactory 需要独立制作/合法授权且身份中立的 GLB、审核 SHA-256、明确待机与行走动画片段；SkeletonUtils.clone 为每角色复制骨骼，AnimationMixer 管理过渡，实例销毁释放 mixer 和骨骼，共享资源由工厂统一释放。原始模型及动画未提供，所有速度和过渡配置仅为渲染工程参数。

## 验收边界

本轮真实 Node.js 22.16.0：7 项 HUD 及准入测试、3 项动画逻辑测试、12 项既有任务/辅助能力回归全部通过。12 个执行相关源码/测试 blob 哈希与候选树完全一致。另在连接器 JS 环境通过 3 项真实房间内核与 HUD 指令集成（使用 deterministic crypto/clone stand-ins）。新增 HTTP 资产门禁测试未执行。完整 Vue 构建、WebGL、模型动画、真实手机触控、实际音频与原版地图几何未验收。正式游戏、生产启动和发布门禁均不变；不使用付费 GitHub 功能。


## 游戏音效（F10）

现有手机 HUD 的操作区提供开启/关闭音效，默认关闭，由玩家点击后创建 Web Audio 上下文。采用独立原创合成短音，仅用于自己的服务端确认位移、个人任务完成、已确认技能、会议及结算；不依据其他玩家位置、隐藏身份或投票生成声音。失去最新状态时静音，卸载时关闭上下文。与语音接收/麦克风相互独立，不请求新增权限。音色和步频是工程提示音而非原版取证结果；仍需实际手机试听和 WebRTC 共存验收。


## 桌面兼容输入（F09）

新版 HUD 支持 WASD/方向键移动，Q/E 转向，仍使用相同服务端权威输入接口。斜向输入限制为单位向量；按键松开、切换触屏操作、任务/会议、断线、失焦和页面隐藏时释放输入，不抢占输入框。触屏摇杆和视角滑动保持原有行为。原生模块回归通过，真实 HUD 浏览器联调尚待完整构建与环境恢复。

补充实测：Chromium 144 独立浏览器组件验证中，真实键盘输入、输入框隔离、权限失效停止均通过；实际 Web Audio Context 在用户点击后运行，AnalyserNode 检测到五种音效均有非零音频信号。未连接完整游戏服务，未加载真实 Vue HUD，未验证手机扬声器、麦克风或实时语音。完整联机验收仍待真实依赖和环境。
