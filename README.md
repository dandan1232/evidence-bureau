# 物证档案局（Evidence Bureau）

临江旅馆 407 号客房从里面锁着，走廊监控也没拍到住客离开。他是怎么消失的？

在浏览器里接手第一宗案件《消失的住客》。走进客房，检查三件 3D 物证，再用证词、录像和底片核对你的推断。

**[在线试玩](https://evidence-bureau.vercel.app/)** · [直接进入调查台](https://evidence-bureau.vercel.app/#/cases/vanished-tenant/investigation) · 预计 25–40 分钟

[![407 号客房实机画面，北墙前的写字台、床头灯与右侧平面图](assets/screenshots/room-407.jpg)](https://evidence-bureau.vercel.app/#/cases/vanished-tenant/investigation)

进入调查台后点「现场」，就能从门口走到写字台。拖动画面环视，也可以点选地点，直接前往窗边、床边或房门。房内陈设为勘查示意。

## 实机预览

### 一台旧相机，拆开前后能看到什么？

在「物证」里选中旧相机，转动机身查看拨盘。点「拆解旧相机」打开后盖、取出胶卷、分离机壳和镜头，还能慢放快门，观察齿轮和叶片动作的先后。

| 检查机身与镜头                                                                          | 分离机壳与镜头                                                                              |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![白光下的旧相机，镜头刻度和顶部拨盘清晰可见](assets/screenshots/camera-inspection.jpg) | ![拆解后的相机，顶盖、胶卷、镜头和计时机构分开显示](assets/screenshots/camera-teardown.jpg) |

### 换一种观察方法

同一件物证可以用白光、侧光、紫外、线框和测量五种工具检查。试着从桌面下方看一眼，再放大钥匙的齿缘。

| 线框下的写字台                                                                 | 白光下的黄铜钥匙                                                             |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| ![线框模式显示桌板下方的支架和连接结构](assets/screenshots/desk-wireframe.jpg) | ![放大查看黄铜钥匙的凹槽、齿形和磨损](assets/screenshots/key-inspection.jpg) |

<details>
<summary>查看桌面的白光检查和尺寸测量</summary>

可以在模型表面取两点测距，也可以用边缘卡尺读取桌面的宽度和深度。

![白光下的写字台和轻松调查引导](assets/screenshots/desk-investigation.jpg)

![测量工具沿桌面前缘标出两端的距离](assets/screenshots/desk-measurement.jpg)

</details>

### 两台监控，同一个瞬间

打开「材料 → 逐帧查看走廊监控」。送毛巾的人走近 407 时，走廊全景和门侧机位分别拍到了什么？同步播放两段游戏内模拟录像，放大画面，逐帧核对后再标记关键帧。

![双机位同步回放，左侧是四层走廊，右侧是 407 门口](assets/screenshots/corridor-review.jpg)

### 复听声响，反推机位

| 录音波形分析                                                                     | 照片机位反推                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![模拟音轨的波形、播放进度和两个待标记片段](assets/screenshots/audio-lab.jpg)    | ![将勘验照叠在三维客房上，调整相机位置和角度](assets/screenshots/photo-match.jpg)      |
| 变速复听，分辨拖动声和快门声。音轨按证词合成，间隔经过压缩，静音时也有文字提示。 | 调整位置和朝向，让近处床沿与远处桌角同时重合。五处参照点的最大偏差在 3% 以内即可归档。 |

<details>
<summary>查看案件简报、物证目录和证词原文（含线索）</summary>

![案件入口，展示案号、案件标题和开始调查按钮](assets/screenshots/case-briefing.jpg)

![案件简报与三件物证的接收目录](assets/screenshots/case-dossier.jpg)

![材料页中的三份证词、三份文档和五项调查入口](assets/screenshots/case-materials.jpg)

</details>

<details>
<summary>查看底片比对与后续现场（含剧透）</summary>

**第 27 张底片**　以墙上的插座为参照，对齐第 26、27 格底片。拖动分割线比较桌脚位置，再回到三维现场复现照片中的位移。

![底片分割线两侧的写字台和地面标尺](assets/screenshots/film-comparison.jpg)

**北墙复勘**　检查桌腿磨痕并测量桌面后，从物证台打开北墙现场复原。拖动桌子或用方向键调节滑杆，切换俯视叠图，在检修口刚好完全露出时定格取证。复原假设盖板位于北墙脚下的地面，原先与桌面居中对齐。

**钥匙试验与检修通道**　在「现场」拿起写字台上的钥匙，到房门试用。回到写字台移开桌子，再试检修盖板。打开盖板后可以沿梯子下去，检查地面和尽头墙面。重新打开存档后，可从写字台再次进入。

![检修通道入口，可用手电筒照亮管道之间的地面](assets/screenshots/tunnel.jpg)

结案报告提供带中文字幕的 22 秒回放，可以按章节回看北墙、钥匙和延时快门，也可以阅读文字复盘。

</details>

## 开始调查

- **跟随引导**　默认开启「轻松调查」。点击「定位并检查」，再点击物证上的标记记录线索。每件物证收集两条关键线索后，跟随「继续下一步」进入推理。
- **自己推理**　关闭「轻松调查」可自由检查、测量和手动连线。拆解演示与快门实验分别开放，验证延时仍需完成实验。补充调查不影响通关。
- **现场操作**　用 `WASD` 移动，拖动环视，`Q` / `E` 调整俯仰，`C` 蹲下，`F` 开关手电筒。也可以使用画面上的方向按钮。

建议使用支持 WebGL 2 的桌面浏览器。无需注册，进度自动保存在当前浏览器，不同设备和浏览器之间不会同步。

## 开发环境

- Node.js 22.12 或更高版本
- pnpm 9.15.9

```bash
pnpm install
pnpm dev
```

开发服务器默认运行在 `http://localhost:5173`。

## 质量检查

```bash
pnpm typecheck
pnpm lint
pnpm test:run
pnpm build
```

## 部署到 Vercel

项目为纯静态 Vite 应用，可在 Vercel 上按下表部署。

| 设置             | 值                               |
| ---------------- | -------------------------------- |
| Framework Preset | Vite                             |
| Install Command  | `pnpm install --frozen-lockfile` |
| Build Command    | `pnpm build`                     |
| Output Directory | `dist`                           |

无需配置模型生成服务、数据库或环境变量。网页使用 Hash Router，案件地址中的 `#/cases/...` 可直接打开，不需要额外设置路由重写。物证模型随 `public/cases/` 一起发布。

两路无声监控 MP4 仅在打开监控时加载。为支持逐帧跳转，静态服务应支持按字节范围读取视频。

产品需求见 `docs/requirements/PRODUCT_REQUIREMENTS.md`，系统设计见 `docs/architecture/SYSTEM_ARCHITECTURE.md`。

## 物证模型

桌子使用 Blender 建模，单位为米。相机和钥匙的 Three.js 模型代码在 `src/features/models/`，两件小物证按每场景单位 100 毫米建模。材质与照明在本地生成或随站点发布。

- [桌子模型源文件](assets/evidence/desk.blend)
- [网页使用的 GLB 模型](public/cases/vanished-tenant/evidence/desk.glb)
- [Blender 4.5 LTS 重建脚本](scripts/build-desk.py)，无外部素材依赖。

在项目根目录运行 `blender --background --factory-startup --python scripts/build-desk.py` 可重新生成源文件、GLB 和预览图。日常运行、构建网页不需要安装 Blender。

桌面宽 1.42 米、深 0.76 米。两点测距和卡尺读数均根据加载的模型计算。用侧光检查左前桌腿的擦痕，旋转桌子查看背面的桌沿缺口，切换线框可查看桌下的横向支架。
