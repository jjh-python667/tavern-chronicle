# Architecture · 系统架构与核心不变量

**跑团编年史（TRPG Chronicle）** 采用本地优先的 Monorepo 架构：前端桌面 UI 与同桌好友浏览器全部通过统一 HTTP + SSE + WebSocket 协议与内嵌/独立 Fastify 服务端交互，所有状态变更均由 `@tavern/core` 的确定性规则引擎在服务端执行校验与归档。

---

## 一、整体拓扑架构

```mermaid
flowchart LR
  HostUI["房主桌面端 / 浏览器\n(React + Zustand + Tailwind)"]
  GuestUI["联机同学手机 / 浏览器\n(凭 x-seat-token 鉴权)"]

  subgraph Server["Fastify 服务端 (apps/server · Node.js)"]
    API["REST + SSE API\n(CORS 白名单 / Seat 权限隔离)"]
    WS["WebSocket Hub\n(增量 delta + 状态刷新)"]
    Orch["TurnOrchestrator\n(双阶段 AI-GM / KP 协作者)"]
    Repo["SQLite WAL Repository\n(短事务原子提交)"]
    LLM["LLM Adapters\n(OpenAI-Compat / Anthropic / Gemini / Mock)"]
  end

  subgraph Core["确定性内核 (packages/core)"]
    Rules["Rulesets\n(CoC 7e / D&D 5e)"]
    Context["Context & WorldInfo Engine\n(受众投影 / Token 预算)"]
    Parser["Module & Script Parser\n(.docx / .md / .module.json)"]
  end

  HostUI <-->|HTTP / SSE / WS| API
  GuestUI <-->|LAN / Tailscale HTTP + WS| API
  API <--> WS
  API --> Orch
  Orch --> Rules
  Orch --> Context
  Orch <--> LLM
  Orch --> Repo
  API --> Parser
```

---

## 二、四大架构不变量（Invariants）

### I-1 · 确定性重放（Deterministic Event Sourcing）
- 所有骰点 (`1d100` / 奖惩骰 / `1d20` 优劣势)、HP/SAN/MP/幸运变更、线索解锁、展示物分发全部落盘为不可变 `GameEvent`。
- 服务端与测试随时可从 `Root Revision` 重放整条分支事件链，得到 100% 一致的 `WorldState`，重启服务不丢失、不重新掷骰。

### I-2 · `Swipe ≠ Fork` 双语义时间线
- **重写旁白（Swipe）**：针对同一 `Revision` 仅生成新的 `Narration` 候选（不重新调用 `adjudicate`，骰面与数值严格锁定）。若该节点已有后续节点，自动从该节点派生并切入新分支，保护原历史不被篡改。
- **改行动分叉（Fork）**：回到父节点创建平行 `Branch`，两条分支的 `Revision` 祖先链与激活状态严格隔离。

### I-3 · 短事务锁原则（Never Hold SQLite Locks Across LLM Streaming）
- 回合裁决阶段仅在一次短同步 SQLite 事务中完成：`校验预期头版本 (CAS 409) -> 规则引擎掷骰与事件生成 -> 写入 Revision & Events -> 提交事务并广播 adjudicated SSE`。
- 事务释放后才异步发起外部 LLM HTTP 流式请求；流式完成或中止时再单独写回 `Narration`。同 `commandId` 并发重试通过 `pendingInitialNarrations` 单飞去重。

### I-4 · 服务端战争迷雾（Audience Projection & Fog of War）
- **`player` 受众**：`filterEventsByAudience` 与 `filterLoreByAudience` 剥离所有 `gm_only`、未解锁 `gm_secret` 条目以及非本人席位的 `seat_scoped` 私聊密语/定向展示物。
- **`public_narrator` 受众（公屏 AI 旁白模型）**：在提示词组装前执行同等严格隔离，连 AI 叙事模型自己也读取不到未解锁的剧本秘密，从架构根源杜绝 AI 泄密或剧透。
- **`gm` 受众**：仅房主在 `KP 幕后` 视角下可见全部隐藏条目、暗骰与上下文遥测 Telemetry，联机访客携带 `x-seat-token` 访问 `/gm/*`、`GET /api/modules`、`GET /api/settings/local-models` 或 `POST /api/settings/fetch-models` 均被 `403` 拦截。

---

## 三、AI-GM 双阶段回合执行流程

1. **输入分流**：
   - 斜杠/点号指令（`/rc`、`.st`、`/sc`、`/burn`、`/r`、`/rh` 等）由 `parseSlashCommand` 直接解析为确定性命令，无需经过 LLM 意图猜想。
   - **真人 KP 模式（`human_gm`）**：玩家自然语言发话直接记为 `DIALOGUE_SPOKEN`，不擅自替人类主持下场生成旁白；由房主通过「KP 协作台」随时点 **「✨ AI 起草建议」**（可选带秘密或不带秘密上下文）微调后正式发布。
   - **AI-GM 模式（`ai_gm`）**：玩家自然语言进入阶段 1 `proposeIntent`，服务端随指令附带当前尚未解锁的 `lockedClues` 目录；若模型返回非规范 JSON，自动平稳降级为 `SPEAK` 并留存行动记录，不中断游戏体验。
2. **规则裁决**：`RulesetPack.adjudicate` 使用真实随机数生成器掷骰并计算等级（CoC 7e 常规/困难/极难/大成功/大失败；D&D 5e d20 + 调整值 vs DC），通过 SSE `adjudicated` 事件秒级推送给桌面。
3. **流式旁白**：仅使用 `public_narrator` 投影后的公开状态与触发的世界书调用 `streamNarration`（若开启推理模式则保留 `<think>` 折叠显示，历史上下文与导出战报则自动剥离推理过程只保留正文）。
4. **断连保护**：服务端基于响应流 `reply.raw.on('close')` 与 `req.raw.on('aborted')` 监测客户端真实断连（而非 `req.raw.close`），确保长耗时 API 生成稳定完整返回。

---

## 四、目录结构

```text
trpg-chronicle/
├── packages/core/       # 零 I/O 确定性规则内核、词条世界书触发、上下文预算、剧本拆解器
├── apps/server/         # Fastify + SQLite WAL + SSE/WS + LLM 适配与双阶段编排器
├── apps/web/            # React 19 + Vite + Tailwind CSS v4 + Zustand 桌面/移动端适配前端
├── apps/desktop/        # Tauri v2 Windows 独立桌面壳与 Node Sidecar 启动器
├── docs/                # ARCHITECTURE.md、OPEN_SOURCE_SCENARIOS.md
└── ROADMAP.md           # v0.5 -> v1.0 产品与 AI 架构演进路线图
```
