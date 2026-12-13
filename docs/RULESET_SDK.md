# 外置规则包开发指南（Ruleset Plugin SDK）

「跑团编年史 · TRPG Chronicle」的规则引擎以纯 TypeScript 确定性模块运行于 `@tavern/core`。社区开发者可以通过 `RulesetPack` 接口扩展新的桌游系统（例如 Fate、赛博朋克 RED、无限恐怖等），并用内置契约验证器 `verifyRulesetContract()` 自动化校验架构不变量。

---

## 一、核心约束（不可违反）

1. **纯函数 `reduce`**：`reduce(state, event)` 严禁修改传入的 `state`，严禁调用 `Math.random()`、`Date.now()`、文件系统或网络。
2. **唯一随机源**：仅 `adjudicate(state, command, rng)` 允许掷骰，且必须全部通过注入的 `DiceSource`（`rng.roll` / `rng.rollD100WithModifiers`），保证固定种子回放 100% 一致。
3. **服务端权限校验**：`validate(state, command, seat)` 必须对 GM 专属命令（如 `REVEAL_CLUE`、`CHANGE_SCENE`、`SET_TACTICAL_MAP`、`ADVANCE_CLOCK`）拦截非 GM 席位，并对未知 `actionType` 优雅返回 `{ ok: false, error }` 而不抛未捕获异常。
4. **不绕过战争迷雾**：所有事件的 `visibility`（`public` / `gm_only` / `seat_scoped`）由平台统一在 `projection.ts` 层投影过滤。

---

## 二、最小可运行规则包示例

```ts
import {
  registerRulesetPack,
  verifyRulesetContract,
  type RulesetPack
} from '@tavern/core';

export const FateLiteRuleset: RulesetPack = {
  manifest: {
    packId: 'fate-lite',
    version: '1.0.0',
    name: 'Fate Lite (4dF)',
    description: '基于 4dF 阶梯的轻量叙事规则包',
    supportedActions: ['SPEAK', 'ROLL_DICE', 'REVEAL_CLUE']
  },
  createInitialState(seed) {
    return {
      rulesetPackId: 'fate-lite',
      rulesetVersion: '1.0.0',
      round: seed?.round ?? 0,
      scene: seed?.scene ?? { location: '起始场景', time: '夜晚', tension: '蓄势' },
      investigators: seed?.investigators ?? {},
      discoveredClues: seed?.discoveredClues ?? [],
      secretNotes: seed?.secretNotes ?? [],
      facts: seed?.facts ?? []
    };
  },
  validate(_state, command, seat) {
    if (command.actionType === 'SPEAK' || command.actionType === 'ROLL_DICE') {
      return { ok: true };
    }
    if (command.actionType === 'REVEAL_CLUE') {
      return seat.role === 'gm' ? { ok: true } : { ok: false, error: '仅 GM 可披露线索' };
    }
    return { ok: false, error: `不支持的动作类型: ${command.actionType}` };
  },
  adjudicate(_state, command, rng) {
    if (command.actionType === 'ROLL_DICE') {
      const rec = rng.roll(String(command.payload.notation ?? '4d3-8'));
      return [{ visibility: 'public', eventType: 'DICE_ROLLED', payload: { ...rec } }];
    }
    if (command.actionType === 'SPEAK') {
      return [{ visibility: 'public', eventType: 'DIALOGUE_SPOKEN', payload: { text: String(command.payload.text ?? '') } }];
    }
    return [];
  },
  reduce(state, event) {
    const next = structuredClone(state);
    if (event.eventType === 'DIALOGUE_SPOKEN' || event.eventType === 'DICE_ROLLED') {
      next.round += 1;
    }
    return next;
  }
};

// 校验契约并注册到引擎
const report = verifyRulesetContract(FateLiteRuleset);
if (!report.valid) {
  throw new Error(`规则包契约校验失败: ${JSON.stringify(report.checks)}`);
}
registerRulesetPack(FateLiteRuleset);
```

---

## 三、复用战术地图与剧情时钟能力

外部规则包可直接委托内置的 `validateMap / adjudicateMap / applyMapEvent` 与 `validateScenario / adjudicateScenario / applyScenarioEvent`，无需重复编写 2D 战术桌与时钟逻辑。
