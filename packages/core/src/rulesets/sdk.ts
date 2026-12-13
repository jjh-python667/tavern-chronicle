import { FixedDiceSource } from '../dice.js';
import type { ActionType, Command, Seat, WorldState } from '../types.js';
import type { RulesetPack } from './interface.js';

export interface RulesetContractCheck {
  name: string;
  passed: boolean;
  detail?: string;
}

export interface RulesetContractReport {
  packId: string;
  valid: boolean;
  checks: RulesetContractCheck[];
}

const GM_ONLY_SAMPLE_COMMANDS: Array<{ actionType: ActionType; payload: Record<string, unknown> }> = [
  { actionType: 'REVEAL_CLUE', payload: { clueId: 'c1', title: 't', summary: 's' } },
  { actionType: 'CHANGE_SCENE', payload: { location: 'X', time: 'T', tension: 'Z' } },
  {
    actionType: 'SET_TACTICAL_MAP',
    payload: {
      assetId: null,
      width: 640,
      height: 480,
      grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0 }
    }
  },
  { actionType: 'ADVANCE_CLOCK', payload: { clockId: 'clk1', delta: 1, title: 'C' } }
];

/**
 * Verifies that a built-in or third-party RulesetPack satisfies TRPG Chronicle's
 * core architectural invariants (deterministic replay, pure reducer, GM authorization,
 * and graceful rejection of unknown actions).
 */
export function verifyRulesetContract(pack: RulesetPack): RulesetContractReport {
  const checks: RulesetContractCheck[] = [];
  const packId = pack.manifest?.packId ?? '<missing>';

  // 1. Manifest integrity
  const manifestOk =
    Boolean(pack.manifest?.packId?.trim()) &&
    Boolean(pack.manifest?.version?.trim()) &&
    Boolean(pack.manifest?.name?.trim()) &&
    Array.isArray(pack.manifest?.supportedActions) &&
    pack.manifest.supportedActions.length > 0;
  checks.push({
    name: 'manifest_integrity',
    passed: manifestOk,
    detail: manifestOk ? `${packId}@${pack.manifest.version}` : 'manifest 字段缺失或 supportedActions 为空'
  });

  // 2. Deterministic initial state
  let initA: WorldState | null = null;
  let initB: WorldState | null = null;
  let initOk = false;
  try {
    initA = pack.createInitialState();
    initB = pack.createInitialState();
    initOk = JSON.stringify(initA) === JSON.stringify(initB) && initA.rulesetPackId === packId;
  } catch (err) {
    checks.push({ name: 'deterministic_initial_state', passed: false, detail: String(err) });
  }
  if (initA && initB) {
    checks.push({
      name: 'deterministic_initial_state',
      passed: initOk,
      detail: initOk ? '初始状态创建完全确定且匹配 packId' : '两次 createInitialState 输出不一致或 rulesetPackId 不匹配'
    });
  }

  const playerSeat: Seat = {
    id: 'seat_contract_player',
    campaignId: 'camp_contract',
    name: '测试玩家',
    role: 'player',
    controllerType: 'human',
    actorId: 'actor_contract'
  };

  // 3. Deterministic adjudicate + pure non-mutating reduce
  if (initA) {
    try {
      const sampleAction: ActionType = pack.manifest.supportedActions.includes('ROLL_DICE')
        ? 'ROLL_DICE'
        : pack.manifest.supportedActions.includes('SPEAK')
          ? 'SPEAK'
          : pack.manifest.supportedActions[0];
      const payload =
        sampleAction === 'ROLL_DICE'
          ? { notation: '1d20+2', label: '契约投骰', secret: false }
          : { actorId: 'actor_contract', actorName: '测试玩家', text: '契约测试行动' };
      const cmd: Command = {
        commandId: 'cmd_contract_1',
        campaignId: 'camp_contract',
        branchId: 'br_contract',
        expectedRevisionId: 'rev_0',
        seatId: playerSeat.id,
        actionType: sampleAction,
        payload
      };

      const d1 = pack.adjudicate(initA, cmd, new FixedDiceSource({ notationTotals: [13], d100Results: [37] }));
      const d2 = pack.adjudicate(initA, cmd, new FixedDiceSource({ notationTotals: [13], d100Results: [37] }));
      const detAdjudicate = JSON.stringify(d1) === JSON.stringify(d2);
      checks.push({
        name: 'deterministic_adjudicate',
        passed: detAdjudicate,
        detail: detAdjudicate ? `${sampleAction} 使用相同 FixedDiceSource 输出完全一致` : '相同输入产生不一致裁决'
      });

      const snapshotBefore = JSON.stringify(initA);
      let s1 = initA;
      let s2 = structuredClone(initA);
      for (const ev of d1) {
        s1 = pack.reduce(s1, ev);
      }
      for (const ev of d2) {
        s2 = pack.reduce(s2, ev);
      }
      const pureReduce = JSON.stringify(initA) === snapshotBefore && JSON.stringify(s1) === JSON.stringify(s2);
      checks.push({
        name: 'pure_deterministic_reduce',
        passed: pureReduce,
        detail: pureReduce ? 'reduce 未修改输入状态且重放结果一致' : 'reduce 修改了输入状态或重放结果漂移'
      });
    } catch (err) {
      checks.push({ name: 'deterministic_adjudicate', passed: false, detail: String(err) });
    }
  }

  // 4. GM-only command isolation
  if (initA) {
    let gmGuardOk = true;
    const failedActions: string[] = [];
    for (const sample of GM_ONLY_SAMPLE_COMMANDS) {
      if (!pack.manifest.supportedActions.includes(sample.actionType)) continue;
      const res = pack.validate(
        initA,
        {
          commandId: `cmd_gm_${sample.actionType}`,
          campaignId: 'camp_contract',
          branchId: 'br_contract',
          expectedRevisionId: 'rev_0',
          seatId: playerSeat.id,
          actionType: sample.actionType,
          payload: sample.payload
        },
        playerSeat
      );
      if (res.ok) {
        gmGuardOk = false;
        failedActions.push(sample.actionType);
      }
    }
    checks.push({
      name: 'gm_privilege_enforcement',
      passed: gmGuardOk,
      detail: gmGuardOk ? '玩家席位调用 GM 专属动作均被拒绝' : `未拦截玩家越权动作: ${failedActions.join(', ')}`
    });
  }

  // 5. Graceful rejection of unknown actions
  if (initA) {
    let unknownOk = false;
    try {
      const res = pack.validate(
        initA,
        {
          commandId: 'cmd_unknown',
          campaignId: 'camp_contract',
          branchId: 'br_contract',
          expectedRevisionId: 'rev_0',
          seatId: playerSeat.id,
          actionType: 'UNSUPPORTED_BOGUS_ACTION' as ActionType,
          payload: {}
        },
        playerSeat
      );
      unknownOk = res.ok === false;
    } catch {
      unknownOk = false;
    }
    checks.push({
      name: 'graceful_unknown_action_rejection',
      passed: unknownOk,
      detail: unknownOk ? '未知动作返回 { ok: false } 且未抛出未捕获异常' : '未知动作未被优雅拒绝'
    });
  }

  return {
    packId,
    valid: checks.every((c) => c.passed),
    checks
  };
}
