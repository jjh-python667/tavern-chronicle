## 变更摘要

<!-- 简述本次 PR 解决的问题或新增的能力 -->

## 架构不变量自查（参见 [CONTRIBUTING.md](../CONTRIBUTING.md)）

- [ ] **I-1 确定性事件溯源**：未在 `reduce` 中引入随机/外部 I/O，LLM 未篡改规则数值
- [ ] **I-2 Swipe ≠ Fork**：未破坏重写旁白锁骰与历史分支隔离
- [ ] **I-3 短原子事务与断连保护**：未跨外部 LLM 流式调用持有 SQLite 锁
- [ ] **I-4 服务端战争迷雾**：未向 `player` / `public_narrator` / 公共屏泄露 `gm_only`、暗骰、暗门或私聊内容

## 验证清单

- [ ] `pnpm verify` 全绿（Core 构建、严格类型检查、315+ 测试、生产构建与文档链接校验）
- [ ] 未提交 `.env`、密钥、`.db` / `.sqlite*`、`dist/`、`target/` 或临时截图产物
- [ ] 如改动前端交互或剧场流程，已运行相关 Edge Playwright 回归脚本
