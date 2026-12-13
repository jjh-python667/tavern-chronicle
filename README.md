# 跑团编年史 · TRPG Chronicle

面向 **克苏鲁的呼唤 7 版（CoC 7e）** 与 **龙与地下城 5 版（D&D 5e）** 的独立桌面端与局域网联机跑团软件。  
基于 **确定性事件溯源内核 + 严格服务端防剧透 + AI 主持人 / 真人 KP 双模式协作**（Tauri v2 + React + Fastify + WebSocket + SQLite WAL）。

> 项目定位：保留 **Owlbear Rodeo** 的轻量零门槛手感与 **Foundry VTT** 的防剧透席位秩序，以文本时间线为核心载体，让单人跑短团、同学局域网开黑和真人 KP 语音带团都能真正稳定开跑。  
> 详细演进规划见 [ROADMAP.md](./ROADMAP.md) · 架构设计与核心不变量见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

---

## 核心特性

### 1. 真正的 TRPG 确定性规则内核
- **AI 无权暗改骰点**：所有 `1d100` 奖惩骰、理智检定、`1d20` 优势/劣势、烧幸运 (`/burn`) 与孤注一掷均在服务端由确定性规则引擎裁决并记入不可变事件日志，LLM 仅负责意图识别与结果叙事。
- **双规则体系开箱即用**：
  - **CoC 7e 子集**：常规/困难/极难/大成功/大失败分级、SAN 检定与 1d10 临时性疯狂症状表、幸运消耗与孤注一掷重投、`3d6×5` 一键车卡与海豹骰 `.st` 属性录入。
  - **D&D 5e 子集**：`d20 + 调整值` 对抗 DC、优势/劣势双骰判定、`4d6 drop lowest` 一键车卡、AC/等级与战斗先攻轮追踪。
- **时间线重写与平行分支 (`Swipe ≠ Fork`)**：
  - **重写旁白 (Swipe)**：严格锁定同一组已掷骰面与数值重 Roll 叙事文笔；若处于历史中段则自动派生分支保护后续记录。
  - **改行动分叉 (Fork)**：回到任意历史节点重新选择行动、重新掷骰，平行时间线互不污染。

### 2. 服务端战争迷雾（防剧透）与真人 KP 协作台
- **双模式主持无缝切换**：
  - **AI-GM 全自动主持**：适合 1–4 人全员玩家单机或联机开黑；判官阶段感知未解锁线索 ID 与技能表，叙事阶段严格屏蔽未解锁秘密。
  - **真人 KP / DM + AI 副手**：同学线下或语音带团首推。玩家发言不越权触发 AI 代跑；房主切入「**KP 幕后**」后可在底部协作台一键调用 **AI 副手起草**（可选是否阅读秘密笔记）、发起 **🎯 点名检定**、分发 **🖼️ 线索物证/地图 Handout**、切换场景与控制 **⚔️ 战斗先攻轮**。
- **三重防剧透隔离**：所有 `gm_secret` 世界书、`/rh` 暗骰与 `seat_scoped` 私聊/定向线索均在服务端按受众过滤——玩家前端、同桌他人与 **公屏叙事 AI 模型** 均无法读取未解锁秘密。

### 3. 同学免安装局域网 / 异地虚拟内网联机
- 房主桌面端点击右上角 **「联机」→ 一键开启局域网监听 (`0.0.0.0:3456`)**，自动生成 6 位邀请码与带 `?join=XXXXXX` 的局域网 / Tailscale / EasyTier / ZeroTier 直连链接。
- 同学手机或电脑浏览器直接打开链接即可认领预设调查员或现场车卡入桌，移动端窄屏自动切换滑出式抽屉。

### 4. 3 套纯跑团内置模组 & Word / Markdown 剧本防剧透拆解
- **内置 3 套精选模组**：
  1. `《子夜四〇四：旧实验楼怪谈》`（CoC 7e 校园微恐短团，附 4 名预设调查员与 AI 队友学姐苏晴）
  2. `《布莱克伍德庄园的回声》`（CoC 7e 经典维多利亚宅邸调查）
  3. `《灰岩哨站：哥布林遗迹》`（D&D 5e 奇幻地城探险）
- **外部剧本一键加锁导入**：支持上传 `.docx`、`.md`、`.txt` 或 `.module.json`，自动识别标题中含 `【GM秘密】/ 真相 / KP / 暗格` 的段落并挂载 `unlockClueId` 线索锁。
- **LogPainter 风格战报导出**：一键导出当前视角下自包含的 HTML 或 Markdown 战报，自动剔除 `<think>` 推理链。

---

## AI 模型配置指南（API Key · 中转站 · 本机离线）

点右上角 **「模型」** 即可切换以下任意模式（详见 [ROADMAP.md · AI 模型架构](./ROADMAP.md#ai-主持人模型架构路线api-key-vs-本机模型-vs-内置轻量模型)）：

| 模式 | 适用场景 | 配置要点 |
| :--- | :--- | :--- |
| **Mock 本地演示** | 零门槛试用规则、掷骰与多人联机 | 无需 API Key，开箱即用 |
| **DeepSeek / 中转站 (`openai-compat`)** | 最强推理与中文文笔，按量低成本使用 | 填入以 `/v1` 结尾的 Base URL 与 API Key，支持 **「拉取模型列表」** 一键搜索选用 |
| **Anthropic Claude / Google Gemini** | 使用官方或对应原生协议中转 | Claude 自动兼容 `Temperature [0–1]`；Gemini 自动过滤 `generateContent` 模型 |
| **本机离线 AI（Ollama / LM Studio / KoboldCPP）** | 断网、隐私优先、零费用运行 | 弹窗内点 **「检测本机」** 自动扫描并选择本机已拉取模型 |

> 还可在「跑团引擎」页开启 **双模型拆分**：轻量快速模型负责裁判判定、主力高文笔模型负责公屏叙事。

---

## 快速开发与启动

### 环境依赖
- **Node.js**（推荐 v22+ / v24+，使用内置 `node:sqlite`）
- **pnpm**
- 若需编译 Tauri 桌面客户端：Rust Toolchain + MSVC Build Tools

```powershell
# 1. 安装依赖
pnpm install

# 2. 全量构建（core / server / web）
pnpm build

# 3. 运行全套核心与集成测试
pnpm test

# 4. 作为局域网房主启动（监听 0.0.0.0:3456 并托管前端构建产物）
pnpm host:lan

# 5. 开发模式（后端 :3456 + Vite 前端 :5173）
pnpm dev

# 6. 打包 Sidecar 与桌面客户端（Windows 开发测试）
pnpm bundle:sidecar
```

---

## 更多文档与资源

- [ROADMAP.md](./ROADMAP.md) —— `v0.5 → v1.0` 产品路线与 AI 主持人演进规划
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) —— 系统分层、四大不变量与双阶段 AI-GM 流程
- [docs/OPEN_SOURCE_SCENARIOS.md](./docs/OPEN_SOURCE_SCENARIOS.md) —— 开放授权 TRPG 剧本仓库与生态工具索引

## 开源协议

[MIT License](./LICENSE)
