import type { CampaignStateResponse, GameEvent, InvestigatorState } from '../types/api';

export interface BeginnerActionOption {
  id: string;
  label: string;
  actionText: string;
  iconKind: 'search' | 'talk' | 'listen' | 'discuss' | 'specialty' | 'heal' | 'lamp' | 'combat' | 'deduce' | 'travel';
  shortPitch: string;
  skillBadge?: string;
  oddsPercent?: number | null;
  oddsLabel: string;
  risk: 'safe' | 'check' | 'risky';
  riskLabel: string;
  howItWorks: string;
  consequence: string;
  /** Optional structured direct command (e.g. one-click USE_ITEM) executed when clicked. */
  directCommand?: {
    actionType: string;
    seatRole?: 'player' | 'gm';
    payload: Record<string, unknown>;
  };
  /** Optional UI shortcut (e.g. open the left Clue & Deduction board). */
  uiAction?: 'open_clues';
  /** Optional tiny highlight badge like '一键用道具' or '最吃这套'. */
  highlightTag?: string;
}

export interface RoleplayStarterChip {
  id: string;
  label: string;
  draft: string;
}

export interface BeginnerArchetype {
  id: string;
  label: string;
  occupation: string;
  tag: string;
  howItPlays: string;
  consequenceHint: string;
}

export const COC_BEGINNER_ARCHETYPES: BeginnerArchetype[] = [
  {
    id: 'coc_detective',
    label: '眼尖侦探',
    occupation: '私家侦探',
    tag: '找线索主力',
    howItPlays: '擅长「侦查」「聆听」「心理学」，通过掷 1d100 ≤ 技能值搜出隐藏物证与谎言。',
    consequenceHint: '优势：最不容易漏掉关键线索；注意：正面战斗脆弱，遇险优先撤退或闪避。'
  },
  {
    id: 'coc_medic',
    label: '随队医生',
    occupation: '急诊实习医生',
    tag: '治疗与验尸',
    howItPlays: '擅长「急救」「医学」，随时帮重伤或濒死的队友止血回血，也能检验伤痕毒物。',
    consequenceHint: '优势：大幅降低团灭风险；注意：面对超自然怪异时依然会掉 SAN（理智）。'
  },
  {
    id: 'coc_scholar',
    label: '民俗学者',
    occupation: '古籍研究员',
    tag: '破译真相',
    howItPlays: '擅长「图书馆使用」「神秘学」「考古学」，专门解读异界仪式、古书与日记暗语。',
    consequenceHint: '优势：能解锁高价值真相与弱点；注意：看懂禁忌知识往往会触发 SAN 检定。'
  },
  {
    id: 'coc_guard',
    label: '前线护卫',
    occupation: '前警员 / 保镖',
    tag: '体能与护航',
    howItPlays: '高 HP 与高「格斗」「闪避」「射击」，危急时刻拖住怪物或破门开路。',
    consequenceHint: '优势：能保护脆弱队友；注意：克苏鲁神话生物很致命，硬拼前先看清实力。'
  }
];

export const DND_BEGINNER_ARCHETYPES: BeginnerArchetype[] = [
  {
    id: 'dnd_fighter',
    label: '前排战士',
    occupation: '人类战士 (Lv.1)',
    tag: '高血高甲',
    howItPlays: '高 HP 与高护甲 AC，掷 1d20 + 命中加值攻击敌人，替后排队友挡住火力。',
    consequenceHint: '优势：简单直观、容错率高；注意：缺乏远程范围法术，需注意走位保护队友。'
  },
  {
    id: 'dnd_wizard',
    label: '奥术法师',
    occupation: '精灵法师 (Lv.1)',
    tag: '法术与破谜',
    howItPlays: '戏法可无限用，消耗「法术位」施放强力一环法术，同时擅长「奥秘」「调查」。',
    consequenceHint: '优势：爆发与解谜极强；注意：血量低，法术位耗尽后需「长休」恢复。'
  },
  {
    id: 'dnd_rogue',
    label: '灵巧游荡者',
    occupation: '半身人游荡者 (Lv.1)',
    tag: '探路拆陷阱',
    howItPlays: '擅长「隐匿」「巧手」「察觉」，先手侦察敌情、开锁拆机关并发动偷袭。',
    consequenceHint: '优势：功能全面、机动性高；注意：单挑正面对抗较吃亏，适合配合前排夹击。'
  },
  {
    id: 'dnd_cleric',
    label: '光辉牧师',
    occupation: '矮人牧师 (Lv.1)',
    tag: '治疗与支援',
    howItPlays: '既有中甲自保，也能用法术位治疗倒地队友、驱散亡灵并提供团队增益。',
    consequenceHint: '优势：全队续航核心，防止队友死亡豁免失败；注意：专注法术受伤会触发体质豁免。'
  }
];

export const DIFFICULTY_EXPLAINERS = {
  coc: {
    regular: '常规难度：掷 1d100 ≤ 完整技能值即成功（最常用）。',
    hard: '困难难度：必须 ≤ 技能值的 1/2 才算成功，适合紧急或受干扰的行动。',
    extreme: '极难难度：必须 ≤ 技能值的 1/5 才算成功，只有极高熟练度或好运才能办到。'
  },
  dnd: {
    regular: '常规 DC 12：掷 1d20 + 技能加值 ≥ 12 即成功（中等挑战）。',
    hard: '困难 DC 15：掷 1d20 + 技能加值 ≥ 15 即成功（较有难度的动作）。',
    extreme: '极难 DC 20：掷 1d20 + 技能加值 ≥ 20 即成功（英雄级壮举）。'
  }
} as const;

export const MODIFIER_EXPLAINERS = {
  coc: {
    none: '平骰：正常投 1 次 1d100，无额外修正。',
    b1: '+1 奖励骰：多掷 1 颗十位骰并取更小结果，大幅提高成功率（环境有利或队友协助）。',
    p1: '-1 惩罚骰：多掷 1 颗十位骰并取更大结果，更容易失败（受伤、黑暗或仓促）。'
  },
  dnd: {
    none: '平骰：正常投 1 颗 1d20。',
    b1: '优势：投 2 颗 1d20 取较高值，显著提高命中或检定成功率。',
    p1: '劣势：投 2 颗 1d20 取较低值，失败风险大增。'
  }
} as const;

export const COC_DEFENSE_EXPLAINERS: Record<string, string> = {
  dodge: '闪避机制：双方比成功等级，防守方平局也能闪开；后果：成功可完全免伤，但不会反伤对方。',
  fight_back: '反击机制：双方比成功等级，攻击方平局胜出；后果：防守方若等级更高反而能反伤攻击者！',
  none: '无防御机制：对方无法闪躲（如偷袭或失能）；后果：只要攻击方检定成功就直接造成伤害。'
};

