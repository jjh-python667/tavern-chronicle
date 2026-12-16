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

---

## Batch 4 — v2.0 扩充交付素材（2 张新海报 + 2 张新场景 + 5 张新英雄立绘 · 总计 34 幅 / 68 文件满覆 10/10 模组）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积（WebP / JPEG） | 对应场景 / 角色 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `poster_celadon` | `assets/artwork/poster-celadon-pawnshop.{webp,jpg}` | 1200×675 | 126.0 / 136.1 KiB | 欢迎大厅海报 · 《青瓷雨夜》 | 1933 江南雨夜石拱桥水巷、空乌篷船、湿润青石阶与红灯笼掩映的百年当铺巷口 |
| `scene_celadon` | `assets/artwork/scene-celadon-pawnshop.{webp,jpg}` | 1200×675 | 136.0 / 153.0 KiB | 局内主场景横幅 · 《青瓷雨夜》 | 永安当铺紫檀高柜、青瓷瓶架、暖灯黄铜算盘、雨打天井与地库微光樟木箱 |
| `poster_sky_ark` | `assets/artwork/poster-sky-ark.{webp,jpg}` | 1200×675 | 132.8 / 140.6 KiB | 欢迎大厅海报 · 《云海方舟》 | 晚霞云海航行的黄铜螺旋桨魔导飞艇「信风号」与远方苔藓风车浮空古城 |
| `scene_sky_ark` | `assets/artwork/scene-sky-ark.{webp,jpg}` | 1200×675 | 181.3 / 183.0 KiB | 局内主场景横幅 · 《云海方舟》 | 浮空城露天汉白玉日晷天文台、三层镀金黄铜星盘、折射夕阳水晶棱镜与云海风车 |
| `portrait_xuhang` | `assets/artwork/portraits/xuhang.{webp,jpg}` | 384×384 | 31.6 / 30.5 KiB | 《雾灯守望塔》许航 | 1928 防雨油布工装外套与黄铜扳手海事轮机修配师半身立绘（灯塔 3/3 全员立绘） |
| `portrait_like` | `assets/artwork/portraits/like.{webp,jpg}` | 384×384 | 37.2 / 33.0 KiB | 《微光鼠堡》栗壳·橡盾 | 倾斜黄铜顶针头盔、核桃壳圆盾与发条扳手锤鼠族骑士立绘（鼠堡 3/3 全员立绘） |
| `portrait_guchangfeng` | `assets/artwork/portraits/guchangfeng.{webp,jpg}` | 384×384 | 37.9 / 33.8 KiB | 《青瓷雨夜》顾长风 | 1933 人字呢大衣、立领长衫与相机皮带民国报社民俗记者半身立绘 |
| `portrait_xuanlan` | `assets/artwork/portraits/xuanlan.{webp,jpg}` | 384×384 | 27.5 / 26.6 KiB | 《青瓷雨夜》许安澜 | 1933 藏青风衣、盘扣素衫与黄铜巡捕哨见习女法医半身立绘 |
| `portrait_liuli` | `assets/artwork/portraits/liuli.{webp,jpg}` | 384×384 | 28.3 / 28.5 KiB | 《云海方舟》琉璃·星械 | 黄铜放大目镜、齿轮皮围裙与星晶胸针魔导发条机关师半身立绘 |

> 截至 Batch 4，图库累计 **34 幅原创复古铜版水彩原画（68 个 WebP + JPEG 文件）**：**10/10 官方剧本 100% 独立欢迎海报 + 100% 独立主场景横幅**，叠加 **14 幅角色水彩立绘**，并全新接入独立懒加载 **「插画与立绘图鉴」**（支持分类筛选、`←`/`→` 键盘翻页、全屏赏析与一键开团）及右侧角色卡 **点击立绘放大赏析**。

---

## Batch 5 — v2.2–v2.4 旗舰原画补齐与 12 套正顶视战术战图（共 36 幅原画 / 72 文件 + 12 套战图 / 24 文件）

### 5A. 《零秒乘客：俄耳甫斯号》专属手绘原画（2 幅 / 4 文件）

