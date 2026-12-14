# 语音通信、会议权限与移动降级

> v0.2 取证门禁：以 REPLICA_AUDIT.md 为先。当前暂停视觉与正式开发；未核验玩法数值和点位仅为旧试验方案，不是原版已确认规格。

## 1. 方案

网页语音是核心功能，不使用视频、不默认录音。选 WebRTC + mediasoup SFU + coturn，服务端拥有创建 producer/consumer、暂停、关闭及订阅的权限。十人全互联 P2P 会增加手机上传、连接数和权限泄露风险，不作为正式方案；仅允许在技术样片做网络可用性实验。mediasoup 是媒体层，需要自行实现信令与业务权限。手机真实网络和音频路由必须先验证；SFU 的部署成本不可假定为零。

`getUserMedia({ audio: ... })` 仅在 HTTPS 或浏览器认可的安全上下文中，并由用户点击「开启麦克风」后请求；不申请摄像头。开启语音时恢复 AudioContext/HTMLAudioElement 播放（autoplay 可能需要手势）。拒绝、永久禁止、设备忙、音轨结束、WebRTC 失败均不阻止加入和完整投票，提供文字发言、重新授权指引、麦克风/扬声器测试。没有开启麦克风不得显示为已开启。

## 2. 权限矩阵（暂定网页规则，原版 R19 待核验）

| 阶段 / 身份 | 发布 | 收听 |
|---|---|---|
| 等待房间 | 连接玩家可自由发言；自行静音 | 房间所有已授权成员 |
| INTRO | 关闭 | 关闭 |
| ACTION 存活玩家 | 默认关闭（避免场外/全局交流影响推理） | 无语音；可听授权游戏音效 |
| ACTION 已淘汰/放逐 | 独立淘汰频道，可选发言 | 仅同频道淘汰成员 |
| MEETING / SPEECH 存活当前发言人 | 仅此人可发布给活人 | 活人频道当前发言 |
| MEETING / SPEECH 其他存活者 | 禁止 | 当前发言 |
| MEETING / VOTE 与 REVEAL 存活者 | 关闭 | 关闭 |
| MEETING 已淘汰/放逐 | 独立淘汰频道 | 仅淘汰频道，不向活人发言 |
| RESULT | 已连接成员可自由交流 | 房间所有已授权成员 |
| 离线 / ABANDONED / ABORTED | 关闭并销毁 | 关闭并销毁 |

会议活人语音与淘汰语音不能串线。游戏文字通道复用同一 ACL（包括发言阶段、限制发言人、离线处理）；ACTION 无存活者文字聊天，仅可看服务端公共提示。淘汰频道不得访问活人会议内容以外的私有信息。房主可以房间管理或本地静音，不可提升局内权限。第三方微信语音可由朋友自行选择，但不受游戏权限控制、可能破坏公平；不是原版内置语音的替代验收。

## 3. 信令和权限切换

1. `voice.join` 校验恢复会话、房间、matchId、phaseEpoch，服务器返回 routerRtpCapabilities 与 generation；浏览器初始化 Device。
2. `voice.createTransport` / `voice.connectTransport` 按 publish/subscribe 方向申请，验证 DTLS/ICE 参数与所属玩家；服务端创建受控 transport，使用短期 TURN 凭证。
3. `voice.produce` 只允许音频和当前阶段允许的发布者，服务器决定 appData.owner、channel 和 epoch；客户端提交 role/channel 不可信。发布权丧失后 server pause/close producer 并撤销 consumer。
4. `voice.subscribe` 仅可订阅服务器授权的 producer，服务端验证双方 current membership、phaseEpoch、generation、producer 状态。创建 consumer 初始 paused，客户端准备后 `voice.resumeConsumer` 再校验一次。
5. `voice.policy` 由游戏规则提交触发：先撤销上一阶段不允许的转发/订阅，再发布新策略、开通合法发布/订阅；过期异步回调立即销毁其资源。权限改变时本地同步停止旧音轨播放；服务端 ACL 是最后边界，不能仅靠按钮状态。无法撤权时关闭相关 transport，fail closed。
6. `voice.leave`、断线、切换房间、重开、恢复时关闭 producer/consumer/transport；恢复后按当前 generation 重建，不能借旧 consumer 听跨阶段音频。

保持麦克风轨道仅在明确用户同意且应用可见时可用；不允许发言时暂停/禁用本地轨道，UI 明确「未发言」。离房、退出、后台策略或权限撤回立即 stop tracks。若设备挂起，需要重新点击恢复；会议计时不因个体音频故障冻结。

## 4. 移动体验

- 音频优先 Opus，单声道，20–32 kbps 初始编码目标；开启回声消除、降噪、自动增益（浏览器实际支持检测）；不使用视频、空间语音或同时十路背景发言的行动模式。
- 在等待/结算频道通过本地单人静音、音量设置、语音活动提示管理音频；会议仅有当前发言人，避免抢麦。音效 ducking，必要告警有文字和图形替代。
- 网络切 Wi-Fi/蜂窝、后台、来电、蓝牙耳机、麦克风被系统回收：恢复游戏状态优先，音频显示「重新连接」或「文字模式」，不重复创建 producer；权限恢复仍须符合当前发言者。
- Android Chrome、iOS Safari 各进行双真机和跨平台多人会议测试。至少验证无权限、自动播放失败、TURN-only、断线重连、来电/后台、耳机切换。Playwright fake media 只覆盖流程，不代替真实权限及路由。

## 5. 运维与隐私

Nginx 代理信令，媒体 UDP/TCP 由 SFU 监听对外公布地址（NAT/防火墙配置）；coturn 支持 TURN UDP/TCP/TLS，短期 HMAC 凭证（不能写在前端），配额和防滥用策略；正式监听端口范围由 T04 实测及服务器配置确定。必须真实从外部网络验证，不只本机局域网。采集连接状态、RTT、丢包、媒体资源数量、码率聚合，不录制音频，不保存说话内容；不宣称端到端加密到其他玩家（SFU 会终止媒体传输加密）。网络诊断和语音权限记录按最小必要字段保存。
