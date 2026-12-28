# 断潮行动 · BREAKWATER

2～10 人在同一局域网对战的浏览器第一人称射击游戏。地图「灯塔港」支持团队死斗、竞技爆破和单人训练。房主运行本地服务，其他人用桌面浏览器加入，不需要外网或游戏账号。

[下载 Windows x64 离线包](https://github.com/pangdinghao111/breakwater-lan/releases/download/v1.0.0/Breakwater-Windows-x64.zip) · [操作与联机说明](使用说明.md) · [查看实机画面](docs/screens/) · [验收记录](docs/acceptance.md)

![灯塔港第一人称实机画面](docs/screens/v4-fire1.jpg)

## 办公室开局

1. 房主下载 Release 中的 **Breakwater-Windows-x64.zip** 并完整解压。双击 **启动游戏.cmd**，保留服务窗口。
2. 在首页输入昵称、创建房间，点击「复制地址」把邀请链接发给同一局域网的队员。其他人用支持 WebGL2 的 Chrome 或 Edge 打开链接即可。只有房主需要下载游戏包。
3. 每队至少一人，全员点击「准备」，房主开始比赛。单击画面锁定鼠标，按 Esc 解锁。结束托管时双击 **停止游戏.cmd**。
4. 一个人可以在主菜单直接进入「单人训练」。按 B 更换装备、开关 AI 和无限弹药。

## 从源码运行

源码分支包含程序、地图、贴图、浏览器依赖、开发工具和测试。使用 Node.js 24.14.0 验证，首次安装 npm 依赖需要联网或命中本地缓存。Windows 双击脚本需要离线包内的运行时。

```sh
npm ci
npm test
npm start
```

默认入口为 http://localhost:8124/ 。端口和规则见 [config.json](config.json)。仅建议在可信局域网中托管，不要把游戏端口映射到公网。

| 目录 | 内容 |
| --- | --- |
| client、assets、vendor | WebGL2 渲染、动作、音频、交互与本地资源 |
| server、shared | 60 Hz 权威模拟、对局规则、移动、武器与地图数据 |
| tests、tools | 联机、浏览器、跑图、负载测试和资源工具 |
| legacy | 可独立运行的早期联机原型，执行 `node legacy/lan-demo.js`，默认端口 8123 |

## 实测范围与资料

已在一台 Windows 电脑上通过独立浏览器上下文验证双人对战，并运行 10 连接的协议负载测试。跨两台物理电脑的办公室网络连通性仍待实测。详见 [性能报告](docs/performance.md)、[持续负载](docs/load.md) 和 [网络协议](docs/protocol.md)。

发布版将日志中的测试机内网地址替换为示例地址 `192.0.2.1`。主菜单和两人大厅使用隐藏地址栏后重拍的实机画面，角色对比选用开发期独立渲染与成品画面。原始测试记录与截图保留在开发机。

[开发记录](docs/development.md) · [地图设计](docs/map.md) · [模型与动画](docs/models.md) · [声音](docs/audio.md) · [素材来源及许可](docs/licenses.md)