export const MODE_EXPLAINERS = {
  ai_gm: {
    title: 'AI-GM 全自动主持',
    howItWorks: '系统确定性引擎裁决所有骰点与血量，AI 自动扮演主持人描写剧情并推进线索。',
    consequence: '1 人即可随时开团，也支持 2–4 位好友联机共同游玩，无需有人专门准备剧本。'
  },
  human_gm: {
    title: '真人 KP / DM 主持 + AI 副手',
    howItWorks: '房主进入「KP 幕后」掌控秘密、点名检定与地图迷雾，AI 仅在幕后起草旁白草稿。',
    consequence: '不会自动跳过剧情，完全由真人主持人掌控节奏；适合有朋友愿意当主持人的聚会跑团。'
  }
} as const;

function pickSpecialtySkills(inv: InvestigatorState | undefined, isDnd: boolean): Array<{ name: string; value: number }> {
  if (!inv) return [];
  const skip = isDnd ? new Set(['察觉', '调查']) : new Set(['侦查', '聆听']);
  return Object.entries(inv.skills)
    .filter(([k]) => !skip.has(k))
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));
}

function calmAvailable(inv: InvestigatorState, isDnd: boolean) {
  return !isDnd && inv.san > 0 && inv.san <= Math.floor(inv.maxSan * 0.65) &&
    inv.gear?.some(g => g.effect.type === 'restore_san' && g.uses > 0 && !g.exhausted);
}

function computeOdds(
  skillVal: number | undefined,
  isDnd: boolean,
  dc = 12,
  modifier: 'none' | 'bonus' | 'penalty' = 'none'
): { percent: number; label: string } {
  if (skillVal === undefined) {
    return { percent: 55, label: '胜算中等' };
  }
  const base = isDnd
    ? Math.max(5, Math.min(95, ((21 - (dc - skillVal)) / 20) * 100))
    : Math.max(5, Math.min(95, skillVal));
  const p = base / 100;
  const adjusted =
    modifier === 'bonus'
      ? Math.round((1 - (1 - p) * (1 - p)) * 100)
      : modifier === 'penalty'
        ? Math.round(p * p * 100)
        : Math.round(base);
  const pct = Math.max(5, Math.min(95, adjusted));
  const label =
    pct >= 75
      ? `很有把握 ${pct}%`
      : pct >= 55
        ? `胜算不错 ${pct}%`
        : pct >= 40
          ? `五五开 ${pct}%`
          : `险中求胜 ${pct}%`;
  return { percent: pct, label };
}

/**
 * Returns a concise, spoiler-free 1-sentence situational guide for new players.
 */
export function buildBeginnerCompassTip(
  state: CampaignStateResponse,
  selfActorId?: string | null
): { text: string; tone: 'accent' | 'warning' | 'info' | 'success' } | null {
  const { projectedState, timeline } = state;
  const invs = Object.values(projectedState.investigators);
  const aliveEnemies = invs.filter((i) => i.isEnemy && i.hp > 0);
  const selfInv = (selfActorId ? projectedState.investigators[selfActorId] : undefined) ?? invs.find((i) => !i.isEnemy);
  const isDarkNow = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const hasLightGear = Boolean(
    selfInv?.gear?.some((g) => g.effect.type === 'clear_darkness' && g.uses > 0 && !g.exhausted)
  );
  const publicClues = projectedState.discoveredClues.filter(c => !c.visibleSeatId);
  const unsolvedDeductions = (projectedState.deductions ?? []).filter(
    (d) => !(projectedState.solvedDeductionIds ?? []).includes(d.id)
  );
  const lastTurn = timeline[timeline.length - 1];
  const lastFailedCheck = lastTurn?.events.some(
    (e) => e.eventType === 'SKILL_CHECK_RESOLVED' && e.payload.success === false
  );

  if (isDarkNow) {
    return {
      tone: 'warning',
      text: hasLightGear
        ? '现场一片漆黑！点下方卡片一键点灯驱暗，还能额外 +1 团队势头'
        : '现场一片漆黑，视觉搜证易吃罚骰，先寻找光源或听声辨位'
    };
  }
  if (aliveEnemies.length > 0) {
    return {
      tone: 'warning',
      text: `遭遇「${aliveEnemies[0].name}」！可找掩体，或与擅长战斗的同伴配合`
    };
  }
  if (selfInv && selfInv.hp > 0 && selfInv.hp <= Math.ceil(selfInv.maxHp * 0.55)) {
    return {
      tone: 'warning',
      text: '当前血量偏低，建议先点下方止血/回血卡片稳住状态再冒险'
    };
  }
  if (selfInv && calmAvailable(selfInv, state.campaign.rulesetPackId === 'dnd5e-subset')) {
    return { tone: 'warning', text: '理智偏低，可用随身安神道具恢复理智' };
  }
  if (lastFailedCheck) {
    return {
      tone: 'info',
      text: '失败也会推进故事！点「换一批」试试其他技能或道具'
    };
  }
  if (publicClues.length >= 2 && unsolvedDeductions.length > 0) {
    return {
      tone: 'success',
      text: `已收集 ${publicClues.length} 条公开线索！打开左侧「线索推理板」就能拼出隐藏真相`
    };
  }
  if (projectedState.deductions?.length && !unsolvedDeductions.length) {
    return { tone: 'success', text: '全部谜团已解开，可以与同伴核对结论、演绎收尾或回顾战报' };
  }
  if (timeline.length <= 1) {
    return {
      tone: 'accent',
      text: '新手直接点卡片开演（键盘 1–4 更快），点 ✏️ 改台词、点 ？ 看胜率与规则'
    };
  }
  const exploreLocs = state.explorationLocations ?? [];
  const currentLocObj = exploreLocs.find((l) => l.current || l.name === projectedState.scene.location);
  const nextTravelLoc = exploreLocs.find(
    (l) => !l.current && !l.locked && !l.visited && (currentLocObj?.connectedTo?.includes(l.id) ?? false)
  );
  if (nextTravelLoc && publicClues.length > 0) {
    return {
      tone: 'info',
      text: `这里已有收获，不妨点击卡片前往未踏足的「${nextTravelLoc.name}」继续深入`
    };
  }
  return null;
}

/**
 * Clickable natural-Chinese roleplay sentence starters for beginners who want to type their own actions.
 */
