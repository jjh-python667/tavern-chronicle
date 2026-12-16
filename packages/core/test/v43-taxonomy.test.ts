import { expect, it } from 'vitest';
import { resolveScenarioTaxonomy } from '../src/modules/taxonomy.js';

it.each([{}, {id:'constructor'}, {id:'__proto__'}, {id:null,title:5}])('provides a radar for partial imports %j', input => {
  const profile = resolveScenarioTaxonomy(input as Parameters<typeof resolveScenarioTaxonomy>[0]);
  expect(Object.values(profile.adjustedRadar)).toHaveLength(6);
  expect(Object.values(profile.adjustedRadar).every(Number.isFinite)).toBe(true);
});
