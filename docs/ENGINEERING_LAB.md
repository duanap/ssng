# 工程联机测试入口（仅回环地址）

版本 0.4.0-dev。不是和平精英地图，不是正式可玩版本。仅为验证真实房间会话和已有规则内核，使用独立中性几何夹具。禁止部署或将此模式暴露给公网。原版规则和地图验收门禁没有放宽。

## 运行

需要 Node.js 22+，无第三方包。普通 `npm start` 仍只开放基础大厅；正式 `START` 一律拒绝。

Linux/macOS:
```sh
npm run check
SSNG_LAB=1 HOST=127.0.0.1 npm start
```

Windows PowerShell:
```powershell
npm run check
$env:SSNG_LAB="1"
$env:HOST="127.0.0.1"
npm start
```

工程 API 在 `http://127.0.0.1:8080`。只接受回环来源及回环 Host，拒绝常见转发头；启动时拒绝非回环绑定，NODE_ENV=production 继续禁止启动。不要配置反向代理。大厅仍用原有页面，工程对局不提供视觉替代地图。

## API

所有请求使用 JSON；会话令牌仅放在 Authorization: Bearer 请求头。各自创建/加入房间取得独立令牌，按既有 API 完成 READY。测试人数 2–10，角色分配和站位为夹具，不是原版人数配置。

| 请求 | 参数 | 说明 |
| --- | --- | --- |
| POST /api/create | name | 建立房间 |
| POST /api/join | code, name | 加入房间 |
| POST /api/command | type: READY, value: true | 准备 |
| POST /api/lab/command | type: LAB_START | 仅房主、全员在线且准备，返回 generation |
| GET /api/lab/state | 无 | 本人私有对局快照、generation、lastSequence |
| POST /api/lab/command | type: LAB_ACTION, generation, seq, message | 权威执行 |
| POST /api/lab/command | type: LAB_RESET, generation | 房主结束工程局，清除准备状态 |
| POST /api/command | type: LEAVE | 撤销会话；工程局安全重置 |

每个会话的 seq 从 1 递增；同序号且原请求消息完全一致可重传，返回同一确认与当前状态；同序号不同消息、跳号、旧 generation 拒绝。MOVE 内部另有移动序号。失败操作不消费外层序号。刷新后读取 lastSequence。断线宽限期内保留对局；会话过期或离房时工程局整体重置，非正式玩法的断线判定。正常游戏 START 仍锁闭。

示例消息（LAB_ACTION.message）：
```json
{"type":"MOVE","seq":1,"x":1,"z":0,"yaw":0}
```
```json
{"type":"BEGIN_TASK","taskId":"fixture-task-0"}
```
```json
{"type":"STEP_TASK","sessionId":"来自本人的任务确认","seq":1,"action":{"type":"CONNECT","left":0,"right":2}}
```
可用 MEET、VOTE、ELIMINATE、SABOTAGE、BEGIN_DEFUSE、STEP_DEFUSE、TEXT、NOTE 等已接入的域命令。读取本人 communication.epoch 后才能发当前阶段允许的 TEXT。NOTE 仅本人可见。其他四种新能力由调用方提供显式配置的独立集成测试覆盖，默认 lab 不虚构原版点位。

每个状态按本人投影，不返回其他玩家身份、任务答案、投票私有数据或隐藏位置。实验会话接口使用低频 HTTP 读取，并非最终 Socket.IO 高频位置同步或 WebRTC 媒体传输。测试场景没有正式地图、模型或触控 UI，不是游戏发布。

## Stage 5：本机手机优先交互测试页

Windows、Linux、macOS 通用启动命令（Node.js 22+）：

```sh
npm run check
npm run lab
```

打开 http://127.0.0.1:8080 ，两个独立标签页分别创建/加入同一房间，全部准备。每个标签页点击「本机联机测试」；房主在测试页点击「开始工程测试」。浏览器开发者工具可使用手机横屏尺寸模拟，但这不等于手机真机验收。仍只允许回环地址，不开放公网或局域网手机直连，不配置反向代理。

- 测试页面 `/lab`：移动摇杆、右侧滑动 yaw、键盘 WASD/方向键和 Q/E；不渲染地图、不模拟最终第三人称镜头。显示本人和服务端允许看到的玩家坐标、本人任务及公共目标。手柄操作、相机俯仰、场景渲染均待正式客户端。
- 支持电线、紧急光标、技能、报告、会议发言、投票、文字和私人笔记、结算及重置；普通任务与紧急任务不同时开启，开启任务时服务端立即清除当前移动输入。刷新后恢复自己的活动任务会话。默认夹具只有电线和紧急光标任务，其他任务判定器和能力仍由独立集成测试覆盖。
- `GET /api/lab/stream`：Bearer 认证，NDJSON `{type:'state',state:...}`，目标 50ms 一帧；服务器每轮对各活跃对局推进一次并独立投影。快照新增 revision；客户端拒绝旧 generation/revision/时间，移出视野的玩家立即消失，不外推。
- `POST /api/lab/input`：Bearer 认证，JSON `{generation,seq,x,z,yaw}`。独立移动序号（从 ackSeq+1 开始），不消耗 LAB_ACTION 外层序号；每会话最短 30ms，客户端约 67ms 发送，单请求在途，异常后重新取最新意图。移动过期由服务器处理，不信任客户端坐标。
- `LAB_ACTION.message` 新增 `{type:'CANCEL_TASK'}`，清除本人普通/紧急任务会话。快照新增 activeTask/activeDefuse（仅本人）、nearby、navigation。不得把测试坐标当成原版地图。
- 转入后台、指针取消、失去焦点会清除客户端输入；服务器仍执行输入超时、会议/任务和离线停止。快照流失效后回退低频 HTTP 查询，恢复时重新订阅。目标频率为工程配置，未进行真实带宽或多人浏览器性能验收。

正式 START、生产启动和原版复刻验收门禁仍关闭。当前实现为独立无依赖实验界面，不改变 Vue/Three.js/Rapier/Socket.IO/WebRTC 的正式技术路线。
