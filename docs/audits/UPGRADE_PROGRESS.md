# 跑团编年史 · v4.3 收口与 v2.0.0 发布准备

基线为 7137ced。双旗舰 10 个美术槽位、续玩、确认删档与结团 PNG 已交付。修复记忆涂黑、未解锁对话、模型异常回退、结束后操作、后台音频与残缺模组问题。桌面端标识保持不变。

- 315/315 项测试，300 局模拟，16/16 套 Edge 回归。入口 276.94 kB，vendor-misc 26.01 kB。
- Windows 发布程序已重建，独立 Sidecar 冒烟 4/4。作品集构建检查 7/7。
- [实测与限制](EVALUATION_REPORT_V43.md) · [发布说明](../../RELEASE_NOTES_V200.md) · [实机预览](../../README.md#实机预览)

以下为历次版本记录，分支、约束与数据对应各自的历史阶段。

---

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
| **Phase 4**：静态视觉资源加载层与分批高质量素材升级 (P2-B) | `DONE` | `b83833b` | 集中式静态素材清单 `artworkManifest.ts` + `<ArtworkBackdrop />` 渐进加载/WebP 优先/程序化 SVG 无缝降级；按统一低饱和度复古水彩铜版画风格串行生成并压缩 Batch 1 共 6 张静态插画（4 张欢迎大厅海报 + 2 张核心入门主场景，1200×675，160–221 KB/张，合计 1.12 MB）；新增 `ASSETS_MANIFEST.md` 记录 Batch 1 与 Batch 2 待补项；顺带修复欢迎大厅《雾港末班车》`moduleId` 拼写偏差 | `pnpm typecheck` 通过（20.01s）；`pnpm test` 94/94 通过（28.65s）；`pnpm build` 通过（26.35s，6 张素材均已完整打入 `apps/web/dist/assets/artwork/`） |
| **Phase 5**：脱敏诊断包、新手引导报错优化、README 与总验收 (P3) | `DONE` | `f82ba15` | 集中式脱敏与报错分类引擎 `diagnostics.ts`（覆盖密钥/Bearer/Cookie/自定义头/席位与 GM 令牌/代理凭据/邮箱/完整隧道域名）；房主专用 `GET /api/diagnostics` + 设置页/帮助页一键导出 TXT/JSON 脱敏诊断包；`POST /api/settings/test` 与 30 秒接入向导可读中文排查指引（新增硅基流动快捷方案）；实用化重写 `README.md`；完成全仓敏感信息、产物追踪与串行总验收 | `pnpm typecheck` 通过（16.09s）；`pnpm test` 97/97 通过（24.09s，含新增 3 项脱敏与向导报错测试）；`pnpm build` 通过（20.01s）；`git diff --check` / 敏感信息扫描 / 产物扫描全 0 告警 |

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

## Phase 5 脱敏诊断包、30 秒 AI 报错引导、README 与总验收记录

- **集中式脱敏与报错分类引擎**：新增 `packages/core/src/diagnostics.ts`（并从 `index.ts` 与 `browser.ts` 同步导出），提供 `redactSensitiveText`、`sanitizeDiagnosticsPayload`、`formatDiagnosticsText` 与 `classifyLlmConnectionError`：
  - 严格脱敏各类 API Key（`sk-*` / `sk-ant-*` / `sk-or-v1-*` / `AIza*` / `gsk_*` / `xai-*` / `gh*_*` / `github_pat_*`）、`Authorization` / `Bearer`、`Cookie` / `Set-Cookie`、自定义请求头、席位/GM 令牌、房间邀请码、代理凭据（URL 内嵌用户名与密码）、邮箱及完整 Cloudflare Quick Tunnel 域名；同时安全保留布尔配置标记（如 `hasApiKey`）与数值 Token 预算字段（如 `contextWindowTokens`、`maxOutputTokens`）。
  - 将常见模型连接失败按 **401/403 密钥权限、402/429 余额或限流、Ollama 本机未启动、404 缺少 `/v1` 或模型名错误、连接超时、HTML/协议格式不兼容、5xx/网络异常** 自动转为可读中文排查步骤（覆盖 DeepSeek、硅基流动、OpenRouter、Ollama、Anthropic Claude、Google Gemini）。
- **前后端一键导出与接入向导升级**：`apps/server/src/app.ts` 新增房主专用 `GET /api/diagnostics`（访客返回 `403`）并升级 `POST /api/settings/test` 返回结构化 `guidance`；前端新增 `apps/web/src/utils/diagnosticsExport.ts`，在 `Modals.tsx`（模型设置 → 跑团引擎）与 `OnboardingGuideModal.tsx`（多人联机指南）接入 **「一键导出脱敏诊断包（TXT / JSON）」**，同时在模型向导新增 **硅基流动 SiliconFlow** 快捷方案与结构化报错排查卡片。
- **实用化重写 `README.md`**：精简并聚焦 1+5 官方剧本、确定性事件溯源内核、三层记忆与双模型快路径、手机竖屏与战术图列表视图、局域网/隧道增量同步、30 秒 AI 接入方案表、Node 26 / pnpm 12 本地开发命令及脱敏诊断导出；保留无失效链接的截图/GIF 注释占位，5 个关联文档链接均已校验存在。
- **新增专项测试**：`packages/core/test/diagnostics-v12.test.ts`（2 项）与 `apps/server/test/ai-pipeline.integration.test.ts` 第 5 项集成测试（验证 `/api/diagnostics` 访客 403、房主全字段脱敏与 `/api/settings/test` 中文引导不泄露密钥）。
- **全平台应用图标升级（追加提交）**：按统一黄铜星盘 D20 + 编年史书卷视觉生成平台主图标，替换 `apps/desktop/src-tauri/icons/` 原占位文件为 6 帧多尺寸 `icon.ico` 与 32/128/256/512 抗锯齿圆角 PNG（同步更新 `tauri.conf.json`），新增 `apps/web/public/` 全套 Favicon / Apple Touch / PWA Manifest 图标，并接入 `index.html`、`TopBar.tsx` 与 `WelcomeHallModal.tsx` 品牌徽标。

### Phase 5 当时验收对比（基线 `main@6c03de4` → `feat/v1.2-polish`）

| 验收维度 | 基线 (`main@6c03de4`) | 最终 (`feat/v1.2-polish`) | 说明 |
|---|---|---|---|
| **全仓类型检查 (`pnpm typecheck`)** | ✅ 21.54s | ✅ **16.09s** | `@tavern/core` / `@tavern/server` / `@tavern/web` 零报错 |
| **核心单测 (`@tavern/core`)** | 11 文件 · 45/45 | **14 文件 · 54/54** (+9) | 新增三层记忆、6 套剧本可达性、脱敏与报错分类测试 |
| **服务端集成测试 (`@tavern/server`)** | 4 文件 · 34/34 | **6 文件 · 43/43** (+9) | 新增增量补拉/幂等/心跳/防剧透、AI 异步摘要/超时、诊断脱敏测试 |
| **全量测试总计 (`pnpm test`)** | 15 文件 · 79/79 (27.33s) | **20 文件 · 97/97 (24.09s)** | **+18 项真实自动化测试，零跳测、零造假** |
| **生产构建 (`pnpm build`)** | ✅ 通过 | ✅ **20.01s**（2,324 模块） | 6 张 Batch 1 静态插画均完整打入 `apps/web/dist/assets/artwork/` |
| **卫生与安全扫描** | — | ✅ **全 0 告警** | `git diff --check` 退出码 0；0 个 `.db`/`dist`/`target`/`resources`/`binaries`/`.env` 被追踪；非测试 diff 敏感信息扫描 0 命中 |

---

## v1.2.0 发布前复检（2026-12-14）

复检起点为 `main@6c03de4..43e0cf0`，本地分支 `feat/v1.2-polish`。四处版本元数据已在 `60c9f71` 同步，Cargo.lock 只修改了应用自身版本。未合入 main、打标签、推送或触发发布。

| 本地提交 | 复检与修复 |
|---|---|
| `7058323`、`cd4b16f` | 回合与角色导入的持久化动作键按操作和房间隔离，回合再区分分支及调用者。并发等待方共享失败结果。移除昵称授权，修正首次探活计时、非法游标、隧道启动时取消及分片域名识别。测试覆盖同序号、200 条全量补发、201 条溢出、跨房间同 ID 与重复施法。 |
| `01bbf96` | 判官超时取消上游并保留断连中止，快路径限定为明确寒暄，修复 JSON 字符串内逗号被误删和公共账本带席位参数时的私有线索过滤。摘要、Swipe、Fork 与断连回归通过。 |
| `9333891` | 日志脱敏覆盖多 Cookie、非标准查询参数、代理、自定义头、裸域名和内联令牌。连接测试仅返回状态及分类指引，诊断包省略原始错误与地址路径。 |
| `ffcfdc1` | 对齐无连接表、线索解锁地点、时钟前置与规则包技能。教学加五套剧本均无校验错误或警告，静态可达且预设角色逐个通过技能门槛检查。未对所有角色逐局通关。 |
| `f510af0`、`9f4a751` | 六张 WebP 共 740,798 字节，比 JPEG 减少 35.37% 的首选传输量。保留 JPEG，故意返回损坏 WebP 时可回退。修复移动端输入框被挤出、选择卡单列、小网格走位、测距精度与静音残余增益，增加独立浏览器回归脚本。 |
| `0f18f90` | 更正 README 首次构建顺序、幂等范围和诊断说明。5 条文档链接全部有效，保留截图注释占位。 |

### 同步版本后的串行验收

| 命令 | 用时 | 结果 |
|---|---:|---|
| `pnpm --filter @tavern/core build; if ($LASTEXITCODE -eq 0) { pnpm typecheck }` | 17.35 s | 通过 |
| `pnpm test` | 22.74 s | 20 个文件，Core 56/56、Server 48/48，合计 104/104，零跳过 |
| `pnpm build` | 16.09 s | 2,324 个模块。主包 556.55 kB，gzip 159.38 kB。保留 manualChunks 和 500 kB 告警，未拆低频弹窗。 |
| `pnpm bundle:sidecar` | 15.93 s | server.mjs 共 6,147,966 字节，24 个 Web 文件与 dist 逐字节一致。检查后删除本轮生成文件，恢复预先存在的 resources，未改动 binaries。 |
| `node scripts/check-mobile.mjs` | 7.29 s | 使用宿主机 NODE_PATH 中已有的 Playwright、Edge 与内存 SQLite。375×812 和 390×844 均通过。 |

- 通过打包的 server.mjs、临时 SQLite 和本机回环地址启动，Edge 159.0.4402.55 独立上下文实测。三端（1280×800、375×812、390×844）大厅和局内文档宽度均等于视口宽度，无 404 或控制台错误。4 张海报与两张主场景自然宽度均为 1200，图文可辨，上传场景底图优先。Vite 开发态另测通过。Web Manifest、Favicon、品牌图、Tauri 4 个 RGBA PNG 与 6 帧 ICO 解码通过。手机顶栏按原布局隐藏品牌按钮。
- 实际提交两套剧本调查、移动与检定。自然语言回合可观察到 SSE、WS 和界面判定与叙事阶段。模式切换保留草稿与同一阅读锚点，短视口 430、360 像素高仍能输入。窄屏战术图默认列表、导入、走位、显隐、移除与切回画布正常。总静音和双音量 0/100% 及存储值通过。
- 六个预设可见。选择硅基流动后改用本机 401 模拟服务，故意回显无效 Key，页面与应用响应均未泄露。设置与指南分别导出 TXT、JSON，共读回 4 份，测试密钥、令牌、房间码与隧道域名无命中。访客诊断与完整归档均为 403。暗骰、秘密笔记和他席私聊未进入访客实时帧、快照、HTML/Markdown 战报和恢复后的访客视图。主动断开访客 WS 后补拉 6 个事件，公开消息可见。重复提交同一动作只扣 7 点幸运（65 → 58）。
- Batch 2 不新增图片。四个场景使用 SVG，两张未交付海报对应模组库文字卡，五名预设角色使用姓名首字徽章。未请求缺失图片。卫生检查覆盖工作区与 main 差异、Git 跟踪文件和非测试差异中的凭据模式。
- 验收范围为本机 Edge 和 Windows Sidecar。真实手机输入法、锁屏网络恢复、设备扬声器听感、云模型与公网隧道、完整桌面安装包仍需人工确认。D1 维持 `BLOCKED_EXTERNAL`。

## 遗留事项与 10 分钟真机人工总验收清单

### 外部阻塞与发版前人工确认项
1. **[外部阻塞 · Cloudflare D1 (`BLOCKED_EXTERNAL`)]** 当前仓库无任何 D1/Workers/Pages/wrangler 配置；请在登录 Cloudflare 的宿主机终端运行上方 `npx wrangler d1 list` 与 `npx wrangler d1 insights`（或 `cf d1 insights`）定位实际产生每日 500 万行读取的另一个项目仓库。
2. **[未执行远端推送]** 全程严守 `ALLOW_GIT_PUSH: false`，`feat/v1.2-polish` 全部本地原子提交仅保留在本地，请复核后再自行合入 `main` 与推送。

### 10 分钟真机人工验收清单
1. **[2 分钟 · 联机稳态与幂等]** 桌面端 `pnpm host:lan` 开房，手机同 Wi-Fi 或 Quick Tunnel 扫码入座 → 锁屏/切后台 30 秒后切回前台，确认顶部同步状态条自动补拉无漏消息、无重复消息；弱网下快速连点行动/投票/烧幸运确认不双扣资源，且玩家端看不到 KP 暗骰与秘密备注。
2. **[2 分钟 · 30 秒 AI 向导与报错指引]** 在「模型」弹窗故意填错密钥或关闭本机 Ollama 点「测试连通性」，核对中文报错卡片给出明确修复步骤且不显示真实 Key；再填入真实 DeepSeek / 硅基流动 / Ollama 密钥实测连续跑 10–15 轮（确认流式阶段提示、不抢戏、不改骰点）。
3. **[2 分钟 · 手机竖屏手感与柔化音频]** 手机竖屏（375×812 / 390×844）聚焦输入框弹出软键盘确认不被遮挡；切到 2D 战术图确认默认进入「精简站位 / 距离列表视图」且可切回画布；切换「新手 ↔ 老手」确认输入草稿与阅读位置不丢失；开启底噪+交互音效调节独立双滑杆确认柔和无爆音。
4. **[2 分钟 · Batch 1 静图质感抽查]** 浏览欢迎大厅 4 张剧本海报及进入《失窃的星铜怀表》《子夜四〇四》查看局内主场景横幅，确认复古水彩铜版画质感统一、左下角文字清晰无破图，并评估是否后续安排 Batch 2 剩余场景/头像补齐。
5. **[2 分钟 · 一键脱敏诊断包核查]** 在「模型设置 → 跑团引擎」与「帮助指南 → 多人联机指南」各点击一次导出 TXT / JSON 诊断包，用文本编辑器搜索您填写的 API Key、房间码或隧道子域名，确认全部被脱敏替换且无泄露。

---

## v1.5 全面优化与 500 局总验收（2026-12-14 · `feat/v1.5-grand-polish`）

在 `feat/v1.4-gameplay-depth@915fcb7` 基础上完成 v1.5 全面收口与体验跃迁，详见 [EVALUATION_REPORT_V15.md](./EVALUATION_REPORT_V15.md) 与 [ASSETS_MANIFEST.md](../../ASSETS_MANIFEST.md)：

- **规则与玩法闭环**：统一去重 7 枚结团荣誉称号；拦截敌对目标治疗与重复奖励骰道具；打通「灯光骤灭 → 场景昏暗视觉受罚 → 照明道具驱散并提振势头」环境闭环；打通 NPC 偏好技能奖励骰、交涉升阶解锁 `secretHint` 与大失败降阶；为全部 6 套官方模组补齐推理板非剧透疑点方向 `hint` 及部分命中提示；调优预兆张力节奏（连败/理智失利累积，500 局命运触发率提升至 37.0%）。
- **剧场表现与典藏海报**：重构 1080px Canvas 典藏结团海报（全自动中英换行、双层黄铜框、内嵌 D20 徽标与弹窗内实时预览）；新增大成功/大失败「全桌起哄」表情条、终局谢幕卡片与 AI 旁白篇幅/口吻预设。
- **视觉满覆与前端瘦身**：完成 Batch 2 全部 4 张官方主场景横幅与 5 张入门调查员半身立绘（WebP + JPEG 双格式），全部 6 套官方模组实现手绘水彩铜版画全覆盖；对重型弹窗及 2D 战术图/探索图实施 `React.lazy` 分包，主包由 556.55 kB 降至 **343.63 kB**（零 Vite 告警，`vendor-misc` 保持 26.01 kB 零 `zod`）。
- **串行验收**：`pnpm typecheck` 0 报错；`pnpm test` **133/133 通过**；`pnpm build` 0 告警；500 局模拟 **0 崩溃 / 0 软锁 / 0 泄密 / 0 重复称号**；Edge 桌面端与手机竖屏 Playwright 回归及真实浏览器 E2E 全绿。

---

## v1.6 后端加固与前端减法禅模式（2026-12-14 · `feat/v1.6-backend-power-ui-zen`）

在 `feat/v1.5-grand-polish@167a22e` 基础上聚焦「后端做加法、前端做减法」，详见 [EVALUATION_REPORT_V16.md](./EVALUATION_REPORT_V16.md)：

- **后端工程化加固**：SQLite 增加性能 PRAGMA、关闭前 `WAL TRUNCATE` checkpoint、7 个缺失 `campaign_id` 复合索引、400 条分块 `IN (...)` 安全批查、快照内容强一致 LRU 状态缓存与完整性校验；新增共享上游 LLM 指数退避重试与 `Retry-After` / 流安全回收层（覆盖 OpenAI / Anthropic / Gemini）；全站加入安全响应头、`POST /api/rooms/join` 滑动窗口 IP 限流（429）、WebSocket 单连接突发限流、删除战役全内存清理与本机房主专属 `GET /api/health/metrics`；修复离线叙事「只差一点」正则截断问题。
- **前端减法与沉浸阅读**：移除重复的新手引导条与品牌副标题；离线引擎提示收敛为第 0 回合轻量提示条并在首步后自动退场；单人离线跑团隐藏顶部「同桌 (1)」占位栏释放约 64px 高度，并将角色定位说明改为职业旁按需 `Info` 图标；场景工具栏新增桌面端一键 **「沉浸 / 还原」（禅模式）**；将 1,140 行事件卡拆出为独立 `React.memo` 组件 `TimelineEventCard.tsx`（`TimelinePane.tsx` 瘦身约 40%），消除流式逐字输出期间的历史卡片重绘。
- **串行验收**：`pnpm typecheck` 0 报错；`pnpm test` **139/139 通过**（新增 6 项后端加固集成测试）；`pnpm build` 主包 **343.84 kB**（0 告警）；500 局模拟 **0 崩溃 / 0 软锁 / 0 泄密 / 38.6% 命运触发 / 82.83% 骰面贴合**；Edge 三端 Playwright 与真实浏览器 1280×800 视觉及禅模式验收全绿。

---

## v1.7 质感跃迁、极速手感与全面体验精修（2026-12-14 · `feat/v1.7-ui-craft-and-feel`）

基线 `6483b87`，详见 [v1.7 验收报告](./EVALUATION_REPORT_V17.md)。

- 修复上游流等待中止和消费异常未取消的问题。两条新增用例先失败再通过。
- 新增叙事排版、字号偏好、场景顶光、快捷键、行动历史、指令补全、时间线检索与未读提示。统一轻反馈、空状态与弹窗，拆分 KP 副驾驶和先攻追踪。
- 全仓类型检查通过，143/143 测试通过。主包 340.61 kB，vendor-misc 26.01 kB，零构建告警。500 局模拟零崩溃、软锁、泄密和重复称号。Edge 原两套回归及新增四视口专项通过。

---

## v1.8 开源题材、配置优化、全量原画精修与新手全流程实测（2026-12-15 · `feat/v1.8-open-craft-and-artwork`）

基线 `9b69ebf`，详见 [开源对标报告](./OPEN_SOURCE_BENCHMARK_V18.md)、[v1.8 验收报告](./EVALUATION_REPORT_V18.md) 与 [Grokbot 新手测试提示词](./GROKBOT_BEGINNER_TEST_PROMPT_V18.md)。

- 配置与模型层：新增 `.env.example` 与 `JOIN_RATE_LIMIT_PER_MIN`、CI `pnpm` 缓存与类型检查、Tauri 居中窗口、通义千问（百炼）/ 智谱 GLM / Kimi / LM Studio 预设与诊断识别、「省额度快团」引擎预设及无密钥配置 JSON 导入导出。
- 开源题材与交互：新增 2 套全新开源灵感官方模组（官方剧本增至 8 套）——CoC 7e《雾灯守望塔：沉雾中的回声》与致敬 CC-BY *Mausritter/Cairn* 的 D&D 5e《微光鼠堡：失落的橡果钟》；新增 *Ironsworn* 懒加载「灵感神谕表 (Oracle)」面板与上下文感知新手跨地点探索/黑暗照明建议卡。
- 美术全覆与赏画：新增 10 幅手绘典藏原画与立绘（20 个 WebP/JPEG 文件），8 套官方模组 100% 独立封面与场景覆盖，新增「赏画」全屏原画灯箱。
- 串行验收：`pnpm typecheck` 0 报错；`pnpm test` **146/146 通过**；`pnpm build` 主包 **349.03 kB**（0 告警）；500 局 8 模组模拟 0 崩溃 / 0 软锁 / 0 泄密 / 633 条去重叙事；`check-beginner-journey.mjs`、`check-mobile.mjs`、`check-v14-ui.mjs`、`check-v17-ui.mjs` 四套 Edge Playwright 全绿。

### v1.9 臻美精修与实机视觉验收（`feat/v1.9-masterpiece-polish`，2026-12-15）
- 引擎缺陷根治：修复 `scenario-state.ts` 带分支抉择的停电命运卡（如 `coc_lh_blackout`）在公开发牌/揭晓时未立即触发 `sceneDarkness` 的问题（保留 `gm_only` 防剧透与逆转回滚）；修复 `orchestrator.ts` / `projection.ts` / `context.ts` 遗漏 `DEDUCTION_SOLVED.unlockClueId` 导致玩家视图丢失推理解锁线索与阻塞连锁推理的缺陷；补充 `v18-open-modules.integration.test.ts` 双新模组端到端 + 战争迷雾 + 连锁推理 + 归档一致测试。
- 前端臻美打磨：修复 `useAppStore.ts` 命运卡分镜死分支与理智震颤 `san_glitch` 优先级，补齐推理/道具音效；全量纯中文化所有过场眉标与模组数量文案；升级 `JoinRoomModal.tsx` 为全幅手绘海报底图；强化 `ExplorationMap.tsx`（`已探 X/Y`、在场 NPC 计数角标、双击相邻地点直达、实机验收后优化 SVG 节点字重）并精修 `RightInspector.tsx` 道具栏对齐基线。
- 文档同步与全检：更新 `README.md`、`ASSETS_MANIFEST.md`（Batch 3 全量实测体积表）与 `EVALUATION_REPORT_V19.md`；串行验收 `pnpm typecheck` 0 报错、`pnpm test` **149/149 通过**、`pnpm build` 主包 **349.63 kB**（0 告警）、500 局模拟 0 崩溃/0 软锁/0 泄密/骰面贴合率 82.45%、4 套 Edge Playwright + 实机浏览器目视验收全绿，并重编独立 Windows 桌面端与刷新桌面快捷方式。

### v2.0 大型内容扩充、Batch 4 插画与前端升级（`feat/v2.0-grand-expansion-and-art`，2026-12-15）
- 游戏内容全面扩充：新增 2 套高人气官方剧本——《青瓷雨夜：古镇当铺的第七口箱》（CoC 7e 1933 民国江南民俗悬疑）与《云海方舟：风蚀浮空城遗迹》（D&D 5e 蒸汽魔导飞艇空岛，官方剧本扩至 **10 套**）；新增 7 种特色可用道具（共 22 种）、4 套新怪物遭遇（共 12 套）、2 类新神谕灵感表（`民俗异象` 与 `奇观小物`，共 6 类）及 4 张通用分支命运卡；补充 `v20-expansion.test.ts` 与 `v20-expansion.integration.test.ts` 全链路单测与集成测试。
- Batch 4 博物馆级插画：新增 9 幅原创铜版水彩画作（18 个 WebP+JPEG 文件，涵盖 2 套新剧本独立海报与场景横幅，以及许航、栗壳·橡盾、顾长风、许安澜、琉璃·星械 5 幅立绘），全馆藏增至 **34 幅原画 / 68 文件**，实现 10/10 官方剧本独立海报与独立场景 100% 满覆。
- 前端优化与分包治理：上线懒加载「插画与立绘图鉴」（`ArtGalleryModal.tsx`，34 幅画作分类浏览、`←`/`→` 灯箱翻页与一键开团）；升级启程大厅紧凑排版 + 更多官方世界直达条；模组库新增规则筛选胶囊与实时搜索；右侧角色卡支持点击头像放大赏析高清立绘；懒加载抽离 `BestiaryPanel.tsx` 将主包稳控于 **352.28 kB**（0 告警）。
- 串行验收：`pnpm typecheck` 0 报错；`pnpm test` **153/153 通过**；500 局 10 模组模拟 0 崩溃 / 0 软锁 / 0 泄密 / 骰面贴合率 **82.49%** / 643 条去重叙事；5 套 Edge Playwright（含新增 `check-v20-ui.mjs`）+ 实机浏览器目视复检全绿；重编独立 Windows 桌面端并刷新桌面快捷方式。
- 新手体验专项强化：重构 `beginnerGuide.ts` 与 `TimelinePane.tsx` 的「建议行动」面板——支持一键直接结算道具（昏暗一键点灯驱暗 + 势头 +1、低血一键回血、低理智一键定神、换一批中一键启用奖励骰/势头道具）、遇敌自动切换实战迎击/掩体卡、NPC 偏好技能自动高亮（`最吃这套` + 实时胜率修正）、收集 ≥ 2 线索直达推理板；新增动态局势指南条、「换一批」双组行动切换、「台词起头」扮演句式灵感条、「规则小抄」10 秒速查卡与 7 类新增事件白话解读；同步懒加载拆离 `TutorialQuestHud` 与 `SceneIllustration`，主包进一步精简至 **348.99 kB**（0 告警），5 套 Edge Playwright 全绿。
- 史诗级动态背景系统：新增懒加载 `EpicBackdropLayer.tsx`（`7.69 kB`）与 `epicBgPrefs.ts`，为主叙事舞台提供 4 层沉浸动效——当前世界手绘原画的柔焦 Ken Burns 呼吸投影、10 套剧本专属 60fps 天气/氛围粒子画布（江南冷雨青瓷微尘、云海金风星尘、鼠堡萤火虫、灯塔探照灯扫光、暴风雪、奥术星屑、营火火星等）、随场景昏暗/实战遇敌/高预兆张力实时联动的暗角与光晕反馈，以及场景横幅 Ken Burns 慢移 + 光束掠影与持久化「动态背景 / 静景」开关（尊重 `prefers-reduced-motion` 并于切后台自动暂停）；主包稳控于 **351.02 kB**，暗黑 `15.99:1` / 羊皮纸 `16.86:1` 对比度保持不变，5 套 Edge Playwright 与实机目视验收全绿。

### v2.1 跨版本发布前复检（2026-12-15）

- 从 `835f682` 切出 `feat/v2.1-codex-audit-and-polish`，复检 v1.8 至 v2.0 的 13 个提交。修复命运停电逆转、暗签越过揭晓、单席线索公开与历史快照、战报、代操作和配置脱敏。
- 角色选择联动建议与行动，补齐实际战斗目标、逐层退出和焦点归还。天气画布后台停帧，动态偏好实时同步。1280×800 大厅快捷入口完整留白 8 px。
- 串行验收 170/170，500/500 局，原有 Edge 5/5 和补充套件通过。主包 354.54 kB，vendor-misc 26.01 kB，构建无告警。四视口正文对比度暗黑 15.99∶1、羊皮纸 16.86∶1。详见 [v2.1 复检报告](EVALUATION_REPORT_V21.md)。

### v2.3 深度复检与体验精修（2026-12-15）

- 分支 `feat/v2.3-codex-deep-polish` 以 `8fd1788` 为基线。隔离跨轨投影、混合修订旁白与分支摘要，修复席位释放和公共屏盲区，增加档案校验异常直达。
- Web 主入口 361.27 → 316.05 kB，vendor-misc 26.01 kB。拆出模组路由、骰面展示队列与新建战役弹窗，按需加载右栏。
- 216 项测试、300 局模拟和 7 套 Edge 通过。模拟 5,167 条命令、2,700 次掷骰，崩溃、软锁、泄密计数均为 0。Windows sidecar 启动与三个 HTTP 检查通过。
- [验收报告与实测输出](EVALUATION_REPORT_V23.md) 包含检查边界、缓存处理、终局验证方式与待实机复核项。未发布。

### v2.4 战图与场景交互发版前复检（2026-12-15）

- 分支 `feat/v2.4-maps-and-scene-interactions`，增量 `57534c3..f2dfc8b`，验收代码 `00cc221`。修复暗门响应差异、旧帧和静态包泄露，隐藏锁定地点的盲区提示。修正战图几何、部署竞态、敌人入队、双指缩放与图钉重叠。
- 严格串行复验通过。Core 124/124，Server 110/110。入口 332.22 kB，vendor-misc 26.01 kB，Vite 告警和 Zod 命中均为 0。Sidecar 启动冒烟通过，300 局模拟崩溃、软锁和脚本检出的泄密均为 0。Edge 8/8 通过。
- 本地 main 仍在 `8fd1788`。合入会包含 v2.3 的 10 个提交。Web 和服务端需配套更新，实机抽验范围见 [v2.4 验收报告](EVALUATION_REPORT_V24.md)。未合并、推送或发布。

## 2026-12-16 · v2.5 图鉴与战术地图

- 从 main@55b3a96 创建 feat/v2.5-visual-catalog-and-scene-map-interactions，本轮仅本地提交。
- 博物图鉴 134 项，覆盖 48 对已有位图和 86 件矢量作品。另有社区模组主题封面 20 张。位图替换与物证样式见 [素材清单](../../ASSETS_MANIFEST.md)。
- 41 个子地点、83 个横幅探索点。12 张战图含 52 个区域、49 个热点、39 扇门和 42 个灯光或环境开关。支持双向定位、就地操作、移动列表和直线/圆/锥测量。
- 243 项测试全部通过。300 局模拟五项缺陷计数均为 0。Edge 原套件 8/8，新专项 1/1。入口 323.16 kB，vendor-misc 26.01 kB，生产脚本无私有字符串或 Zod 残留。
- [完整验收报告](EVALUATION_REPORT_V25.md) 包含按地点清单、各战图数据、浏览器与 Sidecar 实测、数字断言修改和待真机复核项。

## 2026-12-16 · 单拍控速防跳戏、四象限分支与 Batch 6 水彩填槽（Wave 1–3）

- **单拍微步防跳戏与输出上限护栏**：强化 `assembleContext` 与《失窃的星铜怀表》叙事指令，锁定单轮仅响应当前地点内 1 个具体动作；服务端新增 `resolvePacingOutputCap`（保留推理模型 `<think>` 预算，非推理模型按简洁/标准/文学收束）与 `guardAgainstRailroadedNarration`（未发生 `SCENE_CHANGED` 时自动拦截伪“场景转场”及跨房间连演段落）。
- **四象限 16 项行动卡与微步分支条**：`buildBeginnerActionOptions` 扩展至 4 组剧情姿态（聚焦探查 / 潜行巧解 / 交涉博弈 / 另辟蹊径 × 4 卡 = 16 项），新增 `buildMicroBranchOptions` 联动当前房间公开探索点与按兵观察/退路试探芯片，教学 HUD 第一至第四步均拆出多分支行动入口。
- **Batch 6 AI 铜版水彩填槽（33/34 槽位就绪）**：完成全部 **22/22** 预设调查员立绘（`384×384` WebP+JPEG，图鉴 36/36 全位图覆盖）及 **11/12** 怪物志卡面（`512×512` WebP+JPEG，`94` 项 `/api/artwork-slots` 就绪，仅余 `dnd_clockwork_sentinel` 待第 4 波配额重置后补齐）；验证 `coc_cultist.webp` 损坏时自动回退 `.jpg`。
- **串行回归**：Core `127/127` + Server `117/117` = **244/244** 通过；`pnpm build` 入口 `337.71 kB`（`vendor-misc 26.01 kB`、0 Vite 告警、0 Zod 残留）；300 局模拟 `0` 崩溃 / `0` 软锁 / `0` 泄密；全部 **9/9** 原版 Edge 套件 + `verify-batch6-slots.mjs` 全部通过。

## 2026-12-16 · Batch 6 第四波与增量终审

- 34/34 槽位完成。22 对调查员及 12 对怪物全部通过 Sharp 解码与 Edge 图鉴实测。守望偶由内置 imagegen 生成，已同步桌面。34 个 WebP 故障注入均回退到 JPEG。
- 先复现再修复单段超长、引号断裂、伪转场和中止时保存越界文本的问题。行动建议隔离席位、轨道与隐藏探索点，去重复并补足无专长时的第四张卡。修正访客加入误推进教学步骤。
- 终版 Core 133/133，Server 124/124，0 跳过。入口 338.58 kB，vendor-misc 26.01 kB，72 个 JS 文件无 Zod 和预置私有字符串残留。300 局五项计数为 0。原版 Edge 9/9 与新增 `scripts/audit-batch6.mjs` 通过。
- 桌面资源 271 个文件与源一致，exe 已重建，隔离 Sidecar 三个端点均返回 200。保留用户存档和应用标识符。详见[终审报告](EVALUATION_REPORT_V25.md)末章。


---

## v3.0 3A 质感全面重塑与沉浸体验升级（分支 `feat/v3.0-aaa-overhaul`，基线 `11d3d92`）

- **日期**：2026-12-16
- **交付目标**：全面替换冷色调界面为暖烛胡桃木与鎏金黄铜剧场视觉、升级电影级开场动画与动态背景通透度、落地 AI 实时剧情分支选项、新增桌边互动小游戏与多端触感体验、深化全部 11 套内置剧本至 46 间连通房间并升级 2D 战术棋盘质感。

### 核心改动清单
1. **暖烛古木剧场美学 & 电影开场 & 精简菜单（`ba5f020`）**：
   - 将默认暗黑主题从冷蓝灰 `#0c0e13` 整体升级为暖烛胡桃木与鎏金黄铜（`#130d09` / `#1b140e` / `#f7efe2`），实测暗黑正文对比度 `16.89:1`、羊皮纸对比度 `16.45:1`（双主题 AAA）；同时保留「暖烛古馆 / 暗夜黑曜」深色色调一键切换。
   - `DynamicStageBackdrop` 降低背景过度糊化（`20px → 8px`），提升手绘铜版场景原画透出度并加入暖炉呼吸光晕与暖色阅读保护遮罩；`OpeningIntroOverlay` 加入体积光束、鎏金天鹅绒双幕布与大提琴+竖琴双层和弦开场。
   - `TopBar` 新手模式下将战役档案删改操作收束进折叠组，界面更清爽聚焦。
2. **AI 实时剧情分支选项流水线（`c92240d`）**：
   - 提示词、服务端流式过滤与提取（`createChoiceStreamFilter` / `extractSuggestedChoices`）、离线与兜底响应引擎（`buildReactiveChoicesFallback`）全链路打通，按 `branchId:sliceId` 严格隔离战争迷雾与双轨切片；原始 `<<<CHOICES>>>` 标记绝不泄露到流式气泡或数据库。
   - 前端提供「✨ AI 实时」一键切换 2×2 卡片卡组及新手/老手双端实时分支条；同步将 `LeftSidebar` 与 `DiceStageOverlay` 懒加载，主入口 `index-*.js` 从 `338.58 kB` 降至 `307.34 kB`。
3. **桌边互动小游戏 & 多端拟真手感（`3422a22`）**：
   - 新增懒加载 `TabletopMiniGameModal`（零主包增量）：黄铜拨针开锁、19Hz/星盘共振示波调谐仪、3D 翻转黄铜塔罗占卜，游玩结果可直接带回行动草稿（严守服务端确定性骰点不变量）。
   - 新增移动端 `navigator.vibrate` 轻触觉震动、黄铜锁芯与共振锁定合成音效，同步暖化公共投屏剧场模式。
4. **11 卷全剧本深度扩充 & 战术纸全面升级（`63374d6`）**：
   - 补齐《布莱克伍德庄园》（+宴会厅/玻璃暖房）、《灰岩哨站》（+断柱中庭）、《子夜四〇四》（+地下配电间/四楼红灯走廊）5 间连通房间，官方全房间数由 `41` 升至 `46`（1:1 绑定战图分区与房间探索点）。
   - 深化全部 10 套非俄耳甫斯内置剧本的线索链、多结局推理、现场人物、进度时钟与专属命运卡；升级 12 张战图全部 52 处分区的地形/光照/战术提示、实时拖拽移动路径标尺、暖烛动态摇曳光池与分区战术浮牌。

### 串行验收结果（2026-12-16）
- **类型检查与全量测试**：`pnpm --filter @tavern/core build` + `pnpm typecheck` 零报错；`pnpm test` **263/263 通过**（Core 135/135 + Server 128/128，零跳测）。
- **生产构建与包体安全**：`dist/assets/index-*.js` = **307.34 kB**（< 345 kB），`vendor-misc` = **26.01 kB**（≤ 30 kB），0 Vite 告警，0 Zod 残留，0 私有暗门/暗机关泄露。
- **300 局模拟**：5,172 条指令、2,700 次掷骰，崩溃 0、软锁 0、泄密 0、重复勋章 0、失败后无后续 0，骰面贴合率 82.05%。
- **Edge 真实浏览器验收（11/11 全绿）**：`check-v30-aaa.mjs`、`check-mobile.mjs`、`check-beginner-journey.mjs`、`check-v17-ui.mjs`、`check-v20-ui.mjs`、`check-v21-ui.mjs`、`check-ux-audit.mjs`、`check-v22-ui.mjs`、`check-orpheus-e2e.mjs`、`check-v24-maps-interactions.mjs`、`check-v25-visuals-and-maps.mjs` 全部通过，控制台错误 0、HTTP 4xx/5xx 0、横向溢出 0。

---

## v4.0 3A 巅峰重塑：真 3D 电影开篇、6 大桌边小游戏、全剧本难度与 28 枚彩蛋、单人旅伴与多人合击（分支 `feat/v4.0-aaa-masterpiece`，基线 `29cd70c`）

- **日期**：2026-12-16
- **交付目标**：零新增 npm 依赖下实现纯数学投影真 3D 电影级开场与 3D 启程剧场大厅、3D 实体翻滚多面体骰与多环冲击波特效、扩充至 6 大桌边互动小游戏与 3 平面 3D 视差舞台背景 + 拟真 Foley 音效、融合开源 TRPG 机制（Ironsworn / Blades in the Dark / Cairn / Mausritter / Mothership）深化全部 11 卷官方剧本的 3 档难度与 28 枚隐藏彩蛋图鉴，并落地 BG3/迪斯科式单人活态 AI 旅伴与高能多人合击面板。

### 核心改动清单
1. **全 11 卷剧本难度分级、28 枚隐藏彩蛋与开源神谕（`packages/core`）**：
   - 新增 100% 零 Zod 浏览器安全模块 `packages/core/src/modules/easter-eggs.ts`，内置 28 枚隐藏彩蛋（11 卷官方剧本每卷 2 枚 + 6 枚跨世界通用元彩蛋）与全 11 卷 1–5 星难度/潜力档案及 `story` / `classic` / `hardcore` 三档节奏曲线。
   - 升级 `director.ts` 三档难度调优、严禁改骰的 Blades 风格「魔鬼交易（Devil's Bargain）」与单人旅伴互动引导；扩充 `oracle-sparks.ts`（保留 6 大核心表 + 新增 4 类开源扩展表）与 `destiny-deck.ts`（CoC/D&D 各扩至 24 张）。
   - 深化 `presets.ts` 与 `orpheus.ts` 全部 11 卷官方剧本：无剧透三幕剧与多结局导演指令、全 11 卷 L1–L3 渐进 `directorHints`、全部命运分支卡补齐第 3 条「魔鬼交易」抉择与彩蛋触发词条，严守 `11` 模组 / `46` 房间 / `21` 人物志 / 零剧透战争迷雾不变量；新增 `v40-scenarios-and-eggs.test.ts`（7 项）。
2. **真 3D 电影开篇、3D 启程大厅与 3D 多面体掷骰特效（`cinema-3d`）**：
   - 新增零依赖纯数学 3D 投影 Canvas2D 引擎 `Stage3DViewport.tsx`（支持 `opening` / `hall` / `dice` 三模式：真 3D 二十面体 D20 与十面体 D10、前后半环穿插遮挡的 3 层黄铜浑天仪、透视罗盘地面、60ms 落骰顿帧 hitstop、DPR ≤ 1.5、`document.hidden` 暂停与 `prefers-reduced-motion` 静帧响应）。
   - 升级 `OpeningIntroOverlay.tsx`（4 幕电影进度徽标、交互式 3D 视角倾斜与分层 `translateZ` 浮雕景深、「推门入座 · 开启今晚篇章」主按钮）、`WelcomeHallModal.tsx`（Hero 3D 烛光浑天仪、单行「今晚推荐体验路径」、4 张海报桌面端 3D 倾斜与高光追踪，四视口 6 枚快启胶囊保持 `8px` 留白）、`DiceStageOverlay.tsx`、`TableVfxLayer.tsx`（多环透视冲击波/双弦暴击斩痕/彩蛋星芒法阵）与 `CinematicCutsceneOverlay.tsx`（Pentiment 式 3D 章节过场）。
3. **6 大桌边互动小游戏、3 平面 3D 视差背景与 Foley 拟音（`games-and-vfx`）**：
   - 升级 `TabletopMiniGameModal.tsx` 从 3 款扩充至 6 款：打磨黄铜拨针开锁、示波器调谐与 12 张金箔塔罗，新增 **秘法符文星阵**（3×3 黄铜导能阵 BFS 实时连通）、**酒馆吹牛骰盅**（3d6 vs AI 老板「老橡木」含 1 点百搭与连胜持久化）、**密文转轮破译**（同心双圈黄铜转轮 + 12 组剧本主题密语）。
   - 升级 `DynamicStageBackdrop.tsx` 为远景原画 + 中景体积丁达尔光束/烟霭带 + 前景单画布分层虚化散景（严格 ≤ 44 粒子）的 3 平面 3D 视差舞台，并新增战斗暖烬、高预兆紫金光晕与发现/彩蛋金色绽放（`tavern:discovery-bloom` + `TimelinePane` `discovery` 边缘光晕联动）；`SceneStageBanner.tsx` 增加 3D 镜框高光且严守图钉 `≥ 3.5px` 间距；`sfx.ts` / `ambientAudio.ts` 新增骰盅摇晃、符文咔嗒、转轮棘轮、彩蛋竖琴音效及炉火噼啪与和声铺底（严格静音归零）。
4. **单人防枯燥活态 AI 旅伴、28 枚彩蛋图鉴与多人合击面板（`solo-coop-engine`）**：
   - 新增懒加载 `SoloCompanionDock.tsx`（11 世界专属旅伴 + 迪斯科式「直觉/理性/胆识」内心声音频道、4 大防枯燥按钮「搭档合击 / 篝火幕间 / 突发奇遇 / 彩蛋图鉴」、持久化 28 枚隐藏彩蛋图鉴与解锁竖琴+金光庆典、5 阶 Ironsworn 冒险誓约黄铜进度条）与 `CoopSynergyPanel.tsx`（5 枚全桌即时弹幕反应、一拍合击定向掩护卡、分头行动与双轨位置雷达、一键战术表决模板），并在 `PartyPollBar.tsx` 新增 3 套一键战术投票模板。
   - 扩展 `apps/server/src/llm/mock.ts` 至全部 11 套独立世界叙事池（新增青瓷烟雨与云海方舟独立池），补充篝火闲聊、突发奇遇、搭档合击、6 大桌边小游戏成果与隐藏彩蛋的响应式离线演绎（严守仅读投影消息与战争迷雾零泄密），新增 `v40-solo-coop-eggs.test.ts`（6 项）。

### 串行验收结果（2026-12-16）
- **类型检查与全量测试**：`pnpm --filter @tavern/core build` + `pnpm typecheck` 零报错；`pnpm test` **276/276 通过**（Core 26 文件 142/142 + Server 26 文件 134/134，零跳测）。
- **生产构建与包体安全**：`pnpm build` **0 Vite/Rollup 告警**；`dist/assets/index-*.js` = **330,402 字节**（`< 345,000`），`vendor-misc` = **26,006 字节**（`≤ 30,000`），`0` 新依赖，`0` `ZodError|_zod` 残留，`0` 私有暗门/暗灯字符串泄露（78 JS chunks 全扫通过）。
- **300 局模拟**：5,158 条指令、2,700 次掷骰，崩溃 0、软锁 0、泄密 0、重复勋章 0、失败后无后续 0，骰面贴合率 **82.98%**，去重叙事 617 条。
- **Edge 真实浏览器验收（12/12 全绿 + 实机截图目视复核）**：新增 `scripts/check-v40-masterpiece.mjs` 及全部 11 套既有 Edge 套件（`check-mobile`、`check-beginner-journey`、`check-v17-ui`、`check-v20-ui`、`check-v21-ui`、`check-ux-audit`、`check-v22-ui`、`check-orpheus-e2e`、`check-v24-maps-interactions`、`check-v25-visuals-and-maps`、`check-v30-aaa`）全部通过；暗黑正文对比度 `16.89:1`，欢迎大厅四视口 6 胶囊均保持 `8px` 留白，战图横幅热点间距 `≥ 3.5px`，控制台错误 / 4xx-5xx / 横向溢出均为 `0`。
- **Windows 桌面端重建与隔离冒烟**：重建 `apps/desktop/src-tauri/target/release/tavern-chronicle.exe`（25,868,288 字节）与 `server.mjs`（6,928,531 字节），静态资源与 `apps/web/dist` 逐字节一致；`$env:TEMP` 隔离环境变量冒烟实测 `/`、`/api/health`、`/api/modules`（30 模组）、`/api/artwork-slots`（96 槽位）全返回 `200`，零触碰用户桌面存档目录。

---

## v4.1 全剧本分类体系与交互式六维难度雷达精雕（分支 `feat/v4.1-scenario-taxonomy-and-radar`，基线 `93ab7cf`）

- **日期**：2026-12-16
- **交付目标**：为全平台全部 31 个可玩世界（11 套官方精品本 + 20 套扩展模组）及任意自定义/导入模组构建结构化 6 大题材分类体系与纯 SVG 交互式六维难度雷达图，覆盖模组库、启程剧场大厅与局内左侧栏三大入口，兼顾暗黑暖烛/羊皮纸双主题高对比度、多端零溢出与零剧透承诺。

### 核心改动清单
1. **31 世界分类与六维雷达内核（`packages/core/src/modules/taxonomy.ts`）**：
   - 新增 100% 零 Zod 浏览器安全模块 `taxonomy.ts`（同步导出至 `index.ts` 与 `browser.ts`）：定义 **6 大均衡题材分类**（`密室诡计·科幻深海` 6 本、`民俗志怪·民国哥特` 6 本、`都市怪谈·校园探案` 5 本、`魔导学院·蒸汽浮空` 5 本、`地城远征·热血史诗` 4 本、`童话轻奇幻·潜行妙趣` 5 本）、4 种基调、3 档时长与 3 档难度带。
   - 手工精调全部 **31 个世界** 的六维难度雷达（`推理解谜 / 生存致死 / 精神压迫 / 战术博弈 / 交涉演绎 / 分支自由`，每维 1.0–5.0 分 + 零剧透逐维解说 + 适合人群 + 原型标签）；提供 `computeTierAdjustedRadar` 随「剧情沉浸 / 经典博弈 / 深渊硬核」三档实时偏移雷达轮廓（严守不改骰子概率），并提供自制/导入模组智能推断兜底与 `inferKnownModuleId` 战役标题映射。
2. **古董星盘风交互式 SVG 雷达与深度对比档案（`apps/web`）**：
   - 新增零依赖组件 `ScenarioRadarChart.tsx`（`micro` / `compact` / `full` 三规格）：支持古董浑天仪刻度外环、渐变发光填充、经典基准虚线对照、双剧本叠加对比轮廓、交互顶点高亮与 `prefers-reduced-motion` 降级；在 `index.css` 新增暗黑/羊皮纸双主题自适应 `--cat-*` 宝石/矿物色变量确保双主题清晰高对比。
   - 新增 `ScenarioDossierModal.tsx`（经 `createPortal` 挂载至 `document.body` 彻底杜绝侧栏层叠遮罩）：提供三档难度实时变形预览、全 31 世界分组下拉**双剧本同屏雷达对比**、点击任一维度展开零剧透解说与对比差距、多结局/彩蛋速览，以及「以当前预览档位 3 秒开团」直达入口。
3. **三端无缝融合与分包控体**：
   - **模组库（`ModuleLibraryModal.tsx`）**：在保留既有全部规则/来源筛选胶囊基础上，新增 6 大分类实时计数条、3 档难度速筛与 5 种排序（含按难度、推理解谜、战术博弈排序）；教学本与全部 30 张剧本卡均嵌入实时联动迷你六维雷达（共 31 枚）+ 最高两维进度条 +「雷达档案」入口，并过滤重复规则标签。
   - **启程大厅（`WelcomeHallModal.tsx`）**：零增高融入分类徽章与悬浮雷达直达按钮（四视口 6 枚快启胶囊余量均稳守 `8px`）。
   - **局内左侧栏（`LeftSidebar.tsx`）**：在「剧情」页顶部新增可折叠「当前剧本分类与六维雷达」卡片，支持展开 184px 紧凑交互雷达或打开全屏双剧本对比档案。
   - **Vite 分包（`apps/web/vite.config.ts`）**：独立拆分 `scenario-taxonomy` 懒加载分包（71.46 kB / gzip 29.20 kB），主入口 `index-*.js` 稳控于 `330.57 kB`（`< 345 kB`）。

### 串行验收结果（2026-12-16）
- **核心与服务端单测**：`pnpm --filter @tavern/core build` + `pnpm typecheck` 零报错；`pnpm test` **283/283 通过**（Core 27 文件 149/149 + Server 26 文件 134/134，新增 `v41-taxonomy-and-radar.test.ts` 7 项测试，零跳测）。
- **包体与安全扫描**：`index-*.js` = **330,573 字节**（`< 345,000`），`vendor-misc` = **26,006 字节**（`≤ 30,000`），79 个 JS 分包 `0` Zod 残留、`0` Vite 告警。
- **Edge 真实浏览器验收（13/13 全绿 + 6 张实机截屏目视复核）**：新增 `scripts/check-v41-taxonomy-radar.mjs` 与全部 12 套既有回归套件（`check-mobile`、`check-beginner-journey`、`check-v17-ui`、`check-v20-ui`、`check-v21-ui`、`check-ux-audit`、`check-v22-ui`、`check-orpheus-e2e`、`check-v24-maps-interactions`、`check-v25-visuals-and-maps`、`check-v30-aaa`、`check-v40-masterpiece`）全部通过，零控制台错误 / 零 404 / 零横向溢出；已逐张审查暗黑/羊皮纸/侧栏/模组卡片/390px 手机竖屏实机截屏。
- **Windows 桌面端重建与隔离冒烟**：使用 `--features custom-protocol` 同步编译独立版 `apps/desktop/src-tauri/target/release/tavern-chronicle.exe`（25,891,328 字节）与 `resources/server/server.mjs`（6,974,612 字节）；临时目录隔离冒烟 `/`（200）、`/api/health`（true）、`/api/modules`（30）全部通过，零触碰用户 `AppData` 存档。

---

## v4.2 双 AI 原生旗舰剧场落地：《第十三件拍品：未寄出的晚宴》与《白昼溺亡于第四站台》（分支 `feat/v4.2-double-flagship-13th-lot-and-platform4`，基线 `43325b4`）

- **日期**：2026-12-16
- **交付目标**：依据 42 页双旗舰技术与架构规格书，在严守既有 10 官方模组 + 1 教学本 + 20 扩展模组零回归的前提下，通过独立「AI 专属交互旗舰剧场」子系统完整交付两部 AI 原生 CoC 7e 旗舰剧本的确定性核心引擎、双模型/离线服务端路由、SQLite 持久化会话表、零依赖 Web Audio 拟音与专属交互剧场 UI。

### 核心改动清单
1. **双旗舰规格文档（`docs/PRD_13th_lot.md`、`docs/PRD_platform4.md`）**：固化全状态机字段、拍品/地点/NPC 矩阵、AI 双轨 Prompt 隔离协议、难度容差表与 DoD 验收指标。
2. **共享判定内核与双旗舰确定性引擎（`packages/core/src/flagships/`）**：
   - `judge.ts`：CoC 7e D100 确定性裁决（大成功 / 极难 / 困难 / 普通 / 失败 / 大失败）、`evaluatePawnSecretQuality` 防敷衍灌水守卫、`parseJudgeJsonResponse` 容错解析、以及内置 6 维雷达与「🔴 硬性推荐 AI KP」标识的 `FLAGSHIP_THEATER_CATALOG`。
   - `thirteenth-lot.ts`（`module_thirteenth_lot`）：3 轮 13 件拍品（`lot_01`–`lot_13`）、5 名多智能体 NPC（含海因里希前两轮保留 `≥5` 筹码策略与动态恐慌/破绽）、`computeNpcBid` 混合暗标/双雄明叫加价机制、走廊私聊点数（引导 4 / 标准 3 / 硬核 2）、`lot_08` 诚实沙漏与 `lot_04` 观剧双筒镜、拍桌质证击碎假面触发人设变调、暗金典当台（技能 `-20` / SAN `-1D6` / 复古打字机 `≥20` 字黑历史防敷衍典当，推进 `platterAwakening`）与 `lot_12` 火漆赎回、静默转录篡改引擎（阈值 `2/4/6` 篡改 `十二副银质餐具 → 十一副银质餐具` 等历史并由 `lot_07` 解锁红蓝 Diff）、第三幕镜像银盘 Boss 克隆玩家口癖与未赎回黑历史 + 3 重确定性结局。
   - `platform-four.ts`（`module_platform_four`）：5 处灰烬口镇地点（零号泵房默认锁定）与 3 名关键 NPC（周晚在 `tideClock >= 3` 未救出时尸变、47 名矿工真名唤醒徐明）、三档显影分层状态机（`0–30 SURFACE_1998` / `31–70 OVERLAP_DUAL` / `71–100 DEEP_1968` + 闭气超时惩罚）、1998 表层总闸跨层供电开关（未合闸返回「无电力供应」，合闸后深层开启磁力保险柜解锁 1968 矿井图与 24 名矿工名录）、确定性双层蓝图对齐校验（顺时针旋转 `90°` 且锚点 `(420, 310)` 容差内解锁零号泵房）、不可逆记忆涂黑质押（`████████████` + 清洗滚动摘要 + 注入 `【真·记忆抹除协议】` 冷静否认抹除对象）、第一幕原话采集与 1968 磁带回声劫持 + 3 重确定性结局。
3. **服务端路由、SQLite 持久化与双模型/离线适配（`apps/server`）**：
   - `schema.ts` / `repository.ts` 新增增补表 `flagship_sessions`（零破坏旧库迁移），`flagshipRoutes.ts` 暴露 `/api/flagships`、`/api/flagships/:moduleId/sessions` 及两部旗舰的完整动作端点，支持已配置 LLM 双模型（Judge JSON + Scoped Narrator）与零 Key 离线高保真引擎无缝运行。
4. **双旗舰交互剧场 UI、Web Audio 拟音与懒加载分包（`apps/web`）**：
   - `flagshipAudio.ts`：零依赖 Web Audio 合成木槌落锤、碎瓷裂面、打字机机械键击、以及第四站台 50Hz 日光灯电流 / 滴水回声 / 60Hz 水下闷压 + SOS 铁管摩斯电码三层动态音景。
   - `FlagshipTheaterHubModal.tsx`、`ThirteenthLotTheater.tsx`、`PlatformFourTheater.tsx` 接入顶栏与模组库第 5 标签页「AI 旗舰剧场」：`ThirteenthLotTheater` 提供维多利亚暗金界面、可拖拽/点选拍桌质证手牌栏、微震动与假面裂纹 SVG、暗金典当抽屉与留声机母带 Diff 视窗；`PlatformFourTheater` 通过根节点 `data-layer` 驱动表层无阴影惨白 (`box-shadow: none !important`)、叠影青红重影与黑水波浪、深层暗涌压迫与顶部猩红闭气倒计时条，并内置 `800×600` 可拖拽旋转工程蓝图工作台与记忆涂黑印章弹窗。
   - `vite.config.ts` 将双旗舰剧场独立切分至懒加载 `flagship-theaters` 分包（269.24 kB / gzip 102.64 kB），主入口 `index-*.js` 进一步缩减至 **277.98 kB**（`< 345 kB`）。

### 串行验收结果（2026-12-16）
- **类型检查与全量测试**：`pnpm --filter @tavern/core build` + `pnpm typecheck` 零报错；`pnpm test` **295/295 通过**（Core 28 文件 159/159 + Server 27 文件 136/136，新增 `v42-flagships.test.ts` 10 项核心 DoD 测试与 `v42-flagships.integration.test.ts` 2 项全链路 HTTP/SQLite 集成测试，零跳测）。
- **包体与安全扫描**：`pnpm build` **0 Vite/Rollup 告警**；`index-*.js` = **277.98 kB**（gzip 86.34 kB），`vendor-misc` = **26.01 kB**（`≤ 30 kB`），0 新增 npm 依赖，全部分包 `0` `ZodError|_zod` 残留。
- **Edge 真实浏览器验收（6/6 全绿 + 4 张双旗舰实机截屏目视复核）**：新增 `scripts/check-v42-double-flagship.mjs` 全自动走通双旗舰全部 DoD（灌水拒绝、静默篡改、走廊恐慌、盲拍得标、拍桌碎面；1998 表层零阴影、55 叠影、85 深层闭气 HUD、跨层总闸供电锁、1968 磁带原话劫持、双层蓝图 90° 解锁零号泵房、记忆涂黑冷静否认与 390×844 零溢出），叠加 5 套既有回归套件（`check-v41-taxonomy-radar`、`check-v40-masterpiece`、`check-mobile`、`check-beginner-journey`、`check-v21-ui`）6/6 零报错零溢出通过。
- **Windows 桌面端重建与隔离冒烟**：`pnpm bundle:sidecar` + `cargo build --release --features custom-protocol` 生成独立版 `apps/desktop/src-tauri/target/release/tavern-chronicle.exe`（24.73 MB）与配套 `resources`；临时目录隔离冒烟实测 `/`（200）、`/api/health`（200）、`/api/modules`（30）、`/api/flagships`（2 部旗舰剧场）全绿，零触碰用户 `AppData` 存档。
