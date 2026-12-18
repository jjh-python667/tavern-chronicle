# 跑团编年史（TRPG Chronicle）v1.2.0 发版前封箱总检清单

> 核查日期：2026-12-15 · 检查分支：`main` · 远端基线：`origin/main@d38dedc`  
> 当前策略：发版冻结复检（严禁新增功能、新面板或大面积重构；本地提交，未执行 `git push` 或打 tag）

---

## 一、版本核对与演进基线

| 核查项 | 当前值 / 状态 | 说明 |
| :--- | :--- | :--- |
| 分支与远端同步 | `main`（ahead of `origin/main@d38dedc` 4 commits，含本清单提交） | 本地未推送，未触发远端 Release |
| 同步版本号 | **`1.2.0`** | `package.json`、`apps/desktop/src-tauri/tauri.conf.json`、`apps/desktop/src-tauri/Cargo.toml` 三处一致 |
| Tauri 应用标识 | `com.tavernchronicle.app` | 与历史版本保持一致，未改动 |
| 累计演进跨度 | 自 `6c03de4` 计 87 个提交（自 `23f3a82` 计 70 个提交） | `feat/v1.2-polish` 至 `main` 合集功能已就绪 |

### `origin/main` 之后的本地新增提交

1. `3f2806f` (`fix(resilience): harden edge-case fallbacks and add mobile/desktop e2e audit`) — API Key/URL 自动清洗、错误映射中文排查、损坏/超大导入拦截、`localStorage` 隐私模式降级、Error Boundary 安全恢复、脱敏诊断导出与桌面/手机 Edge 闭环体检。
2. `27d625b` (`feat(engine): add AI director dynamic difficulty and meta-narrative hooks`) — AI Director 隐形导演五档水位状态机（硬核锁关、Fail-Forward、聚光灯平衡）与 4 个元叙事钩子（双轨切片 `loopSlice`、不可靠叙述滤镜与底层物理校验 `truthBreach`、静默历史篡改/打孔校验卡 Diff、物理盲区频道与矛盾连线板）。
3. `c23e07b` (`feat(visuals): add layered dynamic backgrounds, reactive atmosphere, and motion controls`) — 三层式轻量动态舞台背景、11 种题材氛围预设、场景 CSS 变量联动、低理智/暴击/信号撕裂/盲区视觉反馈，以及「电影完整 / 轻盈均衡 / 纯静态省电」三档护眼动效与不可见暂停循环。
4. 封箱提交（本次）：`chore(release): final integration audit and v1.2 release prep` — 补回音画弹窗经典背景别名兼容选项并输出本封箱总检清单。

---

## 二、跨阶段接缝核查

| 核查项目 | 实测结论 | 详情说明 |
| :--- | :--- | :--- |
| 全量剧本包解析与规则校验 | ✅ **30/30 通过（0 错误）** | 10 套官方内置剧本（含 `mod_tutorial_watch` 与 9 套核心预设）+ `content/community-modules/` 下 20 套 `.trpg.json` 社区扩展模组，全部通过 `ModulePackSchema` 与 `validateModulePack` |
| 静态资源零 404 与图标完备性 | ✅ **90/90 对齐（0 缺失）** | `apps/web/public` 90 个文件与 `apps/web/dist` 完全一致；代码与清单内 91 处静态资源引用零缺漏；Tauri 桌面端 5 个图标（`32x32.png`、`128x128.png`、`128x128@2x.png`、`icon.ico`、`icon.png`）齐全 |
| AI Director 与《失窃的星铜怀表》共存 | ✅ **互不干扰** | `DIRECTOR_UPDATED` 严格标记为 `gm_only`，仅作用于提示/节奏/Fail-Forward，不改写骰点 RNG；教程 `mod_tutorial_watch` 独立触发与 `evaluateDirectorStep` 运行兼容 |
| 新手模式界面收束 | ✅ **未渗入工程控件** | `MetaNarrativeDrawerSection` 仅在启用 `meta` 时渲染、`BlindZoneChannel` 仅在 `blindZone.enabled` 时挂载；AI 导演控制项收口在 KP Copilot / 开团配置；三档「画面动效」收纳在设置、顶栏更多菜单与音画弹窗 |
| 兼容回归捕捉与修复（本轮） | ✅ **已闭环修复** | 封箱重跑 `check-v22-ui.mjs` 时发现音画弹窗「动态背景氛围」下拉框缺少旧版 `'arcane'` 等兼容别名项；已在 `epicBgPrefs.ts` 与 `AmbientControlPopover.tsx` 补回「经典预设别名」兼容组并重跑全链路绿灯 |

