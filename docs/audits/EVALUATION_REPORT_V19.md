# TRPG Chronicle v1.9 臻美精修验收报告（Masterpiece Polish）

- **分支**：`feat/v1.9-masterpiece-polish`（基于 `feat/v1.8-open-craft-and-artwork@d88df61`）
- **定位**：围绕「更加完美」目标开展全链路源码深度审计、真实引擎缺陷根治、界面视觉微雕、文档资产同步与实机视觉验收。
- **远端操作**：严格本地交付，未推送、未打标签、未触碰 `main` 或 `v1.2`–`v1.8` 历史分支。

---

## 一、深度审计发现并根治的真实缺陷

| 领域 | 根因与修复内容 | 回归验证 |
|---|---|---|
| **分支命运卡停电环境（Core）** | `scenario-state.ts` 此前在 `applyNow === false`（带分支抉择的命运卡，如《雾灯守望塔》`coc_lh_blackout`）时直接提前返回，导致公开发牌或揭晓停电命运卡后 `sceneDarkness` 未置为 `true`。现已修复为：只要 `triggersDarkness === true && hidden !== true` 即立即触发停电环境（保持 `gm_only` 暗签零剧透，揭晓后生效；玩家使用 `INTERVENE_DESTINY` 逆转命运时同步回滚停电状态）。 | `packages/core/test/v18-open-craft.test.ts` + `apps/server/test/v18-open-modules.integration.test.ts` |
| **推理解锁线索全链路投影（Core + Server）** | 此前 `orchestrator.ts`（玩家视图 `discoveredClues` 与地点解锁）、`projection.ts`（`filterLoreByAudience`）和 `context.ts`（当回合新解锁世界书注入）仅扫描 `CLUE_REVEALED`，忽略了 `DEDUCTION_SOLVED` 携带的 `unlockClueId`，导致玩家破解推理后界面丢失新解锁线索，无法继续连锁推理或解锁对应地点/世界书。现已全三层对齐修复。 | `apps/server/test/v18-open-modules.integration.test.ts`（完整跑通《微光鼠堡》两段连锁推理 `ded_mb_magpie_route` → `clue_mb_chime` → `ded_mb_silent_heist`） |
| **命运卡与理智震颤 VFX 优先级（Web）** | `useAppStore.ts` 中 `DESTINY_CARD_DRAWN` 的过场分镜原本落在已被吞掉的不可达分支，且 `omenDelta` 判断截断了同回合 `SAN_CHECK_RESOLVED` 的 `san_glitch` 视觉反馈；同时补齐了 `DEDUCTION_SOLVED` 与 `ITEM_USED` 的专属音效/轻反馈。 | `tsc --noEmit` + `vite build` + Edge 实测 |
| **过场眉标 100% 纯中文化 & 模组计数同步（Web）** | 清除过场弹窗中残留的 `GRADUATED`、`DESTINY CARD`、`SCENE TRANSITION`、`ENCOUNTER`、`CLOCK FILLED`、`PROLOGUE` 等英文眉标，统一为纯中文沉浸眉标；同步 `OnboardingGuideModal.tsx` 与 `TutorialQuestHud.tsx` 中的过时模组数量文案（`5 套` → `7 套完整世界观 / 共 8 套官方剧本`）。 | `check-beginner-journey.mjs` + 实机浏览器目视验收 |
| **联机入座海报、探索地图与道具栏像素精修（Web）** | `JoinRoomModal.tsx` 从纯色 SVG 升级为真手绘全幅 `<ArtworkBackdrop />`；`ExplorationMap.tsx` 新增 `已探 X/Y` 进度统计、房间在场 NPC 计数角标、双击相邻地点直达，并在实机视觉验收后微调 SVG 中文节点字重与角标偏移；`RightInspector.tsx` 道具栏改为左右对齐基线，解决「治疗药水 / 圣水」目标选择框与按钮换行错位问题。 | 实机浏览器截图目视复检 + 4 套 Edge Playwright 全绿 |

---

## 二、全量串行验证结果

| 验证阶段 | 实测结果 | 备注 |
|---|---|---|
| `pnpm --filter @tavern/core build` | ✅ 通过 | 0 报错 |
| `pnpm typecheck`（core / server / web） | ✅ 通过 | 0 类型错误 |
| `pnpm test`（全量单元 + 集成测试） | ✅ **149/149 通过**（0 跳过） | Core 80/80（18 文件）+ Server 69/69（13 文件） |
| `pnpm build`（生产构建） | ✅ 通过，2,337 模块，**0 告警** | 主包 `349.63 kB`（gzip `102.78 kB` < 360 kB）；`vendor-misc` `26.01 kB`（≤ 30 kB） |
| `node scripts/playtest-sim.mjs --sessions 500 --label v19` | ✅ **500/500 局完成**（74.7s） | 8,525 指令 / 4,500 掷骰 / **0 崩溃 / 0 软锁 / 0 泄密 / 0 重复勋章 / 0 失败无后续** / 骰面贴合率 **82.45%** / 625 条去重叙事 / 250 次 NPC 信任晋升 / 63 次照明驱暗 |
| `scripts/check-beginner-journey.mjs`（Edge） | ✅ PASSED | 欢迎大厅 4 海报、教学自动转场、鼠堡/灯塔全套立绘与赏画灯箱、NPC 交涉、神谕灵感、禅模式、PNG 海报、8 模组库封面全绿，0 报错 / 0 404 / 0 溢出 |
| `scripts/check-mobile.mjs`（Edge） | ✅ PASSED | `375×812` & `390×844` 短屏视口、软键盘留白、双滑杆静音全绿 |
| `scripts/check-v14-ui.mjs`（Edge） | ✅ PASSED | 道具消耗、线索推理、NPC 交涉、结团海报 PNG 导出全绿 |
| `scripts/check-v17-ui.mjs`（Edge） | ✅ PASSED | 4 视口（`1280` / `1024` / `375` / `390`）、三档字号 `14.4 / 16 / 18.4px`、暗黑 `15.99:1` & 羊皮纸 `16.86:1` 对比度全绿 |
| **实机浏览器目视验收（`1280×800`）** | ✅ PASSED | 独立内存服实测欢迎大厅、`《微光鼠堡》`主场景与立绘、「赏画」全屏灯箱、`探索图` NPC 角标与 `已探 1/4`、`浅色护眼羊皮纸主题`，发现并即时修复 2 处微瑕，0 控制台错误 / 0 404 / 0 横向溢出 |

---

## 三、文档与交付物同步

- [README.md](../../README.md)：全面同步至 8 套官方剧本、25 幅（50 文件）手绘插画与「赏画」灯箱、国内与本地 9 类模型预设及无密钥配置导出导入、*Ironsworn* 神谕灵感、禅模式与快捷键、时间线检索及 `pnpm verify` 一键校验。
- [ASSETS_MANIFEST.md](../../ASSETS_MANIFEST.md)：补齐 Batch 3 全部 10 幅新作（20 个 WebP/JPEG 文件）实测体积表，确认 8/8 官方剧本 100% 独立欢迎海报 + 100% 独立局内主场景横幅。
- Windows 独立绿色桌面客户端 `apps/desktop/src-tauri/target/release/tavern-chronicle.exe` 已重新同步内嵌最新 Sidecar 与 Web 静态资源，并刷新桌面快捷方式 `跑团编年史.lnk`。
