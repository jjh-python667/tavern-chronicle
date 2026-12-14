# 视觉素材清单 · ASSETS_MANIFEST

> 统一美术基调：**低饱和度复古水彩铜版画**（Vintage Copperplate Ink Etching & Atmospheric Watercolor），克制自然光影、电影化 16:9 横幅构图、无文字/无水印/无 UI 边框；左下角预留较暗阅读呼吸区以衬托浅色字幕。
> 所有静态资源存放于 `apps/web/public/assets/artwork/`，经由集中清单 [artworkManifest.ts](apps/web/src/utils/artworkManifest.ts) 与 `<ArtworkBackdrop />` 组件实现懒加载、平滑淡入及程序化 SVG（[SceneIllustration.tsx](apps/web/src/components/SceneIllustration.tsx)）无缝兜底。

---

## 平台应用图标（Platform App Icon · 桌面端 / 浏览器 / 移动端 PWA）

> 延续统一复古黄铜星盘与深海午夜蓝基调：中央为带星芒罗盘纹样的黄铜铆钉 20 面骰（D20）、下方承托翻开的象牙白编年史书卷、外围环绕同心黄铜星盘刻度环，无文字与数字，16px–512px 全尺寸清晰可辨。

| 目标平台 | 路径 | 规格 | 用途 |
|---|---|---|---|
| **Tauri 桌面端 (Windows)** | `apps/desktop/src-tauri/icons/icon.ico` | 6 帧多尺寸（16/32/48/64/128/256） | Windows 可执行文件、任务栏、Alt+Tab 与桌面快捷方式图标 |
| **Tauri 桌面端 (通用 / Retina)** | `apps/desktop/src-tauri/icons/{32x32,128x128,128x128@2x,icon}.png` | 32 / 128 / 256 / 512 px 抗锯齿圆角 RGBA PNG | macOS / Linux / Tauri 打包器应用图标 |
| **浏览器标签页** | `apps/web/public/favicon.ico` & `favicon-32x32.png` | 16/32/48 多帧 ICO + 32 px PNG | 桌面与移动端浏览器标签页 Favicon |
| **移动端主屏 / PWA** | `apps/web/public/apple-touch-icon.png`、`app-icon-192.png`、`app-icon.png`、`manifest.webmanifest` | 180 / 192 / 512 px 满画幅 PNG + Web App Manifest | iOS / Android 添加到主屏幕图标、以及顶栏 & 启程大厅品牌徽标 |

---

## Batch 1 — 已交付静态素材（共 6 张 · WebP 723.4 KiB，JPEG 回退 1,119.3 KiB）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积 | 对应场景 / 入口 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `poster_tutorial` | `assets/artwork/poster-tutorial-watch.{webp,jpg}` | 1200×675 | 117.5 / 160.5 KiB | 欢迎大厅海报 · 《失窃的星铜怀表》 | 雨夜老钟表匠工作台、碎裂玻璃展罩、铜齿轮与淡金星铜粉轨迹通向微掩后门 |
| `poster_dorm_404` | `assets/artwork/poster-midnight-404.{webp,jpg}` | 1200×675 | 118.6 / 169.5 KiB | 欢迎大厅海报 · 《子夜四〇四》 | 暴雨停电夜 80 年代旧理学实验楼全景，仅四楼转角实验室泛起微弱暗红应急灯并映于积水 |
| `poster_greystone` | `assets/artwork/poster-greystone-ruins.{webp,jpg}` | 1200×675 | 136.9 / 220.6 KiB | 欢迎大厅海报 · 《灰岩哨站：哥布林遗迹》 | 暮色松林中的风化矮人太阳石拱门、石像鬼与微弱篝火轻烟 |
| `poster_mist_train` | `assets/artwork/poster-mist-train.{webp,jpg}` | 1200×675 | 117.6 / 173.4 KiB | 欢迎大厅海报 · 《雾港末班车》 | 1928 暴风雪海岸铁轨停靠的蒸汽特快，暖黄车窗与尾厢结霜铜铃 |
| `scene_tutorial` | `assets/artwork/scene-tutorial-watch.{webp,jpg}` | 1200×675 | 118.0 / 206.2 KiB | 局内主场景横幅 · 《失窃的星铜怀表》 | 老钟表铺前厅全景：摆钟架、碎玻璃柜台与带金色星铜粉的湿泥脚印直通后屋储藏室 |
| `scene_campus` | `assets/artwork/scene-midnight-404.{webp,jpg}` | 1200×675 | 114.9 / 189.0 KiB | 局内主场景横幅 · 《子夜四〇四》 | 停电暴雨夜旧实验楼走廊全景：雨窗、值班室热茶与钥匙板、走廊尽头暗红应急光 |

