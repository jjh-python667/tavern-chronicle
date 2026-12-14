# 《跑团编年史 · TRPG Chronicle》v1.2 升级进度账本

- **目标分支**：`feat/v1.2-polish`（基于 `main@6c03de4` / `v1.1.0` 创建）
- **执行模式**：`PHASE_GATE`（每阶段完成后更新本账本并创建原子 commit，`ALLOW_GIT_PUSH: false`）
- **底线边界**：所有掷骰、伤害、重伤/濒死/急救、理智与疯狂、烧幸运、孤注一掷、优劣势、法术位、专注豁免、死亡豁免、短休/长休、幕间成长均由服务端确定性引擎裁决；暂不接入 AI TTS、局内实时 AI 生图、新增第 6/7 套剧本或升级 Cloudflare 付费套餐。

---

## 项目技术栈与基线命令

### 仓库测绘（Monorepo · pnpm Workspace）

| 层级 | 路径 | 技术栈与职责 |
|---|---|---|
| **核心规则包** | `packages/core` (`@tavern/core`) | TypeScript + Zod v4 + `@dice-roller/rpg-dice-roller`；CoC 7e (`src/rulesets/coc7e.ts`)、D&D 5e (`src/rulesets/dnd5e.ts`)、Freeform (`src/rulesets/freeform.ts`)、规则 SDK (`src/rulesets/sdk.ts`)、防剧透投影 (`src/projection.ts`)、上下文组装 (`src/context.ts`)、2D 战术图 (`src/tactical-map.ts`)、模组解析校验与 5 套内置模组 (`src/modules/`) |
| **本地/联机服务端** | `apps/server` (`@tavern/server`) | Node 26 + Fastify v5 + `@fastify/websocket` + `@fastify/cors` + `@fastify/static` + `mammoth` (`.docx`)；本地持久化采用 Node 内置 `node:sqlite` (`DatabaseSync`, WAL 模式：`src/db/connection.ts` / `schema.ts` / `repository.ts` / `archive.ts`)；回合编排与意图解析 (`src/engine/orchestrator.ts` / `intent.ts`)；多模型适配层 (`src/llm/`：`mock` / `openai-compat` / `anthropic` / `gemini`)；联机广播与异地隧道 (`src/realtime/hub.ts` / `tunnel.ts`) |
| **Web 前端剧场** | `apps/web` (`@tavern/web`) | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Zustand v5 + `lucide-react` + `qrcode`；离线 Web Audio 氛围音与交互音效 (`src/utils/ambientAudio.ts` / `sfx.ts`)；程序化 SVG 场景插画 (`src/components/SceneIllustration.tsx` / `SceneStageBanner.tsx`)；新手/老手双模式与全桌同步 (`src/store/useAppStore.ts` / `src/api/client.ts`) |
| **桌面客户端** | `apps/desktop` (`@tavern/desktop`) | Tauri v2 (Rust `src-tauri/src/lib.rs`)；通过 `scripts/bundle-sidecar.mjs` 以 `esbuild` 打包单文件 `resources/server/server.mjs`、复制 `resources/web` 并可选内嵌 `tavern-node` 便携运行时，支持单机 loopback 与局域网 `0.0.0.0:3456` 一键切换 |
| **CI / Release** | `.github/workflows/` | `ci.yml`（Ubuntu + Windows 构建/测试/sidecar 冒烟）、`release.yml`（`v*.*.*` 标签触发前置验证 → Windows & macOS Tauri Release 打包 → `SHA256SUMS.txt` 发布） |

### 基线命令与实测结果（2026-12-14 · 基线 `6c03de4`）

| 类别 | 命令 | 实测状态 | 耗时与细节 |
|---|---|---|---|
| **安装** | `pnpm install --frozen-lockfile` | 基线锁文件就绪 | Node 26 / pnpm 12.23.0 |
| **类型检查** | `pnpm typecheck` | ✅ 通过 (exit 0) | `21.54s`（`@tavern/core`、`@tavern/server`、`@tavern/web` 全过） |
| **全量测试** | `pnpm test` | ✅ 79/79 通过 (exit 0) | `27.33s`（Core 11 文件 45/45 `7.69s`；Server 4 文件 34/34 `16.81s`） |
| **生产构建** | `pnpm build` | ✅ 基线就绪 | 依次编译 `@tavern/core`、`@tavern/server`、`@tavern/web` |
| **桌面端侧打包** | `pnpm bundle:sidecar:release` | ✅ 基线就绪 | 输出 `apps/desktop/src-tauri/resources/` 与 `binaries/` |

