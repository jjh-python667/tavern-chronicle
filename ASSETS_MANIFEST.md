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

## Batch 1 — 已交付静态素材（共 6 张 · 总计 1,119.3 KB）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积 | 对应场景 / 入口 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `poster_tutorial` | `assets/artwork/poster-tutorial-watch.jpg` | 1200×675 | 160.5 KB | 欢迎大厅海报 · 《失窃的星铜怀表》 | 雨夜老钟表匠工作台、碎裂玻璃展罩、铜齿轮与淡金星铜粉轨迹通向微掩后门 |
| `poster_dorm_404` | `assets/artwork/poster-midnight-404.jpg` | 1200×675 | 169.5 KB | 欢迎大厅海报 · 《子夜四〇四》 | 暴雨停电夜 80 年代旧理学实验楼全景，仅四楼转角实验室泛起微弱暗红应急灯并映于积水 |
| `poster_greystone` | `assets/artwork/poster-greystone-ruins.jpg` | 1200×675 | 220.6 KB | 欢迎大厅海报 · 《灰岩哨站：哥布林遗迹》 | 暮色松林中的风化矮人太阳石拱门、石像鬼与微弱篝火轻烟 |
| `poster_mist_train` | `assets/artwork/poster-mist-train.jpg` | 1200×675 | 173.4 KB | 欢迎大厅海报 · 《雾港末班车》 | 1928 暴风雪海岸铁轨停靠的蒸汽特快，暖黄车窗与尾厢结霜铜铃 |
| `scene_tutorial` | `assets/artwork/scene-tutorial-watch.jpg` | 1200×675 | 206.2 KB | 局内主场景横幅 · 《失窃的星铜怀表》 | 老钟表铺前厅全景：摆钟架、碎玻璃柜台与带金色星铜粉的湿泥脚印直通后屋储藏室 |
| `scene_campus` | `assets/artwork/scene-midnight-404.jpg` | 1200×675 | 189.0 KB | 局内主场景横幅 · 《子夜四〇四》 | 停电暴雨夜旧实验楼走廊全景：雨窗、值班室热茶与钥匙板、走廊尽头暗红应急光 |

> **说明**：当前宿主机未安装 `cwebp` / Pillow WebP 编码器，Batch 1 已通过 `System.Drawing` HighQualityBicubic 缩放至 `1200×675`、Quality 84 高质压缩为 160–220 KB 的 JPEG；`artworkManifest.ts` 与 `<ArtworkBackdrop />` 已原生支持 `<picture>` WebP 优先 + JPEG/PNG 降级 + SVG 兜底。若后续宿主机安装了 `cwebp`，可执行下方命令一键生成同目录 `.webp` 并在 `artworkManifest.ts` 填入 `webp` 字段：
>
> ```bash
> for f in apps/web/public/assets/artwork/*.jpg; do
>   cwebp -q 82 "$f" -o "${f%.jpg}.webp"
> done
> ```

---

## Batch 2 — 待补齐清单（TODO，当前由程序化 SVG 无缝兜底）

| 优先级 | 资源 ID | 建议文件名 | 对应场景 / 角色 | 当前兜底方式 |
|---|---|---|---|---|
| P1 | `scene_train` | `scene-mist-train.webp` | 《雾港末班车》局内三号暖气餐车 / 尾厢主场景横幅 | `SceneIllustration(theme="train")` |
| P1 | `scene_dnd_ruins` | `scene-greystone-ruins.webp` | 《灰岩哨站》太阳石废墟入口 / 锻炉密室主场景横幅 | `SceneIllustration(theme="dnd_ruins")` |
| P1 | `scene_dnd_academy` | `scene-starfall-academy.webp` | 《星坠学院》星辉广场与秘法钟楼主场景横幅 | `SceneIllustration(theme="dnd_academy")` |
| P1 | `scene_manor` | `scene-blackwood-manor.webp` | 《布莱克伍德庄园》暴雨古宅门厅主场景横幅 | `SceneIllustration(theme="manor")` |
| P2 | `poster_starfall` | `poster-starfall-academy.webp` | 模组库《星坠学院》封面海报 | `SceneIllustration(theme="dnd_academy")` |
| P2 | `poster_manor` | `poster-blackwood-manor.webp` | 模组库《布莱克伍德庄园》封面海报 | `SceneIllustration(theme="manor")` |
| P2 | `portraits_starter` | `portraits/*.webp` | 《失窃的星铜怀表》林晓及《子夜四〇四》4 位预设调查员半身立绘（1:1 / 3:4） | `AvatarBadge` 职业徽章 |
