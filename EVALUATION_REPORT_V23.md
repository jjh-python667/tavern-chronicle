# 《跑团编年史》v2.3 审计与验收

2026-12-15 · Windows PowerShell 5.1 · 分支 `feat/v2.3-codex-deep-polish` · 起点 `main@8fd1788`

## 缺陷与证据

|复现场景|修复|永久回归|
|---|---|---|
|次轮线索同时出现在默认房主和另一轨访客快照|在重建线索、解锁世界书之前按席位和轮次过滤，归约保留切片，打孔卡限制到可见线索。实时裁决、增量旁白、Swipe 和导出复用切片约束|orpheus-campaign.integration 对比同轨、异轨、房主、GM、归档恢复、HTML 和 Markdown|
|跨轨公告与局部事件同属一个修订时，旁白跟随公告外泄|记录该修订内被切片过滤的事件，只放行公告，不放行隐藏轮次的整段候选旁白|mixed_audit 修前时间线和 AI 上下文两项失败，修后同轨仍有原文|
|知道异轨 ID 即可提交推理|验证提交者所在轮次和线索归属，打孔同样检查|cross_deduction 在修前未抛错|
|分支共享的异步摘要进入当前轮次提示词|双轨上下文舍弃无切片出处的摘要，按已过滤事件恢复历史，单轨保留缓存|CROSS_SLICE_CACHED_SECRET 修前命中|
|次轮最后两席依次释放后托管仍关闭|最后一枚令牌撤销或释放席位时，在同一事务中记录回归默认轮次的改派事件|先释放一席仍关闭，最后一席释放恢复|
|公共屏快照含盲区消息|公共投影返回空数组，实时及补帧的 direct_msg 不投递给大屏|公开视角原先读到 SECRET_BLIND_PLAN，现验证空数组和事件表无留痕|
|静默改写只有 GM 事件，玩家直到下一回合才看到变化|额外发送无正文的刷新通知，让各席重新取自己的投影|Edge 首次等待异常徽章超时，修后直接打开双栏核对左右利手|
|大厅快捷入口在小屏落到折叠区|移动端海报双列，压缩副文案，保持完整标题和操作入口|初测 1024、390、375 宽的 gap 分别为 -13.23、-671.70、-701.80 px|

### 覆盖和验证边界

- 复用仓库导演、同步、诊断、地图、存储与教学测试。核对硬核锁定、三回合冷却、六组三级提示、代价下限、200 条缓冲和溢出恢复。未改动骰点计算、战斗公式、Tauri 标识符或旧回归断言。
- 新增重复 action_id 对讲机、领取、投递验证，确认重试不增加修订号也不重复转移。四结局按剧本现有的真人主持机制验证，先构造对应的传感器、证物、协同或时钟状态，再发布既有结局文本并对比分支战报。未引入自动判定胜负的规则。
- 旗舰本 E2E 在两次独立内存 SQLite 中从大厅启航。玩家点击呼叫、领取、打孔、核对、盲区发送。主持通过真实 HTTP 指令揭示线索、覆写和切景。SVG、画布、错误响应和横向溢出有断言。
- 羊皮纸正文色 #1f1c18 在背景 #f6f3ec、面板 #ffffff、浮层 #efeae0 上按相对亮度计算分别为 15.31、16.97、14.15 比 1。该值仅适用于不透明底色上的正文，未逐帧测量动态叠层。
- 另需实机确认软键盘和触控、耳机声场、付费模型长局、完整 Tauri 安装升级及不同显卡上的动效。

## 结构与体积

按相同口径统计 Git 基线与工作树的源文件行数。主入口为未压缩十进制 kB。

|文件或指标|8fd1788|本次|
|---|---:|---:|
|useAppStore.ts|2403|2240|
|repository.ts|2185|2205|
|app.ts|2125|1967|
|orchestrator.ts|1955|1964|
|TimelinePane.tsx|1808|1818|
|Modals.tsx|1589|1324|
|RightInspector.tsx|1460|1460|
|index JS|361.27|316.05|
|vendor-misc|26.01|26.01|
|Vite/Rollup 告警|0|0|
|ZodError 或 _zod|0（提供的基线）|0|

