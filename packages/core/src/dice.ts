import { randomInt } from 'node:crypto';
import { DiceRoll, NumberGenerator } from '@dice-roller/rpg-dice-roller';
import type { D100RollRecord, DiceRollRecord } from './types.js';

export interface DiceSource {
  roll(notation: string): DiceRollRecord;
  rollD100WithModifiers(bonusDice?: number, penaltyDice?: number): D100RollRecord;
}

export function assertValidDiceNotation(notation: string): void {
  const clean = notation.trim();
  if (!clean) throw new Error('骰子表达式不能为空');
  if (/^\d+$/.test(clean)) {
    const val = Number(clean);
    if (!Number.isSafeInteger(val)) throw new Error(`无效整数骰值: ${notation}`);
    return;
  }
  // A supplied result skips the constructor's live roll. Check the expression
  // with fixed faces, including constant expressions such as division by zero.
  const engine = NumberGenerator.generator.engine;
  try {
    const probe = new DiceRoll({ notation: clean, rolls: [1] });
    if (!Number.isFinite(probe.minTotal)) {
      throw new Error(`骰子表达式产生非有限数值: ${notation}`);
    }
  } finally {
    NumberGenerator.generator.engine = engine;
  }
}

export class LiveDiceSource implements DiceSource {
  roll(notation: string): DiceRollRecord {
    const clean = notation.trim();
    if (/^\d+$/.test(clean)) {
      const val = parseInt(clean, 10);
      return { notation: clean, rolls: [val], total: val, detail: clean };
    }
    const rolled = new DiceRoll(clean);
    if (!Number.isFinite(rolled.total)) {
      throw new Error(`骰子表达式产生无效数值: ${notation}`);
    }
    const faces: number[] = [];
    for (const group of rolled.rolls) {
      if (group && typeof group === 'object' && 'rolls' in group && Array.isArray((group as { rolls: unknown[] }).rolls)) {
        for (const r of (group as { rolls: Array<{ value?: number }> }).rolls) {
          if (typeof r?.value === 'number' && Number.isFinite(r.value)) faces.push(r.value);
        }
      }
    }
    return {
      notation: clean,
      rolls: faces.length > 0 ? faces : [rolled.total],
      total: rolled.total,
      detail: rolled.output
    };
  }

  rollD100WithModifiers(bonusDice = 0, penaltyDice = 0): D100RollRecord {
    const net = bonusDice - penaltyDice;
    const extraTens = Math.abs(net);
    const tensCount = 1 + extraTens;
    const unitsDie = randomInt(0, 10);
    const tensDice: number[] = [];
    for (let i = 0; i < tensCount; i++) {
      tensDice.push(randomInt(0, 10));
    }

    const scoreForTens = (t: number) => (t === 0 && unitsDie === 0 ? 100 : t * 10 + unitsDie);
    let chosenTens = tensDice[0];
    if (net > 0) {
      chosenTens = tensDice.reduce((best, cur) => (scoreForTens(cur) < scoreForTens(best) ? cur : best), tensDice[0]);
    } else if (net < 0) {
      chosenTens = tensDice.reduce((worst, cur) => (scoreForTens(cur) > scoreForTens(worst) ? cur : worst), tensDice[0]);
    }

    return {
      total: scoreForTens(chosenTens),
      unitsDie,
      tensDice,
      chosenTens,
      bonusDice: net > 0 ? net : 0,
      penaltyDice: net < 0 ? -net : 0
    };
  }
}

export class FixedDiceSource implements DiceSource {
  private readonly notations: number[];
  private readonly d100Queue: D100RollRecord[];
  private notationIdx = 0;
  private d100Idx = 0;

  constructor(options: { notationTotals?: number[]; d100Results?: Array<number | D100RollRecord> } = {}) {
    this.notations = options.notationTotals ?? [3];
    this.d100Queue = (options.d100Results ?? [42]).map((entry) => {
      if (typeof entry === 'number') {
        const clamped = Math.max(1, Math.min(100, entry));
        const units = clamped === 100 ? 0 : clamped % 10;
        const tens = clamped === 100 ? 0 : Math.floor(clamped / 10);
        return {
          total: clamped,
          unitsDie: units,
          tensDice: [tens],
          chosenTens: tens,
          bonusDice: 0,
          penaltyDice: 0
        };
      }
      return entry;
    });
  }

  roll(notation: string): DiceRollRecord {
    const clean = notation.trim();
    if (/^\d+$/.test(clean)) {
      const val = parseInt(clean, 10);
      return { notation: clean, rolls: [val], total: val, detail: clean };
    }
    const val = this.notations[this.notationIdx % this.notations.length];
    this.notationIdx++;
    return { notation: clean, rolls: [val], total: val, detail: `${clean}: [${val}] = ${val}` };
  }

  rollD100WithModifiers(bonusDice = 0, penaltyDice = 0): D100RollRecord {
    const rec = this.d100Queue[this.d100Idx % this.d100Queue.length];
    this.d100Idx++;
    return {
      ...rec,
      bonusDice: bonusDice > penaltyDice ? bonusDice - penaltyDice : rec.bonusDice,
      penaltyDice: penaltyDice > bonusDice ? penaltyDice - bonusDice : rec.penaltyDice
    };
  }
}
