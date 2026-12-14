# 移动预测、地图导入与 Rapier 对照（0.11.0-dev）

## 权威边界与预测

- public/collision-core.js 是共享的 FLAT_AABB 静态碰撞及输入向量变换。src/spatial.mjs 继续作为服务端权威，所有移动、视野、距离和规则判定均由服务端执行。预测坐标只用于客户端表现，不会发送回服务器。
- 工程夹具显式启用 prediction，逐玩家快照携带 FIXTURE_AABB_V1：当前座位的运动 epoch、有效速度、至多100ms预测窗口及该夹具的碰撞描述。没有其他玩家的身份、速度或隐藏任务。通道、会议、死亡、活动任务或离线时不投影预测。正式地图不存在，因此没有正式地图预测。
- LocalPrediction 根据最近权威位置、当前移动意图和相同碰撞算法做有界短时外推；小于等于0.5m的位置修正按65ms指数衰减，过大偏差、代次、速度配置或运动 epoch 变化立即对齐。500ms无新快照停止预测。所有数值是工程显示策略，不是原版移动实测值。此算法不是完整输入重放/回滚，也没有跨设备实际延迟数据。
- SnapshotBuffer 保留至多32帧且不超过800ms服务器时间的历史，用100ms延迟插值其他当前可见角色；不外推其他玩家，失去可见性即移除，同一时刻的可见性中断也切断历史，超过2m的相邻位移视为表现上的跳变，会议/死亡/通道和代次切换重置历史。
- Vue HUD 工程坐标分别显示权威和本地预测值，未来有审核绑定的场景才消费预测后的本地 pose。原版地图、视觉及发布门禁不变。

## 地图候选导入

`npm run map:inspect -- candidate.json` 只接受现有 validateSceneCandidate 的同版本证据、测量比例、八房间、墙体、路径和点位结构。输出 COLLISION_CANDIDATE_V1、纯几何及路径折线，verification=STRUCTURAL_ONLY、productionAllowed=false。截图锚点不能导入成碰撞坐标。输出不含原始资产授权，不启动服务、不生成地图、不批准原版复刻。

## Rapier 对照

依赖固定 @dimforge/rapier3d-compat 0.21.0。physics/rapier-adapter.mjs 用静态盒体、平面平方足迹和形状扫掠构造独立 World，对照当前 AABB 的 X/Z 分轴结果；记录误差、越界或侵入及最多20条差异样例，关闭时释放世界。平面墙体的挤出高度仅用于对照测试，不代表原版几何。出现差异即记录，不能自动切换碰撞引擎。可选验收：`npm --prefix physics install && npm run physics:check`。

当前真实 Rapier WASM 未安装或运行；mock API 的资源生命周期和误差统计通过，不等于实际物理引擎验收。采用离线对照而不是直接替换已验证权威逻辑，是本阶段的工程选择。未来若原版存在斜坡、多层、非轴对齐形状，需扩展已审核地图 schema 后再实现实际 3D 物理。

参考：https://rapier.rs/javascript3d/classes/World.html ，https://www.npmjs.com/package/@dimforge/rapier3d-compat 。

## 档案解锁

2021-04-28 当期玩家教程 https://jingyan.baidu.com/article/5bbb5a1b2caa0552eaa1792c.html 描述了四个开关滑至中间的完成条件，并称位于供电室。属于单一同期来源：机制线索可用，具体站点、版本精确号、原始 UI 及容差未确认。工程适配使用四个0–100整数滑块、中心50、±2容差、50ms最小提交间隔；全部对齐后由 TaskBook 完成，保留会话序号和所有权限制。两种客户端使用滑块提交，不复制原版素材。QUICK仍为一个电线任务；FULL与EXTENDED每名特种兵6类常规任务，10人时分别48/42个计分任务，EXTENDED额外一个非计分间谍任务。以上分配只是工程夹具。