主入口少 45.22 kB。检查器改为按挂载加载，桌面默认展开时仍会请求单独的 45.68 kB 文件。设置和新建分开加载，共享弹窗外壳。骰面展示队列独立于状态仓库。模块与教学路由在原位置注册并复用原鉴权函数。

## 可复查的限制与变更

- 首屏减重采用独立加载边界，未更改 manualChunks，未新增依赖。仓库和编排器增加了校验与投影逻辑，未将这些逻辑再拆成多个微型文件。
- WebSocket 测试利用有序的 ping/pong 确认传感器在线时被拒。离线时另一连接能收到计划，大屏连接不能收到。测试同时验证重放事件里找不到计划。脱机仅指不经过 AI 和历史持久化，队友间仍通过本地房间服务中转。
- 暂停为双轨战役生成分支级异步摘要。该缓存缺少切片归属，双轨 AI 依赖可见事件历史，长局可能丢失窗口以外的细节。没有替旧档案中完全无归属标记的事件猜测轮次。
- 幕后数据保留在受授权的 GM 视图和整库归档中。公开导出与玩家视图走同一条投影路径。测试覆盖重点路径，未穷举自定义模组及所有 Swipe、Fork、重连的排列。
- 移动端减少次要说明，将四海报排成两列。模组库用原生 details 展开预设角色，旗舰本补充推荐档位。时间线的异常徽章打开资料栏、切至线索并定位冲突卡，广播旁白和对讲机文本按叙事阶段本地生成。没有增加配音或音频依赖。

## 串行验收

```text
pnpm --filter @tavern/core build  exit 0
pnpm typecheck  exit 0
pnpm test
 Test Files  24 passed (24)
      Tests  118 passed (118)
 Test Files  22 passed (22)
      Tests  98 passed (98)
pnpm build
dist/assets/vendor-misc-CEAWkM_L.js  26.01 kB | gzip 10.28 kB
dist/assets/index-MyY1YXF1.js       316.05 kB | gzip 98.79 kB
built in 5.62s
Select-String apps/web/dist/assets/*.js 'ZodError|_zod'  0 matches
pnpm bundle:sidecar
[sidecar] Copied 20 community modules
[sidecar] Bundled server
[sidecar] Copied static web
node --check server/server.mjs  exit 0
/api/health 200
/ 200
/api/modules 200
modules 30 community 20
closed 128668
node scripts/playtest-sim.mjs --sessions 300
sessions 300, commands 5167, rolls 2700, crashes 0, softLocks 0, secretLeaks 0
duplicateMedalSessions 0, failures.total 922, failures.noNext 0, elapsedMs 54041
```

模拟按内置包与教学包轮换，不覆盖全部社区扩展。secretLeaks 是模拟脚本的检测计数。完整玩家投影另有上述专项验证。

### Edge 实测

按要求使用宿主机 Playwright 和 msedge。顺序为 mobile、beginner-journey、v20-ui、v21-ui、ux-audit、v22-ui、orpheus-e2e。此处保留各脚本的实测输出，重复的大厅数据仅摘录一次。

#### node scripts/check-mobile.mjs · exit=0

```text
Mobile smoke passed 375 812
Mobile smoke passed 390 844
```

#### node scripts/check-beginner-journey.mjs · exit=0

```text
{
  "beginnerJourney": "PASSED",
  "welcomeHallPosters": 4,
  "tutorialAutoTravelToStorage": true,
  "acornBellArtAndPortrait": true,
  "artworkLightbox": true,
  "npcSocialInteraction": true,
  "oracleSparkAndYesNo": true,
  "zenModeToggle": true,
  "recapPosterPng": "微光鼠堡：失落的橡果钟-高光海报.png",
  "moduleLibraryAllCovers": true,
  "fogLighthouseArtAndPortrait": true,
  "consoleErrors": 0,
  "failedRequests": 0,
  "overflow": 0
}
```

