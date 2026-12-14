# 来源及研究边界

> v0.2 取证门禁：以 REPLICA_AUDIT.md 为先。当前暂停视觉与正式开发；未核验玩法数值和点位仅为旧试验方案，不是原版已确认规格。

核查日期：2026-12-14。历史玩法选取 2021-04-14 和 2021-06-23 更新节点，未全面核查之后所有客户端版本。下列链接用于复核、不是素材授权；文档规则是重新组织的项目规格，不是转载官方文案。

| ID | 来源（发布时间/性质） | 支持范围 |
|---|---|---|
| S01 | [4月14日版本更新预告，和平精英论坛/TapTap](https://www.taptap.cn/moment/131040674349845397)（2021-04-14 更新预告） | 首发最多 10 人、八区域、九任务、明暗牌、间谍模式、身份互不知晓及晋升 |
| S02 | [和平精英新玩法——谁是内鬼最全介绍，TapTap](https://www.taptap.cn/moment/132154768314336606)（2021-04-16 玩法介绍） | 8 分钟、会议、任务、武器、60/90 秒历史参考、双紧急点；间谍互知与 S01 冲突 |
| S03 | [6月23日版本更新预告，TapTap](https://www.taptap.cn/moment/156535828758136570)（2021-06-23 更新预告） | 查证、组排淘汰后限制信息、手枪调整、笔记、首次会议等待变更 |
| S04 | [游民星空：特种兵阵营玩法详解](https://www.gamersky.com/handbooksy/202105/1392006.shtml)（2021-05-27 攻略） | 6 分钟、五区域版本，与首发八区域资料不同；常规小游戏和淘汰后任务 |
| S05 | [游侠手游：专属地图](https://m.ali213.net/news/gl2104/602999_3.html)（2021-04-16 攻略） | 八房间、会议、8 分钟交叉参考 |
| S06 | [biubiu：特种兵玩法介绍](https://www.biubiu001.com/hpjy/30353.html)（2021-04-13 攻略） | 4 人下限及比例参考；5 分钟、30 秒紧急等与正式资料不一致，非最终权威 |
| S07 | [游侠手游：内鬼技能与烟雾](https://m.ali213.net/news/gl2104/609381.html)（2021-04-26 攻略） | 破坏目标选择与共享冷却参考 |
| S08 | [MDN：getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)；[ScreenOrientation.lock](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock) | HTTPS、用户麦克风授权、方向锁定兼容性限制 |
| S09 | [Socket.IO：Delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/)；[Server options](https://socket.io/docs/v4/server-options/) | 传输顺序与默认送达限制、恢复窗口；应用层仍需可靠机制和权限过滤 |
| S10 | [mediasoup v3：Overview](https://mediasoup.org/documentation/overview/)；[Scalability](https://mediasoup.org/documentation/v3/scalability/) | SFU 语音转发与 worker/router 架构，需自行信令和 ACL |
| S11 | [Three.js：KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) | GPU 压缩纹理与 WASM 解码支持 |
| S12 | [Rapier JS：Character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) | 角色运动的碰撞与 move-and-slide 能力，不保证网络确定性 |
| S13 | [4月16日原版游戏内大地图](https://img2-tc.tapimg.com/bbcode/images/d0c272ca3c2b0fa06fe3ceeed268fd85.jpg/_tap_ugc.jpg)（S02 内嵌图，已查看） | 八房间相对位置、可见通路；娱乐室找窃听器、监控室维修电路的任务列表线索 |
| S14 | [4月16日监控画面](https://img2-tc.tapimg.com/bbcode/images/1a2c6309afa2f62a65950297b45ddba2.gif/_tap_ugc.gif)（S02 内嵌图，已查看静态画面） | 八房间轮廓与房间人数 |
| S15 | [4月16日连接水管画面](https://img2-tc.tapimg.com/bbcode/images/870a12479609c1f2233a9e50c0280bcb.gif/_tap_ugc.gif)（S02 内嵌图，已查看静态画面） | 3×3管件、点击连接及供水房任务提示 |

来源优先级：同一版本更新公告优先；同期介绍/攻略作交叉参考；相互矛盾时保留 R 项及隔离试验值，不给出未经确认的正式决策，不能混用版本。具体依赖版本和官方 SDK 要求在技术预检时重新确认；未对实际目标服务器安装运行，未获得真机测试结果。