---

## 阶段总览表

| 阶段 | 状态 | Commit SHA | 核心改动 | 验证结果 |
|---|---|---|---|---|
| **Phase 0**：仓库测绘、基线锁定、D1 排查与 CI 巡检 | `DONE` | `49512a3` | 切出 `feat/v1.2-polish`；完成全仓测绘、D1 归属核查、CI/Release 静态巡检并建立 `UPGRADE_PROGRESS.md` | `pnpm typecheck` 通过（21.54s）；`pnpm test` 79/79 通过（27.33s）；`ci.yml` / `release.yml` 近期云端全绿 |
| **Phase 1**：联机稳态、增量补拉、动作幂等与防剧透加固 (P0) | `DONE` | `e7d13a0` | `room_seq` / `room_epoch` 200 条环形缓冲增量补拉与溢出自动回退；HTTP/WS 全写接口 `action_id` 幂等与并发单飞；双端心跳+切后台主动探活+顶部克制同步状态条；`cloudflared` 进程防孤儿与错误透出；重放/快照全路径防剧透隔离 | `pnpm typecheck` 通过（20.41s）；`pnpm test` 83/83 通过（28.90s，含新增 4 项同步/幂等/防剧透/心跳集成测试）；`pnpm build` 通过（31.33s） |
| **Phase 2**：AI 三层记忆、双模型降延迟与防出戏提示词 (P1) | `DONE` | `31fa3aa` | 三层上下文记忆管道（防剧透权威状态账本 / 后台非阻塞滚动摘要+安全降级 / 预算内最近原文）与判官上下文瘦身；判官 JSON 轻修复与单模型纯对话快路径；SSE/WS 阶段态实时反馈（`judging` → `narrating`）与超时中止保护；CoC 7e/D&D 5e 分化防出戏提示词；离线演示顶部引导条（一键跳 30 秒接入向导） | `pnpm typecheck` 通过（21.50s）；`pnpm test` 90/90 通过（29.40s，含新增 7 项核心/服务端 AI 管道测试）；`pnpm build` 通过（33.76s） |
| **Phase 3**：手机竖屏手感、Web Audio 柔化与核心剧本自检 (P2-A) | `DONE` | `41aa3e7` | 375×812 / 390×844 安全区与 `visualViewport` 软键盘适配、44px 触控区、弹窗/抽屉互斥队列、新手/老手切换草稿与阅读锚点保留、2D 战术图「精简站位/距离列表视图」；Web Audio 无缝循环与平滑 ADSR 柔化、总静音+氛围音/交互音效独立双滑杆、移动端首次手势安全解锁；修复新手实训别名与《子夜四〇四》单人软锁，补齐 6 套内置剧本可达性与死锁自动化测试 | `pnpm typecheck` 通过（22.53s）；`pnpm test` 94/94 通过（30.93s，含新增 4 项剧本结构/可达性/单人通关测试）；`pnpm build` 通过（36.57s） |
| **Phase 4**：静态视觉资源加载层与分批高质量素材升级 (P2-B) | `DONE` | `(本提交)` | 集中式静态素材清单 `artworkManifest.ts` + `<ArtworkBackdrop />` 渐进加载/WebP 优先/程序化 SVG 无缝降级；按统一低饱和度复古水彩铜版画风格串行生成并压缩 Batch 1 共 6 张静态插画（4 张欢迎大厅海报 + 2 张核心入门主场景，1200×675，160–221 KB/张，合计 1.12 MB）；新增 `ASSETS_MANIFEST.md` 记录 Batch 1 与 Batch 2 待补项；顺带修复欢迎大厅《雾港末班车》`moduleId` 拼写偏差 | `pnpm typecheck` 通过（20.01s）；`pnpm test` 94/94 通过（28.65s）；`pnpm build` 通过（26.35s，6 张素材均已完整打入 `apps/web/dist/assets/artwork/`） |
| **Phase 5**：脱敏诊断包、新手引导报错优化、README 与总验收 (P3) | `PENDING` | - | 待执行：一键脱敏诊断导出、30 秒向导报错可读化、实用 `README.md` 重写、敏感信息扫描与总验收 | - |

