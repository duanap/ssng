# 联机协议与权威状态

> v0.2 取证门禁：以 REPLICA_AUDIT.md 为先。当前暂停视觉与正式开发；未核验玩法数值和点位仅为旧试验方案，不是原版已确认规格。

协议版本 `1` 为待实现初始版本。示例为规范，不是已实现 API。传输 Socket.IO，HTTPS/WSS；所有请求经过 schema、身份、房间、阶段、速率和业务验证。Socket.IO 默认不保证事件必达，可靠命令需应用层幂等和 ACK；位置帧可丢弃，重连快照为事实来源（S09）。

## 1. 会话与命令外壳

匿名房间会话使用服务端生成的 `playerId`（不可猜测 ID）、席位号（可公开）、恢复凭证（至少 128 位随机，不出现在分享链接、日志、公共 payload）。房间码只用于寻找等待房间，不是恢复凭证。恢复凭证绑定房间/玩家/过期时间，可存于 HTTPS HttpOnly 安全 cookie 或短期安全会话存储（优先 cookie 并验证 Origin）；多标签同席只允许一个当前连接世代，旧连接撤销。禁止单靠昵称恢复。

```ts
type Command<T> = {
  protocol: 1;
  requestId: string; // unique per player/session, idempotent
  roomId: string;
  matchId?: string;
  phaseEpoch?: number;
  payload: T;
};
type Ack<T> =
  | { ok: true; requestId: string; revision: number; data?: T }
  | { ok: false; requestId: string; revision?: number; code: string; retryable: boolean };
```

创建/加入在尚无 roomId 的初始握手使用独立 schema，并有客户端生成请求 ID；服务端按初始会话去重。局内不接受自报 `playerId`/role。可靠操作以 `(playerId,matchId,requestId)` 去重，在本局生命周期保留有界 ACK 结果/业务操作 ID；相同 ID 不同 payload 拒绝。重试使用原 requestId；配置限制最大命令数与缓存；缓存淘汰后也需依赖业务唯一键确保任务、投票、开局与技能不重复生效。可靠命令 ACK 初始 3s，最多 2 次重试；刷新或重连先拉取快照，禁止盲重播旧阶段操作。

## 2. 事件表

| 方向 | 事件 | payload 重点 | 校验/效果 |
|---|---|---|---|
| C→S | session.hello/resume | protocol, clientBuild, credential | 建立或恢复身份、连接 generation，返回授权状态 |
| C→S | room.create/join | nickname, roomCode?, config? | 等待房间权限、席位、限流 |
| C→S | room.ready/settings/kick/leave/start | ready / config / seat | 权限、连接、版本，开局锁定配置；确认明确退出 |
| C→S | game.input | seq, axes, yaw, pitch, sprint, matchId, epoch | 非可靠高频；单调 seq、合法范围，丢弃过期/未来异常帧 |
| C→S | task.begin/step/cancel | taskId / sessionId, actionSeq, action | 服务端挑战、距离、状态和幂等 |
| C→S | ability.use | abilityId, targetId/regionId | 冷却、权限、阶段、距离、LOS；目标非法用通用拒绝 |
| C→S | passage.enter/exit | nodeId | 固定入口、合法出口边；服务端生成位置 |
| C→S | monitor.open/close | terminalId | 附近、存活、合法状态，有限频率订阅人数 |
| C→S | meeting.report/call | boxId / terminalId | 同一时刻只建一个 meetingId |
| C→S | meeting.endSpeech/chat | meetingId, text? | 当前发言人、合法阶段、文本限长及频率 |
| C→S | meeting.vote | meetingId, targetSeat/`SKIP` | 仅当前资格者一票、不可改、服务器计票 |
| C→S | meeting.inspect | meetingId, targetSeat | 私有一次机会、结果私发 |
| C→S | match.return | matchId | 结算后返房，重开清理 |
| C→S | state.resync | lastRevision, matchId | 请求当下完整授权视图，非全量原始状态 |
| C↔S | voice.* | 见 VOICE_DESIGN | 信令与阶段授权，服务端分配身份/transport |
| S→C | room.snapshot | version, host, seats, settings | 等待阶段公共信息 |
| S→C | match.snapshot | matchId, epoch, revision, public, self, visible | 每人独立快照，初始化/重连/丢包恢复 |
| S→C | game.frame | tick, serverTime, ackInputSeq, selfPose, visibleEntities | 全量授权可见集合（小房间），15–20Hz 可丢弃；不含不可见角色 |
| S→C | match.event | eventId, revision, type, allowedData | 可靠事件，仅发送合法投影；客户端去重 |
| S→C | task.state / meeting.private | session info / inspection | 单人私有状态，不能群发 |
| S→C | voice.policy | epoch, generation, capabilities | 当前可发布/订阅语音权限；服务端仍强制 |
| S→C | match.result/aborted | reason, permitted summary | 只触发一次；结算后才完整揭晓身份 |

