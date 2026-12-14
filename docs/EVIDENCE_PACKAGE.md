# 离线原版证据包

## 用途与边界

此工具为原版地图、玩法和九类任务的研究资料建立可复核的本地清单。它验证 manifest 字段、文件路径、媒体类型签名、字节数及 SHA-256，并输出 R01–R21/G0_VERSION、G1_MAP、G2_RULES、G3_TASKS、G4_VISUAL、G5_RELEASE 和任务行为的索引覆盖。

它不上传资料、不改写证据台账、不播放/解码视频、不判断视频内容是否真实，也不验证来源的权威性。任何通过结果都只表示文件完整性与元数据结构通过；contentReviewed=false、releaseAllowed=false、productionAllowed=false 永远保持。必须由人工逐段观看/检查并将证据 SHA-256、观察记录和测试引用写入审核流程，才可能更新 R/G 状态。

## 目录格式

\`\`\`text
my-evidence/
  manifest.json
  artifacts/
    map-overview.png
    full-walkthrough.mp4
    pipe-task.mp4
\`\`\`

示例 manifest（摘要与字节数须替换成真实文件值）：

\`\`\`json
{
  "schemaVersion": 1,
  "kind": "SSNG_REPLICA_EVIDENCE_PACKAGE",
  "packageId": "baseline-map-review",
  "baseline": "2021-04-eight-room",
  "createdAt": "2026-12-14T10:00:00Z",
  "recordedBy": "实际整理人",
  "artifacts": [{
    "id": "map-overview",
    "path": "artifacts/map-overview.png",
    "kind": "SCREENSHOT",
    "mediaType": "image/png",
    "bytes": 123456,
    "sha256": "替换为真实64位小写SHA256",
    "description": "目标版本游戏内大地图",
    "recordedAt": "2026-12-14T10:00:00Z",
    "recordedBy": "实际整理人",
    "observedAt": "2021-04-16T10:00:00Z",
    "version": "2021-04-eight-room",
    "versionRelation": "MATCHES_BASELINE",
    "sourceRefs": ["S13"],
    "ruleRefs": ["R18"],
    "gateRefs": ["G1_MAP"],
    "observations": []
  }]
}
\`\`\`

- 不同版本必须使用不同 baseline 证据包。当前目标为 2021-04-eight-room。
- versionRelation 只能是 MATCHES_BASELINE、CROSS_VERSION_REFERENCE 或 UNKNOWN。跨版本/未知版本资料不会计入当前目标的覆盖。
- sourceRefs、ruleRefs、gateRefs 只能使用已登记的 S01–S15、R01–R21、G0–G5。
- TASK_RECORDING 必须为视频。observations 记录任务行为及视频时间点；行为为 START、CORRECT_ACTION、INCORRECT_ACTION、COMPLETE、INTERRUPT、TIMEOUT。截图使用 atMs=0。
- 支持 PNG/JPEG/WebP/GIF/HEIC/HEIF/AVIF、MP4/M4V/WebM/MOV、PDF、CSV、JSON、TXT。文件直接放入 artifacts/，不接受子目录、符号链接或未列入 manifest 的文件。
- 单视频上限 2 GB，单图片/PDF 100 MB，文本 20 MB；单包最多 512 个文件、总计 8 GB。

## 执行

\`\`\`sh
npm run evidence:verify -- ./my-evidence
npm run replica:readiness
\`\`\`

退出码 0 只表示证据包文件/元数据校验通过，不代表原版内容已核实。SHA-256 由工具对真实文件字节重新计算；manifest 声明不能替代文件。审核人应使用离线副本，避免在校验期间修改文件。

Manifest JSON is read through a no-follow file handle into a fixed 2 MB maximum buffer; the verifier does not use unbounded readFile for manifests. A symlink manifest is rejected. Artifact contents are streamed in bounded 1 MiB chunks for hashing.