---

## D1 排查结论

- **归属结论**：**Cloudflare D1 高读取问题不属于当前仓库（情况 B）**；针对用户 Cloudflare 账号下 2 个 D1 数据库的线上指标拉取标记为 **`BLOCKED_EXTERNAL`**。
- **全仓检索证据**：
  - 全局扫描所有源码、配置与工作流文件后，仓库中**不存在** `wrangler.toml`、`wrangler.jsonc`、`d1_databases`、`D1Database`、Cloudflare Workers/Pages 绑定或 Cron Triggers。
  - 当前仓库全部数据库持久化均基于本机嵌入式 SQLite（Node 26 内置 `node:sqlite` `DatabaseSync`，位于 `apps/server/src/db/connection.ts`、`schema.ts`、`repository.ts`、`archive.ts`），无任何远端 D1 读写。
  - 仓库中唯一提及 Cloudflare 的代码位于 `apps/server/src/realtime/tunnel.ts`（及前端 `RoomModal.tsx` 与对应测试），仅用于可选拉起本地 `cloudflared` Quick Tunnel（`*.trycloudflare.com` 反向代理），不访问 Cloudflare D1。
  - 本机工作区也未检测到已安装的 `wrangler` 或 `cf` CLI（`WRANGLER=False`、`CF_CLI=False`）。
- **严守边界**：未编造 D1 配置文件，也未强改当前仓库无关的本地 SQLite 结构。
- **宿主机终端止血排查命令**（请在您登录了该 Cloudflare 账号的宿主机终端中执行，并将输出喂给实际持有那 2 个 D1 数据库的项目仓库）：

```bash
# 1. 列出账号下全部 D1 数据库，确认 2 个数据库的名称与 UUID（以及总大小约 55.59 MB 的目标库）
npx wrangler d1 list

# 2. 按 rows_read 排序查看近 1 天最耗读取的 SQL 语句（将 <DB_NAME> 替换为上一步查到的库名）
npx wrangler d1 insights <DB_NAME> --sort-by=reads --time-period=1d --limit=20 --json

# 3. 如宿主机安装了新版 cf CLI，可直接按库/SQL/索引建议排行排查：
cf d1 insights databases --order-by rows_read --limit 5
cf d1 insights queries --order-by rows_read --limit 10
cf d1 insights recommendations
```

> 排查重点（结合 273:1 读写比与重置后 28 分钟即读 109.2k 行的特征）：优先检查对应仓库中是否包含 **Cron Trigger / 后台高频轮询整表扫描**、**缺少 `WHERE`/`ORDER BY` 复合索引的 `SCAN <table>` 查询**、或 **深分页 `OFFSET` 全表扫**。

---

## CI 与 Release 云端构建巡检结论

- `.github/workflows/ci.yml` 与 `.github/workflows/release.yml` 经静态审计**无阻断性缺陷**：
  - Node 版本（`26`）、pnpm 版本（`12.23.0`）、`--frozen-lockfile`、`pnpm build`、`pnpm test`、`pnpm bundle:sidecar:release`、`--config src-tauri/tauri.release.conf.json` 与 `SHA256SUMS.txt` 校验和上传步骤均一致完整。
  - 实测远端最新记录：`CI (main)` 在 `6c03de4` 上全绿（`1m17s`），`Release Desktop Installers (v1.1.0)` 双端 Windows + macOS 构建全绿（`6m23s`）。
- 未修改工作流文件与任何发布密钥。

---

## Phase 1 联机稳态与防剧透加固记录