初始业务错误码：`INVALID_REQUEST`、`UNAUTHENTICATED`、`ROOM_NOT_FOUND`、`ROOM_FULL`、`ROOM_IN_MATCH`、`VERSION_MISMATCH`、`NOT_HOST`、`NOT_READY`、`STALE_PHASE`、`ACTION_NOT_AVAILABLE`、`RATE_LIMITED`、`SESSION_REPLACED`、`SESSION_EXPIRED`、`INTERNAL_ERROR`。服务端详细原因仅写脱敏诊断，不向玩家暴露他人角色；不可区分隐藏身份的失败细节。可见自身冷却通过私有状态展示。

## 3. 状态投影示例

```ts
type PlayerView = {
  protocol: 1;
  roomId: string; matchId: string; phaseEpoch: number; revision: number;
  public: {
    phase: 'INTRO'|'ACTION'|'MEETING'|'RESULT'|'ABORTED';
    activeMs: number; actionRemainingMs: number;
    taskProgress: { done: number; total: number };
    emergency?: { publicPointIds: string[]; remainingMs: number; completed: string[] };
    meeting?: { id: string; stage: string; speakerSeat?: number; remainingMs: number; submittedCount: number };
    publicSeats: { seat: number; nickname: string; status: string }[];
  };
  self: { seat: number; role: string; abilities: unknown[]; tasks: unknown[]; life: string };
  visible: { entities: { id: string; kind: string; pose: unknown; seat?: number }[] };
};
```

上述为概念类型，正式实现需 discriminated union 精确 schema。`publicSeats.status` 在 ACTION 阶段仅公开原版允许的状态（默认不公开未发现的出局/断线原因、不让全局 HUD 得知隐蔽淘汰；会议才公布允许的出局席位），不得直接映射内部 life。大厅连接状态可以公开。`self.role` 和 `self.tasks` 仅本人；`self` 仅在已授权角色中包含普通内鬼队友、技能状态和查证结果。`visible` 每帧是当前完整可见集合，失去可见性立即清理。公共计数只在规则规定时更新，不发任务完成者、淘汰者 ID、秘密队友或全局事件日志。服务器必要随机种子和未揭晓身份不得出现于静态资源、浏览器 storage、source map、声音事件、错误码或调试接口。

## 4. 时间、重连与缓存

- 服务器 tick 时钟是单调时间。客户端通过 ping/pong 估计偏移，仅用于 UI 计时、插值，不可修改判定。`revision` 单调递增用于全状态，`tick` 用于位置帧，`phaseEpoch` 换阶段递增；按 matchId/epoch 丢弃旧消息。
- 输入建议 20–30Hz，限制 40Hz 短突发，过 250ms 未收到新合法输入时服务端清零。位置快照初始 15–20Hz，拥塞时丢弃过期帧，不排队无限累积。
- 重连使用服务器内存会话与重新投影快照；可选 Socket.IO connection state recovery 只用于不含过时私密权限的数据，不能自动恢复历史私有帧或媒体订阅。实现建议禁用对游戏私有房间的包回放，统一 resync。验证会话后返回当前 life、任务、冷却、会议、可见集合，清空本地预测队列和过期 UI。
- 90 秒内恢复；刷新、切网络、iOS 后台挂起后重新建立连接；超时按规则弃置。重连必须先撤销旧连接和旧 voice generation，再创建新 transport。
- 服务端事件发生在单进程；进程重启导致局中断，不保存跨进程恢复凭据。客户端检测 instanceId 变化后提示重建，不无限重试或假装恢复旧局。

## 5. 网络及容量目标

一局最多十人。初期普通游戏数据目标每客户端下行均值 ≤50 KiB/s、上行 ≤10 KiB/s（语音、资源下载另计）；以实际编码、典型多人可见场景测量。可靠命令 p95 往返在同区域测试 ≤250ms（网络条件需记录）；位置流不可阻塞投票/结算 ACK。先 JSON/紧凑字段验证可用，再根据实测决定二进制编码；不为了理论优化提前引入复杂协议。

