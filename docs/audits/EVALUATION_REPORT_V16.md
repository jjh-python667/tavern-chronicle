# 跑团编年史（TRPG Chronicle）v1.6 后端加固与前端减法验收报告

- **分支**：`feat/v1.6-backend-power-ui-zen`（基线：`feat/v1.5-grand-polish@167a22e`，未 push、未改动 `main` / `v1.2`~`v1.5` 分支，未打 tag / 未发 Release）
- **核心目标**：**后端做加法（存储/缓存/容错/限流/观测/内存回收全面工程化加固）**，**前端做减法（消减冗余提示条与单人无效占位、新增一键沉浸禅模式、拆分并 `React.memo` 化主时间线事件卡）**。

---

## 一、后端工程加固清单

| 模块 | 改动文件 | 实际落地的加强项 |
|---|---|---|
| SQLite 存储与查询安全 | `apps/server/src/db/connection.ts`<br>`apps/server/src/db/schema.ts`<br>`apps/server/src/db/repository.ts` | 新增 `temp_store = MEMORY`、`cache_size = -16000`、`journal_size_limit = 64MB` 及优雅关闭前 `WAL TRUNCATE checkpoint`；补齐 7 个缺失的 `campaign_id` 复合索引；所有 `IN (...)` 批量查询分块（`SQL_IN_CHUNK_SIZE = 400`）杜绝长团超限；新增快照内容校验型 LRU 状态缓存（64 槽，兼容外部直改快照的强一致性）与数据库完整性/存储指标统计。 |
| 上游 LLM 容错与流回收 | `apps/server/src/llm/resilience.ts`<br>`apps/server/src/llm/openai-compat.ts`<br>`apps/server/src/llm/anthropic.ts`<br>`apps/server/src/llm/gemini.ts` | 统一接入 `fetchWithRetry`（仅对 `408/429/5xx` 与瞬时网络抖动进行带抖动的指数退避重试，遵守 `Retry-After`，对 `401/403/400` 与用户主动取消绝不重试）；流式读取封装 `consumeStreamBody` 确保 `try/finally` 释放 reader 锁并取消中断流；`testConnection` 统一 15 秒超时；内置脱敏传输指标统计。 |
| 安全防线、限流与内存治理 | `apps/server/src/app.ts`<br>`apps/server/src/realtime/hub.ts`<br>`apps/server/src/engine/orchestrator.ts` | 全站响应头加固（`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`、`X-Frame-Options: SAMEORIGIN`）；`POST /api/rooms/join` 接入 IP 滑动窗口限流（触发返回 `429` + `Retry-After`）；WebSocket 单连接 5 秒突发限流；删除战役时彻底清理房间连接（4010 关闭）、同步回放缓冲、投票/协助/OOC/点名状态、幂等缓存与 LRU 遥测；新增仅本机房主可访问的 `GET /api/health/metrics`。 |
| 离线内置叙事修复 | `apps/server/src/llm/mock.ts` | 补充昏暗失败照明提示、线索整理引导与受伤休整响应；修复真实浏览器验收中发现的 `戏剧=` 正则截断缺陷（此前 `只差一点` 会被 `[^差钩]+` 截断为 `（只）`），确保险失文案与「差的就是这一线」收尾句准确触发。 |

---

## 二、前端减法精简与性能优化

| 区域 | 改动文件 | 实际减法与体验收益 |
|---|---|---|
| 顶栏与场景横幅 | `TopBar.tsx`<br>`SceneStageBanner.tsx` | 移除品牌标下方冗余的「点击回启程大厅」副标题并收紧顶栏至 `min-h-12`；场景横幅微调为 `h-32 sm:h-36`，在 768px–800px 笔记本屏幕上首屏露出更多故事正文。 |
| 主舞台去噪与沉浸禅模式 | `App.tsx`<br>`TimelinePane.tsx` | 移除冗余的「故事已经开场」新手横幅；离线演示引擎条改为仅第 0 回合（首步前）轻量化展示，玩家采取第一次行动后自动退场；精简建议行动卡片标题与内边距；在场景工具栏新增桌面端一键 **「沉浸 / 还原」（禅模式）** 按钮，一键收起左右双侧栏专注图文小说式阅读并保留原展开状态。 |
| 右侧工具箱单人减法 | `RightInspector.tsx` | 单人离线跑团时自动隐藏顶部「同桌 (1) / 桌外 / 准备」联机占位栏（释放约 64px 垂直高度，角色卡直接置顶；一旦有好友加入、访客入座、开启桌外或断线重连即刻自动出现）；角色卡常驻的「定位：…」方框改为职业旁轻巧的 `Info` 图标按需展开。 |
| 流式渲染性能重构 | `TimelineEventCard.tsx`<br>`TimelinePane.tsx` | 将长达 1,140 行的 `EventBadgeCard` 从 `TimelinePane.tsx`（原 2,901 行 → 现 1,741 行，瘦身 40%）中独立拆出并以 `React.memo` 封装，将内联闭包属性替换为稳定数据引用与 `useCallback`，消除 AI 逐字流式输出期间历史事件卡片的无意义重复渲染；同步将「回到最新」浮标右对齐，避免遮挡卡片左下说明链。 |

---

## 三、串行全量验收记录

| 验证项目 | 精确命令 / 条件 | 实际结果 |
|---|---|---|
| 全仓类型检查 | `pnpm typecheck` | ✅ 0 报错（`@tavern/core` / `@tavern/server` / `@tavern/web`） |
| 全量自动化测试 | `pnpm test` | ✅ **139/139 通过**（Core 76/76 + Server 63/63，新增 6 项 v1.6 后端加固集成测试，0 跳过） |
| 生产构建 | `pnpm build` | ✅ 2,328 模块，主包 `index-B3e4oxxy.js` **343.84 kB**（gzip **98.87 kB**），`vendor-misc` **26.01 kB**，**0 Vite/Rollup 告警** |
| 500 局自动模拟压测 | `node scripts/playtest-sim.mjs --sessions 500 --label v16` | ✅ 500/500 局（8,539 命令 / 4,500 次掷骰），**0 崩溃 / 0 软锁 / 0 泄密 / 0 重复称号**；命运触发 193 次（38.6%），NPC 突破 231 次，照明驱暗 42 次，骰面贴合 82.83%，失败零死路 |
| Edge Playwright 回归 | `check-mobile.mjs` + `check-v14-ui.mjs`（msedge） | ✅ 375×812、390×844、1280×800 全部通过 |
| 真实浏览器可视化验收 | 独立构建服（`127.0.0.1:3496`, `DB_PATH=:memory:`）1280×800 | ✅ 0 控制台报错 / 0 HTTP 404 / 0 横向溢出；确认单人无「同桌(1)」占位、无「故事已经开场」条、首步后离线提示自动退场、「沉浸/还原」双侧栏切换正常、`/api/health/metrics` 返回 200（`stateCacheHits >= 2`, `integrity.ok === true`, `x-content-type-options: nosniff`） |
| 卫生与安全检查 | `git --no-pager diff --check` | ✅ 退出码 0，无任何构建产物或敏感密钥入库 |