- **房间有序序号与增量补拉**：`apps/server/src/realtime/hub.ts` 为每间房维护单调递增 `room_seq`、房间纪元 `room_epoch` 与 200 条环形缓冲区；客户端重连携带 `last_seen_seq` / `room_epoch` 时按序补发缺失事件并下发 `sync_caught_up`，遇缓冲区溢出、纪元变化或序号异常则下发 `sync_resync_required` 触发前端全量快照回退。高频逐字流式分片 `narration_delta` 仅实时推送不占环形缓冲，避免长旁白挤爆重放窗口。
- **全路径防剧透隔离**：实时广播、环形缓冲增量重放、以及全量快照回退均按已认证连接的 `(audience, seatId)` 动态执行 `filterEventsByAudience` 与 `projectWorldStateForAudience`，确保 `/rh` 暗骰、`GM_SECRET_NOTE`、他人 `WHISPER`、`gm_only` 时钟、`gmAgenda` 与 `gm_secret` 词条零泄露。
- **全链路 `action_id` 幂等与单飞**：新增 `apps/server/src/realtime/idempotency.ts`；回合编排 `apps/server/src/engine/orchestrator.ts` 对并发重复 `action_id` 加单飞锁（防止重复调用 `proposeIntent` 与双扣幸运/资源），对带显式 `action_id` 的断网重放允许跨 head 安全命中幂等；HTTP JSON 写接口（`/gm/publish`、`/ai-npc/act`、`/summary`、`/fork`、`/roster/import`）与 WS 写操作（投票、桌外聊天、反应、聚光灯、协助、准备）统一按 `action_id` 去重。
- **心跳探活、切后台恢复与 `cloudflared` 健壮性**：服务端 20s 心跳巡检 + 50s 静默死连接剔除；前端 `apps/web/src/api/client.ts` / `useAppStore.ts` / `TimelinePane.tsx` 增加 8s `pong` 超时重连、带抖动指数退避（上限 15s）、`visibilitychange`/`online` 3s 快速探活与顶部克制非阻塞同步状态条（含「立即重连」按钮）；`apps/server/src/realtime/tunnel.ts` 增加并发启动合并、主进程退出子进程清理与中文断连诊断透出。
- **新增回归测试**：`apps/server/test/sync-hardening.integration.test.ts` 4 项端到端集成测试全部通过（有序补拉 + 溢出/纪元回退、HTTP/WS 并发与跨 head 幂等去重、增量重放 + 快照回退双路径防剧透隔离、原始半开 TCP 静默死连接心跳剔除）。

---

## Phase 2 AI 三层记忆、双模型降延迟与防出戏加固记录

- **三层上下文记忆管道**：重构 `packages/core/src/context.ts` 与 `packages/core/src/types.ts`，将上下文显式拆分为 **第一层·权威状态账本**（`formatAuthoritativeStateLedger`，纵深隔离 `secretNotes`、`gm_only` 时钟、`gmAgenda` 与他人席位线索/物证）、**第二层·滚动剧情摘要**（优先采用后台异步摘要 `asyncRollingSummary`、缺省无缝回退 `state.rollingSummary`，尾部裁剪保留最新节点）、**第三层·最近原文**；同时在 `purpose === 'intent'` 下跳过角色扮演人设示例并将最近对话上限压至 6 条，大幅缩减判官输入 Token 与延迟。
- **后台非阻塞异步滚动摘要**：在 `apps/server/src/db/schema.ts` 与 `repository.ts` 新增 `branch_memory_summaries` 表；`orchestrator.ts` 在 `emit('done')` 之后触发后台单飞压缩，绝不阻塞首字输出、绝不改动 `headRevisionId` 制造 409 冲突、仅喂入 `public_narrator` 公开视图，失败或超时自动安全回退确定性 `rollingDigest`，并在分叉回溯时校验 `anchor_revision_id` 防止跨支/未来记忆串味。
- **判官 JSON 轻修复与单模型快路径**：升级 `apps/server/src/llm/adapter.ts` 的 `extractJsonObject` / `parseIntentProposal` / `parseIntentProposalSafe`，容错修复 `<think>` 残留、Markdown 围栏、`//` 注释、尾逗号、中文弯引号、字符串内裸换行、大小写与错位顶层字段，无法修复时安全回落 `SPEAK`；同步更新 `openai-compat.ts` / `anthropic.ts` / `gemini.ts`（并收紧判官 `max_tokens: 256`、`temperature: 0.2`）。在 `intent.ts` 增加 `canSkipRedundantJudgeCall`，单模型预设下的短纯对话跳过冗余串行判官往返。
- **流式阶段态反馈与超时中止**：`orchestrator.ts` / `client.ts` / `useAppStore.ts` / `TimelinePane.tsx` 打通 SSE `event: stage` 与 WS `turn_stage`（`判定规则与检定条件中…` → `守密人/地下城主组织语言中…`），为判官（25s）与叙事（90s）增加超时保护及宿主机 `AbortController` 干净中止，超时不丢已落库骰点且可一键「重写旁白」重试。
- **防出戏提示词与离线演示引导**：`context.ts` 区分 CoC 7e（冷峻悬疑）与 D&D 5e（动作史诗）守密人/地下城主基调，严禁越权替玩家行动、篡改数值、剧透【GM秘密】、机械播报与复读；`TimelinePane.tsx` 与 `TopBar.tsx` 增加可收起的「离线演示体验模式（接入模型解锁自由演绎）」提示条与一键跳转 30 秒接入向导，且新手 2×2 选择卡绝不隐藏自由输入框。
- **新增专项测试**：`packages/core/test/context-v12.test.ts`（3 项）与 `apps/server/test/ai-pipeline.integration.test.ts`（4 项）全部通过，全仓测试由 83/83 增长至 90/90。

