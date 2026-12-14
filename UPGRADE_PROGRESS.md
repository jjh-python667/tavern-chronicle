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
| **Phase 0**：仓库测绘、基线锁定、D1 排查与 CI 巡检 | `DONE` | 本提交（待 Phase 1 回填短 SHA） | 切出 `feat/v1.2-polish`；完成全仓测绘、D1 归属核查、CI/Release 静态巡检并建立 `UPGRADE_PROGRESS.md` | `pnpm typecheck` 通过（21.54s）；`pnpm test` 79/79 通过（27.33s）；`ci.yml` / `release.yml` 近期云端全绿 |
| **Phase 1**：联机稳态、增量补拉、动作幂等与防剧透加固 (P0) | `PENDING` | - | 待执行：`room_seq` 环形缓冲与补拉、写操作 `action_id` 幂等、心跳与切后台恢复、防剧透全路径复核 | - |
| **Phase 2**：AI 三层记忆、双模型降延迟与防出戏提示词 (P1) | `PENDING` | - | 待执行：权威状态账本/异步滚动摘要/原文三层组装、判官 JSON 容错与阶段态流式反馈、防出戏加固 | - |
| **Phase 3**：手机竖屏手感、Web Audio 柔化与核心剧本自检 (P2-A) | `PENDING` | - | 待执行：375×812 / 390×844 适配与战术图列表视图、Web Audio 柔化与独立音量、入门剧本死锁/schema 自检 | - |
| **Phase 4**：静态视觉资源加载层与分批高质量素材升级 (P2-B) | `PENDING` | - | 待执行：集中式 WebP/PNG 资产清单 + SVG 兜底、Batch 1（≤6 张）素材生成压缩与 `ASSETS_MANIFEST.md` | - |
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

## 遗留事项与真机人工验收项

1. **[外部阻塞 · 宿主机操作]** 在宿主机执行上方 `wrangler d1 list` / `wrangler d1 insights` 命令，定位实际产生每日 500 万行读取的另一个仓库并针对性补索引/降频轮询。
2. **[版本元数据对齐 · 待 Phase 5]** 仓库 `package.json`、`apps/desktop/src-tauri/Cargo.toml`、`apps/desktop/src-tauri/tauri.conf.json` 当前仍标为 `1.0.0`，待 Phase 5 最终验收发版前按需统一更新。
3. **[待后续阶段真机验收]**
   - Phase 1 完成后：局域网 + Cloudflare Quick Tunnel 下手机锁屏切后台 30 秒回前台增量补拉与双击防重复扣资源实测。
   - Phase 2 完成后：接入真实 DeepSeek / Ollama 连续跑 20 轮不失忆、不抢戏与流式阶段态体感验收。
   - Phase 3 完成后：iPhone / Android 竖屏（375×812 / 390×844）软键盘弹起、战术图列表切换与 Web Audio 柔化听感验收。
   - Phase 4 完成后：Batch 1 静图质感抽查与 Batch 2 剩余场景/头像补齐决策。
   - Phase 5 完成后：人工复核 `feat/v1.2-polish` 全部改动后自行决定 `git merge` / `git push` / 发版。