export function buildRoleplayStarters(state: CampaignStateResponse): RoleplayStarterChip[] {
  const loc = state.projectedState.scene.location || '这里';
  const isDark = Boolean(state.projectedState.sceneDarkness && !state.projectedState.illuminated);
  const aliveEnemy = Object.values(state.projectedState.investigators).find((i) => i.isEnemy && i.hp > 0);
  const curLoc = state.explorationLocations?.find((l) => l.current || l.name === loc);
  const npc = (curLoc ? state.projectedState.npcTracks?.find((n) => n.locationId === curLoc.id) : undefined)
    ?? state.projectedState.npcTracks?.[0];

  if (aliveEnemy) {
    return [
      { id: 'rp_feint', label: '虚晃试探', draft: `我故意放慢脚步，借掩体观察「${aliveEnemy.name}」的破绽，准备找机会反制：` },
      { id: 'rp_parley', label: '高声喝止', draft: `我举起手大声对「${aliveEnemy.name}」喊道：“住手！先听我说——` },
      { id: 'rp_protect', label: '护住队友', draft: `我一步跨到同伴身前摆好架势，同时留神身后的撤退路线：` },
      { id: 'rp_env', label: '利用环境', draft: `我环顾「${loc}」周围有没有能掀翻、阻挡或制造动静的物件：` }
    ];
  }
  return [
    {
      id: 'rp_inspect',
      label: isDark ? '摸黑细查' : '凑近细看',
      draft: isDark
        ? `我放轻脚步借微光贴近「${loc}」的墙边，伸手摸索可疑凹凸与线索：`
        : `我凑近仔细端详「${loc}」最显眼的细节，留意有没有被翻动过的痕迹：`
    },
    {
      id: 'rp_ask',
      label: npc ? `向${npc.name}发问` : '开口打听',
      draft: npc
        ? `我温和地看向「${npc.name}」，试探着问道：“能告诉我刚才究竟发生了什么吗？关于`
        : `我压低声音向身旁的人打听：“这里平时一直这样吗？我刚才注意到`
    },
    {
      id: 'rp_item',
      label: '巧用物品',
      draft: '我翻开随身背包，拿出合适的小物件尝试派上用场：'
    },
    {
      id: 'rp_team',
      label: '招呼队友',
      draft: '我朝同伴使了个眼色，低声商量道：“我有个主意，要不我们分头——'
    }
  ];
}

/**
 * Builds spoiler-free beginner action cards strictly from already-projected public state (Invariant I-4).
 * variantIndex = 0: situational recommended progress set; variantIndex = 1: creative/tactical alternative set.
 */
