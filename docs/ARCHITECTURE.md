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

### 检定后果与长团记忆

三个网络适配器和 Mock 共用判官输入。判官会看到 GM 上下文，请只使用可信服务。公屏旁白单独组装上下文，按当前修订的祖先链过滤。模型请求均在 SQLite 事务外进行。

```json
{
  "actionType": "ATTEMPT_CHECK",
  "payload": { "skillName": "侦查", "difficulty": "hard" },
  "onSuccess": { "clueId": "clue_cult_letter" }
}
```

- `onSuccess` 只接受候选线索和目的地 ID。行动者取自席位，标题、摘要、地点取自本地模组。模型提供的骰面、奖励骰、任意数值和叙事文本均不进入裁决。CoC 自然语言 SAN 检定默认为 0/1d6，模组可指定失败损失 1d3、1d4 或 1d6。手动 `/sc` 仍使用玩家明确输入的表达式。
- 模组 `clues[].check` 支持目标关键词、动作词、技能、最低难度、地点与一条公开前置线索。判官不能直接揭开带检定条件的线索。禁用、已公开、已定向分发的条目不再作为候选。旧模组不具备结构化条件时，服务端要求命中对应词条关键词，是否满足自然语言条件由判官判断。导入文本不会自动获得完整的剧情依赖图。
- 规则包实际判定成功后，服务端以主持席位校验并裁决后续命令，同一修订按顺序记录检定、线索、转场、纪要。失败仍保留骰面与规则产生的 SAN 损失。无风险移动需明确提到模组地点或别名。直接指令不会消费玩家提交的 `onSuccess`。
- AI 主持默认每 12 个发言或检定回合提炼最近公开事件，最多保留 16 条、720 个字符串单元，设为 0 时关闭自动整理。手动生成纪要继续使用公屏模型。上下文先预留系统规则、输入和状态，未用完的设定预算返还给最近回合。Token 数为估算值。
- `branch_text_edits` 单独保存当前分支的发言、旁白校对稿，分叉仅继承锚点及之前的校对。校对不重新裁决、不改写原始事件或既有纪要。访客只能读取和导出活跃分支。
- 旧 SQLite 的自由叙事规则包继续支持回放。新建和导入战役限 CoC 7e、D&D 5e。旧卡片导入接口默认建立带调查员的 CoC 战役。

### 可选本机推理接口草案（尚未实现）

优先使用已安装的 Ollama 或 LM Studio。若未来支持按需下载 GGUF，建议由桌面端单独管理推理进程，服务端继续使用 `openai-compat` 适配器。基础安装包不包含模型权重，局域网访客无权触发下载或启动进程。

```ts
interface LocalInferenceRuntime {
  list(): Promise<Array<{ id: string; bytes: number; installed: boolean; license: string }>>;
  install(id: string, progress: (received: number) => void, signal: AbortSignal): Promise<void>;
  start(id: string): Promise<{ baseUrl: string; model: string; apiKey: string }>;
  stop(): Promise<void>;
}
```

桌面端展示许可证、磁盘需求与预计内存后，由用户发起安装。可信清单固定引擎版本、文件大小和 SHA-256。下载写入用户数据目录的临时文件，支持续传，校验后原子替换。启动时只监听回环地址的动态端口，健康检查通过后返回临时凭据。退出时停止进程。引擎不可用时保留用户原有的 API 配置。

---

## 四、v0.6 战术地图

### 事件与回放

`WorldState.tacticalMap` 可缺省或为 `null`。旧快照保持原样，第一次铺桌才产生地图状态。CoC、D&D 和兼容旧档的 Freeform 规则包调用同一套 `tactical-map.ts` 校验、裁决与归约逻辑。通过 `POST /api/campaigns/:id/turns` 提交直接命令，沿用分支头版本检查和幂等键。每次成功提交生成 Revision，地图操作归入 `isTabletopStateOp`，跳过旁白且保持 `round` 不变。

| 命令 | 事件 | 归约语义 |
| --- | --- | --- |
| `SET_TACTICAL_MAP` | `TACTICAL_MAP_SET` | 设置底图引用、尺寸和网格。同底图同尺寸调整网格保留棋子和迷雾，换图、改尺寸或显式 reset 清空两者 |
| `UPSERT_MAP_TOKEN` | `MAP_TOKEN_UPSERTED` | 按 ID 新增或替换，单次可批量导入至多 64 枚，全图最多 256 枚 |
| `MOVE_MAP_TOKEN` | `MAP_TOKEN_MOVED` | 仅更新指定棋子中心的地图像素坐标。客户端松手时提交一次 |
| `REMOVE_MAP_TOKEN` | `MAP_TOKEN_REMOVED` | 删除指定棋子 |
| `UPDATE_MAP_FOG` | `MAP_FOG_UPDATED` | 完整替换有序遮罩，最多 256 个多边形，每个 3–128 个顶点。矩形按四个顶点记录 |

