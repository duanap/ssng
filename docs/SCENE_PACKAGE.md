# 场景数据与 Vue/Three.js 接入（0.6.0-dev）

**原版地图未冻结，未生成地图、角色模型或视觉参考图。** 本目录是技术适配器和审核入口，而不是可执行的原版地图。2021-04-14 八房间基线及 G1–G5 保持不变。

## 地图候选输入

- `kind: MEASURED_MAP_CANDIDATE`、`baseline: 2021-04-eight-room`、`productionAllowed: false`、`schemaVersion: 1`、唯一 id。
- `coordinateSystem: Y_UP_METERS`、`collisionAdapter: FLAT_AABB`、floorY、bounds、radius、带测量证据及误差的 scale。当前适配器仅处理平面 AABB 碰撞；若实测发现坡面、多层或非轴对齐几何，需要扩展适配器，不得强行扁平化原版。
- evidence 每项包含同版本、来源 URL、定位说明（视频时间段、截图定位或测量记录）与类型 SCREENSHOT/WALKTHROUGH/MEASUREMENT/REVIEW。所有测量和可达路径逐项引用；提供证据字符串不等于已经证实，必须人工复核。
- rooms 必须含八个原版房间及有效多边形；walls 为带高度的 AABB；paths 含起止房间、可走折线、同版本录像证据。检查自交、越界、扩张墙体碰撞、房间图连通。
- tasks 为八类常规任务点；emergencies 为紧急候选点；spawns/meetingSeats 支持十人；hallButton、monitor、passages.nodes/links 均有明确房间与证据。通道不能从截图虚线推断。候选数量要求仅是当前接口接收条件，不声明原版具体站点数量。
- asset: 本地独立制作或合法授权的单文件 GLB，路径 assets/*.glb，精确字节数及 SHA-256，licenseRecord 必须填写可追溯的许可/归属记录（1–1024 字符，不接受控制字符或空白），并关联 REVIEW 审核证据。该字段是审计索引，不会自动证明授权真实。

`validateSceneCandidate` 只返回 STRUCTURAL_ONLY，不修改 G1、G2 或 productionAllowed。仓库未附候选地图；测试中任意坐标均为孤立校验夹具。

## 渲染接口

`client3d/scene-package.mjs` 需要由可信审核流程提供 reviewId、mapId、manifestSha256、assetSha256 和 renderAllowed；按真实字节检查 SHA-256、GLB v2 头部及内嵌资源，拒绝外部 URI、未支持的必需扩展。该 review 是宿主审核输入，不是自动证明原版相似度，也不构成服务器发布授权。当前没有任何正式审核记录或资产包。

`client3d/three-scene.mjs` 使用 WebGLRenderer、GLTFLoader、PerspectiveCamera，加载已审核的 GLB。actorFactory 由宿主提供独立或授权的角色模型，必须包含 object、dispose，可选 forwardYawOffset；不返回其他玩家身份。SceneActors 只维护服务器允许的当前可见玩家，消失立即删除，会议/结算清场。第三人称相机以服务端 yaw 的 +z 前向约定计算，遇墙立即回缩、恢复时平滑拉远，极近遮挡时隐藏本人模型。手机默认像素比上限 1.5、无抗锯齿、按容器尺寸更新相机。Vue GameScene 组件处理帧循环、后台跳过和卸载销毁。

可选源码构建（未实际执行）：

```sh
npm --prefix client3d install
npm --prefix client3d run build
```

输出 client3d/dist/scene.mjs（Vue 由宿主提供）。当前不在普通大厅或工程 lab 挂载；真实 WebGL、资源解析、GPU 性能、动画、Rapier/Socket.IO、手机真机以及地图视觉一致性尚未验收。构建后仍需原版证据冻结和正式审批才可接入游戏。

## Stage 16 combined resource bundle

The offline scene:verify command and readReviewedSceneBundle/prepareReviewedScene adapters bind map and actor files plus their manifests. See SCENE_INTAKE.md for package schema, actual test scope and host disposal. New bundle sceneBinding must also match actor manifest and asset SHA-256. No default asset or map is bundled; engineering match remains blocked from scene rendering. Existing single-map API remains compatible.

## Stage 24：资产结构与渲染预算

共享 GLB reader 在构建 WebGL 对象前拒绝节点环、重复父节点、重复或非根场景入口、超深树、非法内嵌 bufferView / image / accessor 引用以及超过上限的资产结构。map/actor 审核报告附 structure 数量统计。现有 JSON-only 测试夹具继续允许省略 accessor 计数，因此这不是完整 glTF 合规性/可绘制性检查。默认手机渲染预算为 160 万绘制像素、单边 4096、原 DPR 上限 1.5；按容器大小降分辨率，不改变 CSS 尺寸或视野。预算是工程默认值，需设备性能实测后校准。

没有添加真实地图或资产，未更改证据要求、可信审核与服务端绑定、生产门禁。没有验证贴图实际解码尺寸、材质复杂度、GPU 帧率或真实 Three.js 构建。

## Stage 29–30：可撤销的宿主场景接入

`mountMobileHud(root, host, {sceneSource:{review,load}})` 由可信宿主显式提供独立审核记录与异步资源提供器；load({signal,review}) 返回四份字节，不从候选包读取审批、不接受客户端随意指定的 URL。SceneLease 必须看到同一代次、同一座位且新鲜的服务端 sceneBinding，四个摘要与可信审核一致，才调用 load/prepareReviewedScene；准备完成后复查绑定。换局、换座、过期、卸载时撤销并清理晚到资源；失败只允许明确重试。现有静态 scene 兼容接口保留，完整包绑定不能降级成只有地图摘要。普通工程 lab 未配置 sceneSource，也没有 sceneBinding，故不会加载或渲染任何候选地图。断线 HUD 不保留旧私有任务、查证、结算、位置及监控显示。

当前只完成技术接入，不签发审核记录、不提供正式地图或角色、不改变正式发布门禁。尚未构建/实测 Vue、Three.js 和真实资产。
