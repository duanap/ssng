# Stage 16: 地图与角色资源包接入

## 本机离线预检

不需要 npm 第三方依赖，Node.js 22+，在完整仓库运行：

```sh
npm run scene:verify -- /path/to/review-candidate
npm run test:scene
```

候选目录结构（不是仓库中已经存在的地图）：

```text
review-candidate/
  map.json
  actor.json
  assets/
    map.glb
    actor.glb
```

map.json 遵循 SCENE_PACKAGE.md 中 MEASURED_MAP_CANDIDATE v1 的已有测量证据 schema。map.json 的 asset 对象除 path/sha256/bytes/license 外，还必须包含实际许可与归属依据的 licenseRecord（非空、最多 1024 字符）。资产相对路径可自定义为 assets/ 下一个安全的 GLB 文件名。actor.json 的结构为：

```json
{
  "schemaVersion": 1,
  "kind": "ROLE_NEUTRAL_ACTOR_CANDIDATE",
  "productionAllowed": false,
  "roleNeutral": true,
  "asset": {
    "path": "assets/actor.glb",
    "sha256": "<actual 64 hex SHA-256>",
    "bytes": "<actual positive integer file size>",
    "license": "INDEPENDENT_OR_LICENSED",
    "licenseRecord": "<actual attribution and license reference>"
  },
  "clips": {
    "idle": "<actual unique idle clip name>",
    "walk": "<actual unique walk clip name>"
  },
  "forwardYawOffset": 0
}
```

尖括号值仅说明字段，bytes 必须是数字。不得用示例字符串或合成坐标充当原版证据。

- CLI 只读四个本机文件，不加载 URL，不写审核记录，不启动服务。固定 manifest 文件名，限制 GLB 相对路径，拒绝符号链接文件/资产目录及非普通文件；读取有明确字节上限。要求在由项目方控制且校验时不被并发修改的本地目录执行，不是处理恶意远程上传的沙箱。
- 四个文件分别计算实际 SHA-256。地图使用原有结构验证，检查地图/角色资产名称、长度、摘要、默认 scene 可达网格、角色 skin/joints、两个指定的唯一动画及 sampler/channel 引用。
- 结构通过只返回 SCENE_PACKAGE_AUDIT / STRUCTURAL_ONLY / renderAllowed=false / productionAllowed=false。不能证明几何与原版一致、素材授权真实或 GLTFLoader/WebGL 一定能运行；不是完整 glTF 规范验证器，不解析完整顶点、纹理或动画关键帧二进制内容。

## 可信宿主加载入口

readReviewedSceneBundle(input, review) 需要外部可信人工审核记录，kind=TRUSTED_SCENE_REVIEW、reviewId、mapId、manifestSha256、assetSha256、actorManifestSha256、actorSha256、renderAllowed=true、productionAllowed=false。审核记录必须独立提供并逐项匹配真实字节；不信任候选输入中的 review，也不将结构报告变成批准。

client3d/reviewed-scene.mjs 的 prepareReviewedScene 在此检查后调用现有 prepareActorFactory，返回已有 MobileGame 可消费的 REVIEWED_SCENE 对象；宿主可显式通过 mountMobileHud(root, host, {scene}) 传入，卸载组件后由宿主调用 scene.dispose()。旧实验入口默认仍传 null，不加载模型。对于新组合资源包，sceneBindingMatches 除 generation/mapId/地图双哈希，还要求服务器快照携带并匹配角色双哈希。当前服务器不签发任何 sceneBinding，不存在正式地图运行局。已有单地图宿主接口保持兼容。该检查不是服务器身份授权机制，也不证明客户端未被篡改。

本轮顺带修复 readReviewedMap 对 Node Buffer 使用 slice() 的问题：先检查长度，再复制到独立 Uint8Array，避免子视图返回整个共享底层 ArrayBuffer；同时冻结本次异步哈希使用的 review 顶层快照。

## 实际测试

Node.js 22.16.0：8 项新增资源包测试与 4 项前一阶段身份显示回归，12/12 通过，包含实际 SHA-256、文件读取及子进程 CLI；测试 GLB 仅为 JSON 结构夹具，不是可绘制模型。另在连接器 JS 中运行 8 项 HUD 测试（1 新增 + 7 既有）全部通过。总计 20 项不同用例。源码哈希核验：

```text
7707af669e4c36ce1bcb7e06eca788b535e0288c src/scene-candidate.mjs
41254332b1faf87bf4394f8d49fb57dfc567cdbc client3d/scene-bundle.mjs
ba693789a3d1b772be51ee0793ab81ec0581ec80 client3d/scene-package.mjs
820c455548e746ab7735c4122c03b8223fc1bee4 test/scene-bundle.test.mjs
dcc26737da4a95b7579c859e5ecb5769e400ebde tools/verify-scene-package.mjs
09ac7b672ff09430c1d2517a1e234cacef164d63 public/exile-mode.js
d65e99e877fa43e74e11d7269138b20a792e6a32 test/exile-display.test.mjs
```

当前没有完整 checkout，GitHub/npm DNS 仍不可用；没有安装 Vue/Three.js 等依赖，未执行完整 npm run check，未执行实际 GLTFLoader 或 GPU 渲染。上一阶段完整测试记录不是本次全量验收。

## 仍需项目方实际提供的证据

- 2021-04 八房间版本的完整地图及实际巡游录像，能核对比例、门、墙、通道、任务点、出生及会议位置。
- 配置药品、重启实验各自开始、操作、错误、完成及中断过程的原版录像或可靠图文教程。
- 原版规则与地图核验后，再制作独立或合法授权的场景 GLB、身份中立角色 GLB 和实际动画；不要直接使用原游戏专有资源。
- G1–G5 保持关闭，用户此前暂停的视觉参考图不生成。


## Stage 43–45：原版证据包与九类任务行为索引

地图/任务资料可整理为离线证据包，格式见 `docs/EVIDENCE_PACKAGE.md`，执行 `npm run evidence:verify -- <package-dir>`。工具检查真实文件的媒体签名、大小和 SHA-256，并拒绝符号链接、路径穿越、未列入清单文件和版本标记不一致。任务录像可按时间点标注 START、CORRECT_ACTION、INCORRECT_ACTION、COMPLETE、INTERRUPT、TIMEOUT。自动报告只显示 INDEXED_PENDING_HUMAN_REVIEW，不会自动关闭 G3。


## Stage 44：地图拓扑清单

`npm run map:topology -- <candidate-dir>` 读取目录中的 map.json，输出房间路由邻接、任务类型分布、出生点与会议席位分布、墙体数量和通道弱连通分量。校验器对八房间路由使用 BFS 检查从 HALL 出发的连通性。报告仅是候选结构审核，不验证真实门洞、米制比例、原版通行性或视线遮挡。


## Stage 47：手机横屏验收加强

HUD 浏览器 smoke 在 844×390 与 640×360 两种视口下检查横屏方向、无水平溢出、视口高度匹配、安全区内边距、摇杆/摇杆钮最小尺寸、touch-action 和可见按钮 44 CSS px 触控高度。未安装 Playwright/Chromium 的环境只能保留为 BLOCKED，不得以源码检查代替真浏览器。

## Stage 48：十人私有任务投影

十人原生流回归除检查每人身份视图和位置隐私外，还验证特种兵/内鬼收到的任务列表长度及任务 ID 互相隔离，任务公开投影仅包含 id/type/completed。该规则是当前工程任务隔离合同，不是原版任务分配比例的证据。
