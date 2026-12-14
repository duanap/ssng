# 谁是内鬼 · SSNG

供好友私下游玩的网页联机游戏。目标是还原 2021-04《和平精英》八房间内鬼模式，手机横屏优先，桌面兼容。当前 0.44.0-dev 仍为工程测试版，正式开局锁闭；没有完成原版地图、全部任务和正式美术，不可称为 1:1 复刻。

## 本地运行

Node.js 22+。根项目无第三方依赖：

```bash
npm ci --ignore-scripts --offline --no-audit --no-fund
npm run check
npm run lab
```

本地测试入口以服务启动日志为准。QUICK、FULL、EXTENDED 是工程测试夹具，不是正式游戏模式；FULL 包含六个普通任务适配器及一个紧急任务适配器。身份、碰撞、任务、结算等由服务器裁决。

完整 HUD、Socket.IO 和语音构建需要真实 npm 依赖及各子项目锁文件。首次在网络可用的环境安装并保存真实锁文件；已有锁文件时使用 npm ci。具体入口见 docs/ENGINEERING_LAB.md、docs/MOBILE_CLIENT.md、docs/SOCKET_LAB.md、docs/VOICE_LAB.md。不得伪造锁文件或绕过预检。

## 验收

- `npm test`：核心回归。
- `npm run check`：源码检查和核心回归。
- `npm run verify:delivery -- --browser`：最终构建和浏览器验收；缺失依赖或环境必须报告阻塞，不可视为通过。
- Rapier 仅是对照实验，不纳入正式交付门禁。

历史记录中的 test:* 专项命令已经退役。测试单个文件可直接使用 node --test 加文件路径。完整验收仍需真实媒体、原版核对及手机实际游玩。

## 固定收尾范围

只执行 [F01–F14 三轮收尾](docs/DEVELOPMENT_PLAN.md)，不继续追加 T 系列工程阶段。详见 [测试与验收](docs/TEST_PLAN.md)、[原版核验门禁](docs/REPLICA_AUDIT.md) 和 [当前状态](STATUS.md)。不擅自生成原版替代地图或规则，不擅自合并 main、部署或开放正式开局。

不使用 GitHub 付费功能、GitHub Actions、Docker 或数据库。完成既定目标后停止开发，进入维护。
