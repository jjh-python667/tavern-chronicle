const shared = [
  ['/rc', '技能检定'], ['/atk', '发动攻击'], ['/r', '自由掷骰'], ['/fact', '确立事实']
];
const coc = [['/sc', '理智检定 · 1/1d6'], ['/heal', '急救治疗'], ['/grow', '技能成长']];
const dnd = [['/save', '豁免检定'], ['/cast', '施放法术'], ['/rest', '短休 / 长休']];

export function suggestions(input: string, isDnd: boolean) {
  if (!/^\/[a-z]*$/i.test(input)) return [];
  return shared.concat(isDnd ? dnd : coc).filter(([cmd]) => cmd.startsWith(input.toLowerCase()));
}

export const filters = ['全部', '仅剧情', '仅检定与战斗', '仅线索与推理'] as const;
export type Filter = typeof filters[number];

export function includesEvent(type: string, filter: Filter) {
  switch (filter) {
    case '仅剧情': return /^(DIALOGUE_|GM_NARRATION_|SCENE_|SUMMARY_|FACT_)/.test(type);
    case '仅检定与战斗': return /CHECK|COMBAT|ATTACK|SAVING_THROW|SPELL_|DEATH_SAVE|DICE_|INITIATIVE|HEALING|LUCK_|CONDITION_/.test(type);
    case '仅线索与推理': return /^(CLUE_|DEDUCTION_|HANDOUT_)/.test(type);
    default: return true;
  }
}