| 资源 ID | 文件路径（相对 `apps/web/public/`） | 分辨率 | 体积（WebP / JPEG） | 对应场景 | 视觉构图摘要 |
|---|---|---:|---:|---|---|
| `poster_orpheus` | `assets/artwork/poster-orpheus.{webp,jpg}` | 1200×675 | 105.3 / 130.9 KiB | 欢迎大厅海报 · 《零秒乘客：俄耳甫斯号》 | 1999 年跨年闰秒凝固在南太平洋极夜海面上的科考邮轮、青色声呐波纹与表盘齿轮环 |
| `scene_orpheus` | `assets/artwork/scene-orpheus.{webp,jpg}` | 1200×675 | 130.1 / 162.3 KiB | 局内主场景横幅 · 《零秒乘客：俄耳甫斯号》 | 头等舱沙龙大厅、停滞在 `23:59:60` 的黄铜航海精密时计、气动传输管墙与德尔菲监控微光 |

> 至此 **11/11 套官方剧本 100% 独立手绘海报 + 100% 独立主场景原画**，叠加 **14 幅立绘** 构成完整 **36 幅水彩典藏图鉴（72 个 WebP/JPEG 文件）**。

### 5B. 正顶视 2D 战术战棋底图库（12 套 · 1280×800 · 预置光墙、交互门与探索热点）

| 预置 ID | 文件路径（相对 `apps/web/public/`） | 体积（WebP / JPEG） | 对应舞台 |
|---|---|---:|---|
| `map_orpheus_liner` | `assets/battlemaps/map_orpheus_liner.{webp,jpg}` | 127.5 / 158.7 KiB | 《俄耳甫斯号 · 主甲板与天球观测厅》 |
| `map_blackwood_manor` | `assets/battlemaps/map_blackwood_manor.{webp,jpg}` | 154.9 / 184.8 KiB | 《布莱克伍德庄园 · 底层大厅与植物暖房》 |
| `map_starfall_academy` | `assets/battlemaps/map_starfall_academy.{webp,jpg}` | 175.2 / 199.2 KiB | 《星坠学院 · 星盘钟楼与秘法藏书室》 |
| `map_watchmaker_shop` | `assets/battlemaps/map_watchmaker_shop.{webp,jpg}` | 99.8 / 143.6 KiB | 《老钟表匠的店铺 · 星铜怀表案发现场》 |
| `map_dorm_404` | `assets/battlemaps/map_dorm_404.{webp,jpg}` | 97.8 / 148.1 KiB | 《旧实验楼四楼 · 声学实验室与配电间》 |
| `map_celadon_pawnshop` | `assets/battlemaps/map_celadon_pawnshop.{webp,jpg}` | 109.2 / 158.5 KiB | 《永安典当铺合院 · 正厅与樟木地库》 |
| `map_greystone_ruins` | `assets/battlemaps/map_greystone_ruins.{webp,jpg}` | 170.4 / 200.6 KiB | 《灰岩哨站 · 矮人太阳石遗迹》 |
| `map_mist_train` | `assets/battlemaps/map_mist_train.{webp,jpg}` | 149.5 / 186.1 KiB | 《雾港末班车 · 餐车与一等卧铺车厢》 |
| `map_fog_lighthouse` | `assets/battlemaps/map_fog_lighthouse.{webp,jpg}` | 135.5 / 171.1 KiB | 《雾灯守望塔 · 栈桥与海蚀潮洞》 |
| `map_acorn_bell` | `assets/battlemaps/map_acorn_bell.{webp,jpg}` | 257.3 / 266.7 KiB | 《微光鼠堡 · 苔原水车磨坊与树根集市》 |
| `map_sky_ark` | `assets/battlemaps/map_sky_ark.{webp,jpg}` | 99.1 / 138.2 KiB | 《云海方舟 · 信风号星象与引擎甲板》 |
| `map_tavern_crossroads` | `assets/battlemaps/map_tavern_crossroads.{webp,jpg}` | 125.8 / 171.6 KiB | 《提灯者十字路口酒馆 · 炉火大厅与密窖》 |

## v2.5 图鉴与双轨插画

图鉴展示 134 幅。社区扩展的 20 张主题封面只在模组库使用。角色姓名有 35 个，灯塔与邮轮的沈砚分别使用海事测绘员原画与邮轮专属原画（shenyan_orpheus）。

|类别|既有静态 WebP + JPEG 对数|新增 SVG 与位图槽位|清单|
|---|---:|---:|---|
|官方海报、主场景|22|0|[原画清单](apps/web/src/utils/artworkManifest.ts)|
|战术战图|12|0|[战图预设](apps/web/src/utils/battlemapPresets.ts)|
|调查员|36（14 既有 + 22 Batch 6 满覆实绘）|0|[portraits](apps/web/public/assets/artwork/portraits/slots.txt)|
|怪物志|12（Batch 6 第 3–4 波实绘）|0|[bestiary](apps/web/public/assets/artwork/bestiary/slots.txt)|
|道具图鉴|0|22|[gear](apps/web/public/assets/artwork/gear/slots.txt)|
|物证样本|0|9|[handouts](apps/web/public/assets/artwork/handouts/slots.txt)|
|人物志|0|21|[npcs](apps/web/public/assets/artwork/npcs/slots.txt)|
|社区模组|0|20|[community](apps/web/public/assets/artwork/community/slots.txt)|

