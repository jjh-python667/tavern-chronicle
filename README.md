# 酒馆编年史 · Tavern Chronicle

融合 **AI 酒馆（SillyTavern 类自由角色扮演）** 与 **TRPG 跑团（CoC 7e + D&D 5e 规则子集 / 确定性事件溯源 / 手机端响应式抽屉 / 局域网同学开黑 / 真人 KP + AI 副手）** 的独立桌面客户端与联机房主端（Tauri v2 + React + Fastify + WebSocket + SQLite WAL）。

---

## 核心特性

### 1. AI 酒馆 × 硬核 TRPG 统一事件内核
- **统一战役时间线**：酒馆自由剧场、AI-GM 跑团与真人 KP 跑团共享同一套 `Campaign / Branch / Revision / Command / Event / Narration` 不可变事件日志与快照重放引擎。
- **Swipe ≠ Fork 双语义时间线**：
  - **重写旁白 (Swipe)**：严格沿用当回合已落库的骰面与状态变更，仅重新生成或切换叙事文本；若该版本已有后续回合，自动派生分支以保护原后续历史。
  - **改行动分叉 (Fork)**：回到父节点重新做出行动与重新掷骰，状态、记忆与世界书激活在分支祖先链内严格隔离。
- **严格的战争迷雾 (Fog of War)**：服务端在检索世界书与序列化状态前按受众（`gm` / `player` / `public_narrator`）严格过滤；支持 `seat_scoped` 席位级私聊密语（`WHISPER`）与定向线索解锁（`REVEAL_CLUE` + `targetSeatId`），绝不向第三方玩家与公开叙事模型泄漏未解锁内容。

### 2. 局域网 / 虚拟局域网多人联机 + 真人 KP / DM 协作
- **房主开服、同学电脑/手机浏览器直连（含移动端抽屉适配）**：桌面端在「联机房间」弹窗内一键切换局域网广播（`0.0.0.0:3456`）或运行 `pnpm host:lan`，自动生成 6 位房间邀请码与同 Wi-Fi / Tailscale / EasyTier / ZeroTier 直连链接（`?join=CODE`）；手机等窄屏设备自动切换为顶栏滑出式抽屉。
- **三种开团模式 + 双规则体系 (`CoC 7e` & `D&D 5e`)**：
  - `ai_gm`：AI 自动充当守密人 / DM（两阶段裁决 + 公开旁白隔离）
  - `human_gm`：同学线下/语音真人担任 KP / DM + **AI 副手协作台**（带防剧透秘密阅读的「AI 起草旁白」、**🎯 点名检定** 与 **🖼️ 图片展示物 Handouts** 发送 + 场景氛围切换），支持 **AI 队友 NPC** 随团互动
  - `tavern`：轻量级沉浸式酒馆角色扮演模式
- **完整角色卡与战斗追踪**：支持 CoC `3d6×5` / D&D `4d6 drop lowest` 一键随机车卡、海豹骰 `.st` 批量录入、烧幸运 (`/burn`)、孤注一掷重投、临时疯狂症状表以及侧栏战斗先攻追踪条。
- **安全与权限边界**：每个远程玩家加入时领取独立的 `x-seat-token`，席位抢占防撞、玩家不可代操他人角色、不可切换全局分支或访问 `/gm/*`、`GET /api/modules`；房主可随时一键「释放席位」踢出并注销旧令牌；房主支持打断流式输出与原地微调对话/旁白内容。

