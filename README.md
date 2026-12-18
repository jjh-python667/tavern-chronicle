<div align="center">

<img src="./apps/web/public/app-icon-192.png" alt="跑团编年史 · TRPG Chronicle Icon" width="92" height="92" />

# 跑团编年史 · TRPG Chronicle

**面向克苏鲁的呼唤 7 版（CoC 7e）与龙与地下城 5 版（D&D 5e）的确定性桌面端与多人联机跑团软件**

*Deterministic Event-Sourced TRPG Desktop Client & LAN/Mobile Multiplayer Engine (Tauri v2 · React 19 · Fastify 5 · `node:sqlite`)*

[![v2.0.0](https://img.shields.io/badge/release-v2.0.0-8D4733?style=flat-square)](./RELEASE_NOTES_V200.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-9A6B1F?style=flat-square)](./LICENSE)
[![Rulesets](https://img.shields.io/badge/Rulesets-CoC_7e_%2B_D%26D_5e-2F4858?style=flat-square)](#核心特色)
[![Desktop](https://img.shields.io/badge/Desktop-Tauri_v2_%2B_React_19-4A5568?style=flat-square)](#本地开发与构建)
[![Worlds](https://img.shields.io/badge/Playable_Worlds-31_%2B_2_AI_Theaters-8C5A2B?style=flat-square)](#选剧本与主持方式)
[![Artwork](https://img.shields.io/badge/Visuals-36_Art_%2B_10_Flagship_%2B_12_Maps-7C3AED?style=flat-square)](./ASSETS_MANIFEST.md)
[![Tests](https://img.shields.io/badge/Verified-315_Tests_%2B_16_Edge_E2E-15803D?style=flat-square)](./docs/audits/EVALUATION_REPORT_V43.md)

[架构与不变量](./docs/ARCHITECTURE.md) · [版本路线图](./ROADMAP.md) · [外置规则包 SDK](./docs/RULESET_SDK.md) · [视觉素材清单](./ASSETS_MANIFEST.md) · [开源标杆对标](./docs/audits/OPEN_SOURCE_BENCHMARK_V18.md) · [审计档案](./docs/audits/README.md) · [本版实测](./docs/audits/EVALUATION_REPORT_V43.md) · [安全政策](./SECURITY.md)

</div>

---

## 选剧本与主持方式

第一次跑团可以从启程大厅进入《失窃的星铜怀表》。跟着四拍教学说出行动、完成首骰、读懂结果，再选一部适合全桌的剧本。**31 个可玩世界**包括 1 个教学本、10 个官方模组和 20 个社区扩展。另有 **2 部 AI 旗舰剧场**，从顶栏进入，存档彼此独立。

| 主持方式 | 从哪里开始 | 一桌人怎么配合 |
| --- | --- | --- |
| 真人 KP | 《子夜四〇四》《微光鼠堡》或导入自己的剧本 | 主持人掌握幕后资料与节奏，玩家用手机入座，公共屏展示全桌可见的战图和事件。 |
| 推荐 AI KP | 单人探索《青瓷雨夜》《云海方舟》，或挑战《零秒乘客：俄耳甫斯号》 | 用旅伴提示和内心独白找切入点。遇到分歧可以换一段旁白，或从旧节点分叉继续。 |
| 🔴 硬性推荐 AI KP | 《第十三件拍品：未寄出的晚宴》《白昼溺亡于第四站台》 | 使用专属剧场。盲拍、对话篡改、回声磁带与记忆涂黑都与当局记录联动。离线也能跑完流程，接入模型可体验自由对话。 |

**挑选难度**　模组库按密室深海、民俗哥特、都市怪谈、魔导蒸汽、地城史诗、童话妙趣分类。打开雷达档案，选另一部剧本叠图，比较推理、致命性、恐怖、战斗、社交和重玩空间。切换难度档位可预览变化。

**开团之后**　旅伴会根据已发现的线索给出建议，队友可以组织合击。6 款桌边小游戏支持把结果带回行动框，还有 28 枚彩蛋可收集。战术地图支持布置光墙、拖动棋子、开关门和按席位查看视野。

**跨夜续团**　旗舰卡片显示最近一次进度。点「继续上次剧场」恢复记录，点「开启全新一局」另建存档。删除需二次确认。结团后可保存 1200×1500 PNG，已涂黑羁绊仅以黑块呈现。

## 实机预览

### 启程大厅

![启程大厅与六个快速开团入口](docs/screenshots/01-welcome-hall.webp)

### 双剧本六维雷达

![零秒乘客与微光鼠堡的难度对比](docs/screenshots/02-taxonomy-radar-dossier.webp)

### 桌边小游戏

![局内舞台上的密文转轮与可带回行动框的破译结果](docs/screenshots/03-tactical-stage-and-minigames.webp)

### 第十三件拍品

抵押秘密换取筹码，在暗标中夺下证物，再选择向哪位宾客拍桌质证。留意前后不一致的记录，拍得第七件拍品后可以核对改写。

![盲拍大厅与克拉拉第一次质证后的面具](docs/screenshots/04-flagship-thirteenth-lot.webp)

### 白昼溺亡于第四站台

在 1998 年恢复供电，潜入 1968 年寻找事故证据。旋转两张蓝图，找出通往泵房的坐标。记忆可以换取喘息的机会，代价会留在存档里。

![深层潜航中两张工程蓝图重合并锁定坐标](docs/screenshots/05-flagship-platform-four.webp)

## 系统架构概览

```mermaid
flowchart LR
  UI["桌面端 / 手机浏览器<br/>React 19 + Tauri v2"] -- "动作 + action_id / SSE" --> API["Fastify 5 + WS 房主服务"]
  API --> Judge["AI 判官 / 真人 KP<br/>仅提议意图，无权改数"]
  Judge --> Kernel["确定性事件溯源内核<br/>CoC 7e / D&D 5e / 命运 / 推理"]
  Kernel --> DB[("node:sqlite WAL<br/>不可变事件日志 + 分支快照")]
  DB --> Fog["按席位实时战争迷雾投影<br/>(audience, seatId)"]
  Fog --> Narrator["三层记忆 + 流式旁白<br/>Swipe 锁骰 / Fork 分叉"]
  Narrator -- "room_seq 增量帧 / SSE" --> UI
```

---

## 核心特色

### 1. 真正的确定性规则内核（AI 无权篡改任何数值）
- **服务端确定性裁决**：所有 `1d100` 奖惩骰、理智与疯狂、`1d20` 优势/劣势、烧幸运 (`/burn`)、孤注一掷、伤害/重伤/急救、法术位 (`/cast`)、专注与死亡豁免 (`/save` / `/death`)、短休/长休 (`/rest`)、道具消耗、线索推理与幕间成长 (`/grow`) 全部由服务端引擎计算并写入不可变事件日志，AI 仅负责意图提议与剧情叙事。
- **重写旁白 (`Swipe`) ≠ 改行动分叉 (`Fork`)**：
  - **Swipe**：锁死已落库的骰面、道具与命运状态，仅重新生成叙事文笔；若对历史中段节点重写，自动派生分支保护后续记录。
  - **Fork**：回到任意历史节点重新抉择并重新投骰，平行时间线严格隔离。

### 2. 三层记忆管道、双模型降延迟与防出戏主持
- **三层上下文记忆**：每轮按预算自动组装 **第一层·权威状态账本**（严格按受众剥离秘密）→ **第二层·滚动剧情摘要**（后台非阻塞异步压缩，异常/超时无缝回退确定性摘要，绝不阻塞首字输出）→ **第三层·最近原文**。
- **双模型拆分与单模型快路径**：可配置轻量模型担任规则判官、高文笔模型担任公开旁白；判官端内置畸形 JSON 轻修复与安全兜底，单模型预设下短纯对话自动跳过冗余判官往返。
- **全过程流式阶段提示**：实时展示 `判定规则与检定条件中…` → `守密人/地下城主组织语言中…`，支持单轮超时保护与一键安全中止（已落库骰点可随时「重写旁白」续写）。
- **离线演示体验模式**：未配置 API Key 时可零门槛试玩完整规则、骰点、探索与联机流程，界面清晰提示「离线演示体验模式」，并支持一键跳转 30 秒真实模型接入向导。

### 3. 手机免安装联机、断线增量补拉与严格防剧透

联机时只需房主配置一次模型和 API Key，也可以用本机 Ollama。同学用手机或电脑浏览器扫码或打开房间链接即可加入，无需安装或填写密钥。访客读取或修改房主密钥的请求会收到 403。真人 KP 模式默认不调用模型，主动使用 AI 副手时才会发起调用。
- **局域网 + 异地组网 + 临时公网隧道**：房主桌面端一键开启局域网监听（`0.0.0.0:3456`），生成 6 位邀请码与二维码，兼容同 Wi-Fi、Tailscale / EasyTier / ZeroTier，以及可选的一键 `cloudflared` Quick Tunnel。
- **断线稳态与动作幂等**：房间事件携带单调 `room_seq` 与 `room_epoch`（200 条环形重放缓冲），手机锁屏切回前台自动探活并增量补拉缺失事件（溢出自动回退全量快照）；回合、投骰、烧幸运、道具使用、推理、投票、桌外聊天等均按 `(操作, 房间, 分支, 调用者, action_id)` 隔离去重。
- **全路径战争迷雾**：实时广播、重连增量补拉、全量快照、记忆账本、战报导出与归档恢复均按已认证席位 `(audience, seatId)` 实时过滤，确保 `/rh` 暗骰、`GM_SECRET_NOTE`、他人私聊、`gm_only` 暗签与时钟、`gmAgenda` 及未解锁秘密零泄露。

### 4. 新手友好剧场、动态背景、交互地图与手机竖屏打磨
- **31 个可玩世界（1 套新手冷开场 + 10 套官方图文剧本 + 20 套社区扩展模组）**：
  1. 《失窃的星铜怀表》（2 分钟 4 拍冷开场实训：无压入戏、首骰引导、自由输入与高潮结团）
  2. 《零秒乘客：俄耳甫斯号》（CoC 7e 旗舰元叙事长篇：AI 隐形导演 3 档推理调节、双轨轮回切片与气动传输管、德尔菲-99 不可靠三态叙事、机械打孔卡静默覆写 Diff、物理盲区脱机频道与单人跨轨对讲机搭档）
  3. 《子夜四〇四：旧实验楼怪谈》（CoC 7e 校园微恐，4 名预设调查员，同学开黑首推）
  4. 《青瓷雨夜：古镇当铺的第七口箱》（CoC 7e 1933 民国江南水乡民俗悬疑，算盘戏腔与死当秘辛）
  5. 《云海方舟：风蚀浮空城遗迹》（D&D 5e 蒸汽魔导飞艇 × 古代云端浮空遗迹史诗轻冒险）
  6. 《微光鼠堡：失落的橡果钟》（D&D 5e 治愈系微缩奇幻，致敬 *Mausritter* / *Humblewood*，零门槛轻冒险）
  7. 《雾灯守望塔：1928 灰岬断联夜》（CoC 7e 暴风雨海岬孤岛灯塔，双线悬疑与停电摸黑探索）
  8. 《雾港末班车：失踪的第七节车厢》（CoC 7e 暴风雪蒸汽列车悬疑）
  9. 《星坠学院：失控的秘法钟楼》（D&D 5e 奇幻学院小队冒险）
  10. 《布莱克伍德庄园的回声》（CoC 7e 维多利亚古宅调查）
  11. 《灰岩哨站：哥布林遗迹》（D&D 5e 经典地城探索）
- **12 套 2D 顶视战棋地图、事件溯源交互门与场景探索点**：
  - 全 11 大官方世界与自由酒馆各配专属正顶视战图（支持 `.dd2vtt` 导入、RTS 框选批量走位、**「⚡ 一键部署本场战图」** 自动铺设光墙、门扇并放置我方调查员）；支持剧场公共投影端 `?display=1`。
  - **事件溯源动态交互门（`TOGGLE_MAP_DOOR`）**：关闭/上锁门扇实时阻断 2D 动态视野射线，点击画布门扇或窄屏「门扇」控制条即可推开/关闭并触发低增益木门/锁舌音效；预置暗门表严格留在服务端按席位校验，关闭态暗门对访客与公共屏投影为匿名阻光墙体 `sec_wall_*`。
  - **场景探索点 & 探索图联动**：全部 11 套题材主场景横幅支持点击可折叠「探索点」图钉直接填入行动或发起调查；探索地图支持信号盲区提示、一键勘察与一键切入 2D 战术图。
- **情境智能新手引导 + 老手禅意模式无缝切换**：
  - 2×2 实时胜率建议卡自动联动右侧当前操作角色，按黑暗状态、伤势、未探房间、敌方目标、推理线索与 NPC 偏好技能（`最吃这套`）动态生成一键使用道具、迎击、交涉与推理卡；始终保留自由输入框、支持 **「换一批」**、**「台词起头」**、**「规则小抄」** 与 **「规则透视」**。
  - 支持三档阅读字号持久化、禅模式（`Z`）、数字选卡（`1`–`4`）、行动历史（`↑`/`↓`）、斜杠指令补全（`/`）、快捷键速查（`?`）、模组库分类筛选与搜索、时间线检索筛选；切换模式保留输入框草稿与当前阅读锚点。
- **史诗动态氛围背景 + 柔化 Web Audio**：
  - 内置按需懒加载的三层式动态背景（Ken Burns 缓慢推进主场景残影 + 11 大世界观专属 Canvas 天气/暗涌微粒预设 + 状态暗角与 CRT 信号撕裂响应）；支持 **「电影完整 / 轻盈均衡 / 纯静态省电」** 与 **「动态背景 / 静景」** 持久化开关，后台切页自动停帧，尊重系统 `prefers-reduced-motion` 并校准双主题对比度（AAA 级 ≥ 14.15∶1）。
  - 柔化离线 Web Audio 氛围音与桌内/门扇音效，支持总静音 + 氛围音/音效独立双滑杆。
- **手机竖屏专项优化**：适配 `safe-area-inset` 与 `visualViewport` 软键盘高度、≥44px 触控热区、弹窗/抽屉互斥防死锁；2D 战术地图窄屏默认提供 **「精简站位 / 距离列表视图」**（支持方向键微调走位与门扇控制条），一键切回画布。
- **完整玩法闭环、6 类神谕灵感与结团海报**：支持 22 种角色卡次数道具、12 套内置怪物图鉴、点选式 **「线索推理板」**（连锁推理解锁线索与非剧透疑点方向提示）、活态 NPC 好感与隐秘情报解锁、张力驱动的分支与暗签命运抉择、灵感取自 *Ironsworn* 的 **6 类「神谕灵感」**，以及 7 枚零重复桌游荣誉勋章与 1080px Canvas 典藏高光海报（无剧透 PNG 导出）。

### 5. 模组工坊、战报与 `.trpgarchive` 完整归档
- **外部剧本自动防剧透拆解**：支持导入 `.docx`、`.md`、`.txt` 与 `.trpg.json`，自动识别含 `【GM秘密】/ 真相 / KP / 暗格` 标题的段落并挂载 `unlockClueId` 线索锁；内置可视化模组编辑器与固定点可达性校验。
- **便携归档与战报**：支持导出/恢复含分支、文案校对、隐藏线索与地图资产的 `.trpgarchive`（gzip + SHA-256 校验），以及 LogPainter 风格自包含 HTML / Markdown 战报。

---

## 30 秒接入真实 AI 主持人

点击顶栏 **「模型」**（或离线演示提示条中的 **「30 秒接入模型」**），选择方案并粘贴 API Key 后点击 **「测试连通性」**：

| 推荐方案 | 协议类型 | 默认 Base URL | 特点 |
| :--- | :--- | :--- | :--- |
| **DeepSeek（中文首推）** | `openai-compat` | `https://api.deepseek.com/v1` | 中文叙事与指令遵循稳定、成本低 |
| **硅基流动 SiliconFlow** | `openai-compat` | `https://api.siliconflow.cn/v1` | 国内高速聚合平台，覆盖 DeepSeek / Qwen 等开源模型 |
| **通义千问 DashScope** | `openai-compat` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 阿里云官方百炼兼容接口，中文古风与悬疑文风扎实 |
| **智谱清言 GLM** | `openai-compat` | `https://open.bigmodel.cn/api/paas/v4` | 智谱开放平台官方接口，含免费/轻量档位便于快速试玩 |
| **月之暗面 Kimi** | `openai-compat` | `https://api.moonshot.cn/v1` | 超长上下文表现出色，适合长线多分支跑团 |
| **OpenRouter / 中转站** | `openai-compat` | `https://openrouter.ai/api/v1` | 聚合多家模型，支持「拉取模型列表」搜索选用 |
| **本机离线 Ollama / LM Studio** | `openai-compat` | `http://127.0.0.1:11434/v1` / `:1234/v1` | 零费用完全离线运行，支持一键扫描本机已拉取模型 |
| **Anthropic Claude** | `anthropic` | `https://api.anthropic.com` | 原生协议适配，自动兼容 Temperature 范围 |
| **Google Gemini** | `gemini` | `https://generativelanguage.googleapis.com/v1beta` | 原生协议适配，自动过滤可用生成模型 |

> 支持 **「导出无密钥配置 JSON」** 与导入（严格白名单与字段校验，已有密钥时导入保留本机连接且绝不泄露 API Key）。若测试未通过，向导会按错误类型直接给出可读中文排查步骤。

---

## 本地开发与构建

### 环境要求
- **Node.js 26**（使用内置 `node:sqlite`，无需额外编译原生 SQLite 插件）
- **pnpm 12+**（仓库锁文件对齐 `pnpm 12.23.0`）
- 如需打包 Tauri 桌面客户端：Rust Toolchain + 平台对应构建工具（Windows MSVC Build Tools / macOS Xcode CLT）

```powershell
# 1. 安装依赖（可选：参考 .env.example 配置端口、数据库路径与限流参数）
pnpm install --frozen-lockfile

# 2. 一键串行全检（core 构建 → 全仓类型检查 → 315 项单测与集成测试 → 生产构建）
pnpm verify

# 3. 确定性自动化试玩压测（默认 500 局；可用 --sessions 300 抽检）
pnpm playtest:sim

# 4. 开发模式（服务端 :3456 + Vite 前端 :5173）
pnpm dev

# 5. 以局域网房主模式启动（监听 0.0.0.0:3456 并托管前端构建产物）
pnpm host:lan

# 6. 打包桌面端 Sidecar 资源与独立安装包
pnpm bundle:sidecar:release
pnpm --filter @tavern/desktop tauri build --config src-tauri/tauri.release.conf.json
```

---

## 质量保障与实测状态

| 检查 | v2.0.0 实测 |
| --- | --- |
| TypeScript 与 Vitest | 0 类型错误，315/315 通过，0 跳过。Core 163 项，Server 152 项 |
| 300 局离线模拟 | 5146 条指令，2700 次掷骰。崩溃、软锁、泄密和重复勋章均为 0 |
| Edge Playwright | 16/16 套通过，含 390×844 手机视口、双旗舰续玩与两次 PNG 实际下载 |
| Vite | 入口 276.94 kB，vendor-misc 26.01 kB，76 个 JS 文件均未检出 ZodError 或 _zod，构建告警 0 |

详见[交付审计](./docs/audits/EVALUATION_REPORT_V43.md)和[发布说明](./RELEASE_NOTES_V200.md)。模型故障测试通过本地模拟上游完成，未使用付费密钥。

## 故障排查与脱敏诊断包

如遇模型连接失败或多人弱网同步异常，可在 **「模型设置 → 跑团引擎」** 或 **「帮助指南 → 多人联机指南」** 中点击 **「导出脱敏诊断包（TXT / JSON）」**：
- 自动收集运行环境、模型协议/名称、联机同步状态、当前战役统计与最近报错分类。
- 经集中式过滤引擎严格剥离全部 **API Key、Authorization / Bearer、Cookie、自定义请求头、席位/GM 令牌、代理凭据、邮箱与完整隧道 URL**。分享前请确认模型名和服务地址适合公开。

---

## 开源协议

[MIT License](./LICENSE)