export function buildBeginnerActionOptions(
  state: CampaignStateResponse,
  selfActorId?: string | null,
  variantIndex = 0
): BeginnerActionOption[] {
  const isDnd = state.campaign.rulesetPackId === 'dnd5e-subset';
  const { projectedState } = state;
  const location = projectedState.scene.location || '当前场景';
  const invs = Object.values(projectedState.investigators);
  const selfInv = (selfActorId ? projectedState.investigators[selfActorId] : undefined) ?? invs.find((i) => !i.isEnemy) ?? invs[0];
  const aliveEnemy = invs.find((i) => i.isEnemy && i.hp > 0);

  const exploreLocs = state.explorationLocations ?? [];
  const currentLocObj = exploreLocs.find((l) => l.current || l.name === location);
  const visibleNpc =
    (currentLocObj ? projectedState.npcTracks?.find((n) => n.locationId === currentLocObj.id) : undefined) ??
    projectedState.npcTracks?.[0];
  const nextTravelLoc =
    exploreLocs.find((l) => !l.current && !l.locked && !l.visited && (currentLocObj?.connectedTo?.includes(l.id) ?? false)) ??
    exploreLocs.find((l) => !l.current && !l.locked && (currentLocObj?.connectedTo?.includes(l.id) ?? false)) ??
    exploreLocs.find((l) => !l.current && !l.locked);
  const isDarkNow = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const hasBonusDie = Boolean(selfInv?.pendingBonusDie);
  const specialties = pickSpecialtySkills(selfInv, isDnd);
  const bestSkill = specialties[0] ?? null;
  const secondSkill = specialties[1] ?? specialties[0] ?? null;
  const gearList = (selfInv?.gear ?? []).filter((g) => g.uses > 0 && !g.exhausted);
  const lightGear = gearList.find((g) => g.effect.type === 'clear_darkness');
  const healGear = gearList.find((g) => g.effect.type === 'heal_hp');
  const calmGear = gearList.find((g) => g.effect.type === 'restore_san');
  const boostGear = gearList.find((g) => g.effect.type === 'grant_bonus_die' || g.effect.type === 'grant_momentum');
  const publicClues = projectedState.discoveredClues.filter(c => !c.visibleSeatId);
  const latestClue = publicClues.at(-1);
  const unsolvedDeductions = (projectedState.deductions ?? []).filter(
    (d) => !(projectedState.solvedDeductionIds ?? []).includes(d.id)
  );
  const canDeduce = publicClues.length >= 2 && unsolvedDeductions.length > 0;

  // Variant 1: Creative / tactical alternative set when user clicks "换一批"
  if (variantIndex % 2 === 1) {
    const alt: BeginnerActionOption[] = [];
    const listenSkill = isDnd ? '察觉' : '聆听';
    const listenVal = selfInv?.skills[listenSkill];
    const listenOdds = computeOdds(listenVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    alt.push({
      id: 'alt_listen',
      label: isDnd ? '静耳警戒四周动静' : '凝神倾听暗处声响',
      actionText: `我停在「${location}」的角落屏住呼吸，仔细分辨附近有没有隐藏脚步声、机械响动或撤退通道。`,
      iconKind: 'listen',
      shortPitch: '不惊动目标也能摸清暗处风吹草动，顺便记住退路。',
      skillBadge: listenVal !== undefined ? `${listenSkill} ${isDnd && listenVal >= 0 ? `+${listenVal}` : listenVal}` : listenSkill,
      oddsPercent: listenOdds.percent,
      oddsLabel: listenOdds.label,
      risk: 'check',
      riskLabel: '警戒检定',
      howItWorks: isDnd
        ? '会触发 1d20 + 察觉检定（不受昏暗视觉影响），适合提前识破伏兵。'
        : '会触发 1d100 聆听检定（不受昏暗视觉影响），点数 ≤ 聆听值即成功。',
      consequence: '成功：提前锁定隐藏声源或暗门方向；失败：只听到寻常风雨背景声。'
    });

    if (latestClue) {
      const studySkill = isDnd ? '调查' : '图书馆使用';
      const studyVal = selfInv?.skills[studySkill];
      const studyOdds = computeOdds(studyVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
      alt.push({
        id: 'alt_clue_deep',
        label: `细研「${latestClue.title}」`,
        actionText: `我把刚找到的线索「${latestClue.title}」反复比对细节，看看上面有没有藏着年份、暗号或地名提示。`,
        iconKind: 'search',
        shortPitch: '从已知物证里深挖被忽略的暗语与突破口。',
        skillBadge: studyVal !== undefined ? `${studySkill} ${isDnd && studyVal >= 0 ? `+${studyVal}` : studyVal}` : '线索研判',
        oddsPercent: studyOdds.percent,
        oddsLabel: studyOdds.label,
        risk: 'check',
        riskLabel: '深入分析',
        howItWorks: '结合当前已公开线索展开进一步逻辑比对，视情况触发调查/图书馆检定。',
        consequence: '成功：挖出延伸细节或明确下一站目标；失败：暂时看不出更多门道。'
      });
    } else {
      alt.push({
        id: 'alt_observe_env',
        label: '环顾陈设与时间痕迹',
        actionText: `我不急着触碰任何东西，先站在门口细看「${location}」的摆设、灰尘厚度与最近的进出痕迹。`,
        iconKind: 'search',
        shortPitch: '零接触远观现场格局，避免一上来就踩进机关陷阱。',
        skillBadge: '谨慎观察',
        oddsPercent: null,
        oddsLabel: '稳妥探路',
        risk: 'safe',
        riskLabel: '安全观察',
        howItWorks: '先向主持人询问场景全貌与明显异常，通常不触发高危检定。',
        consequence: '稳妥掌握环境全貌，为下一步精准搜查或谈判做好铺垫。'
      });
    }

    if (boostGear && selfInv && !(boostGear.effect.type === 'grant_bonus_die' && selfInv.pendingBonusDie)) {
      const isMomentum = boostGear.effect.type === 'grant_momentum';
      alt.push({
        id: `alt_use_${boostGear.id}`,
        label: `启用「${boostGear.name}」助阵`,
        actionText: `我拿出随身的「${boostGear.name}」，为接下来的关键行动提前做好万全准备。`,
        iconKind: 'specialty',
        shortPitch: isMomentum
          ? '一键消耗 1 次使用次数，立刻为全队 +1 团队势头！'
          : '一键消耗 1 次使用次数，下一次检定自动获得 1 枚奖励骰/优势！',
        skillBadge: `剩余 ${boostGear.uses}/${boostGear.maxUses}`,
        oddsPercent: null,
        oddsLabel: isMomentum ? '势头 +1' : '备好奖励骰',
        risk: 'safe',
        riskLabel: '道具增益',
        highlightTag: '一键用道具',
        howItWorks: `直接结算使用「${boostGear.name}」（剩 ${boostGear.uses} 次），无需自己去右侧背包里翻找。`,
        consequence: isMomentum
          ? '团队势头 +1，关键时刻可消耗势头扭转骰面。'
          : '下一次技能检定自动附带 +1 奖励骰 / 优势，大幅拉高胜算！',
        directCommand: {
          actionType: 'USE_ITEM',
          payload: { actorId: selfInv.id, itemId: boostGear.id, itemName: boostGear.name, targetActorId: selfInv.id }
        }
      });
    } else if (canDeduce) {
      alt.push({
        id: 'alt_open_deduce',
        label: `去推理板拼合 ${publicClues.length} 条公开线索`,
        actionText: '我把目前收集到的线索摊在桌上逐一对照，准备验证背后的联系。',
        iconKind: 'deduce',
        shortPitch: '点选 2–3 条已发现线索即可验证推理，猜错不扣血也不受罚！',
        skillBadge: `待解 ${unsolvedDeductions.length} 谜团`,
        oddsPercent: null,
        oddsLabel: '打开推理板',
        risk: 'safe',
        riskLabel: '零惩罚推理',
        highlightTag: '推荐解谜',
        howItWorks: '直接打开左侧「线索推理板」：点选 2–3 条线索按「验证推理」，拼对立解锁新线索 + 势头 +1！',
        consequence: '拼对：解开隐藏线索与剧情捷径；拼错：只给温和方向提示，完全不会受罚。',
        uiAction: 'open_clues'
      });
    } else {
      alt.push({
        id: 'alt_team_plan',
        label: '和同伴分工互助',
        actionText: '我低声和同伴核对各自擅长的技能，提议一人望风掩护、一人专注探查。',
        iconKind: 'discuss',
        shortPitch: '交换情报、明确分工，不掉血也不掉理智的安心交流。',
        oddsPercent: null,
        oddsLabel: '零风险对话',
        risk: 'safe',
        riskLabel: '安全协作',
        howItWorks: '纯角色对话交流，文字会同步给全桌队友与主持人。',
        consequence: '零损耗统一战术，多人联机时尤其好用。'
      });
    }

    if (secondSkill) {
      const scoreText = isDnd
        ? `${secondSkill.value >= 0 ? `+${secondSkill.value}` : secondSkill.value}`
        : `${secondSkill.value}`;
      const altSpecOdds = computeOdds(secondSkill.value, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
      alt.push({
        id: 'alt_second_specialty',
        label: `换用「${secondSkill.name}」另辟蹊径`,
        actionText: `我换一种思路，试着用自己拿手的「${secondSkill.name}」来应对眼前「${location}」的局面。`,
        iconKind: 'specialty',
        shortPitch: '换一项拿手本领尝试不同角度，往往有意想不到的剧情展开！',
        skillBadge: `${secondSkill.name} ${scoreText}`,
        oddsPercent: altSpecOdds.percent,
        oddsLabel: altSpecOdds.label,
        risk: 'check',
        riskLabel: '创意尝试',
        howItWorks: isDnd
          ? `调用你的次强项「${secondSkill.name} (${scoreText})」进行 1d20 检定。`
          : `调用你的拿手技能「${secondSkill.name} (${scoreText})」进行 1d100 检定。`,
        consequence: '成功：打开常规路线之外的新解法；失败：局势出现小波折，故事照常推进。'
      });
    }
    return alt;
  }

  // Variant 0 (Default): Context-smart recommended progress cards
  const searchSkill = isDnd ? '察觉' : '侦查';
  const searchVal = selfInv?.skills[searchSkill];
  const searchValText =
    searchVal === undefined ? '' : isDnd ? ` (${searchVal >= 0 ? `+${searchVal}` : searchVal})` : ` (${searchVal})`;
  const searchMod: 'none' | 'bonus' | 'penalty' =
    isDarkNow && !hasBonusDie ? 'penalty' : !isDarkNow && hasBonusDie ? 'bonus' : 'none';
  const searchOdds = computeOdds(searchVal, isDnd, 12, searchMod);

  const options: BeginnerActionOption[] = [
    {
      id: 'investigate_scene',
      label: isDnd ? `勘察「${location}」` : `细查「${location}」`,
      actionText: isDnd
        ? `我放慢脚步，仔细勘察「${location}」周围的可疑痕迹、机关、符文与隐藏路径。`
        : `我打起精神，仔细搜查「${location}」里的异常痕迹、物件与可能被忽略的细节。`,
      iconKind: 'search',
      shortPitch: isDarkNow
        ? '当前昏暗会降低搜查命中率，建议先点亮光源再细查！'
        : '找隐藏物证、暗格或机关，是推动剧情最稳的一步。',
      skillBadge: `${searchSkill}${searchValText}${hasBonusDie ? ' · 奖励骰' : ''}`,
      oddsPercent: searchOdds.percent,
      oddsLabel: searchOdds.label,
      risk: isDarkNow ? 'risky' : 'check',
      riskLabel: isDarkNow ? '昏暗受阻' : '需掷骰检定',
      howItWorks: isDnd
        ? `通常会触发「${searchSkill}${searchValText}」1d20 检定：掷出点数 + 技能加值 ≥ 难度 DC 即成功${isDarkNow ? '（黑暗中吃劣势）' : ''}。`
        : `通常会触发「${searchSkill}${searchValText}」1d100 检定：掷出点数 ≤ 技能值即成功（越小越好${isDarkNow ? '；黑暗中吃惩罚骰' : ''}）。`,
      consequence: '成功：发现隐藏线索、捷径或提前避险；失败：暂时一无所获，或浪费时间让局势变紧。'
    }
  ];

  // Slot 2: Active Combat OR Living NPC (with favored-skill boost!) OR Latest Clue OR Listen
  const combatSkill = selfInv && Object.keys(selfInv.skills).find(s => /格斗|斗殴|射击/.test(s));
  if (aliveEnemy && selfInv && (isDnd || combatSkill)) {
    const atkSkill = combatSkill ?? '运动';
    const atkVal = isDnd
      ? selfInv.defaultAttack?.skillOrBonus ?? selfInv.skills['近战攻击'] ?? selfInv.skills['运动'] ?? 3
      : selfInv.skills[atkSkill];
    const targetAc = aliveEnemy.ac ?? 12;
    const atkOdds = computeOdds(atkVal, isDnd, targetAc);
    options.push({
      id: `attack_${aliveEnemy.id}`,
      label: `迎击「${aliveEnemy.name}」`,
      actionText: isDnd
        ? `/atk 武器迎击 +${atkVal} 1d8+2 AC${targetAc} ${aliveEnemy.name}`
        : `我迎着「${aliveEnemy.name}」果断发起攻击，试图抢先压制对方！`,
      directCommand: {
        actionType: isDnd ? 'RESOLVE_DND_ATTACK' : 'RESOLVE_COC_COMBAT',
        payload: {
          actorId: selfInv.id, targetActorId: aliveEnemy.id,
          ...(isDnd
            ? { attackName: selfInv.defaultAttack?.name ?? '武器迎击', attackBonus: atkVal, damageNotation: selfInv.defaultAttack?.damage ?? '1d8+2' }
            : { attackSkill: atkSkill, defenseMode: 'dodge' })
        }
      },
      iconKind: 'combat',
      shortPitch: `敌方当前 HP ${aliveEnemy.hp}/${aliveEnemy.maxHp}，抢先出手压制威胁！`,
      skillBadge: isDnd ? `命中 +${atkVal} 对抗 AC${targetAc}` : `${atkSkill} ${atkVal}`,
      oddsPercent: atkOdds.percent,
      oddsLabel: atkOdds.label,
      risk: 'risky',
      riskLabel: '实战对抗',
      highlightTag: '敌人在场',
      howItWorks: isDnd
        ? `执行武器攻击检定（1d20 + ${atkVal} ≥ AC ${targetAc} 即命中），由服务端真实扣除敌方血量。`
        : `发起战斗对抗（1d100 ≤ ${atkVal}），对手可闪避，胜率仅估算自身检定。获胜后自动掷伤害骰扣减「${aliveEnemy.name}」血量。`,
      consequence: '命中：削减敌人血量甚至当场击倒；失手：敌人可能顺势反击或逼近。'
    });
  } else if (visibleNpc) {
    const favoredMatch = (visibleNpc.favoredSkills ?? []).find((sk) => selfInv?.skills[sk] !== undefined);
    const socialSkill =
      favoredMatch ??
      (isDnd
        ? selfInv?.skills['游说'] !== undefined
          ? '游说'
          : '洞悉'
        : selfInv?.skills['说服'] !== undefined
          ? '说服'
          : selfInv?.skills['话术'] !== undefined
            ? '话术'
            : '心理学');
    const socialVal = selfInv?.skills[socialSkill];
    const socialOdds = computeOdds(socialVal, isDnd, 12, favoredMatch || hasBonusDie ? 'bonus' : 'none');
    options.push({
      id: 'talk_npc',
      label: `找「${visibleNpc.name}」套话`,
      actionText: `我走近「${visibleNpc.name}」，顺着对方的语气用「${socialSkill}」礼貌搭话，打听这里刚刚发生了什么异常。`,
      iconKind: 'talk',
      shortPitch: favoredMatch
        ? `对方最吃「${favoredMatch}」这套！拉近好感可解锁对方隐秘情报。`
        : '主动搭话套出内幕，拉近好感或察觉对方是否在隐瞒。',
      skillBadge: socialVal !== undefined ? `${socialSkill} ${isDnd && socialVal >= 0 ? `+${socialVal}` : socialVal}` : socialSkill,
      oddsPercent: socialOdds.percent,
      oddsLabel: socialOdds.label,
      risk: 'check',
      riskLabel: '社交检定',
      ...(favoredMatch ? { highlightTag: '最吃这套' } : {}),
      howItWorks: favoredMatch
        ? `对方偏好「${favoredMatch}」，检定享额外奖励骰/优势；连续成功可提升态度至「友善/信任」。`
        : isDnd
          ? '若对方有所隐瞒，会触发「游说 / 洞悉」1d20 检定决定对方是否松口。'
          : '若对方紧张或隐瞒，会触发「说服 / 话术 / 心理学」1d100 检定判断是否察觉破绽。',
      consequence: '成功：NPC 态度变好并透露私下暗线；失败：可能引起对方警惕，但随时可换角度缓和。'
    });
  } else if (latestClue) {
    const studySkill = isDnd ? '调查' : '图书馆使用';
    const studyVal = selfInv?.skills[studySkill];
    const studyOdds = computeOdds(studyVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    options.push({
      id: 'follow_clue',
      label: `深挖「${latestClue.title}」`,
      actionText: `我重新审视刚才发现的线索「${latestClue.title}」，尝试顺着它的指向寻找下一步突破口。`,
      iconKind: 'search',
      shortPitch: '顺着刚拿到的线索往深处追查，撬开下一幕真相。',
      skillBadge: studyVal !== undefined ? `${studySkill} ${isDnd && studyVal >= 0 ? `+${studyVal}` : studyVal}` : '线索推理',
      oddsPercent: studyOdds.percent,
      oddsLabel: studyOdds.label,
      risk: 'check',
      riskLabel: '推理推进',
      howItWorks: isDnd
        ? '系统会结合已有线索，视情况要求「调查 / 奥秘」检定以解开谜题。'
        : '系统会结合已有线索，视情况要求「图书馆使用 / 神秘学 / 灵感」检定来拼出真相。',
      consequence: '成功：推进核心剧情或解锁新地点；失败：需要换个角度或找同伴配合尝试。'
    });
  } else {
    const listenSkill = isDnd ? '察觉' : '聆听';
    const listenVal = selfInv?.skills[listenSkill];
    const listenOdds = computeOdds(listenVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    options.push({
      id: 'listen_scout',
      label: isDnd ? '先警戒四周动静' : '停步倾听周围声响',
      actionText: isDnd
        ? '我贴近墙边倾听前方动静，同时确认身后的掩体与撤退路线。'
        : '我停下脚步仔细聆听四周的微弱声响，同时确认门锁与撤退路线是否安全。',
      iconKind: 'listen',
      shortPitch: '摸清暗处有没有脚步声或埋伏，先稳住退路不踩雷。',
      skillBadge: listenVal !== undefined ? `${listenSkill} ${isDnd && listenVal >= 0 ? `+${listenVal}` : listenVal}` : listenSkill,
      oddsPercent: listenOdds.percent,
      oddsLabel: listenOdds.label,
      risk: 'check',
      riskLabel: '警戒检定',
      howItWorks: isDnd
        ? '可能触发「察觉 / 隐匿」1d20 检定，帮助你提前发现伏兵。'
        : '可能触发「聆听」1d100 检定（点数 ≤ 聆听值即成功），帮你提前察觉暗处动静。',
      consequence: '成功：抢占先机避免被突袭；失败：没听出异常，若暗处有危险可能陷入被动。'
    });
  }

  // Slot 3: One-click Lamp Clear Darkness OR Travel to Next Location OR Deduction Board OR Discuss
  if (isDarkNow) {
    if (lightGear && selfInv) {
      options.push({
        id: `use_light_${lightGear.id}`,
        label: `点亮「${lightGear.name}」驱暗`,
        actionText: `我立刻掏出「${lightGear.name}」点亮四周，驱散眼前的黑暗！`,
        iconKind: 'lamp',
        shortPitch: `一键使用随身照明（剩 ${lightGear.uses} 次），立即恢复视野并让全队势头 +1！`,
        skillBadge: `剩余 ${lightGear.uses}/${lightGear.maxUses}`,
        oddsPercent: null,
        oddsLabel: '必成 · 势头+1',
        risk: 'safe',
        riskLabel: '一键照明',
        highlightTag: '一键用道具',
        howItWorks: `直接结算使用角色卡上的「${lightGear.name}」，免去翻背包步骤，立即解除场景昏暗状态。`,
        consequence: '全队视野立刻恢复，视觉类检定不再受罚，并奖励团队势头 +1！',
        directCommand: {
          actionType: 'USE_ITEM',
          payload: { actorId: selfInv.id, itemId: lightGear.id, itemName: lightGear.name, targetActorId: selfInv.id }
        }
      });
    } else {
      options.push({
        id: 'light_darkness',
        label: '摸索照亮黑暗环境',
        actionText: `周围太黑了！我停下来检查随身照明物，试着在「${location}」寻找应急灯源或点亮手电驱散黑暗。`,
        iconKind: 'lamp',
        shortPitch: '黑暗会让视觉类检定受阻，建议优先寻找照明源或请队友开灯。',
        skillBadge: '照明驱暗',
        oddsPercent: null,
        oddsLabel: '优先照明',
        risk: 'safe',
        riskLabel: '环境应对',
        howItWorks: '若队友持有手电、煤油灯或照明晶，点击右侧「使用」可立刻驱散黑暗并提振团队势头。',
        consequence: '驱散昏暗后视觉检定不再吃惩罚骰/劣势，大幅提升后续搜证成功率。'
      });
    }
  } else if (!canDeduce && nextTravelLoc && (state.timeline.length > 1 || Boolean(latestClue))) {
    options.push({
      id: `travel_${nextTravelLoc.id}`,
      label: `前往「${nextTravelLoc.name}」`,
      actionText: `我收拾好随身装备，顺着通道前往「${nextTravelLoc.name}」继续探查。`,
      iconKind: 'travel',
      shortPitch: nextTravelLoc.visited
        ? '回到已探过的地点复查或找人核实新线索。'
        : '前往尚未踏足的新区域，发现更多线索与关键人物！',
      skillBadge: nextTravelLoc.visited ? '返回地点' : '未探区域',
      oddsPercent: null,
      oddsLabel: '切换场景',
      risk: 'safe',
      riskLabel: '安全移动',
      howItWorks: '直接移动至已解锁的相邻地点（也可以随时点击上方「探索图」双击直达）。',
      consequence: '零风险切换到新地点展开下一幕调查；原地点线索与状态完整保留。'
    });
  } else if (canDeduce) {
    options.push({
      id: 'open_deduction_board',
      label: '拼合线索推理真相',
      actionText: '我把目前手上的线索摆在一起对照，试着拼出藏在背后的联系。',
      iconKind: 'deduce',
      shortPitch: `已拿到 ${publicClues.length} 条公开线索！打开左侧「线索推理板」点选即可破案。`,
      skillBadge: `待解 ${unsolvedDeductions.length} 谜团`,
      oddsPercent: null,
      oddsLabel: '打开推理板',
      risk: 'safe',
      riskLabel: '零惩罚解谜',
      highlightTag: '推荐解谜',
      howItWorks: '直接打开左侧「线索推理板」，点选 2–3 条线索按「验证推理」；拼错只给方向提示，绝不受罚。',
      consequence: '推理成立会立刻解锁新线索、团队势头 +1、羁绊 +1！',
      uiAction: 'open_clues'
    });
  } else {
    options.push({
      id: 'team_discuss',
      label: '和同伴商量对策',
      actionText: '我压低声音把刚才观察到的情况分享给身边的同伴，询问大家打算先从哪里入手。',
      iconKind: 'discuss',
      shortPitch: '交换情报、分工合作，不掉血也不掉理智的安心交流。',
      oddsPercent: null,
      oddsLabel: '零风险对话',
      risk: 'safe',
      riskLabel: '安全零风险',
      howItWorks: '纯角色对话交流，一般不会触发掷骰，文字会直接同步给所有联机队友与主持人。',
      consequence: '零血量/理智损耗，适合多人开黑时统一分工，避免贸然单独行动踩雷。'
    });
  }

  // Slot 4: One-click Heal / Calm SAN / Tactical Cover (in combat) / Best Specialty Skill
  if (selfInv && selfInv.hp > 0 && selfInv.hp <= Math.ceil(selfInv.maxHp * 0.6)) {
    if (healGear) {
      options.push({
        id: `use_heal_${healGear.id}`,
        label: `用「${healGear.name}」回血`,
        actionText: `我赶紧拿出「${healGear.name}」处理伤口，把血量稳住！`,
        iconKind: 'heal',
        shortPitch: `一键消耗「${healGear.name}」（剩 ${healGear.uses} 次）立刻回血防倒地！`,
        skillBadge: `剩余 ${healGear.uses}/${healGear.maxUses}`,
        oddsPercent: null,
        oddsLabel: '必成回血',
        risk: 'safe',
        riskLabel: '一键治疗',
        highlightTag: '一键用道具',
        howItWorks: `直接结算使用背包里的「${healGear.name}」，由规则引擎立即掷治疗骰并恢复 HP。`,
        consequence: '立刻拉高血线防止重伤昏迷；道具次数减 1。',
        directCommand: {
          actionType: 'USE_ITEM',
          payload: { actorId: selfInv.id, itemId: healGear.id, itemName: healGear.name, targetActorId: selfInv.id }
        }
      });
    } else {
      options.push(
        isDnd
          ? {
              id: 'quick_rest',
              label: '就地短休恢复体力',
              actionText: '/rest short 1',
              iconKind: 'heal',
              shortPitch: '喘口气包扎伤口，立刻回复生命值避免倒地。',
              skillBadge: '消耗 1 生命骰',
              oddsPercent: null,
              oddsLabel: '稳定回血',
              risk: 'safe',
              riskLabel: '消耗生命骰',
              howItWorks: '执行 `/rest short 1`：消耗 1 枚生命骰并加上体质调整值直接回复 HP。',
              consequence: '立刻抬高血量防倒地；代价是消耗生命骰，且游戏内时间流逝约 1 小时。'
            }
          : {
              id: 'quick_first_aid',
              label: '立刻为自己紧急包扎',
              actionText: '/heal 急救',
              iconKind: 'heal',
              shortPitch: '赶紧止血包扎，把血线拉回来防止重伤昏迷。',
              skillBadge: '急救止血',
              oddsPercent: null,
              oddsLabel: '立即急救',
              risk: 'safe',
              riskLabel: '急救止血',
              howItWorks: '执行 `/heal 急救`：由规则引擎立即结算急救回血（或先稳住濒死伤势）。',
              consequence: '立即回复 1 点 HP 或稳定伤势，防止再次受伤直接昏迷/阵亡。'
            }
      );
    }
  } else if (selfInv && calmGear && calmAvailable(selfInv, isDnd)) {
    options.push({
      id: `use_calm_${calmGear.id}`,
      label: `用「${calmGear.name}」定神`,
      actionText: `我深吸一口气，取出「${calmGear.name}」让自己稳住心神。`,
      iconKind: 'heal',
      shortPitch: `理智偏低！一键使用「${calmGear.name}」（剩 ${calmGear.uses} 次）恢复 SAN。`,
      skillBadge: `剩余 ${calmGear.uses}/${calmGear.maxUses}`,
      oddsPercent: null,
      oddsLabel: '稳住理智',
      risk: 'safe',
      riskLabel: '一键安神',
      highlightTag: '一键用道具',
      howItWorks: `直接结算使用「${calmGear.name}」，立即回复理智值，降低后续疯狂风险。`,
      consequence: '恢复 SAN 并稳住情绪；道具次数减 1。',
      directCommand: {
        actionType: 'USE_ITEM',
        payload: { actorId: selfInv.id, itemId: calmGear.id, itemName: calmGear.name, targetActorId: selfInv.id }
      }
    });
  } else if (aliveEnemy) {
    options.push({
      id: 'tactical_cover',
      label: '找掩体周旋或掩护队友',
      actionText: `我迅速闪到「${location}」的掩体后方稳住身形，留意「${aliveEnemy.name}」的破绽，并提醒队友注意配合。`,
      iconKind: 'discuss',
      shortPitch: '不盲目硬拼，先保血线、卡位置，为队友创造夹击良机。',
      skillBadge: '战术防御',
      oddsPercent: null,
      oddsLabel: '稳健保命',
      risk: 'safe',
      riskLabel: '安全周旋',
      howItWorks: '通过掩体与拉开距离降低正面硬扛风险，同时可以趁机观察敌人弱点或准备道具。',
      consequence: '大幅降低被瞬间重创的概率，让队伍掌握节奏。'
    });
  } else if (bestSkill) {
    const scoreText = isDnd
      ? `${bestSkill.value >= 0 ? `+${bestSkill.value}` : bestSkill.value}`
      : `${bestSkill.value}`;
    const specOdds = computeOdds(bestSkill.value, isDnd, 13, hasBonusDie ? 'bonus' : 'none');
    options.push({
      id: 'use_specialty',
      label: `亮出绝活「${bestSkill.name}」破局`,
      actionText: `我决定发挥最擅长的「${bestSkill.name}」，针对眼前「${location}」最可疑的地方大胆展开专业操作。`,
      iconKind: 'specialty',
      shortPitch: '发挥你的招牌专长大胆尝试，往往能直接打开隐藏突破口！',
      skillBadge: `${bestSkill.name} ${scoreText}`,
      oddsPercent: specOdds.percent,
      oddsLabel: specOdds.label,
      risk: 'risky',
      riskLabel: '高收益有风险',
      howItWorks: isDnd
        ? `优先调用你的高专长「${bestSkill.name} (${scoreText})」进行 1d20 检定。`
        : `优先调用你的招牌技能「${bestSkill.name} (${scoreText})」进行 1d100 检定。`,
      consequence: '成功：往往能直接打开捷径、压制威胁或获得重要信息；失败：可能惊动目标、触发陷阱或损失理智/HP。'
    });
  }

  return options;
}

/**
 * Explains how a committed structured rule event worked and what consequence it had.
 */
export function explainEventForBeginner(ev: GameEvent): string | null {
  const p = ev.payload;
  switch (ev.eventType) {
    case 'SKILL_CHECK_RESOLVED': {
      const ok = Boolean(p.success);
      const isD20 = p.dieType === 'd20';
      const threshold = String(p.requiredThreshold ?? '');
      if (isD20) {
        return `规则解读：掷 1d20 + 技能加值（越高越好），达到 DC ${threshold} 即成功。后果：${
          ok ? '本次行动达成，剧情朝有利方向推进。' : '未达到难度门槛，行动受阻或需要换种思路。'
        }`;
      }
      const tier = String(p.tier ?? '');
      return `规则解读：掷 1d100（越低越好），≤ 目标值 ${threshold} 即成功。后果：${
        ok
          ? '行动成功！系统已勾选该技能，幕间可点击右侧「成长」尝试提升熟练度。'
          : tier === 'fumble'
            ? '大失败！会引发意外麻烦，且不能靠烧幸运或孤注一掷挽回。'
            : '行动受阻；若差得不多可点下方「烧幸运」花幸运直接改判成功，或点「孤注一掷」冒更大代价重投。'
      }`;
    }
    case 'SAN_CHECK_RESOLVED': {
      const curSan = String(p.currentSan ?? '');
      const loss = String(p.sanLoss ?? 0);
      const mad = Boolean(p.temporaryInsanityTriggered)
        ? '单次损失 ≥ 5 触发了临时性疯狂！'
        : Boolean(p.indefiniteInsanityTriggered)
          ? '累计损失达 1/5 触发了不定性疯狂！'
          : 'SAN 越低越容易在恐怖场面中失控。';
      return `规则解读：掷 1d100 ≤ 当前理智(${curSan}) 即可抵抗大部分冲击。后果：已扣除 ${loss} 点 SAN，${mad}`;
    }
    case 'COC_COMBAT_RESOLVED': {
      const won = p.winner === 'attacker';
      const counter = p.winner === 'defender' && p.defenseMode === 'fight_back';
      const outcome = won
        ? `攻击命中造成 ${String(p.damage ?? 0)} 点伤害${p.majorWoundTriggered ? '并造成重伤' : ''}。`
        : counter
          ? `对方成功反击，反造成 ${String(p.damage ?? 0)} 点伤害。`
          : '本次交手未造成伤害。';
      return `规则解读：双方各掷 1d100 比成功等级（大成功 > 极难 > 困难 > 常规）；闪避平局防守胜，反击平局进攻胜。后果：${outcome}`;
    }
    case 'DND_ATTACK_RESOLVED': {
      const hit = Boolean(p.hit);
      return `规则解读：掷 1d20 + 命中加值 ≥ 目标护甲 AC(${String(p.targetAc ?? 12)}) 即命中，骰出 20 暴击翻倍伤害骰。后果：${
        hit
          ? `已造成 ${String(p.damage ?? 0)} 点伤害${p.concentrationCheckDc ? `，目标还须过 DC ${String(p.concentrationCheckDc)} 专注豁免。` : '。'}`
          : '攻击落空或被护甲弹开。'
      }`;
    }
    case 'SAVING_THROW_RESOLVED':
      return `规则解读：面对危险效果时掷 1d20 + 豁免加值 ≥ DC ${String(p.dc ?? 12)} 即可抵抗。后果：${
        p.success ? '豁免成功，免受或减半了伤害/负面状态。' : '豁免失败，将承受对应的伤害或控制效果。'
      }`;
    case 'SPELL_CAST': {
      const lv = Number(p.slotLevel ?? 0);
      return `规则解读：${lv === 0 ? '戏法不消耗法术位，可反复施放。' : `消耗 1 个 ${lv} 环法术位（长休后恢复）。`}后果：${
        p.concentration ? '需要维持「专注」：同时只能维持 1 个专注法术，受伤时必须过体质豁免否则中断。' : '法术效果已立即生效。'
      }`;
    }
    case 'DEATH_SAVE_RESOLVED':
      return '规则解读：0 HP 昏迷时每回合掷 1d20（≥10 成功，<10 失败；20 立即 1 HP 苏醒，1 记 2 次失败）。后果：3 次成功伤势稳定，3 次失败阵亡。';
    case 'HEALING_APPLIED':
      return '规则解读：急救用于止血回 1 HP 或稳住濒死伤员；医学可回复 1d3 HP。后果：生命值与状态已同步更新到全桌角色卡。';
    case 'REST_TAKEN':
      return `规则解读：${
        p.kind === 'long'
          ? '长休会回满全部 HP、法术位并恢复一半生命骰。'
          : '短休会消耗生命骰回复 HP，适合战斗间隙快速休整。'
      }后果：角色卡资源已立即生效。`;
    case 'LUCK_BURNED':
      return `规则解读：永久花费 ${String(p.amount ?? 0)} 点幸运值，将刚才的普通失败改判为成功。后果：当前难题迎刃而解，但以后剩余幸运变低，遇险更难保命。`;
    case 'SKILLS_GROWN':
      return '规则解读：对本场成功过的技能掷 1d100，只有掷出「大于当前技能值」才代表突破瓶颈并成长 1d10。后果：提升已永久写入角色卡。';
    case 'CLUE_REVEALED':
      return '规则解读：已公开的线索会自动归档到左侧「线索板」，所有队友共享可见，并可能解锁新的地点或世界书。';
    case 'CLOCK_ADVANCED':
      return `规则解读：进度时钟记录危机倒计时或阶段任务（当前 ${String(p.current ?? 0)}/${String(p.max ?? 4)}），填满后会触发关键剧情转折。`;
    case 'DESTINY_CARD_DRAWN':
      return `规则解读：命运事件卡会随机触发桌面增益或突发考验（${String(p.effectSummary ?? '已结算到世界状态')}），为跑团增添史诗变数与戏剧张力。`;
    case 'MOMENTUM_SPENT':
      return `规则解读：团队势头会在检定大成功或抽到好运命运卡时积攒（上限 3 点）；消耗 1 点即可在关键检定或战斗中换取 +1 奖励骰 / 优势！`;
    case 'ITEM_USED': {
      const itemName = String(p.itemName ?? '随身道具');
      const cleared = Boolean(p.clearedDarkness);
      return `规则解读：消耗了 1 次「${itemName}」（剩余 ${String(p.usesAfter ?? 0)} 次）。后果：${
        cleared
          ? '成功驱散现场昏暗，视觉类检定不再吃罚骰，且全队获得 +1 团队势头！'
          : p.effect === 'grant_bonus_die'
            ? '已为下一次技能检定备好 1 枚奖励骰 / 优势，下回合掷骰会自动生效！'
            : p.effect === 'grant_momentum'
              ? '全队团队势头 +1，关键检定可随时借势逆转。'
              : '回复效果已由引擎确定性写入角色卡，若治疗队友还会额外增加羁绊！'
      }`;
    }
    case 'DEDUCTION_SOLVED':
      return `规则解读：你成功拼出了线索之间的逻辑真相！后果：团队势头 +${String(p.momentumReward ?? 1)}、羁绊 +${String(p.bondReward ?? 1)}${
        p.unlockClueTitle ? `，并直接解锁关键线索「${String(p.unlockClueTitle)}」！` : '，剧情迎来重大突破！'
      }`;
    case 'DEDUCTION_MISSED':
      return '规则解读：这组线索暂时还没对上号，但推理试错完全不会扣血、掉理智或消耗回合！建议保留最可疑的一条线索，换另一条搭配再试。';
    case 'SCENE_CHANGED':
      return `规则解读：队伍已安全转移至「${String(p.location ?? '新地点')}」。后果：不会丢失之前找到的任何线索，可以在新区域展开新一轮勘查或交涉。`;
    case 'DESTINY_CHOICE_RESOLVED':
      return `规则解读：命运抉择已完成掷骰结算（${p.success ? '应对成功' : '付出些许代价'}）。后果：无论成败都会加深队伍羁绊并推动剧情发展。`;
    case 'NPC_ATTITUDE_UPDATED':
      return `规则解读：你在交涉中的表现影响了「${String(p.name ?? '对方')}」的态度。后果：态度提升至「友善」或「信任」后，对方会在左侧剧情页亮出私藏的隐秘线索！`;
    case 'INITIATIVE_ROLLED':
      return '规则解读：已为全场角色掷出先攻顺序（数值越高越先行动）。后果：按上方先攻条提示轮流行动，防止战斗混乱。';
    default:
      return null;
  }
}
