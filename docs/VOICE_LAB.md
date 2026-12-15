# 本机 SFU 语音实验（0.6.0-dev）

可选实验，不改变普通无依赖启动。采用 mediasoup 3.34.1 / mediasoup-client 3.26.0 的公开 API；依赖版本已核对公开包信息，当前环境未成功安装。没有生成 lockfile 或构建产物。Node.js 22+，实际 mediasoup worker 安装要求、系统库及音频设备需要另行验证。

## 本地启动

```sh
npm --prefix media install
npm --prefix media run build
npm run voice:lab
```

HTTP 默认 127.0.0.1:8080；媒体 WebRtcServer 仅绑定 127.0.0.1 的 UDP/TCP 44444（SSNG_VOICE_PORT 可在本机调整）。普通 npm start / npm run lab 不加载 mediasoup，不暴露语音 API 和 bundle。禁止反向代理或公网暴露；NODE_ENV=production 继续拒绝启动。

两个独立浏览器会话创建/加入同一房间，准备后进入本机联机测试，房主开局。实验语音按钮只在 voice lab 对局可用；启用语音不会申请麦克风。当前发言者必须再主动点击开启麦克风。会议阶段改变、对局重置或进入后台会关闭旧音轨及播放；权限改变后重新协商，麦克风需要重新点击。拒绝麦克风时仍可使用文字。

## 信令和权限

POST /api/lab/voice 使用房间 Bearer 会话；body 含 type、generation、epoch。actor、room 和 ACL 只从 Rooms.labMediaContext 取得，不信任客户端指定。可用 JOIN、CREATE_TRANSPORT、CONNECT、PRODUCE、CONSUME、RESUME、LEAVE。生产者仅 audio，禁用 SCTP；订阅按允许的 owner 选择而非任意 producerId。每玩家每方向至多一个 transport、一个 producer、每允许对象一个 consumer。服务器 consumer 初始暂停，浏览器创建对应接收端后再 RESUME。

VoiceHub 每个对局独立 router，VoiceSfu 以 generation/epoch 为授权围栏。Rooms 在规则状态和在线状态改变后同步可信 ACL；阶段切换先关闭旧资源、再允许新资源。异步创建晚到的资源关闭，过期消息拒绝；重开或退房销毁 router。媒体 worker 死亡关闭 hub 与服务。当前保守实现为每次 epoch 更新重建媒体连接，尚未测量会议语音切换耗时。

## 验收边界

本轮用模拟 mediasoup router/transport 与模拟浏览器 Device、媒体轨道验证信令和撤权逻辑；未实际安装、构建或启动真实 worker，也未验证音频包、浏览器麦克风、ICE/DTLS、音频自动播放、TURN、iOS 或 Android。coturn、公网部署、语音质量与长时稳定性仍待正式实现和验收。没有录音、不持久化语音内容。

技术资料： https://mediasoup.org/documentation/v3/communication-between-client-and-server/ 、 https://mediasoup.org/documentation/v3/mediasoup/api/ 、 https://mediasoup.org/documentation/v3/mediasoup-client/api/ 。

## Stage 13 lifecycle update

Browser voice policy is usable only while the current authenticated seat and generation have a connected, foreground, non-replaced game snapshot younger than 1200ms. On loss the existing local disable path stops microphone tracks and closes transports, attempts LEAVE, and requires manual re-enable. Do not interpret this client-side safeguard as server-enforced per-device token revocation. VoiceHub tracks per-seat leave versions across asynchronous room-router creation and dispatch; peer seats no longer lose their shared pending router. Six regression tests were added. Actual media worker, browser and TURN acceptance remain pending.

### 0.18.0-dev 语音故障隔离

VoiceHub 关闭、策略同步异常或可选 worker 故障时，HTTP 服务撤销 voice 能力、释放资源，保留房间和 HTTP/NDJSON 游戏。已在途旧信令不得重新激活语音。语音不自动重启；重新启用需服务重启。此轮为实际 HTTP 加故障注入测试，未启动真实媒体 worker。

## F11 麦克风协商中断修复

采集返回已结束的音轨时拒绝创建发送连接；采集后立即监听 ended，协商中断时释放当前音轨、传输和消费者并发出 LEAVE。迟到的发送协商不能复活旧会话。仅在发送 producer 已建立且音轨仍存活时显示麦克风开启。实际 Node 22.16.0 对两种缺陷先复现再修复，语音控制器 8/8 通过；使用模拟 SFU/Device 和 EventTarget，不代表真实语音网络、设备验收通过。

## F11 语音重启恢复

传输失败或麦克风结束时仍立即释放本地资源；重新启用需等待此前 LEAVE 请求结束，等待期间主动关闭会取消重试。页面复用失败后的语音控制器，避免丢失退出请求的等待状态。现有 Node 语音客户端、房间权限、信令 HTTP 与生命周期回归 20/20；实际媒体设备使用模拟对象，未验证真实 mediasoup、网络超时后的迟到服务器请求或手机设备。