## 6. 安全测试重点

逐一保存每种身份/阶段接收的消息进行反向字段检查；恶意客户端构造距离越界、非法目标、伪造时间/位移、重复任务、旧阶段投票、过期语音信令、重复恢复；测试断线与会议、炸弹截止并发，避免任一端因 ACK 丢失重复结算。详见 TEST_PLAN。

## 0.12.0-dev：移动指令入口约束

移动只能通过独立 labInput 接口（HTTP /api/lab/input 或 Socket.IO lab:input）。LAB_ACTION 中的 MOVE 在代次及事务序号校验后返回 USE_INPUT_CHANNEL (409)，不消耗事务序号，也不更改移动 ackSeq。内部 MatchSession.command 的 MOVE 保留给权威输入适配器和单元测试。保持原有30ms每玩家输入间隔。已通过实际本机 HTTP 红绿回归，不代表真实 Socket.IO 库验收。

## Stage 14 lobby takeover

When a new /api/stream subscription replaces one for the same authenticated token, the old reader receives a final NDJSON error with code TRANSPORT_REPLACED and ends. The browser marks the page replaced, stops automatic reconnect and polling, disables controls, suppresses queued work and ignores stale responses. Manual refresh can reopen the seat. This does not revoke the shared bearer token or undo already accepted requests; per-device authorization is not introduced by this change.

## Stage 15 明暗牌工程协议

LAB_START 可传 exileMode: OPEN 或 HIDDEN；仅房主，开局成功后本代次不可修改。省略字段兼容旧工程客户端（HIDDEN），本机页面初始选项为 OPEN；null 和其他值拒绝 INVALID_EXILE_MODE (400)。lobby.lab.exileMode 与每帧 exileMode 同步，重置后 lobby 字段为 null。现有 Round.lastExile 在 OPEN 时为 {id,role}，HIDDEN 时为 {id}；未放逐时 null。两端均不从玩家列表推断身份；新会议隐藏上一条公告。正式模式门禁不变。

### 0.18.0-dev 工程协议强制围栏

- LAB_START: {type:'LAB_START',generation:lobby.lab.generation,...}，旧代次或缺失 generation 返回 LAB_GENERATION (409)。
- LAB_ACTION.message: {type:'VOTE',target,voteDeadline}，必须为当前投票阶段且 voteDeadline 等于当前 meeting.deadline；错轮返回 VOTE_WINDOW，非投票阶段返回 VOTE_FORBIDDEN。
- LAB_ACTION.message: {type:'CANCEL_TASK',sessionId}，必须匹配当前本人 activeTask 或 activeDefuse；错会话返回 TASK_SESSION。上述动作拒绝不消耗外层 seq；合法的完全相同已接受请求仍按既有回执重放规则处理。
- 该工程版本要求前后端同时升级，不接受旧字段缺失的调用。大厅 voice/socket 可用性改变时更新 version。语音关闭后未完成的旧信令拒绝，后续语音请求返回不可用，其他房间通信继续。

## Stage 19 工程模式与结束反馈

LAB_START 新增可选 boolean spyMode，省略为 EXTENDED=true 或其他 suite=false。任意开启间谍的工程局至少3人，EXTENDED 仍至少3人。大厅 lab.spyMode 与逐玩家对局帧 spyMode 同步，重置为 null。lab.lastEnd 保存上一代次及中性原因（HOST_RESET/PLAYER_LEFT/PLAYER_EXPIRED/ROOM_IDLE/RUNTIME_FAILURE），新局清空，不含任何玩家ID和私有结果。逐次投影身份核对失败返回 LAB_RUNTIME_FAILURE 503 并中止该工程局。正式 START 门禁不变。

### Stage 21：任务内层回执

STEP_TASK / STEP_DEFUSE 在当前 sessionId 下对最后已接受 actionSeq 只允许完全相同的 JSON action 重试。相同内层序号、不同 action 返回 TASK_SEQUENCE_CONFLICT（409），不消耗外层 LAB_ACTION seq；完成紧急点后保留的最终回执也遵守这一规则。与外层回执一致，JSON 字段顺序应保持一致。开始新任务失败时不会清除既有紧急任务最终回执。这是工程传输一致性约定，不是原版玩法参数。
