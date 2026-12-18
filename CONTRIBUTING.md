# 参与贡献 · Contributing to TRPG Chronicle

欢迎为 **跑团编年史（TRPG Chronicle）** 提交 Issue、模组、规则包或 Pull Request！

## 一、开发前必读：四条架构硬不变量

提交任何代码前，请确保绝不破坏以下四条核心原则（详见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)）：

1. **I-1 确定性事件溯源**：所有骰点、状态增减、线索揭示、战术地图变更、进度时钟与战斗结算都必须作为不可变 `GameEvent` 落库，仅在 `@tavern/core` 的 `adjudicate` 中使用注入的 `DiceSource`，LLM 绝无权篡改数字。
2. **I-2 Swipe ≠ Fork**：重写旁白锁定原骰面与状态，在存在后续修订的历史节点重写会自动创建新分支；分支文案校对隔离在 `branch_text_edits` 中。
3. **I-3 短原子事务与断连保护**：禁止跨 LLM 外部流式请求持有 SQLite 锁；SSE 断连监听必须基于 `reply.raw.on('close')`（`!writableEnded`）与 `req.raw.on('aborted')`。
4. **I-4 服务端战争迷雾与权限隔离**：所有未解锁 `gm_secret`、暗骰 `/rh`、隐藏地图 Token（`hidden: true`）、隐藏时钟（`gm_only`）和他人私聊必须在服务端投影层彻底剔除，绝不依赖前端隐藏。

---

## 二、本地开发与测试

需要 Node.js 26（内置 `node:sqlite`，最低 >= 22.5）与 pnpm 12+（仓库锁文件对齐 `pnpm 12.23.0`；桌面端构建另需 Rust / Tauri v2 工具链）：

```bash
pnpm install --frozen-lockfile
pnpm verify
```

也可以单独运行文档相对链接校验 `pnpm check:links` 或离线模拟压测 `pnpm playtest:sim`。

若开发外置规则包，请阅读 [docs/RULESET_SDK.md](./docs/RULESET_SDK.md) 并确保新规则包通过 `verifyRulesetContract()` 契约测试。

---

## 三、提交流程

- 保持 PR 范围聚焦，附带清晰的单元测试或集成测试。
- 禁止提交 `.db`、`dist/`、`target/` 或 `apps/desktop/src-tauri/resources/` 生成产物。
- Windows 开发者在 PowerShell 5.1 下注意使用 `;` 分隔命令而非 `&&`。