#### node scripts/check-v20-ui.mjs · exit=0

```text
{
  "v20UiCheck": "PASSED",
  "artGalleryTotal": 34,
  "artGalleryPortraitsLoaded": 14,
  "artGalleryLightboxNavAndEsc": true,
  "celadonPawnshopSceneAndPortraitZoom": true,
  "beginnerAidsShuffleStartersCheatSheetAndOneClickItem": true,
  "epicDynamicBackdropAndToggle": true,
  "oracleSixCategories": true,
  "moduleLibraryFilterAndSearch": true,
  "skyArkSceneAndLiuliPortrait": true,
  "consoleErrors": 0,
  "failedRequests": 0,
  "overflow": 0
}
```

#### node scripts/check-v21-ui.mjs · exit=0

```text
quick links { count: 6, gap: 8 }
dark distinct scenes 10
light distinct scenes 10
guest frames, snapshot and deduction location gate passed
[]
```

#### node scripts/check-ux-audit.mjs · exit=0

```text
UX Audit E2E PASSED (desktop 1440x900 + mobile 390x844, screenshots in artifacts/ux-audit/)
```

#### node scripts/check-v22-ui.mjs · exit=0

```text
{
  "v22UiCheck": "PASSED",
  "battlemapsLoaded": 8,
  "dynamicVisionAndLights": true,
  "fullscreenVttEsc": true,
  "rtsBoxSelectBatchMove": 3,
  "uvttImportWallsAndLights": true,
  "rulesCompendiumSearchInsert": true,
  "epicBgMoodIntensityPersist": true,
  "publicDisplayZeroSecretLeak": true,
  "mobile3StepStudioWizardJoin": true,
  "consoleErrors": 0,
  "failedHttp": 0,
  "overflow": 0
}
```

#### node scripts/check-orpheus-e2e.mjs · exit=0

```text
hall 1280 { count: 6, gap: 8 }
hall 1024 { count: 6, gap: 8 }
hall 390 { count: 6, gap: 8 }
hall 375 { count: 6, gap: 8 }
1280 800 Orpheus radio, vault, audit, diff, blind channel, themes OK []
hall 1280 { count: 6, gap: 8.000015258789062 }
390 844 Orpheus radio, vault, audit, diff, blind channel, themes OK []
```

### 运行及仓库卫生

- 模组接口返回 30 个条目，其中 10 个官方本和 20 个扩展本。教学本《失窃的星铜怀表》另走 /api/tutorial/launch，总计 31 个可玩世界。
- 打包前确认 resources 不存在，打包后在临时目录以 :memory: 和系统分配端口启动。命中健康检查、静态首页和模组接口后结束子进程，打包目录送入回收站。没有操作任务开始前已存在的两个桌面服务。
- 只在独立分支本地提交。未 push、打 tag 或发布。既有六套浏览器脚本均未编辑。检查命令为 git --no-pager diff --check、git --no-pager diff --check 8fd1788..HEAD、git --no-pager status --short。

### 代码提交

```text
88b1126 fix(meta): isolate slice history and blind chat, replay partner fallback on seat release
f68ed10 refactor(server): register module and tutorial routes at original auth boundary
37994e3 perf(web): lazy-load inspector and campaign creation, isolate dice presentation
4703408 feat(orpheus): surface audit conflicts, sync silent changes and test both viewport journeys
01cfbcc fix(context): reject cross-track evidence and unscoped memory, cover four GM endings
9decb55 feat(lobby): compact phone mode labels and fold module character rosters
741c57d test(edge): verify blind socket boundaries, motion modes, hall and roster across themes
966e091 fix(replay): keep mixed-revision narrations local when an audit is global
fd72f4e fix(timeline): preserve player radio text verbatim
```
