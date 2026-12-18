# 《跑团编年史 · TRPG Chronicle》v1.5 全面优化与 500 局验收报告

- **交付分支**：`feat/v1.5-grand-polish`（基于 `feat/v1.4-gameplay-depth@915fcb7` 演进）
- **生成时间**：2026-12-14
- **保护边界**：`main`、`feat/v1.2-polish`、`feat/v1.3-destiny-and-roll-feel`、`feat/v1.4-gameplay-depth` 均未改动；未执行远端 `git push`、未打标签、未触发 Release。

---

## 1. 本轮 v1.5 核心优化全景

| 维度 | 改动内容 | 落地位置 |
|---|---|---|
| **结团授勋去重** | 合并重叠的 12 套旧称号为 **7 枚零重复核心桌游勋章**（👑天选之子 / 💀厄运磁铁 / 🔥逆天改命 / 🔍名侦探 / ⚔️战场先锋 / 🩺最佳搭档 / 👁️直面深渊） | `packages/core/src/recap.ts` |
| **可用道具防误操作** | 服务端与前端双层拦截对敌对单位使用治疗/安神道具；阻止在 `pendingBonusDie` 已生效时重复浪费同类奖励骰道具；右侧角色卡与时间线新增 `✨ 已备好 1 枚道具奖励骰` 状态胶囊 | `gameplay-depth.ts`, `RightInspector.tsx`, `TimelinePane.tsx` |
| **黑暗环境 × 照明道具闭环** | 命运卡「灯光骤灭」(`coc_dest_powercut`) 真正触发 `sceneDarkness: true`；黑暗中视觉检定（侦查/察觉/搜索/射击等）自动吃 1 惩罚骰/劣势，AI 账本同步感知昏暗；使用手电/打火机等 `clear_darkness` 道具可一键驱散黑暗并奖励团队势头 +1 | `destiny-deck.ts`, `scenario-state.ts`, `coc7e.ts`, `dnd5e.ts`, `context.ts` |
| **NPC 社交深度闭环** | 携 `npcId` 使用 NPC `favoredSkills` 交涉自动获得 1 枚奖励骰/优势；困难/极难/大成功或累计 2 次普通成功自动推动 NPC 态度升阶（每名 NPC 上限 +2 阶），升至友善/信任自动撬开 `secretHint`（受严格战争迷雾保护）；大失败则会惹恼 NPC 使态度降阶 | `gameplay-depth.ts`, `coc7e.ts`, `dnd5e.ts`, `roll-feel.ts`, `LeftSidebar.tsx` |
| **推理板防卡关引导** | 为全部 6 套官方模组补齐非剧透疑点方向 `hint`（仍严格隐藏 `requiredClueIds` 与 `summary`）；线索达到 2 条且仍有未解谜团时推理板按钮轻呼吸提示；推理未中时检测 `partialMatch` 给出温和侦探指引（不扣资源、不剧透） | `modules/presets.ts`, `gameplay-depth.ts`, `LeftSidebar.tsx` |
| **预兆张力节奏调优** | 保留原有大失败/孤注一掷失败 +2、跨场景移动 +1、危机时钟 +1 机制，新增 **连续 2 次普通检定失败 +1** 与 **理智/豁免失败 +1**；张力 ≥ 4 时时间线浮现氛围预警胶囊；500 局实测自动命运触发率从 7% 跃升至 **37.0%** | `roll-feel.ts`, `TimelinePane.tsx` |
| **1080px 典藏 Canvas 海报** | 重构结团海报绘制管线：全中英文自动换行 `wrapCanvasText`（零截断）、动态高度、深海渐变与双层黄铜雕花框、内嵌黄铜 D20 品牌徽标、4 格数据卡、2 列防重叠勋章卡、竖轴名场面卡，并新增弹窗内 **「预览海报」** 即时预览 | `SessionRecapModal.tsx` |
| **AI 主持节奏与口吻预设** | 设置页「跑团引擎」新增 **旁白篇幅节奏**（简洁快节奏 / 标准剧场 / 文学沉浸）与 **主持叙述口吻**（冷峻悬疑 / 轻松吐槽 / 热血史诗），持久化于 `LlmSettings` 并注入叙事系统提示词 | `types.ts`, `schemas.ts`, `context.ts`, `orchestrator.ts`, `Modals.tsx` |
| **高光时刻全桌互动与谢幕卡** | 最新回合掷出大成功/大失败时展示一键「全桌起哄」表情条（零回合消耗，实时广播）；全部谜团破译或公开时钟到达终点时底部自动弹出 **谢幕时刻卡片**，一键直达结团称号与典藏海报 | `TimelinePane.tsx` |
| **Batch 2 视觉资产满覆** | 按统一复古水彩铜版画基调补齐剩余 **4 张官方主场景横幅**（雾港末班车 / 灰岩哨站 / 星坠学院 / 布莱克伍德庄园，1200×675 WebP+JPEG）与 **5 张新手/宿舍调查员立绘**（林晓 / 陈默 / 林夏 / 顾岚 / 赵阳，384×384 WebP+JPEG），接入 `AvatarBadge` 自动降级渲染 | `apps/web/public/assets/artwork/`, `artworkManifest.ts`, `AvatarBadge.tsx`, `ASSETS_MANIFEST.md` |
| **React.lazy 代码分割** | 按需懒加载 10 组非首屏重型弹窗及 2D 战术图/探索图；保留 `vite.config.ts` `manualChunks` 与 `browser.ts` 零 `zod` 边界，主包由 **556.55 kB** 降至 **343.63 kB**（−38.3%，零 Vite 体积告警） | `App.tsx`, `TimelinePane.tsx`, `onboardingState.ts` |