---

## Phase 3 手机竖屏手感、Web Audio 柔化与核心剧本自检记录

- **手机竖屏与安全区适配**：`apps/web/index.html` 启用 `viewport-fit=cover`，`apps/web/src/index.css` 与 `App.tsx` 引入 `safe-area-inset-*` 与 `window.visualViewport` 实时高度同步（`--app-vvh`），软键盘弹起时输入区稳贴视口底端不被裁切；主交互按钮配置 ≥44px 触控热区，根节点防横向溢出。
- **弹窗/抽屉互斥队列与模式切换保护**：`apps/web/src/App.tsx` 统一经由 `openModalSafe` / `openCharacterSheetSafe` / 抽屉切换清空冲突遮罩，杜绝移动端多层蒙层死锁；`useAppStore.ts` 与 `TimelinePane.tsx` 持久化按战役隔离的输入框草稿，并在切换「新手引导 ↔ 老手模式」时用 `useLayoutEffect` 锁定当前阅读回合锚点（`data-rev-id`），绝不丢字或跳回顶部。
- **战术图窄屏精简站位 / 距离列表视图**：`apps/web/src/components/TacticalTable.tsx` 新增一键「站位列表 / 切回画布」切换（`<640px` 窄屏默认打开列表视图），按地图单位实时计算所有棋子到当前角色的精确距离，支持一步方向键微调走位与 GM 快捷显隐/移除，手机竖屏零双指拖拽负担。
- **Web Audio 柔化与独立双音量控制**：新增 `apps/web/src/utils/audioMixer.ts`（单共享 `AudioContext` + iOS/移动端首次手势被动安全解锁 + `localStorage` 持久化）；重构 `ambientAudio.ts`（等功率余弦交叉淡入淡出无缝底噪循环、温暖低通母线、缓慢呼吸 LFO、柔和包络）与 `sfx.ts`（去除刺耳裸 `sawtooth`、平滑 ADSR 起音消除咔嗒声、2.6kHz 温暖低通母线）；`AmbientControl.tsx` 新增「总静音 + 氛围音音量 + 桌内音效音量」双滑杆控制。
- **核心入门剧本打磨与可达性死锁自检**：修复 `TUTORIAL_MODULE_PACK`（《失窃的星铜怀表》）储藏室缺少自然语言别名（`储藏室`/`后屋`）与 `铜粉`/`现场` 关键词缺失、修复 `MODULE_MIDNIGHT_DORM_404`（《子夜四〇四》）`clue_inverse_freq` 导致单人选医学生/散打手软锁的问题；在 `packages/core/src/modules/validator.ts` 新增固定点可达性审计函数 `auditModuleReachability`，并新增 `packages/core/test/starter-modules-v12.test.ts`（4 项测试）覆盖全部 6 套官方剧本（0 error、0 warning、0 死锁、全预设角色单人可通关、0 秘密泄露）。

