# 内鬼行动（Impostor Operation）开发准备包

版本：v0.2.0 · 2026-12-14 · 手机优先 · 原版专项核验修订；未冻结，禁止渲染

本包用于从零实现一个好友私房、3D 第三人称、网页实时联机的社交推理游戏。参照《和平精英》2021 年 4 月正式上线的八房间玩法，并把同年 6 月查证模式纳入完整版本目标。不是腾讯官方项目，不使用原游戏资产或标识。名称与各项暂定设计尚未由项目方最终锁定。

**最高优先级：先读 [REPLICA_AUDIT.md](REPLICA_AUDIT.md)。用户要求暂停渲染；只执行原版地图与规则取证。旧规则夹具不可用于正式实现。**

**阅读入口：先读本文件、PROJECT_SCOPE.md、GAME_RULES.md 和 RULE_VERIFICATION.md，再按 DEVELOPMENT_PLAN.md 执行。** 不要先画最终地图或大规模写代码。先确认原版规则、手机 3D 性能、真机语音链路及地图原始资料的可用性。

## 交付内容

| 文件 | 用途 |
|---|---|
| [PROJECT_SCOPE.md](PROJECT_SCOPE.md) | 产品目标、功能范围、优先级和非目标 |
| [REPLICA_AUDIT.md](REPLICA_AUDIT.md) | 最高优先级：原版证据、纠错与冻结门禁 |
| [GAME_RULES.md](GAME_RULES.md) | 旧隔离试验规则，待原版核验后替换 |
| [RULE_VERIFICATION.md](RULE_VERIFICATION.md) | 原版证据等级、待核验项、实测记录模板与变更机制 |
| [MAP_DESIGN.md](MAP_DESIGN.md) | 原版八房间截图观察、地图冻结门禁 |
| [TASK_DESIGN.md](TASK_DESIGN.md) | 九种任务的交互、挑战协议、完成判定 |
| [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md) | 角色、第三人称镜头、移动、动画、声音 |
| [MOBILE_UI_DESIGN.md](MOBILE_UI_DESIGN.md) | 手机横屏首要布局、会议、任务、触控与兼容 |
| [ASSET_LIST.md](ASSET_LIST.md) | 资产清单、命名、技术规格、授权与性能预算 |
| [TECH_ARCHITECTURE.md](TECH_ARCHITECTURE.md) | 前后端、共享规则、移动性能与模块边界 |
| [NETWORK_PROTOCOL.md](NETWORK_PROTOCOL.md) | Socket.IO 消息、权威状态、重连、幂等、信息过滤 |
| [VOICE_DESIGN.md](VOICE_DESIGN.md) | WebRTC/SFU、发言权、手机音频及文字降级 |
| [SECURITY_DEPLOYMENT.md](SECURITY_DEPLOYMENT.md) | 安全边界、部署、运维及回滚 |
| [TEST_PLAN.md](TEST_PLAN.md) | 自动化、多人联机、移动真机及上线验收 |
| [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md) | 研发顺序、依赖、阶段退出标准 |
| [AGENTS.md](AGENTS.md) | 仓库智能体规则 |
| [CODEX_PROMPT.md](CODEX_PROMPT.md) | 可直接交给 Codex 的执行指令 |
| [SOURCES.md](SOURCES.md) | 可复查的历史公告、攻略及技术文档 |
| [data/rules.dev-only.v0.2.json](data/rules.dev-only.v0.2.json) | 隔离技术试验规则；禁止正式使用 |
| [data/map.reference.v0.2.json](data/map.reference.v0.2.json) | 原版截图房间锚点及可见通路；不可生成正式地图 |
| [tools/validate_pack.py](tools/validate_pack.py) | 准备包静态一致性检查（不等于游戏测试） |

## 已确认与未确认

- 有历史资料支持：最多 10 人、两大阵营、八个房间、九类任务、会议发言和投票、明暗牌、双面间谍、查证，以及初期攻略中的技能机制。
- 本包的实现配置为 **provisional（暂定）**。4–10 人分配、8 分钟、技能射程、会议限制、平票、离线和地图几何等并非全部为原版已核实数值。旧原创灰盒已删除；新版地图 JSON 仅保存真实截图的近似像素锚点，非米制几何。
- 本包没有游戏源代码、GLB 模型、原版录屏、视觉参考图、实机性能数据或可部署服务；它们是后续研发交付物。引用链接仅供研究，不授权复制原游戏资源。
- 当前只允许取证；原版地图、规则、任务门禁未通过且未获用户渲染授权前，不得制作视觉图或正式开发。

## 如何使用

将本目录的内容放入新项目仓库（推荐先放 `docs/preparation/`，将 AGENTS.md 审核后放在仓库根目录）。把 CODEX_PROMPT.md 作为首次原版取证任务；先确认仓库及执行权限，再按阶段验证。正式规则冻结后新建正式配置，作为受类型、运行时校验和测试保护的单一数值来源；禁止直接转正 dev-only 夹具。不允许同时维护多份相互冲突的规则。

可运行 `python3 tools/validate_pack.py` 检查准备包内引用和数据结构。该工具只验证交付文档及参考数据隔离门禁，不能证明原版还原度、浏览器可玩性或网络可靠性。
