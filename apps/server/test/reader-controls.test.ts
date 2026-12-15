import { expect, it } from 'vitest';
import { suggestions, includesEvent } from '../../web/src/utils/reading';

it('limits suggestions to unfinished commands in the active ruleset', () => {
  expect(suggestions('/ca', true)[0][0]).toBe('/cast');
  expect(suggestions('/ca', false)).toEqual([]);
  expect(suggestions('/sc', false)[0][0]).toBe('/sc');
  expect(suggestions('/sc', true)).toEqual([]);
  expect(suggestions('/rc 侦查', false)).toEqual([]);
  expect(suggestions('去找 /', false)).toEqual([]);
});

it('separates checks, narration and revealed evidence', () => {
  expect(includesEvent('DND_ATTACK_RESOLVED', '仅检定与战斗')).toBe(true);
  expect(includesEvent('SAN_CHECK_RESOLVED', '仅检定与战斗')).toBe(true);
  expect(includesEvent('CLUE_REVEALED', '仅剧情')).toBe(false);
  expect(includesEvent('DEDUCTION_SOLVED', '仅线索与推理')).toBe(true);
  expect(includesEvent('GM_SECRET_RECORDED', '仅线索与推理')).toBe(false);
});