### 3. 预设副本库、Word/Markdown 剧本拆解 & AI 长团增强
- **开箱即玩 4 套内置副本**：`《子夜四〇四：旧实验楼怪谈》`（CoC 校园微恐首推，附 4 名预设调查员与 AI 队友学姐苏晴）、`《布莱克伍德庄园的回声》`、`《灰岩酒馆：哥布林遗迹》`（D&D 5e 地城探险预设本）、`《雾都夜色：提灯者酒馆》`。
- **Word (`.docx`) / Markdown / TXT / JSON 一键防剧透拆解**：支持上传 `.docx`、`.md`、`.txt` 或 `.module.json`，自动识别章节标题（含 `【GM秘密】/ 真相 / KP / 暗格` 等）并挂载 `unlockClueId` 锁；若全篇均为秘密，自动生成中性安全开场。
- **AI 预设与长团记忆**：支持多套 API 预设一键保存/切换、可选双模型拆分（GM 意图判官与主叙事模型分离）、自定义文风 System Prompt、长团剧情纪要（滚动摘要）与世界书命中/裁剪遥测。
- **CCv2 / CCv3 & 海豹骰兼容**：支持 `.png` / `.json` 角色卡、WorldInfo 导入，兼容 `.st` / `.rc` / `/rc 察觉 优势` / `/burn` / `/sc` / `/r` / `/rh` / `/hp` / `/fact` 指令。
- **LogPainter 风格战报导出与音效**：顶部一键导出自包含 HTML 或 Markdown 战报（严格基于当前席位受众投影）；内置可静音 Web Audio 掷骰/线索提示音效。

---

## 快速启动

### 环境依赖
- **Node.js**（推荐 v22+ / v24+ / v26，使用原生内置 `node:sqlite`）
- **pnpm**
- 如需重新编译 Tauri 桌面壳：Rust Toolchain

### 常用命令

```powershell
# 1. 安装依赖
pnpm install

# 2. 编译全部子包（core / server / web）
pnpm build

# 3. 运行全部单元测试与多人实时集成测试
pnpm test

# 4. 作为局域网房主启动（监听 0.0.0.0:3456，并托管构建好的前端界面）
pnpm host:lan

# 5. 开发模式（后端 :3456 + Vite 热更新前端 :5173）
pnpm dev

# 6. 开发模式运行 Tauri 桌面客户端
pnpm dev:desktop

# 7. 打包后端 ESBuild 单文件与前端静态资源（含可选内嵌 Node 运行时）
pnpm bundle:sidecar
# pnpm bundle:sidecar:release
```

### AI 模型配置
- 初次打开无需任何 API Key：内置智能中文 `mock` 演示适配器，支持对话、两阶段裁决、Human KP 草稿建议与 AI 队友发言。
- 如需接入真实模型：点击右上角 **「模型」**，支持切换：
  - **OpenAI 兼容接口**（DeepSeek、OpenRouter、SiliconFlow、Ollama 等本地或云端服务）
  - **Anthropic Claude**
  - **Google Gemini**

---

## 与同学联机开黑指南

1. 房主点击顶部 **「副本库」→ 选《子夜四〇四》→「我当真人 KP + AI 副手」（或 AI-GM）→「立即开团」**。
2. 点击顶部 **「联机」**：
   - 在独立桌面客户端内直接点击 **「一键开启局域网联机 (0.0.0.0)」**；或在终端运行 `pnpm host:lan`。
   - 将面板中显示的带 `?join=XXXXXX` 链接（同宿舍 Wi-Fi 选本地 IPv4；异地同学先共连 **Tailscale / EasyTier / ZeroTier** 后选虚拟局域网地址）发给同学。
3. 同学手机或电脑浏览器直接打开链接即可认领预设调查员（陈默 / 林夏 / 顾岚 / 赵阳）或现场车新卡入桌！

> 如在 Windows 上同学连接超时，请在 Windows Defender 防火墙中允许 `node.exe` 通过 **专用网络（Private Network）**。

---

## 开源参考与剧本资源

详情参见 [docs/OPEN_SOURCE_SCENARIOS.md](./docs/OPEN_SOURCE_SCENARIOS.md)，收录了 CC-BY / MIT 开放授权 TRPG 剧本仓库、CoC 中文模组索引库以及 SillyTavern / SealDice / Story Painter 参考对照。

## 开源协议

[MIT License](./LICENSE)