---

## 2. 串行自动化验证实测结果

| 验证项目 | 精确命令 | 实际结果 |
|---|---|---|
| **核心构建 + 全仓类型检查** | `pnpm --filter @tavern/core build; if ($LASTEXITCODE -eq 0) { pnpm typecheck }` | ✅ 通过（exit 0，Core / Server / Web 零报错） |
| **全仓自动化测试** | `pnpm test` | ✅ **133 / 133 全部通过**（Core 17 文件 76 项 + Server 9 文件 57 项，较 v1.4 新增 8 项核心与服务端回归测试，零跳测） |
| **生产全量构建** | `pnpm build` | ✅ 通过（2,327 模块；主包 `index-*.js` **343.63 kB / gzip 98.86 kB**；`vendor-misc` **26.01 kB**；零 Rollup/Vite 告警；30 份 Batch 1+2 静态图完整打入 `dist/`） |
| **500 局压力模拟** | `node scripts/playtest-sim.mjs --sessions 500 --label v15` | ✅ **500/500 局通过**（73.9s，8,556 条命令，4,500 次掷骰） |
| **手机竖屏 Playwright 回归** | `node scripts/check-mobile.mjs`（Edge, 375×812 & 390×844） | ✅ 双视口全绿（零报错、零溢出、430px 短视口、双音量静音与战术图列表） |
| **v1.4/v1.5 三端交互回归** | `node scripts/check-v14-ui.mjs`（Edge, 1280×800 / 375×812 / 390×844） | ✅ `v14 ui ok`（道具使用、推理成立、NPC 交涉、暗/亮双主题对比度、Canvas PNG 海报下载全过） |
| **真实浏览器可视化 E2E** | 本地隔离内存服 (`127.0.0.1:3495`) 实机巡检 | ✅ 0 控制台错误、0 404 断图、0 横向溢出；实测验证 Batch 2《雾港末班车》场景、4 名调查员立绘、推理板非剧透提示、1080×820 典藏海报预览与篇幅/口吻设置保存 |
| **卫生与安全终检** | `git diff --check` / 产物扫描 / 非测试 diff 凭据扫描 | ✅ 全部 0 告警、0 命中 |

---

## 3. 500 局模拟指标对比（v1.3 → v1.5）

| 核心体验指标 | v1.3 复测 (300 局) | **v1.5 实测 (500 局)** | 变化趋势 |
|---|---:|---:|---|
| 模拟局数 / 掷骰总数 | 300 局 / 2,400 次 | **500 局 / 4,500 次** | 覆盖度 +67% |
| 崩溃 / 软锁 / 秘密泄露 | 0 / 0 / 0 | **0 / 0 / 0** | 严格保持零事故 |
| 重复荣誉称号局数 | 未检测 | **0 / 500** | 7 枚核心勋章零重复 |
| 自动命运事件触发率 | 7.0% (21/300) | **37.0% (185/500)** | 落入 25%–50% 黄金节奏区间 |
| 失败后无后续出路比例 | 0.0% | **0.0% (0/1,717)** | 100% 失败均有翻盘/变招出路 |
| 旁白贴合骰面率 (`faceMatchShare`) | 80.7% | **82.69%** | 持续提升 |
| 连续同句最大长度 (`maxIdenticalRun`) | 3 轮 | **2 轮** | 叙事复读进一步压缩 |
| NPC 社交升阶触发 / 照明驱散黑暗 | — | **221 次 / 42 次** | 社交与环境道具闭环稳定生效 |
