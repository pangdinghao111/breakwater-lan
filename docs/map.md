# 灯塔港 · Porto Lume

灯塔港是《断潮行动》原创地图。地中海沿岸的一座港镇在南北两道海关拱门之间展开。西侧是鱼市和石廊，东侧是保税仓库与海堤，中路以钟楼为标识。

## 路线

- 南侧进攻方从拱门向左走到 A，向右走到 B。北侧防守方方向相反。钟楼挡住出生点间的直射，两边都能从楼侧小巷穿插。
- A 点位于喷泉以北。西侧高廊高 2.70 米，南端有 15 级台阶，北端是连续斜坡。其下方净高 2.28 米，步行可通过。下穿路段与街面同高，位于高廊下方。
- B 点有南北两个仓门和海堤侧出口。近集装箱有视野死角。纵向从门口观察会看到对面道路，横向可以沿库房缺口回到中路。
- 地图有效宽 56 米、长 64 米。每侧各 5 个出生位置。南侧首位坐标为【0，0，26】，北侧为【0，0，−26】，中间一项是高度。A 点中心在【−17，0，−3】，B 点中心在【18，0，−4】，两个任务区域的地面半径均为 3.4 米。东面的海堤限定移动范围。海上灯塔、舟船和山镇只作远景。

## 通过性实测

在项目根目录执行以下命令可重测。测试调用游戏的 shared/physics.js 移动与射线函数，步长为 60 Hz，每条路线从静止开始，持 K-41 潮锋，常速奔跑，无跳跃、蹲伏、交火及其他玩家阻挡。末端允许误差为 0.22 米。

```powershell
.\runtime\node.exe tests/map.routes.mjs
```

| 实际跑动路线 | 路程（米） | 用时（秒） |
| --- | ---: | ---: |
| 南出生点经海关拱门到中路西侧 | 28.23 | 5.78 |
| 北出生点经海关拱门到中路西侧 | 28.23 | 5.78 |
| 南出生点到 A | 42.47 | 8.70 |
| 北出生点到 A | 38.53 | 7.95 |
| 南出生点到 B | 46.07 | 9.42 |
| 北出生点到 B | 35.33 | 7.28 |
| A 经中路转到 B | 47.60 | 9.83 |
| 南阶梯入口到高廊中段 | 12.57 | 2.25 |
| 北斜坡入口到高廊中段 | 15.63 | 3.07 |
| 西侧穿过高廊下方 | 25.85 | 5.28 |

两队沿指定路线抵达中路同一位置的时间一致，防守方在 A 和 B 分别有 0.75 秒和 2.14 秒的布防时间差。这里测量的是选定路线的跑动时间，其他路线、急停、携带武器及人员占位均会改变结果。长期胜率仍需真实玩家对局评估。

站立眼高下，25 对跨阵营出生点全部被石墙隔断。测试还验证了钟楼东西巷各 16 米、仓库和海堤各 20 米直线无阻挡，以及 25 个地面巡逻点的静态净空。

## 开发和资源说明

shared/map.js 存放地图坐标、出生点、任务区、训练路线和碰撞体。client/harbor.js 生成建筑、拱券、步道、货物、车辆、绿植、海岸和远景。静态三角面按材质与区域批处理，路沿重复构件使用实例化。地面接触遮蔽图按静态物体烘焙。若更改建筑或掩体布局，需同步更新接触遮蔽图。低档降低纹理采样、远景网格和窗饰细节。店招、窗扇、灯具、车辆后视镜等突出装饰不单独参与角色碰撞。车辆、沙袋和圆形喷泉的碰撞形状采用紧凑包围盒，个别边缘与轮廓存在小幅偏差。

以下为 assets/harbor 中纹理的原始素材清单。素材来自 Poly Haven，授权为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，[素材网站授权说明](https://polyhaven.com/license) 允许商业使用、修改和随作品分发。游戏运行时从本地读取经调色、通道合并与压缩的 WebP 文件。

| 原素材及来源 | 署名 | 本地用途 |
| --- | --- | --- |
| [Plastered Wall 03](https://polyhaven.com/a/plastered_wall_03) | Rob Tuytel | lime 系列灰泥墙面基底 |
| [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) | Amal Kumar | lime 破损层、wear 墙面剥蚀和 coast 远景细节 |
| [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni | road 系列石板道路 |
| [White Sandstone Blocks 02](https://polyhaven.com/a/white_sandstone_blocks_02) | Rob Tuytel | rock 系列砌体、海堤、仓墙与拱门 |
| [Weathered Planks](https://polyhaven.com/a/weathered_planks) | Dimitrios Savva、Dario Barresi | board 系列木门、护板和木箱 |
| [Seaworn Stone Tiles](https://polyhaven.com/a/seaworn_stone_tiles) | Dimitrios Savva | tile 系列石饰面、楼梯和 coast 远景细节 |

同名前缀的基础文件包含颜色，后缀 -n 为 OpenGL 法线，-arm 的红色和绿色通道存放遮蔽与粗糙度。材料金属度由着色参数指定。port.webp 的港口徽记、时钟、路牌、店招、叶片和污迹由程序绘制，文字使用本机字体光栅化，不包含字体文件。contact.webp、tide.webp、canvas.webp、enamel.webp 分别为本项目生成的接触遮蔽、水波法线、织物与旧漆贴图。地图没有外部商业游戏的模型、布局文件或贴图。