### 阶段状态诚实声明（未越界新增功能）

- **《零秒乘客：俄耳甫斯号》完整 6 幕模组（原阶段 3B）**：按先前 `PAUSE_BETWEEN_3A_AND_3B` 停机检查点保持未编写状态（阶段 3A 元叙事钩子、`orpheus_abyss` 动态背景预设、`sceneTheme` 关键词匹配与 `SceneIllustration` 兜底 SVG 已就绪，留待下一独立迭代落盘剧本数据与三阶提示库）。
- **大厅剧场化减法与 4 拍冷开场文案重构（原待确认改造案）**：按先前「两步交付」冻结边界未改动主文案与结构；当前启用经过全链路回归验证的 4 海报 Welcome Hall 与 5 步教程《失窃的星铜怀表》。

---

## 三、仓库洁净度、安全扫描与静态资产盘点

- **敏感信息与调试残留扫描**：检查 `origin/main..HEAD` 非测试改动 diff，真实 API Key、Token、`debugger;` 与生产 `console.log(` 均为 **0 命中**。
- **Git 追踪产物检查**：`git ls-files` 中无 `artifacts/`、`dist/`、`target/`、`apps/desktop/src-tauri/resources/`、`.db`、`.sqlite*` 或真实 `.env`（仅保留 `.env.example` 与 `.gitignore` 中的规则）。`git --no-pager diff --check` 退出码 **0**。
- **静态资源目录体积（`apps/web/public`）**：
  - 总计 **90 个文件**，总大小 **10,608,554 字节（10.12 MiB）**。
  - **单张超过 500 KB 的文件：0 个**（无需额外压图）。
  - 体积前 5 文件明细：
    1. `app-icon.png` — `456.3 KB`
    2. `assets/battlemaps/map_acorn_bell.jpg` — `266.7 KB`
    3. `assets/battlemaps/map_acorn_bell.webp` — `257.3 KB`
    4. `assets/artwork/poster-greystone-ruins.jpg` — `220.6 KB`
    5. `assets/artwork/scene-tutorial-watch.jpg` — `206.2 KB`

---

## 四、自动化测试演进与本次全链路串行实测结果

### 测试总数演进

- `v1.2.0` (`23f3a82`)：**104** → `v1.3`：**115** → `v1.4`：**125** → `v1.7`：**143** → `v2.1` (`af10783`)：**170** → **当前 `main`：205**（`packages/core` 23 文件 **114** + `apps/server` 21 文件 **91**，0 跳过）。

### 本次封箱串行验证实录（修复兼容项后全部从头重跑）

| 步骤 | 执行命令 | 实测结果 |
| :--- | :--- | :--- |
| 1. 类型检查 | `pnpm --filter @tavern/core build; pnpm typecheck` | ✅ 退出码 0（Core / Server / Web 零报错） |
| 2. 全量测试 | `pnpm test` | ✅ **205/205 通过，0 跳过**（Core 114 + Server 91） |
| 3. 生产构建与 Zod 扫描 | `pnpm build` + `Select-String 'ZodError\|_zod'` | ✅ 2,362 模块、**0 Vite 告警**、主包 `index-CXYmRfQm.js` **`360.37 kB`**（gzip `110.23 kB`）、`vendor-misc` **`26.01 kB`**、前端分包 Zod **0 命中** |
| 4. 桌面 Sidecar 预打包冒烟 | `pnpm bundle:sidecar` + `sidecar-smoke.mjs` | ✅ 生成 `server.mjs`（**6,561,138 字节**）、90 项静态资源与 20 套社区模组；实测拉起服务后 `/api/health`、`/`、`/assets/artwork/poster-midnight-404.webp` 均返回 **HTTP 200**；临时 `resources/` 已清理 |
| 5. Edge E2E（1/5） | `node scripts/check-mobile.mjs` | ✅ 通过 `375×812` & `390×844`（430px 短屏输入框可见、双音量与总静音、2D/列表战术图、0 溢出/0 报错） |
| 6. Edge E2E（2/5） | `node scripts/check-beginner-journey.mjs` | ✅ `"beginnerJourney": "PASSED"`（4 海报、教程自动推进、图鉴放大、NPC 交涉、神谕、禅模式、PNG 高光海报导出、0 报错/0 溢出） |
| 7. Edge E2E（3/5） | `node scripts/check-v21-ui.mjs` | ✅ 通过（10 场景深浅主题、WebP 损坏回退 JPEG、`pendingWeather` 切后台暂停/恢复、`reduced-motion` 自动降级、`动态背景` 本地持久化、访客战争迷雾隔离） |
| 8. Edge E2E（4/5） | `node scripts/check-ux-audit.mjs` | ✅ `"UX Audit E2E PASSED"`（`1440×900` + `390×844` 脏环境与连续点击幂等） |
| 9. Edge E2E（5/5） | `node scripts/check-v22-ui.mjs` | ✅ `"v22UiCheck": "PASSED"`（8 张战棋图、动态视野光源、全屏 VTT、框选移动、UVTT 导入、速查词典、音画氛围/浓郁持久化、公共屏无泄密、0 报错/0 溢出） |

