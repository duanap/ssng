# 安全、部署和运维

> v0.2 取证门禁：以 REPLICA_AUDIT.md 为先。当前暂停视觉与正式开发；未核验玩法数值和点位仅为旧试验方案，不是原版已确认规格。

## 1. 威胁模型

主要对手为使用浏览器开发工具、修改前端/Socket.IO 消息或恶意加入私房的玩家。目标：不信任客户端、隐藏身份和视野不泄露、阻止跨房间访问、重复指令、越权语音、非法移动及任务计分。无法绝对防止朋友线下串通、屏幕共享、客户端自动化、利用公开信息推断身份；不得宣传「完全防作弊」。

| 风险 | 必须措施 |
|---|---|
| 全状态泄露 | 每玩家投影 schema；私有角色、任务解答、seed、不可见位置禁止下发；测试抓取所有 payload；日志/调试接口/生产 source map 同样审查 |
| 位置和技能伪造 | 服务器计算移动、碰撞、视野、距离、冷却、资格；禁止信任客户端坐标/完成标志 |
| 跨阶段/重复消息 | matchId、phaseEpoch、请求幂等、业务唯一键、服务器单调时钟、原子提交、可恢复快照 |
| 越权语音 | SFU server-side ACL、epoch/generation、撤权 fail closed、单房间/席位隔离、测试恶意订阅 |
| 会话冒用 | 高熵恢复凭证、HTTPS、过期/轮换、旧连接撤销、Origin 白名单、cookie 安全属性；房间码不当身份凭证 |
| XSS/内容注入 | 昵称、房间码、聊天长度与类型约束；DOM 文本转义、CSP，禁止任意 HTML 或外链嵌入 |
| 恶意流量/内存膨胀 | 房间数量/用户上限、每连接和 IP 限流（考虑 NAT）、body/message 大小、队列和缓存上限、TTL 清理、握手防刷 |
| 资产及依赖 | lockfile、许可清单、依赖漏洞检查、构建 hash；不执行不可信模型中外部脚本，不在生产加载未知 CDN |
| 隐私 | 不录音，不收集真实姓名和精确位置；最小日志；显示麦克风状态；公开页面写简明隐私说明 |

建议初始容量与限流：房间总数默认 20（需实测并可配），昵称 1–16 Unicode 字符、文字单条 ≤120 字，可靠动作每连接 10/s 短突发 20，游戏输入单独 ≤40/s，加入/创建每 IP 10/min（配置），单条普通业务消息 ≤16 KiB、语音信令使用单独上限，异常消息拒绝并记录计数。精确数值是运维初值，避免以过严的限流破坏真实多人共享 NAT。服务器同时限制房间内存和任务会话数；不使用无界 Map。未实现容量实测前不得承诺具体并发上限。

## 2. 生产拓扑与配置

```text
Internet mobile browser
  | HTTPS / WSS 443
  v
Nginx (static assets + /socket.io + /api)
  | localhost application port
  v
PM2 single Node game process --> mediasoup worker(s)
  ^                             ^ public media UDP/TCP range
  |                             |
  +---- signaling --------------+---- WebRTC mobile browser
coturn <---- fallback TURN UDP/TCP/TLS with temporary credentials
```

单机 Linux（例如 Debian/Ubuntu），不使用 Docker/数据库/付费 GitHub 功能。Nginx 静态资源目录 `releases/<id>/public` + `current`；API/WSS 反代 Node 本地端口，保持 Upgrade、正确读超时和请求限制。Node 只监听 loopback（若媒体组件另行绑定公开地址，独立限制媒体端口）；PM2 fork 单实例，不用 cluster 模式共享内存。SFU worker 失败处理只影响受影响房间的语音，游戏转文字并提示；恢复须重建 transport 与权限。

建议 `.env.example`（示例，具体语法依实现）：`NODE_ENV`, `PORT`, `PUBLIC_ORIGIN`, `PROTOCOL_VERSION`, `ROOM_CAPACITY`, `ROOM_MAX_COUNT`, `VOICE_ENABLED`, `MEDIA_LISTEN_IP`, `MEDIA_ANNOUNCED_ADDRESS`, `MEDIA_PORT_MIN/MAX`, `TURN_URLS`, `TURN_SHARED_SECRET`, `SESSION_SECRET`, `LOG_LEVEL`。真实密钥通过部署机环境注入，禁入 Git/前端；TURN shared secret 只能在服务端生成短期凭据。实际端口根据媒体库版本选择共享 WebRtcServer 或端口范围，开防火墙前核验，不将假定端口当已部署值。

HTTPS 证书有效，WebSocket 跨域禁止，必要 CSP、Permissions-Policy `microphone=(self), camera=()`；禁止代理将凭据/语音信令完整写入访问日志。资产 hash 文件长缓存，HTML 不长缓存，版本不匹配提示刷新。预发布环境用独立域名和密钥，不能将开发调试能力带到生产。

## 3. 发布与回滚