### 替换原画

按上表 slots.txt 中的文件名，将位图放进同目录。开发环境使用 apps/web/public/assets/artwork，生产环境将文件同步到实际提供静态资源的 web/assets/artwork，再刷新页面。服务端通过 /api/artwork-slots 提供可用的文件名。浏览器按 WebP、JPEG、SVG 的顺序解码，空槽不请求。用户上传头像优先。两种位图均不可用时，[分品类铜版画](apps/web/src/art) 提供程序绘制的 SVG 兜底。Batch 6 新增了 34 对位图，未增加 npm 包。

### 物证与场景

模组线索可以用 handoutTemplate 指定 telegram、pawn、punch、chart、lab、will、stars、crt 或 opera。省略时按已公开的标题和摘要匹配。图鉴只画通用样纸。桌上读物按当前分支和席位的 discoveredClues 取内容。未发布的门和开关目录只保存在服务端。

[地点索引](apps/web/src/utils/roomIndex.ts) 按 11 套题材加载 [房间探索点](apps/web/src/utils/rooms)。[战图区域](apps/web/src/utils/battleZones.ts) 的坐标基于 1280 × 800 画布。多层场景使用同一张底图上的对应区域，适合桌上定位，不能用来推断楼层之间的实际距离。

---

## Batch 6（第 1–4 波 · 22/22 调查员满覆 + 12/12 怪物志 AI 手绘水彩实绘 · WebP + JPEG）

> 沿用复古水彩铜版墨线画风与 Sharp 编码（调查员 `384×384`、怪物志 `512×512`，WebP 质量 82 + JPEG 质量 84）；经 `/api/artwork-slots` 自动发现激活，失败按 `WebP → JPEG → 铜版 SVG` 逐级回退。第 4 波完成 Batch 6 **34/34**，调查员合计 **36/36**，怪物志 **12/12**。

### 调查员立绘（22/22 满覆 · `384×384` WebP + JPEG）

| 槽位 ID | 文件路径（相对 `apps/web/public/assets/artwork/`） | 分辨率 | 体积（WebP / JPEG） | 对应角色与波次 |
|---|---|---:|---:|---|
| `pc_1` | `portraits/pc_1.{webp,jpg}` | 384×384 | 33.0 / 33.6 KiB | 沈青梧 · 《青瓷雨夜》（第 1 波） |
| `pc_2` | `portraits/pc_2.{webp,jpg}` | 384×384 | 33.0 / 33.3 KiB | 岚风·空刃（第 2 波） |
| `pc_3` | `portraits/pc_3.{webp,jpg}` | 384×384 | 40.9 / 38.1 KiB | 赤羽·云歌 · 《云海方舟》（第 1 波） |
| `pc_4` | `portraits/pc_4.{webp,jpg}` | 384×384 | 43.2 / 40.0 KiB | 沈岚（第 2 波） |
| `pc_5` | `portraits/pc_5.{webp,jpg}` | 384×384 | 38.2 / 36.2 KiB | 周衡 · 《雾港末班车》（第 1 波） |
| `pc_6` | `portraits/pc_6.{webp,jpg}` | 384×384 | 42.0 / 40.0 KiB | 唐岳（第 2 波） |
| `pc_7` | `portraits/pc_7.{webp,jpg}` | 384×384 | 36.5 / 35.5 KiB | 陆昭（第 2 波） |
| `pc_8` | `portraits/pc_8.{webp,jpg}` | 384×384 | 38.2 / 36.0 KiB | 罗兰·银盾（第 2 波） |
| `pc_9` | `portraits/pc_9.{webp,jpg}` | 384×384 | 42.1 / 39.8 KiB | 薇拉·星语（第 2 波） |
| `pc_10` | `portraits/pc_10.{webp,jpg}` | 384×384 | 42.9 / 39.9 KiB | 菲恩·影步（第 2 波） |
| `pc_11` | `portraits/pc_11.{webp,jpg}` | 384×384 | 39.5 / 36.5 KiB | 塞琳娜（第 2 波） |
| `pc_12` | `portraits/pc_12.{webp,jpg}` | 384×384 | 39.3 / 36.6 KiB | 林默（第 2 波） |
| `pc_13` | `portraits/pc_13.{webp,jpg}` | 384×384 | 40.2 / 38.8 KiB | 苏岚（第 2 波） |
| `pc_14` | `portraits/pc_14.{webp,jpg}` | 384×384 | 36.5 / 33.6 KiB | 陈舟（第 2 波） |
| `pc_15` | `portraits/pc_15.{webp,jpg}` | 384×384 | 42.8 / 39.4 KiB | 凯伦·晨星 · 《灰岩哨站》（第 3 波） |
| `pc_16` | `portraits/pc_16.{webp,jpg}` | 384×384 | 42.9 / 40.0 KiB | 莱拉·风行（第 2 波） |
| `pc_17` | `portraits/pc_17.{webp,jpg}` | 384×384 | 41.2 / 38.4 KiB | 艾尔里克（第 2 波） |
| `pc_18` | `portraits/pc_18.{webp,jpg}` | 384×384 | 40.4 / 38.1 KiB | 塞拉菲娜 · 《灰岩哨站》（第 3 波） |
| `pc_19` | `portraits/pc_19.{webp,jpg}` | 384×384 | 27.4 / 29.1 KiB | 陆沉 · 《零秒乘客：俄耳甫斯号》（第 1 波） |
| `pc_20` | `portraits/pc_20.{webp,jpg}` | 384×384 | 33.1 / 33.4 KiB | 程澈 · 《零秒乘客：俄耳甫斯号》（第 1 波） |
| `pc_21` | `portraits/pc_21.{webp,jpg}` | 384×384 | 35.9 / 34.9 KiB | 纪未明 · 《零秒乘客：俄耳甫斯号》（第 1 波） |
| `shenyan_orpheus` | `portraits/shenyan_orpheus.{webp,jpg}` | 384×384 | 38.5 / 37.6 KiB | 沈砚（邮轮法医版）· 《零秒乘客：俄耳甫斯号》（第 1 波） |