---

## Phase 4 静态视觉资源加载层与 Batch 1 高质量素材升级记录

- **集中式静态资产清单与渐进降级层**：新增 `apps/web/src/utils/artworkManifest.ts` 与 `apps/web/src/components/ArtworkBackdrop.tsx`，采用相对 `BASE_URL` 路径解析（兼容 Vite 开发态、Fastify 静态托管与 Tauri 桌面端）、原生 `<picture>` WebP 优先 + JPEG/PNG 兼容、懒加载骨架占位与平滑淡入，并在加载失败或 Batch 2 未落盘槽位时无缝回退至原有程序化 `SceneIllustration` SVG，杜绝破图与无意义 404 请求。
- **Batch 1 统一美学静图（严格 ≤ 6 张 · 串行生成与压缩）**：围绕低饱和度复古水彩铜版画基调（克制光影、无文字、无水印、左下角留暗区保字迹可读），依次生成并经 `System.Drawing` HighQualityBicubic 缩放压缩为 `1200×675`（Quality 84，单张 160.5–220.6 KB，合计 1,119.3 KB）存入 `apps/web/public/assets/artwork/`：
  1. `poster-tutorial-watch.jpg`（160.5 KB）— 欢迎大厅《失窃的星铜怀表》海报
  2. `poster-midnight-404.jpg`（169.5 KB）— 欢迎大厅《子夜四〇四》海报
  3. `poster-greystone-ruins.jpg`（220.6 KB）— 欢迎大厅《灰岩哨站：哥布林遗迹》海报
  4. `poster-mist-train.jpg`（173.4 KB）— 欢迎大厅《雾港末班车》海报
  5. `scene-tutorial-watch.jpg`（206.2 KB）— 局内主场景《失窃的星铜怀表》钟表铺前厅全景
  6. `scene-midnight-404.jpg`（189.0 KB）— 局内主场景《子夜四〇四》暴雨停电旧实验楼走廊全景
- **接入与顺带修复**：将 `<ArtworkBackdrop />` 接入 `WelcomeHallModal.tsx` 与 `SceneStageBanner.tsx`（保留用户自定义上传底图 `backdropDataUrl` 最高优先级），同步修复 `WelcomeHallModal.tsx` 中《雾港末班车》海报原误填 `mod_fogharbor_train` 改为正确 `mod_mist_harbor_express`；新增仓库根目录 `ASSETS_MANIFEST.md` 完整记录 Batch 1 清单、一键转 WebP 命令及 Batch 2 待补齐规划。

---

## 遗留事项与真机人工验收项

1. **[外部阻塞 · 宿主机操作]** 在宿主机执行上方 `wrangler d1 list` / `wrangler d1 insights` 命令，定位实际产生每日 500 万行读取的另一个仓库并针对性补索引/降频轮询。
2. **[版本元数据对齐 · 待 Phase 5]** 仓库 `package.json`、`apps/desktop/src-tauri/Cargo.toml`、`apps/desktop/src-tauri/tauri.conf.json` 当前仍标为 `1.0.0`，待 Phase 5 最终验收发版前按需统一更新。
3. **[待后续阶段真机验收]**
   - Phase 1 完成后：局域网 + Cloudflare Quick Tunnel 下手机锁屏切后台 30 秒回前台增量补拉与双击防重复扣资源实测。
   - Phase 2 完成后：接入真实 DeepSeek / Ollama 连续跑 20 轮不失忆、不抢戏与流式阶段态体感验收。
   - Phase 3 完成后：iPhone / Android 竖屏（375×812 / 390×844）软键盘弹起、战术图列表切换与 Web Audio 柔化听感验收。
   - Phase 4 完成后：Batch 1 静图质感抽查与 Batch 2 剩余场景/头像补齐决策。
   - Phase 5 完成后：人工复核 `feat/v1.2-polish` 全部改动后自行决定 `git merge` / `git push` / 发版。
