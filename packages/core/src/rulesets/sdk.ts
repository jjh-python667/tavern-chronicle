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

type CommandSample = Pick<Command, 'actionType' | 'payload'>;

const GM_ONLY_SAMPLE_COMMANDS: CommandSample[] = [
  { actionType: 'REVEAL_CLUE', payload: { clueId: 'c1', title: 't', summary: 's' } },
  { actionType: 'CHANGE_SCENE', payload: { location: 'X', time: 'T', tension: 'Z' } },
  { actionType: 'GM_SECRET_NOTE', payload: { title: 't', content: 's' } },
  { actionType: 'GM_PUBLISH_NARRATION', payload: { text: '旁白' } },
  { actionType: 'REQUEST_CHECK', payload: { targetSeatId: 'seat_contract_player', skillName: '侦查' } },
  { actionType: 'SHARE_HANDOUT', payload: { handoutId: 'h1', title: '物证' } },
  { actionType: 'SET_INITIATIVE', payload: { entries: [] } },
  { actionType: 'UPDATE_SUMMARY', payload: { summary: '纪要' } },
  {
    actionType: 'SET_TACTICAL_MAP',
    payload: {
      assetId: null,
      width: 640,
      height: 480,
      grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0 }
    }
  },
  {
    actionType: 'TOGGLE_MAP_DOOR',
    payload: { id: 'door_1', locked: true }
  },
  { actionType: 'ADVANCE_CLOCK', payload: { clockId: 'clk1', delta: 1, title: 'C', max: 6 } },
  { actionType: 'UPDATE_NPC_ATTITUDE', payload: { npcId: 'n1', name: 'NPC', attitude: 'wary' } },
  { actionType: 'DRAW_DESTINY', payload: {} },
  { actionType: 'REVEAL_DESTINY_EVENT', payload: {} },
  { actionType: 'NUDGE_OMEN', payload: { delta: 1 } },
  { actionType: 'UPDATE_DIRECTOR_CONFIG', payload: { enabled: false, deductionDifficulty: 'abyss_hardcore' } },
  { actionType: 'ASSIGN_LOOP_SLICE', payload: { seatId: 'seat_contract_player', sliceId: 'loop_N' } },
  { actionType: 'SET_NARRATIVE_FILTER', payload: { stage: 'glitching' } },
  { actionType: 'EMIT_TRUTH_BREACH', payload: { title: '物理校验', message: '时间线异常' } },
  { actionType: 'MUTATE_CLUE_VERSION', payload: { clueId: 'c1', version: 'beta' } },
  { actionType: 'TOGGLE_SENSOR_ZONE', payload: { locationId: 'loc1', offline: true } }
];

const PLAYER_SAMPLES: CommandSample[] = [
  { actionType: 'SPEAK', payload: { actorId: 'actor_contract', actorName: '测试玩家', text: '契约测试行动' } },
  { actionType: 'ROLL_DICE', payload: { notation: '1d20+2', label: '契约投骰', secret: false } }
];

function runPureProbe<T>(inputs: unknown[], run: () => T): T {
  const before = JSON.stringify(inputs);
  const random = Math.random;
  const now = Date.now;
  Math.random = () => { throw new Error('规则包必须通过 DiceSource 掷骰，不能调用 Math.random()'); };
  Date.now = () => { throw new Error('规则包不能调用 Date.now()'); };
  try {
    const result = run();
    if (JSON.stringify(inputs) !== before) throw new Error('规则包修改了输入参数');
    return result;
  } finally {
    Math.random = random;
    Date.now = now;
  }
}

/**
 * Runs representative contract probes for a built-in or third-party ruleset.
 * Each invocation receives independent inputs and checks for mutations before
 * the next invocation, including intermediate states in a multi-event replay.
 */