> 体积按 WebP / JPEG 排列。使用宿主机已有的 Sharp 编码，保留原始分辨率和 JPEG 回退。灰岩哨站海报纹理较密，保留质量 75，其余五张质量 75–83。支持 WebP 的浏览器优先加载 WebP，加载失败时重试 JPEG，最后回退至程序化 SVG。

---

## Batch 2 — 已交付静态素材（4 张主场景横幅 + 5 张入门调查员立绘 · 全部 6 套官方模组满覆）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积（WebP / JPEG） | 对应场景 / 角色 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `scene_train` | `assets/artwork/scene-mist-train.{webp,jpg}` | 1200×675 | 123.7 / 176.5 KiB | 《雾港末班车》三号暖气餐车 | 1928 蒸汽特快餐车内部、暖黄壁灯、红茶瓷杯、风雪车窗与远端结霜铜铃门 |
| `scene_dnd_ruins` | `assets/artwork/scene-greystone-ruins.{webp,jpg}` | 1200×675 | 123.2 / 169.6 KiB | 《灰岩哨站》太阳石废墟入口 | 暮雨松林边缘的矮人太阳石遗迹拱门、营地火把与石阶入口 |
| `scene_dnd_academy` | `assets/artwork/scene-starfall-academy.{webp,jpg}` | 1200×675 | 127.9 / 175.7 KiB | 《星坠学院》星辉广场与秘法钟楼 | 深夜魔法学院拱廊、湿润石砖与环绕悬空黄铜星盘的秘法钟楼 |
| `scene_manor` | `assets/artwork/scene-blackwood-manor.{webp,jpg}` | 1200×675 | 123.2 / 164.5 KiB | 《布莱克伍德庄园》暴雨古宅门厅 | 雷雨夜维多利亚门厅、黑胡桃木螺旋楼梯、彩绘雨窗与壁炉煤油灯 |
| `portrait_linxiao` | `assets/artwork/portraits/linxiao.{webp,jpg}` | 384×384 | 29.4 / 28.9 KiB | 《失窃的星铜怀表》林晓 | 驼色风衣见习私家侦探半身水彩铜版画肖像 |
| `portrait_chenmo` | `assets/artwork/portraits/chenmo.{webp,jpg}` | 384×384 | 27.9 / 27.7 KiB | 《子夜四〇四》陈默 | 细框眼镜物理系大三生半身水彩铜版画肖像 |
| `portrait_linxia` | `assets/artwork/portraits/linxia.{webp,jpg}` | 384×384 | 29.6 / 30.3 KiB | 《子夜四〇四》林夏 | 格纹围巾与相机背带校报摄影记者半身水彩铜版画肖像 |
| `portrait_gulan` | `assets/artwork/portraits/gulan.{webp,jpg}` | 384×384 | 28.6 / 28.5 KiB | 《子夜四〇四》顾岚 | 浅灰外套与急救挎包医学院实习生半身水彩铜版画肖像 |
| `portrait_zhaoyang` | `assets/artwork/portraits/zhaoyang.{webp,jpg}` | 384×384 | 28.6 / 28.1 KiB | 《子夜四〇四》赵阳 | 炭灰立领运动外套校散打队成员半身水彩铜版画肖像 |

