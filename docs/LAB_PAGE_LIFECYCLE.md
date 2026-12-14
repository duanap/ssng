# Stage 17: 工程对局页面生命周期

`public/lab-lifecycle.js` 提供页面请求代次、有效对局快照及投票回调的纯逻辑；`public/lab.js` 在异步边界使用请求 ticket，后台、pagehide、重置及替换使旧 ticket 失效。真实服务端继续控制所有权限和规则。客户端停止旧连接不代表 token 已吊销，也不能撤销服务端已经接受的请求。

- 只接受当前大厅座位、活跃代次相匹配的快照；Round.self.id 和 Spatial.self.id 都要匹配。开局/重置后先重新获取大厅投影，再读取新局。
- 1200ms 快照新鲜度限制；失联、后台或陈旧时禁止动作和新 HUD，游戏区 inert，旧回执不能复活被替换的页面。原有 1000ms 移动新鲜度限制保留。
- 被同一 token 的新连接替换时停止旧页面轮询、重连、开局/重置和动作，包括新一局；手动刷新才重新进入。回大厅入口仍可用。不是独立设备身份认证。
- 投票按钮绑定 generation 和 deadline，避免在名单不变的另一轮投票提交旧操作。
- 发言草稿不再在发起请求时清空；仅当有效回执确认且草稿未改变时清空。

```sh
npm run test:lab-page
npm run check
```

原生 Node.js 22.16.0 已执行 18 项（6 新增 + 12 既有），全部通过。另在连接器 JavaScript 执行 5 项页面脚本回归，均通过；该测试注入 DOM、fetch、timer、AbortController 替代实现，使用实际快照与纯逻辑模块，不是浏览器或实际 HTTP 验收。完整 checkout 未恢复，npm ping 返回 EAI_AGAIN。两类测试不能替代真机验收。

## Exact native Git blob manifest

```text
37947c24d7bd042a0a1bde2a7082f9e5a974b915 public/lab-lifecycle.js
fdda70285e9c08b12f975e9b9148c03527d69b52 test/lab-lifecycle.test.mjs
7707af669e4c36ce1bcb7e06eca788b535e0288c src/scene-candidate.mjs
41254332b1faf87bf4394f8d49fb57dfc567cdbc client3d/scene-bundle.mjs
ba693789a3d1b772be51ee0793ab81ec0581ec80 client3d/scene-package.mjs
820c455548e746ab7735c4122c03b8223fc1bee4 test/scene-bundle.test.mjs
dcc26737da4a95b7579c859e5ecb5769e400ebde tools/verify-scene-package.mjs
09ac7b672ff09430c1d2517a1e234cacef164d63 public/exile-mode.js
d65e99e877fa43e74e11d7269138b20a792e6a32 test/exile-display.test.mjs
```

仍需正式地图及两项任务交互证据。没有使用替代地图或自动开启审核门禁。