棋子尺寸以格为单位。直尺按像素欧氏距离除以格宽再乘每格距离换算。平移、缩放、吸附与测量都留在客户端。地图随分支祖先链和快照还原，不参与旁白重写。

### 读写隔离与协作

- 房主或 GM 可编辑地图。普通席位仅允许移动本人绑定的公开、未锁定 PC。校验使用服务端席位和当前棋子，移动载荷只接受 `id`、`x`、`y`。
- 原始地图事件均为 `gm_only`，避免从历史事件还原已隐藏棋子。状态接口、SSE 和 WS 下发前按受众投影，玩家和公屏叙事者拿不到隐藏棋子。地图变更使用 `turn_adjudicated` 的 `mapOnly` 标记，客户端刷新分支头和地图，无需重载整条文字时间线。
- 仅通过 WS 发送 `map_ping`。服务端使用连接身份填充名称，检查分支、坐标和颜色，每连接两次有效标点至少相隔 350 毫秒，仅同战役同分支可见。标点不创建 Revision。
- `POST /api/campaigns/:id/assets` 接收原始图片字节，限制为 6 MiB 以内的 PNG、JPEG 或 WebP，检查 MIME 与魔数，返回 `assetId`、`mimeType`、`byteSize`。字节单独存入 SQLite 的 `campaign_assets`，地图事件与快照仅引用 ID。资源上传和地图命令独立提交，换图保留旧资源以支持分支回放。
- `GET /api/campaigns/:id/assets/:assetId` 校验房主、GM 或同战役有效席位，以及资源的战役归属，再处理私有缓存和 ETag。视觉迷雾由 SVG 遮罩绘制，授权席位能获取原始底图及公开棋子。请上传玩家版底图，秘密单位须设为隐藏。

---

## 五、v0.7–v1.0 战斗深化、剧本图与全量归档

- **v0.7 确定性战斗与规则**：CoC 7e（`RESOLVE_COC_COMBAT`、`APPLY_HEALING`、`GROW_SKILLS`、`UPDATE_CONDITION`）与 D&D 5e（`RESOLVE_DND_ATTACK`、`SAVING_THROW`、`CAST_SPELL`、`DEATH_SAVE`、`TAKE_REST`、`APPLY_HEALING`、`UPDATE_CONDITION`）全部通过注入的 `DiceSource` 在纯函数 Ruleset 中执行，玩家席位越权操作他人 `actorId` 在 `validate` 与仓库层返回 `403`。
- **v0.8 地点图、线索 DAG 与时钟/NPC**：`prepareIntent` 强制校验地点 `connectedTo` 连通性与 `lockedByClueId` 公开解锁状态，并支持 `requiresAll` / `requiresAny` 多前置公开线索；`validateModulePack` 静态检测环依赖与悬空引用；`projection.ts` 对 `player` 与 `public_narrator` 剔除 `gm_only` 时钟与 NPC `gmAgenda`。
- **v1.0 `.trpgarchive` 与规则包 SDK**：`apps/server/src/db/archive.ts` 以 `gzip + SHA-256` 打包战役全表与地图资源（限制 32 MiB 压缩 / 64 MiB 解压），导入时单事务全量重映射主键/外键及 `TACTICAL_MAP_SET` 资产引用，清空旧席位令牌并立即校验重放一致性；`packages/core/src/rulesets/sdk.ts` 提供 `verifyRulesetContract()` 与动态规则包注册接口（详见 [RULESET_SDK.md](./RULESET_SDK.md)）。

---

## 六、目录结构

```text
tavern-chronicle/
├── packages/core/         # 零 I/O 确定性规则内核、战术地图/剧本状态、双旗舰引擎、DAG 校验器与 Ruleset SDK
├── apps/server/           # Fastify + node:sqlite WAL + SSE/WS + .trpgarchive 归档 + LLM 双阶段编排器
├── apps/web/              # React 19 + Vite + Tailwind CSS v4 + Zustand 桌面/移动端适配前端
├── apps/desktop/          # Tauri v2 独立桌面壳与 Node Sidecar 启动器
├── content/               # 20 套内置社区扩展模组 (.trpg.json)
├── scripts/               # 自动化压测、Edge Playwright 回归、Sidecar 打包、局域网托管与文档链接校验
├── .github/               # ci.yml（构建测试）、release.yml（多平台桌面打包）及 Issue/PR 模板
├── docs/                  # ARCHITECTURE.md、RULESET_SDK.md、OPEN_SOURCE_SCENARIOS.md、PRD、screenshots/ 与 audits/
├── ASSETS_MANIFEST.md     # 全量视觉素材清单与尺寸实测记录
├── CONTRIBUTING.md        # 开源贡献与四条架构不变量说明
├── SECURITY.md            # 本地/联机安全模型与漏洞反馈政策
├── RELEASE_NOTES_V200.md  # v2.0.0 发行说明
└── ROADMAP.md             # v0.5 -> v2.0.0 演进路线图
```