> Batch 2 同样使用宿主机 Sharp 编码为 WebP + JPEG 双格式（`AvatarBadge` 优先加载 WebP，失败自动回退 JPEG，最后兜底姓名首字徽章；玩家自定义上传头像优先级始终高于静态立绘）。

---

## Batch 3 — 已交付静态素材（4 张独立海报 + 2 张新剧本主场景 + 4 张新英雄立绘 · 共 25 幅 / 50 个文件满覆 8/8 官方模组）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积（WebP / JPEG） | 对应场景 / 角色 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `poster_lighthouse` | `assets/artwork/poster-lighthouse.{webp,jpg}` | 1200×675 | 88.3 / 113.9 KiB | 欢迎大厅海报 · 《雾灯守望塔》 | 1928 灰岬海雾石礁灯塔、穿透浓雾的琥珀光柱与风浪中的靠岸小艇 |
| `scene_lighthouse` | `assets/artwork/scene-lighthouse.{webp,jpg}` | 1200×675 | 158.5 / 180.0 KiB | 局内主场景横幅 · 《雾灯守望塔》 | 灰岬塔顶菲涅耳水晶棱镜灯室、雨夜玻璃窗、停摆机械与海图工作台 |
| `poster_acorn_bell` | `assets/artwork/poster-acorn-bell.{webp,jpg}` | 1200×675 | 185.2 / 204.9 KiB | 欢迎大厅海报 · 《微光鼠堡：失落的橡果钟》 | 树根集市暮色萤火、披秋叶披风的鼠族游侠与远处水车磨坊 |
| `scene_acorn_bell` | `assets/artwork/scene-acorn-bell.{webp,jpg}` | 1200×675 | 181.8 / 203.0 KiB | 局内主场景横幅 · 《微光鼠堡：失落的橡果钟》 | 微缩奇幻苔藓橡木水车磨坊内部、巨大黄铜发条齿轮与萤火提灯 |
| `poster_starfall` | `assets/artwork/poster-starfall-academy.{webp,jpg}` | 1200×675 | 120.8 / 146.7 KiB | 欢迎大厅独立海报 · 《星坠学院》 | 浮空秘法钟楼全景与旋转镀金黄铜星盘（与局内场景分离构图） |
| `poster_manor` | `assets/artwork/poster-blackwood-manor.{webp,jpg}` | 1200×675 | 131.7 / 147.1 KiB | 欢迎大厅独立海报 · 《布莱克伍德庄园》 | 暴雨松林山丘上的维多利亚哥特古宅外景与暖光书房窗（与局内门厅分离构图） |
| `portrait_shenyan` | `assets/artwork/portraits/shenyan.{webp,jpg}` | 384×384 | 62.4 / 63.1 KiB | 《雾灯守望塔》沈砚 | 1928 雨披与防风手电海事测绘员水彩铜版画半身肖像 |
| `portrait_luzhiwei` | `assets/artwork/portraits/luzhiwei.{webp,jpg}` | 384×384 | 55.4 / 57.5 KiB | 《雾灯守望塔》陆知微 | 复古眼镜与民俗笔记海洋民俗学者水彩铜版画半身肖像 |
| `portrait_hazel` | `assets/artwork/portraits/hazel.{webp,jpg}` | 384×384 | 68.7 / 68.8 KiB | 《微光鼠堡》榛果·针剑 | 缝衣针佩剑与秋叶披风鼠族游侠水彩半身肖像 |
| `portrait_tess` | `assets/artwork/portraits/tess.{webp,jpg}` | 384×384 | 61.6 / 64.7 KiB | 《微光鼠堡》苔丝·灯芯 | 萤火玻璃瓶灯与尖顶花瓣帽鼠族秘术师水彩半身肖像 |

> Batch 3 补齐后，全部 **8 套官方模组** 实现 **100% 独立欢迎海报 + 100% 独立局内主场景横幅**（零复用），并配套局内 **「赏画」** 全屏高清无遮挡灯箱（支持 Escape 关闭）与联机入座大厅真手绘底图。