### 怪物志卡面（12/12 实绘 · `512×512` WebP + JPEG）

| 槽位 ID | 文件路径（相对 `apps/web/public/assets/artwork/`） | 分辨率 | 体积（WebP / JPEG） | 对应生物 |
|---|---|---:|---:|---|
| `coc_cultist` | `bestiary/coc_cultist.{webp,jpg}` | 512×512 | 62.7 / 59.8 KiB | 狂热教徒（第 3 波） |
| `coc_ghoul` | `bestiary/coc_ghoul.{webp,jpg}` | 512×512 | 72.0 / 66.9 KiB | 墓穴食尸鬼（第 3 波） |
| `coc_deep_one_hybrid` | `bestiary/coc_deep_one_hybrid.{webp,jpg}` | 512×512 | 58.2 / 57.9 KiB | 深潜者混血（第 3 波） |
| `coc_echo_wraith` | `bestiary/coc_echo_wraith.{webp,jpg}` | 512×512 | 66.4 / 61.7 KiB | 共鸣幻影（第 3 波） |
| `coc_opera_shade` | `bestiary/coc_opera_shade.{webp,jpg}` | 512×512 | 66.6 / 65.4 KiB | 戏腔纸傀（第 3 波） |
| `coc_tidal_shadow` | `bestiary/coc_tidal_shadow.{webp,jpg}` | 512×512 | 57.9 / 56.3 KiB | 潮影渡客（第 3 波） |
| `dnd_goblin_scout` | `bestiary/dnd_goblin_scout.{webp,jpg}` | 512×512 | 79.0 / 72.2 KiB | 哥布林斥候（第 3 波） |
| `dnd_skeleton_guard` | `bestiary/dnd_skeleton_guard.{webp,jpg}` | 512×512 | 87.1 / 78.6 KiB | 骷髅卫兵（第 3 波） |
| `dnd_shadow_wolf` | `bestiary/dnd_shadow_wolf.{webp,jpg}` | 512×512 | 75.6 / 67.5 KiB | 暗影幼狼（第 3 波） |
| `dnd_arcane_construct` | `bestiary/dnd_arcane_construct.{webp,jpg}` | 512×512 | 73.2 / 70.7 KiB | 失控秘法构装体（第 3 波） |
| `dnd_cloud_raider` | `bestiary/dnd_cloud_raider.{webp,jpg}` | 512×512 | 69.7 / 66.9 KiB | 云盗滑翔斥候（第 3 波） |
| `dnd_clockwork_sentinel` | `bestiary/dnd_clockwork_sentinel.{webp,jpg}` | 512×512 | 82.2 / 87.7 KiB | 古城发条守望偶（第 4 波） |

