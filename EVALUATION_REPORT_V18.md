# 跑团编年史（TRPG Chronicle）v1.8 开源题材、配置、美术与新手全流程验收报告

- **分支**：`feat/v1.8-open-craft-and-artwork`（基线：`feat/v1.7-ui-craft-and-feel@9b69ebf`，本地原子提交，未 `push`、未改动历史分支、未发布 Release）
- **核心目标**：优化工程与 AI 配置、调研顶级开源跑团前端与开放协议题材、扩充 2 套全新开源灵感官方模组与 Ironsworn 灵感神谕表、大幅提升全站插画与立绘精致度、落地上游开源前端参考交互、实机跑通零基础新手全流程端到端浏览器验证，并产出给 Grokbot 的完整新手全流程测试包。

---

## 一、交付清单

| 方向 | 主要改动文件 | 落地成果 |
|---|---|---|
| **配置与 AI 预设优化** | `.env.example`, `.gitignore`, `package.json`, `.github/workflows/ci.yml`, `apps/desktop/src-tauri/tauri.conf.json`, `apps/server/src/index.ts`, `packages/core/src/diagnostics.ts`, `apps/web/src/components/Modals.tsx` | 新增完整 `.env.example`（含 `JOIN_RATE_LIMIT_PER_MIN` 服务端读取）；`package.json` 新增 `verify` / `playtest:sim` / `check:beginner`；CI 补齐 `pnpm` 缓存与显式 `typecheck`；Tauri 窗口默认居中启动；AI 预设新增 **通义千问（百炼）/ 智谱 GLM / Kimi / LM Studio** 及中文故障诊断识别；引擎页新增 **「省额度快团」「文学深沉浸」** 一键调参与 **无密钥 AI 配置 JSON 导出/导入**。 |
| **开源题材与神谕系统** | `packages/core/src/modules/presets.ts`, `packages/core/src/modules/schema.ts`, `packages/core/src/oracle-sparks.ts`, `apps/server/src/llm/mock.ts`, `packages/core/test/v18-open-craft.test.ts` | 新增 2 套全量通过结构/可达性/单人通关校验的官方模组（官方剧本 **6 套 → 8 套**）：CoC 7e 海洋孤岛悬疑 **《雾灯守望塔：沉雾中的回声》**（3 预设卡、4 地点、2 推理、黑暗命运卡）与 D&D 5e 致敬 CC-BY *Mausritter/Cairn* 微缩童话奇幻 **《微光鼠堡：失落的橡果钟》**（3 预设卡、4 地点、2 推理、2 专属命运）；新增 CC-BY *Ironsworn* 灵感神谕表引擎及离线叙事双主题文风。 |
| **美术精致度与原画升级** | `apps/web/public/assets/artwork/*`（新增 10 幅共 20 个 WebP/JPEG 文件）, `artworkManifest.ts`, `SceneIllustration.tsx`, `SceneStageBanner.tsx`, `AvatarBadge.tsx`, `WelcomeHallModal.tsx`, `ModuleLibraryModal.tsx`, `ambientAudio.ts` | 新增 6 幅 16:9 典藏水彩铜版画/绘本风原画（2 套新模组海报+场景，补齐星坠学院与布莱克伍德庄园专属封面海报）及 4 幅主角半身立绘（沈砚、陆知微、榛果·针剑、苔丝·灯芯）；全站 **8 套官方模组实现 100% 独立封面海报与场景原画覆盖**；`SceneStageBanner` 升级博物馆内框高光、柔和微缩与一键 **「赏画」全屏原画灯箱**；启程大厅精炼为 2×2 四大跨风格精选海报（首屏 `priority` 预加载）。 |
| **开源前端参考升级** | `apps/web/src/components/OracleSparkPanel.tsx`, `RightInspector.tsx`, `apps/web/src/utils/beginnerGuide.ts` | 借鉴 *Ironsworn Dataforged* 在右侧骰盘懒加载 **「灵感神谕表 (Oracle)」**（`8.98 kB` 独立分包，4 类剧情火花 + 5 档是非问卜 + 一键 `/fact` 写入正史）；借鉴 *QuestPortal* / *Disco Elysium* 升级新手建议行动卡：按当前地点匹配 NPC、首步后自动弹出 **「前往已解锁相邻地点」** 卡片、昏暗场景优先弹出照明引导卡；扩充模组库开源规则索引（Cairn / Mausritter / Ironsworn / Trilemma）。 |
| **新手 E2E 与 Grokbot 测试包** | `scripts/check-beginner-journey.mjs`, `OPEN_SOURCE_BENCHMARK_V18.md`, `GROKBOT_BEGINNER_TEST_PROMPT_V18.md` | 新建可重复执行的零基础新手全流程 Edge Playwright 脚本（覆盖启程大厅 → 2 分钟教学自动移房 → 《微光鼠堡》赏画/立绘/NPC/神谕/禅模式/结团 PNG 海报 → 模组库全量封面 → 《雾灯守望塔》开团）；整理开源对标报告与可直接交给 Grokbot 执行的 8 幕新手全流程提示词。 |

---

## 二、全量串行验收数据

| 验收项 | 精确命令 / 条件 | 实测结果 |
|---|---|---|
| 核心构建 + 全仓类型检查 | `pnpm --filter @tavern/core build; pnpm typecheck` | ✅ 0 报错 |
| 全量单测 + 服务端集成测试 | `pnpm test` | ✅ **146/146 通过**（Core 79/79 across 18 files + Server 67/67 across 12 files，0 跳过） |
| 全仓生产构建 | `pnpm build` | ✅ 2,337 模块，主包 `index-CI_Jojnd.js` **349.03 kB**（`< 360 kB`），`OracleSparkPanel` **8.98 kB** 懒分包，`vendor-misc` **26.01 kB**（零 `zod`），**0 Vite/Rollup 告警** |
| 新手全流程 Edge 实测 | `node scripts/check-beginner-journey.mjs` | ✅ **PASSED**（启程大厅 4 精选海报、教学自动生成前往储藏室卡、微光鼠堡原画/立绘/赏画灯箱/NPC交涉/神谕表/禅模式/PNG海报下载、模组库 7 套封面、雾灯守望塔原画/立绘，**0 控制台报错 / 0 HTTP 错误 / 0 横向溢出**） |
| 原有 3 套 Edge Playwright | `check-mobile.mjs` + `check-v14-ui.mjs` + `check-v17-ui.mjs` | ✅ 1280×800 / 1024×768 / 375×812 / 390×844 全通过（暗黑 15.99:1 / 羊皮纸 16.86:1，0 溢出，短屏输入框可见） |
| 500 局全模组模拟压测 | `node scripts/playtest-sim.mjs --sessions 500 --label v18` | ✅ **500/500 局**覆盖全部 8 套官方模组（8,542 指令 / 4,500 掷骰），**0 崩溃 / 0 软锁 / 0 泄密 / 0 重复称号 / 失败零死路**；去重叙事增至 **633 条**（连续重复峰值降至 **2**），骰面贴合 **82.89%**，NPC 升阶 **235 次**，黑暗驱散 **63 次** |
