import { randomUUID } from 'node:crypto';
import type { DiceSource } from '../dice.js';
import type { InvestigatorState } from '../types.js';

export const COC7E_BOUTS_OF_MADNESS: string[] = [
  '失忆（近期事件记忆出现空白）',
  '假性残疾（心因性失明、失聪或肢体麻木）',
  '暴力倾向（无差别攻击周围物体或人）',
  '偏执狂（认定同伴已被替换或正图谋害己）',
  '逃避恐慌（盲目逃离当前危险区域）',
  '昏厥（短时间丧失意识）',
  '歇斯底里（失控大笑、哭泣或尖叫）',
  '极端恐惧症（对当前线索特征物产生剧烈厌恶与颤抖）',
  '躁狂与强迫仪式（不断重复某种计数、检查门锁或清洗动作）',
  '幻觉与耳语妄想（听见非人低语或看见不存在的阴影轮廓）'
];

export function generateCoc7eInvestigator(
  name: string,
  occupation: string,
  rng: DiceSource,
  id?: string
): InvestigatorState {
  const str = rng.roll('3d6').total * 5;
  const con = rng.roll('3d6').total * 5;
  const dex = rng.roll('3d6').total * 5;
  const app = rng.roll('3d6').total * 5;
  const pow = rng.roll('3d6').total * 5;
  const luck = Math.min(99, rng.roll('3d6').total * 5);
  const siz = Math.min(99, (rng.roll('2d6').total + 6) * 5);
  const intStat = Math.min(99, (rng.roll('2d6').total + 6) * 5);
  const edu = Math.min(99, (rng.roll('2d6').total + 6) * 5);

  const maxHp = Math.max(6, Math.floor((con + siz) / 10));
  const maxSan = Math.max(20, Math.min(99, pow));
  const maxMp = Math.max(4, Math.floor(pow / 5));

  const baseSkills: Record<string, number> = {
    侦查: 55,
    聆听: 50,
    图书馆使用: 55,
    心理学: 50,
    潜行: Math.min(75, Math.max(30, Math.floor(dex * 0.8))),
    闪避: Math.min(75, Math.max(25, Math.floor(dex / 2) + 15)),
    话术: 45,
    格斗: 45,
    急救: 45,
    神秘学: 30
  };

  if (/记者|摄影|侦探|警/.test(occupation)) {
    baseSkills['侦查'] = 70;
    baseSkills['心理学'] = 65;
    baseSkills['追踪'] = 50;
  } else if (/学者|教授|物理|学生|研/.test(occupation)) {
    baseSkills['图书馆使用'] = 75;
    baseSkills['历史'] = 60;
    baseSkills['神秘学'] = 45;
  } else if (/医|护|法医/.test(occupation)) {
    baseSkills['急救'] = 75;
    baseSkills['医学'] = 70;
  } else if (/武|散打|保镖|退伍/.test(occupation)) {
    baseSkills['格斗'] = 70;
    baseSkills['闪避'] = 65;
    baseSkills['威吓'] = 60;
  }

  return {
    id: id || `inv_${randomUUID().slice(0, 8)}`,
    name: name.trim() || '新调查员',
    occupation: occupation.trim() || '自由调查员',
    hp: maxHp,
    maxHp,
    san: maxSan,
    maxSan,
    mp: maxMp,
    maxMp,
    luck,
    attributes: {
      力量: str,
      体质: con,
      体型: siz,
      敏捷: dex,
      外貌: app,
      智力: intStat,
      意志: pow,
      教育: edu
    },
    skills: baseSkills,
    inventory: ['随身笔记本', '强光手电'],
    conditions: [],
    notes: ''
  };
}

function roll4d6DropLowest(rng: DiceSource): number {
  const dice = [rng.roll('1d6').total, rng.roll('1d6').total, rng.roll('1d6').total, rng.roll('1d6').total];
  dice.sort((a, b) => a - b);
  return Math.max(6, Math.min(18, dice[1] + dice[2] + dice[3]));
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function generateDnd5eHero(
  name: string,
  occupation: string,
  rng: DiceSource,
  id?: string
): InvestigatorState {
  const str = roll4d6DropLowest(rng);
  const dex = roll4d6DropLowest(rng);
  const con = roll4d6DropLowest(rng);
  const intStat = roll4d6DropLowest(rng);
  const wis = roll4d6DropLowest(rng);
  const cha = roll4d6DropLowest(rng);

  const prof = 2;
  const conMod = abilityModifier(con);
  const dexMod = abilityModifier(dex);
  const maxHp = Math.max(8, 10 + conMod);
  const ac = Math.max(10, 12 + dexMod);

  const skills: Record<string, number> = {
    察觉: abilityModifier(wis) + prof,
    调查: abilityModifier(intStat) + prof,
    隐匿: dexMod + prof,
    运动: abilityModifier(str) + prof,
    奥秘: abilityModifier(intStat) + prof,
    游说: abilityModifier(cha) + prof,
    洞悉: abilityModifier(wis),
    医药: abilityModifier(wis),
    敏捷豁免: dexMod + prof,
    魅力欺瞒: abilityModifier(cha),
    近战攻击: Math.max(abilityModifier(str), dexMod) + prof
  };

  return {
    id: id || `hero_${randomUUID().slice(0, 8)}`,
    name: name.trim() || '冒险者',
    occupation: occupation.trim() || '人类战士 (Lv.1)',
    hp: maxHp,
    maxHp,
    san: 0,
    maxSan: 0,
    mp: 0,
    maxMp: 0,
    luck: 10,
    ac,
    level: 1,
    tempHp: 0,
    hitDice: { current: 1, max: 1, die: /法|术|牧/.test(occupation) ? '1d8' : '1d10' },
    deathSaves: { successes: 0, failures: 0 },
    savingThrowProficiencies: /法|术|牧/.test(occupation) ? ['智力', '感知'] : ['力量', '体质'],
    spellSlots: /法|术|牧|圣武|吟游|德鲁伊|游侠/.test(occupation)
      ? { '1': { current: 2, max: 2 } }
      : { '1': { current: 2, max: 2 } },
    attributes: {
      力量: str,
      敏捷: dex,
      体质: con,
      智力: intStat,
      感知: wis,
      魅力: cha
    },
    skills,
    inventory: ['探索者背包', '火把 x3', '治疗药水 (2d4+2)'],
    conditions: [],
    notes: ''
  };
}