<details><summary>守望偶生成记录（内置 imagegen，Sharp 缩放编码）</summary>

1:1 正方形原创奇幻怪物志插画《古城发条守望偶》。夕阳照在云海上空的大理石观象台，古代青铜发条守望偶居中持一柄长戟静立，周身青铜绿锈和精密齿轮、黄铜铆钉，肩背一座醒目的四叶风车，面甲细缝中有温暖琥珀微光。黄昏的金色边光，远景淡淡的希腊式圆柱、星象环和云海。中近景从大腿上部至头顶，风车和头盔上方留足天空，面容在圆形裁剪内清晰。细腻的古典欧洲铜版蚀刻墨线、手工交叉排线和低饱和透明水彩，复古颗粒纸纹，深青铜与淡金赭石层次。满版单幅图像，无白边、画框、文字、数字、符号、水印或 UI。

编辑已生成的正方形原画。唯一的修正是把四个纯白角落全部用连贯的绘画补满。取消圆形裁切。将天空、晚霞、云海和建筑自然向外延展，一直到正方形每个边缘与每一个角的最后一个像素；左上角与右上角必须是紫灰色黄昏天空，左下角是大理石建筑，右下角是粉金色云海。保持古城发条守望偶、头顶的留白距离、四叶风车、戟、铜版蚀刻淡彩笔触。输出1:1满版方图，无白色留边，无边框，无文字，无水印。

</details>

## v2.0.0 · AI 旗舰剧场

[槽位与字节数](apps/web/public/assets/artwork/flagships/slots.txt) · [矢量兜底](apps/web/src/art/flagships.ts)

两张封面均为 1200×675，八位人物均为 384×384。Sharp 从原画居中裁切，先读 WebP（质量 82），解码失败改读 JPEG（84），最后显示内联 SVG。拍品海报使用项目提供的晚宴原画，其余九幅为本轮 AI 独立生成的位图。SVG 只用于兜底。

| 槽位 | WebP 字节 | JPEG 字节 | SVG |
| --- | ---: | ---: | --- |
| [poster-thirteenth-lot](apps/web/public/assets/artwork/flagships/poster-thirteenth-lot.webp) | 139364 | [189348](apps/web/public/assets/artwork/flagships/poster-thirteenth-lot.jpg) | 已接入 |
| [poster-platform-four](apps/web/public/assets/artwork/flagships/poster-platform-four.webp) | 108536 | [155815](apps/web/public/assets/artwork/flagships/poster-platform-four.jpg) | 已接入 |
| [npc-victor](apps/web/public/assets/artwork/flagships/npc-victor.webp) | 28584 | [36354](apps/web/public/assets/artwork/flagships/npc-victor.jpg) | 已接入 |
| [npc-clara](apps/web/public/assets/artwork/flagships/npc-clara.webp) | 26848 | [34738](apps/web/public/assets/artwork/flagships/npc-clara.jpg) | 已接入 |
| [npc-heinrich](apps/web/public/assets/artwork/flagships/npc-heinrich.webp) | 30034 | [36509](apps/web/public/assets/artwork/flagships/npc-heinrich.jpg) | 已接入 |
| [npc-oliver](apps/web/public/assets/artwork/flagships/npc-oliver.webp) | 23708 | [31816](apps/web/public/assets/artwork/flagships/npc-oliver.jpg) | 已接入 |
| [npc-margaret](apps/web/public/assets/artwork/flagships/npc-margaret.webp) | 31552 | [38418](apps/web/public/assets/artwork/flagships/npc-margaret.jpg) | 已接入 |
| [npc-chen-guodong](apps/web/public/assets/artwork/flagships/npc-chen-guodong.webp) | 23550 | [31857](apps/web/public/assets/artwork/flagships/npc-chen-guodong.jpg) | 已接入 |
| [npc-zhou-wan](apps/web/public/assets/artwork/flagships/npc-zhou-wan.webp) | 25630 | [33459](apps/web/public/assets/artwork/flagships/npc-zhou-wan.jpg) | 已接入 |
| [npc-xu-ming](apps/web/public/assets/artwork/flagships/npc-xu-ming.webp) | 21140 | [29635](apps/web/public/assets/artwork/flagships/npc-xu-ming.jpg) | 已接入 |