1. 本地锁依赖安装、lint、typecheck、unit、integration、E2E、地图与资产校验、生产构建；保存命令、结果、commit/hash。无付费功能；本项目初期不要求 GitHub Actions，使用本地/自有服务器验收。
2. 上传已验证构建到新版本目录，校验静态文件及配置；先独立端口预检，不覆盖 current。真实 HTTPS 测试移动麦克风、WSS、TURN、外部网络及两部手机对局。
3. 启用维护模式拒绝新开局，等待现有房间结算（有明确管理员终止选项、需用户批准）。内存房间不能跨进程无损迁移；必须明示重启中断风险。
4. 停止旧服务/切换 current、启动新 PM2 进程，Nginx 配置语法检查后必要时 reload。验证 `/healthz`、`/readyz`、版本、WSS、建房/加入、语音、重开。
5. 失败时停止新实例、切回上一版路径、恢复兼容配置、启动旧进程并做 smoke；已中断的旧内存局无法恢复。保留发布前配置和至少两个验证版本，日志与密钥分开。

## 4. 可观测性与运行诊断

健康检查：进程存活、资源版本、地图/配置 schema、规则内核初始化、tick loop readiness；语音可独立降级状态而非假装正常。指标：房间/连接数、active match 数、tick 延迟分位数、CPU、内存、事件拒绝率、重连成功、语音 worker/transport 数、UDP/TURN 失败、退出后的资源释放。日志字段脱敏，按 requestId/roomId 哈希追踪，不记录恢复凭证、身份列表、完整语音内容或任务解答。生产调试指标限制本机或管理员认证访问。

## Stage 33：HTTP 请求与限流桶资源上限

- 每个远端地址的 10 秒请求窗口由 `RateLimitBuckets` 管理，默认最多 4096 个地址。容量耗尽时拒绝新地址（429），不淘汰仍处于保留窗口的桶，避免攻击者通过制造新地址重置其他地址的计数；周期清理与新键到达时均回收超过保留期的桶。
- 请求体仍限制 JSON 内容类型与字节上限；新增 chunked 超限、错误媒体类型、无效 JSON、标量 JSON及安全响应头回归。Node requestTimeout 保持现有值。
- 该限制是进程内、单实例保护；多实例需在受控网关实施共享限流。反向代理未信任 X-Forwarded-For，不能在未配置可信代理边界时直接改用该头。

## Stage 34：语音策略快照与异步撤权

- VoiceHub 在接收房间媒体策略时验证并深拷贝房间、代次、epoch、座位及订阅路由，冻结嵌套数组和成员对象；调用方之后修改原始数组/对象不能扩张发布权限或注入座位。无效/重复座位、断线发布、非法订阅目标均使 hub fail closed。
- 增加 SFU consume 正在等待资源创建时 epoch 变化的故障注入，迟到的 consumer 必须关闭且不能被注册。
- JSON_REQUIRED 错误在响应前 drain 请求体，避免不支持媒体类型的 POST 留下未消费 body；现有 chunked 大体积路径继续在读完后拒绝。

## Stage 35：独立 JSON 请求体解析器

将请求体解析从 server.mjs 抽离到无 HTTP/房间依赖的 `src/request-body.mjs`，用 `RequestBodyError` 明确传递 400/413/415。拒绝错误媒体类型、非法 Content-Length、过大 Content-Length；chunked 数据在第一个超限分块即停止缓存并切换 drain；仅接受 JSON object，拒绝数组/标量。上限强制为 1 byte–1 MiB，现有普通接口 4 KiB、语音接口 64 KiB。新增六项原生单元测试，便于不启动房间/媒体服务独立回归。

限流桶清理每个时间窗口最多完整扫描一次，避免容量饱和时每个陌生来源都触发 O(capacity) 的清理循环；新窗口第一次请求或周期清理完成回收。


## Stage 38：真实服务入口的 HTTP 连接复用

请求体拒绝回归扩展至 createApp 入口，验证 chunked 413 与错误 Content-Type 415 后同一 Keep-Alive 连接可继续请求健康检查。保持 Node 默认请求超时和现有 body 字节上限，不放宽代理信任或 API 限流。


## Stage 41：通用碰撞输入边界

- 碰撞几何仅接受最多 2048 个 AABB 墙体，所有墙体必须落在外边界内；这与地图候选 schema 的 2048 上限一致。输入墙体在构造时复制，descriptor 仍返回隔离副本。
- 共享 movementDelta 在有限输入乘积溢出成 NaN/Infinity 时明确拒绝，避免将无效变换继续交给服务端空间状态或本地预测。
- 这些是通用几何适配器约束，不包含原版地图尺寸、墙体或坐标，也不构成原版地图验收。


## Stages 50–52：严格 JSON 编码与语音路由隔离

请求体必须是有效 UTF-8 JSON 字节流；不能用替换字符修复非法编码后继续执行。语音 SFU router 是房间独占资源，不能被多个房间共享。初始化中的席位离开通过 lease version 失效，不关闭同一房间其他玩家正在等待的共享 router。


## Stage 55：麦克风权限拒绝与语音降级

麦克风权限请求在尚未创建发送端资源时失败，不应关闭已经正常工作的接收端语音。VoiceClient 现在将 getUserMedia 拒绝与发送链路故障区分：前者保留 listen-only 会话并允许重试；后者仍关闭整个过期/故障会话，防止 SFU 残留发送资源。旧 epoch 传输事件受 state identity fence 保护。
