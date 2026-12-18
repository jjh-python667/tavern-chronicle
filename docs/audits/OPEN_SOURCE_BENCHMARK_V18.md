# 跑团编年史（TRPG Chronicle）v1.8 开源项目对标与题材借鉴报告

本报告记录 v1.8 迭代中对 GitHub 顶级开源 VTT、跑团前端与 Creative Commons 开放授权 TRPG 生态的调研结论及已落地的对应改进。

---

## 一、开源跑团前端与交互参考矩阵

| 对标开源 / 行业项目 | 核心优势与代表设计 | 已吸收落地到「跑团编年史 v1.8」的设计 |
|---|---|---|
| **Owlbear Rodeo** (`owlbear-rodeo/dice`, GPLv3) | 极速零注册访客入桌、画布优先（Canvas-First）、克制不堆叠重窗体、全桌清晰骰盘反馈 | 保持零注册邀请码/扫码 3 秒入桌；主舞台克制减法（启程大厅保持 2×2 四张精选海报不拉长手机屏、单人隐藏同桌栏、一键 `Z` 禅模式）；全桌 3D 多面体骰盘与 7 档结果条。 |
| **QuestPortal** | 移动端优先触控手感、叙事感场景横幅 + 角色卡片顺畅切换、手绘美术沉浸感 | 为全部 8 套官方剧本补齐 100% 专属 16:9 手绘海报与场景原画；`SceneStageBanner` 升级博物馆内框高光、柔和微缩与一键 **「赏画」全屏原画灯箱**；新手 4 卡新增上下文感知的 **「前往相邻已解锁地点」** 与 **「黑暗照明应对」** 卡。 |
| **Foundry VTT** | 渐进式复杂度披露（玩家层 vs GM 层严格隔离）、键盘快捷流 | 坚持「新手模式（0 术语故事卡）」↔「老手桌面 + KP 幕后」双层渐进披露；`1`–`4` 选卡、`Z` 禅模式、`[`/`]` 侧栏、`/` 聚焦与斜杠指令自动补全、`↑` 历史回溯。 |
| **Ironsworn / Dataforged** (`rsek/dataforged`, CC-BY 4.0) | 无主持人单人/协作跑团黄金标准：行动×主题双词神谕表（Oracle Sparks）与把握度是非问卜（Yes/No Oracle） | 新建浏览器零依赖模块 [oracle-sparks.ts](../../packages/core/src/oracle-sparks.ts) 与懒加载面板 [OracleSparkPanel.tsx](../../apps/web/src/components/OracleSparkPanel.tsx)（仅 `8.98 kB`），内置 4 类中文剧情火花表 + 5 档 1d100 是非问卜，支持一键复制或 `/fact` 写入正史。 |
| **SillyTavern** (AGPL-3.0) | 极丰富的多模型中转兼容、本机推理扫描与脱敏预设导入导出 | 在 [Modals.tsx](../../apps/web/src/components/Modals.tsx) 与 [diagnostics.ts](../../packages/core/src/diagnostics.ts) 中新增通义千问（百炼）、智谱 GLM、Kimi（Moonshot）、LM Studio 预设与中文诊断识别，并支持 **无密钥 AI 调参 JSON 导出/导入**（自动剥离 API Key）。 |

---

## 二、开源授权题材与官方模组扩充（6 套 → 8 套）

基于 GitHub / Creative Commons 开放生态（**Cairn CC-BY-SA 4.0**、**Mausritter CC-BY 4.0**、**Trilemma Adventures**、**公版 Lovecraft 海洋怪谈**），v1.8 原创落地 2 套高完成度官方模组，同时扩充了模组库「开源模组与规则索引」标签页：

1. **《雾灯守望塔：沉雾中的回声》**（`mod_fog_lighthouse` · CoC 7e · 公版海洋克苏鲁悬疑）
   - 4 个互连场景（含前置解锁的「潮汐海蚀洞」）、3 位预设调查员（沈砚 / 陆知微 / 许航，双主角含专属水彩立绘）、4 条线索、2 组非剧透提示推理、2 个时钟（大潮公开时钟 + 七拍雾号暗线时钟）、2 位活态 NPC、2 张专属命运卡（含触发场景昏暗的「海雾骤然扑灭提灯」）。
2. **《微光鼠堡：失落的橡果钟》**（`mod_acorn_bell` · D&D 5e · 致敬 CC-BY 4.0 *Mausritter* / *Cairn* 微缩童话奇幻）
   - 打破跑团软件“只有黑深残悬疑”的刻板印象：以绣花针细剑、黄铜纽扣盾、苔藓水车磨坊与萤火虫瓶打造的绘本奇幻冒险！含 4 场景、3 位鼠族预设冒险者（榛果·针剑 / 苔丝·灯芯 / 栗壳·橡盾，双主角含专属绘本立绘）、4 线索、2 组推理、2 个时钟、2 位活态 NPC、2 张专属命运卡。

---

## 三、全量美术升级清单（25 幅专属定制原画）

v1.8 新增 10 幅手绘水彩铜版画/绘本风原画（20 个 WebP + 渐进 MozJPEG 文件），彻底消除模组复用场景当封面的妥协：
- 新增 2 套新模组的专属海报 + 专属场景：`poster-lighthouse`、`scene-lighthouse`、`poster-acorn-bell`、`scene-acorn-bell`
- 补齐 2 套既有模组的专属封面海报：`poster-starfall-academy`、`poster-blackwood-manor`
- 新增 4 张主角半身立绘：`portraits/shenyan`、`portraits/luzhiwei`、`portraits/hazel`、`portraits/tess`
