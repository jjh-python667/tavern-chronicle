# TRPG Chronicle v1.7 验收报告

2026-12-14 · 本地分支 `feat/v1.7-ui-craft-and-feel` · 基线 `feat/v1.6-backend-power-ui-zen@6483b87` · 代码验收点 `36c98e1`

## 后端复检与修复

审阅范围为 `git --no-pager diff 167a22e..6483b87 -- apps/server`。后端改动仅涉及流消费与测试。

- `0daf922` 复现两种流未取消情形。上游迟迟不发数据时，循环顶部的 signal 检查无法唤醒 pending read。消费回调抛错时，仅释放锁会让上游继续生产。新增两条测试最初均失败，期望 cancel 1 次，实际 0 次。修复后 2/2 通过，覆盖取消、解锁和保留原异常。沿用既有 429、503、401 和退避中止集成测试。
- 缓存按战役与链头隔离，命中检查快照版本、快照 JSON 和事件数，返回深拷贝。查链头限定战役，缺失链头抛错。分支共用同一不可变链头时可复用，导入重映射 ID，删除显式清缓存。未发现需要调整的正常写入路径。缓存依赖事件日志只追加，不能用于检测同事件数的库外篡改。
- 加入房间按 req.ip 计数，不以客户端提供的转发头作为独立身份。有代理头时不适用本机宽限，反代后可能共享限额。metrics 走 assertHost。删除战役释放 WS、同步缓存、聊天、投票、幂等记录和遥测。未改鉴权、响应头、重放、Swipe、Fork 或访客投影。静态资源在 Edge 加载通过，未运行 Tauri 壳。

## 前端交付

- `82f3ba4` 使用 memo 和 React 文本节点渲染标题、列表、分隔线、引用与对话，保留折叠思考区。音画设置保存三档字号。场景光色、纸面阴影、暗色内高光与旧回合操作层级随主题调整。KP 副驾驶、先攻追踪按需加载。最终 TimelinePane 从 1741 行减至 1439 行，RightInspector 从 1577 行减至 1401 行。
- `36a1b91` 桌面键位 1–4、Z、左右方括号、/、?、F 和 Ctrl+K。历史只记本地成功发送的公开行动，保留最近 60 条，按战役、分支、席位与视角重置，不持久化私聊。斜杠按规则包补全。检索当前渲染的回合文字，按匹配回合计数，不索引原始 payload 或未选旁白。类型筛选不改变最新回合的判定。阅读进度、未读提示及回到底部共用主滚动容器。
- `02fb00b` 三栏骨架、空状态、2.2 秒轻反馈、弹窗表面及操作区、海报和开团入口。新增独立 Edge 专项脚本。
- `36c98e1` 首轮回归发现 NPC 与建议卡按钮名称相撞，改用行动编号与风险命名，详细目标保留在无障碍描述。检索随骰面落定刷新。测试等待新战役场景就绪，用 Edge Canvas 合成 OKLab 半透明背景。原有两份回归脚本完全未改动。

## 最终串行验收

Windows PowerShell，Node v26.13.1，pnpm 12.23.0。每一步均在上一步退出码为 0 后执行。以下摘录终端结果。

1. `pnpm --filter @tavern/core build`、`pnpm typecheck` 通过，core、server、web 均无类型错误。
2. `pnpm test` 使用 Vitest 5.1.2，核心 17 文件 76/76，服务端测试入口 12 文件 67/67，共 143/143，0 跳过。新增 2 条流清理测试和 2 条指令、检索分类单测。
3. `pnpm build` 使用 Vite 6.4.6，2335 modules transformed，0 Vite/Rollup 告警。未改包清单、锁文件及 core/browser.ts，浏览器入口无 zod 导入。

| 文件 | 原始体积 | gzip |
| --- | ---: | ---: |
| index-axBcVQWL.js | 340.61 kB | 100.23 kB |
| vendor-misc-CEAWkM_L.js | 26.01 kB | 10.28 kB |
| KpCopilotPanel-CCfCdn9V.js | 9.33 kB | 3.10 kB |
| CombatTrackerPanel-DKodC7D5.js | 4.96 kB | 1.92 kB |

4. `node scripts/playtest-sim.mjs --sessions 500 --label v17` 耗时 73685 ms，以下为最终一轮摘录。

```text
sessions 500 / 500    commands 8526    rolls 4500
crashes 0    softLocks 0    secretLeaks 0    duplicateMedalSessions 0
npcPromotions 250    darknessClears 42    destinyDraws 196    destinyRate 0.392
failures.total 1728    failures.noNext 0
sceneChanges 1000    combats 500    meanTurnsBetweenCombats 7
narration.samples 4334    faceMatchShare 0.8276
errorTop [["CAST_SPELL: 菲恩·影步 没有剩余的 1 环法术位",42]]
```

法术位耗尽触发规则拒绝，模拟继续执行。未改模拟脚本或规则。

5. 宿主 Playwright 以 msedge 运行，三份脚本依次使用独立生产静态服务和内存数据库。原脚本输出如下。

```text
Mobile smoke passed 375 812
Mobile smoke passed 390 844
v14 ui ok
```

`node scripts/check-v17-ui.mjs` 结果如下。对比度取当前正文前景与卡片背景在应用底色上的合成色，未覆盖每个控件及所有背景画面。

| 视口 | 暗色 / 羊皮纸 | 三档字号 px | 控制台与页面错误 | HTTP 404 | 横向溢出 px | 高 430px 时输入框 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 1280×800 | 15.99 / 16.86 | 14.4 / 16 / 18.4 | 0 | 0 | 0 | 可见 |
| 1024×768 | 15.99 / 16.86 | 14.4 / 16 / 18.4 | 0 | 0 | 0 | 可见 |
| 375×812 | 15.99 / 16.86 | 14.4 / 16 / 18.4 | 0 | 0 | 0 | 可见 |
| 390×844 | 15.99 / 16.86 | 14.4 / 16 / 18.4 | 0 | 0 | 0 | 可见 |

1280 宽度逐一核对数字键提交的请求与卡片行动文本，验证上翻后的新回合提示。两个桌面视口验证 Z 和侧栏开关。四个视口验证速查、聚焦、补全、回溯、侦查与钥匙检索、匹配切换、筛选与清除、字号保存、主题 Toast 出现与消失。D&D 指令范围由单测覆盖。旧回归覆盖战术网格、推理板、NPC 交涉及海报导出。

## 人工确认范围

Edge 移动仿真不覆盖实体手机的软键盘和中文输入法。Tauri WebView、真实多人跨端推送、在线模型的复杂排版及长时间阅读舒适度仍需人工体验。未推送、未打标签、未触发发布。