export function verifyRulesetContract(pack: RulesetPack): RulesetContractReport {
  const checks: RulesetContractCheck[] = [];
  const packId = pack.manifest?.packId ?? '<missing>';

  const check = (name: string, run: () => void) => {
    try {
      run();
      checks.push({ name, passed: true });
    } catch (err) {
      checks.push({ name, passed: false, detail: err instanceof Error ? err.message : String(err) });
    }
  };

  check('manifest_integrity', () => {
    if (!pack.manifest?.packId?.trim() || !pack.manifest.version?.trim() || !pack.manifest.name?.trim() ||
        !Array.isArray(pack.manifest.supportedActions) || !pack.manifest.supportedActions.length) {
      throw new Error('manifest 字段缺失或 supportedActions 为空');
    }
  });

  let initialState: WorldState | undefined;
  check('deterministic_initial_state', () => {
    const first = structuredClone(runPureProbe([], () => pack.createInitialState()));
    const second = runPureProbe([], () => pack.createInitialState());
    if (first?.rulesetPackId !== packId || JSON.stringify(first) !== JSON.stringify(second)) {
      throw new Error('两次 createInitialState 输出不一致或 rulesetPackId 不匹配');
    }
    initialState = first;
  });

  if (!initialState || !checks[0].passed) return { packId, valid: false, checks };
  const state = initialState;

  const playerSeat: Seat = {
    id: 'seat_contract_player',
    campaignId: 'camp_contract',
    name: '测试玩家',
    role: 'player',
    controllerType: 'human',
    actorId: 'actor_contract'
  };
  const command = (sample: CommandSample): Command => ({
    commandId: `cmd_${sample.actionType}`,
    campaignId: playerSeat.campaignId,
    branchId: 'br_contract',
    expectedRevisionId: 'rev_0',
    seatId: playerSeat.id,
    ...structuredClone(sample)
  });

  const adjudicationSamples = PLAYER_SAMPLES.filter((sample) => pack.manifest.supportedActions.includes(sample.actionType));
  if (!adjudicationSamples.length) {
    const actionType = pack.manifest.supportedActions[0];
    adjudicationSamples.push(GM_ONLY_SAMPLE_COMMANDS.find((sample) => sample.actionType === actionType) ?? { actionType, payload: {} });
  }
  const eventSequences: ReturnType<RulesetPack['adjudicate']>[] = [];
  check('deterministic_adjudicate', () => {
    const adjudicate = (sample: CommandSample) => {
      const input = structuredClone(state);
      const cmd = command(sample);
      const rng = new FixedDiceSource({ notationTotals: [13], d100Results: [37] });
      return runPureProbe([input, cmd], () => pack.adjudicate(input, cmd, rng));
    };
    for (const sample of adjudicationSamples) {
      const first = structuredClone(adjudicate(sample));
      const second = adjudicate(sample);
      if (JSON.stringify(first) !== JSON.stringify(second)) {
        throw new Error(`${sample.actionType} 相同输入产生不一致裁决`);
      }
      eventSequences.push(first);
    }
  });

  check('pure_deterministic_reduce', () => {
    const replay = (events: ReturnType<RulesetPack['adjudicate']>) =>
      structuredClone(events).reduce((input, event) => runPureProbe([input, event], () => pack.reduce(input, event)), structuredClone(state));
    for (const events of eventSequences) {
      const first = structuredClone(replay(events));
      if (JSON.stringify(first) !== JSON.stringify(replay(events))) throw new Error('同一事件序列的重放结果不一致');
    }
  });

  const validateAsPlayer = (sample: CommandSample) => {
    const input = structuredClone(state);
    const cmd = command(sample);
    const seat = structuredClone(playerSeat);
    return runPureProbe([input, cmd, seat], () => pack.validate(input, cmd, seat));
  };
  check('gm_privilege_enforcement', () => {
    for (const sample of GM_ONLY_SAMPLE_COMMANDS) {
      if (validateAsPlayer(sample).ok !== false) throw new Error(`玩家席位可以执行 GM 专属动作: ${sample.actionType}`);
    }
  });
  check('graceful_unknown_action_rejection', () => {
    if (validateAsPlayer({ actionType: 'UNSUPPORTED_BOGUS_ACTION' as ActionType, payload: {} }).ok !== false) {
      throw new Error('未知动作未返回 { ok: false }');
    }
  });

  return { packId, valid: checks.every((c) => c.passed), checks };
}
