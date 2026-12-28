# 素材与依赖清单

本项目使用原创的玩法实现、灯塔港布局、品牌图形、界面、武器、角色、程序动画与合成音效。没有从商业游戏提取地图、角色、枪械、音效、音乐或标识。站点链接用于查证来源，游戏运行不会请求这些地址。

| 随包文件 | 来源及性质 | 授权或说明 |
| --- | --- | --- |
| assets/sky.hdr | [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 的 2K HDR 天空 | [Poly Haven 素材授权](https://polyhaven.com/license)，CC0 1.0 |
| assets/harbor | 灰泥、石板、砂岩、风化木、海蚀石砖等六套原始纹理，另有程序生成贴图 | [逐项作者和来源](map.md)，外部原图为 CC0 1.0 |
| assets/mark.svg、assets/catalog | 项目标志、装备插画及使用项目三维网格渲染的缩略图 | 本项目原创，生成脚本为 tools/catalog.mjs |
| client/mesh 系列、armory.js、operator.js | [原创角色和武器](models.md) | 浏览器本地构建，无需外部模型 |
| client/audio.js | [原创合成与空间音频](audio.md) | 无外部录音，无背景音乐 |
| legacy/lan-demo.js | 用户提供的单文件联机原型，原样备份 | 归原权利人，未另行授予对外发行权 |
| vendor | [Three.js r179](https://github.com/mrdoob/three.js/tree/r179)，npm 0.179.1 的模块构建、核心和 RGBELoader | [MIT](../vendor/three.LICENSE) |
| node_modules/ws | [ws 8.18.3](https://github.com/websockets/ws/tree/8.18.3) | [MIT](../node_modules/ws/LICENSE) |
| runtime/node.exe | 本机 Windows x64 [Node.js 24.14.0](https://nodejs.org/dist/v24.14.0/)，随包可独立启动 | [Node 与第三方许可](../runtime/LICENSE) |
| node_modules/playwright-core | [Playwright 1.55.0](https://github.com/microsoft/playwright/tree/v1.55.0)，仅开发测试使用 | [Apache 2.0](../node_modules/playwright-core/LICENSE)、[NOTICE](../node_modules/playwright-core/NOTICE)、[第三方许可](../node_modules/playwright-core/ThirdPartyNotices.txt) |

字体由浏览器调用系统字体，不分发字体文件。浏览器由主机和各客户端自行提供。相册包含真实运行画面，所示 IP 和房间代码是临时测试实例，联机请使用本次启动时显示的地址。