---

## 五、已知限制与发布前人工实机确认项

1. **Tauri 原生安装包**：本次已验证 `pnpm bundle:sidecar` 与 `server.mjs` 本地启动（未跑耗时较长的 `pnpm build:desktop` 安装器生成）。发版前请在 Windows/macOS 目标机执行 `pnpm bundle:sidecar:release` 与 `pnpm --filter @tavern/desktop tauri build` 验证安装、启动与升级。
2. **真机物理环境**：5 套 Playwright 均在桌面宿主 MS Edge 无头环境（含触控与移动端视口仿真）运行；实体 iOS/Android 软键盘遮挡、中文输入法组词事件及真实扬声器/耳机长时循环爆音需真机核对。
3. **真实云模型长局**：所有自动化测试与 E2E 均运行在内置离线剧本引擎或本地模拟接口上，发版前建议用真实 DeepSeek / Claude / Ollama 与公网 Quick Tunnel 人工跑通 1 局多人联机。

---

## 六、GitHub Release 更新日志草稿（v1.2.0）

```markdown
## 跑团编年史 TRPG Chronicle v1.2.0

### 核心亮点
- **确定性双规则桌面与联机引擎**：完整支持 CoC 7e 与 D&D 5e 不可变事件溯源、Swipe 重写旁白不重骰、Fork 历史分支、全路径 `action_id` 幂等与席位级战争迷雾（暗骰 `/rh`、私聊、秘密笔记与未破解推理全隔离）。
- **AI Director 隐形导演与元叙事钩子**：全剧本自动采集线索滞后与资源水位，5 档动态辅助/施压（深渊硬核档强制锁定关闭）与关键线索 Fail-Forward 兜底，并内置双轨切片、校验冲突提醒、历史覆写打孔校验卡及物理盲区频道。
- **30 套可游玩世界与 VTT v2 战术桌**：内置 10 套官方精编剧本与 20 套社区扩展模组、34 幅水彩插画图鉴、8 张战棋底图（UVTT 导入 / 动态视野射线遮挡 / 公共剧场投影 `?display=1`）及 30 秒新手冷开场流程。
- **三层轻量动态舞台与质感控制**：11 种题材适配氛围预设、动态场景主题色变量、低理智/暴击边缘光晕，支持「电影完整 / 轻盈均衡 / 纯静态省电」三档切换、`prefers-reduced-motion` 自动降级与切后台自动暂停。
- **脏环境防御与可靠性加固**：API Key/URL 自动清洗、多模型协议自愈与流取消保护、坏文件/超大归档安全拦截、隐私模式内存降级与脱敏诊断一键导出。

### 质量校验
- 自动化测试：205 项全部通过（core 114 + server 91，0 跳过）
- 浏览器回归：Edge Playwright 5 套桌面端与手机竖屏 E2E 回归全部通过
```

### 发布负责人手动执行参考命令（本次未执行）

```powershell
# 1. 人工复核提交后推送 main 分支
git -c http.sslBackend=openssl push origin main

# 2. 按需构建发布版安装包与打标签触发 Release Actions
# pnpm bundle:sidecar:release
# pnpm build:desktop
git tag -a v1.2.0 -m "TRPG Chronicle v1.2.0"
git -c http.sslBackend=openssl push origin v1.2.0
```
