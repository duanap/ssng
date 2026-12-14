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
