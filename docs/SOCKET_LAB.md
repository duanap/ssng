# Socket.IO 联机通道（0.10.0-dev）

## 可选启动

Node.js 22+：

```sh
npm --prefix network install
npm --prefix network run build
npm run socket:lab
```

默认仍为 http://127.0.0.1:8080 ，两个独立会话加入同一房间后进入本机工程测试。可同时构建 client3d HUD；如已构建 media，使用 `node src/server.mjs --socket-lab --voice-lab` 可以启动两种可选实验。普通 npm start/npm run lab 不安装或加载 Socket.IO。依赖固定 socket.io/socket.io-client 4.8.4，构建产物 public/socket-bundle.js 不提交。未构建时显式启动命令拒绝运行；无需数据库、Docker 或付费服务。

## 通信协议

- WebSocket-only Socket.IO 路径 /ssng-realtime/，仅显式 lab 启用，同源和回环限制、拒绝代理转发请求，不提供公共 client bundle，不启用自动连接恢复。auth: token + generation，身份只由现有 Rooms 会话确定。
- lab:frame 私有全量快照（目标 20Hz），lab:input 独立移动序号，lab:action 原有 LAB_ACTION envelope 及回执。ack {ok:true,data} 或 {ok:false,error,status}。房间创建/加入、开始/重置、语音信令继续 HTTP。每个 tick 只推进一次房间，再分别投影两类传输。
- SocketSessions 最多128个实验连接；单连接每秒最多60个带回执请求；引擎包大小4KiB，连接尝试每10秒120次及引擎连接上限256。移动仍执行现有每玩家30ms节流。慢连接丢弃 volatile 快照，40次连续不可写时关闭。数值仅为本机工程配置，未压测。
- 同一 token 的 HTTP/NDJSON 与 Socket.IO 实时订阅互相替换；旧连接收到 TRANSPORT_REPLACED 后停止该代次的自动重连。重置、退房、代次变化会关闭旧连接。
- 浏览器收到第一帧后才可发送实时指令。Socket.IO 断线/超时或无法加载时，该局转回 HTTP/NDJSON；不缓存操作至下一局。若请求回执丢失且仍是同一活跃代次，HTTP 以相同 seq/message 重试，由现有 Rooms 回执去重。已替换、隐藏、退出或代次变化时不自动重发。
- 现有 Vue HUD 与旧测试界面共享一条实时连接，服务端依然是身份、任务、移动、结算的唯一权威。没有更改原版地图、角色规则、任务分配或正式 START 门禁。

## 验证

`npm run check` 是完整原生基础工程验收；可选真实 WebSocket 测试为 `npm --prefix network test`。本轮只实际执行了原生 Node.js 22.16.0 的 32 项专项逻辑测试（10 新增传输层 fake sockets/rooms 测试、22 既有回归），以及连接器 JavaScript 的 3 项真实 Rooms 内核与模拟传输集成、13 项旧房间回归。两项使用真实 Socket.IO 库和 HTTP 服务的测试已编写，未执行。尚未安装依赖、生成 lockfile、构建浏览器包或进行真实 WebSocket/手机/公网验收。

参考： https://socket.io/docs/v4/server-options/ 、 https://socket.io/docs/v4/client-options/ 。
