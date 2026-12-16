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
  /** Optional story-direction category badge (e.g. '细节探查', '人物交涉'). */
  branchTag?: string;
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

export interface RoomHotspotInput {
  id: string;
  title: string;
  icon?: string;
  flavor?: string;
  actionDraft: string;
  checkHint?: string;
  secret?: boolean;
  unlockClueId?: string;
}

function publicEvidence(state: CampaignStateResponse['projectedState'], actorId?: string, seatId?: string) {
  const loop = state.meta?.loopSlice;
  const slice = loop?.enabled
    ? (seatId && loop.seatSlices[seatId]) || (actorId && loop.actorSlices[actorId]) || loop.defaultSliceId
    : undefined;
  return state.discoveredClues.filter(c => !c.visibleSeatId && (!c.loopSliceId || c.loopSliceId === slice));
}

function publicPoints(points: RoomHotspotInput[], clues: ReturnType<typeof publicEvidence>) {
  const seen = new Set<string>();
  return points.filter(p => {
    if (p.secret || seen.has(p.id) || !p.title.trim() || !p.actionDraft.trim()) return false;
    if (p.unlockClueId && !clues.some(c => c.id === p.unlockClueId)) return false;
    seen.add(p.id);
    return true;
  });
}

function pauseToObserve(): BeginnerActionOption {
  return {
    id: 'observe_pause', label: '停一步，留心周围变化', actionText: '我停下手里的动作，静看周围有什么变化。',
    iconKind: 'listen', shortPitch: '留在原处，给对方一点反应时间。', oddsLabel: '静观',
    risk: 'safe', riskLabel: '谨慎', howItWorks: '先观察眼前的反应，再决定下一步。',
    consequence: '等待也会消耗时间。'
  };
}

export interface MicroBranchOption {
  id: string;
  icon: string;
  label: string;
  branchTag: string;
  actionText: string;
}

export const ACTION_STANCE_TABS = ['聚焦探查', '潜行巧解', '交涉博弈', '另辟蹊径'] as const;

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
  selfActorId?: string | null,
  seatId?: string
): { text: string; tone: 'accent' | 'warning' | 'info' | 'success' } | null {
  const { projectedState, timeline } = state;
  const invs = Object.values(projectedState.investigators);
  const aliveEnemies = invs.filter((i) => i.isEnemy && i.hp > 0);
  const selfInv = (selfActorId ? projectedState.investigators[selfActorId] : undefined) ?? invs.find((i) => !i.isEnemy);
  const isDarkNow = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const hasLightGear = Boolean(
    selfInv?.gear?.some((g) => g.effect.type === 'clear_darkness' && g.uses > 0 && !g.exhausted)
  );
  const publicClues = publicEvidence(projectedState, selfInv?.id, seatId);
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
 * Supports 4 rotating stances (4×4 = 16 choices):
 * 0 = 聚焦探查, 1 = 潜行巧解, 2 = 交涉博弈, 3 = 另辟蹊径.
 */
export function buildBeginnerActionOptions(
  state: CampaignStateResponse,
  selfActorId?: string | null,
  variantIndex = 0,
  roomHotspots: RoomHotspotInput[] = [],
  seatId?: string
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
    currentLocObj ? projectedState.npcTracks?.find(n => n.locationId === currentLocObj.id) : undefined;
  const adjacentUnlockedLocs = exploreLocs.filter(
    (l) => !l.current && !l.locked && (currentLocObj?.connectedTo?.includes(l.id) ?? false)
  );
  const nextTravelLoc =
    adjacentUnlockedLocs.find((l) => !l.visited) ??
    adjacentUnlockedLocs[0] ??
    exploreLocs.find((l) => !l.current && !l.locked);
  const altTravelLoc =
    adjacentUnlockedLocs.find((l) => l.id !== nextTravelLoc?.id) ??
    exploreLocs.find((l) => !l.current && !l.locked && l.id !== nextTravelLoc?.id) ??
    nextTravelLoc;
  const isDarkNow = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const hasBonusDie = Boolean(selfInv?.pendingBonusDie);
  const specialties = pickSpecialtySkills(selfInv, isDnd);
  const bestSkill = specialties[0] ?? null;
  const secondSkill = specialties[1] ?? specialties[0] ?? null;
  const thirdSkill = specialties[2] ?? specialties[1] ?? specialties[0] ?? null;
  const gearList = (selfInv?.gear ?? []).filter((g) => g.uses > 0 && !g.exhausted);
  const lightGear = gearList.find((g) => g.effect.type === 'clear_darkness');
  const healGear = gearList.find((g) => g.effect.type === 'heal_hp');
  const calmGear = gearList.find((g) => g.effect.type === 'restore_san');
  const boostGear = gearList.find((g) => g.effect.type === 'grant_bonus_die' || g.effect.type === 'grant_momentum');
  const publicClues = publicEvidence(projectedState, selfInv?.id, seatId);
  const latestClue = publicClues.at(-1);
  const unsolvedDeductions = (projectedState.deductions ?? []).filter(
    (d) => !(projectedState.solvedDeductionIds ?? []).includes(d.id)
  );
  const canDeduce = publicClues.length >= 2 && unsolvedDeductions.length > 0;
  const stance = ((variantIndex % 4) + 4) % 4;
  const searchSkill = isDnd ? '察觉' : '侦查';
  const searchVal = selfInv?.skills[searchSkill];
  const searchValText =
    searchVal === undefined ? '' : isDnd ? ` (${searchVal >= 0 ? `+${searchVal}` : searchVal})` : ` (${searchVal})`;
  const searchMod: 'none' | 'bonus' | 'penalty' =
    isDarkNow && !hasBonusDie ? 'penalty' : !isDarkNow && hasBonusDie ? 'bonus' : 'none';
  const searchOdds = computeOdds(searchVal, isDnd, 12, searchMod);
  roomHotspots = publicPoints(roomHotspots, publicClues);
  const firstHotspot = roomHotspots[0];
  const secondHotspot = roomHotspots[1];
  const thirdHotspot = roomHotspots[2] ?? roomHotspots[1];

  // Stance 1: 潜行巧解 (preserves boostGear card on 1st "换一批" click)
  if (stance === 1) {
    const alt: BeginnerActionOption[] = [];
    const listenSkill = isDnd ? '察觉' : '聆听';
    const listenVal = selfInv?.skills[listenSkill];
    const listenOdds = computeOdds(listenVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    alt.push({
      id: 'alt_listen',
      label: isDnd ? '静耳警戒四周动静' : '贴门倾听暗处声响',
      actionText: `我先停在「${location}」原地屏住呼吸，只贴近听一听四周有没有脚步声、呼吸声或机关响动，暂不贸然推门。`,
      iconKind: 'listen',
      branchTag: '潜行试探',
      shortPitch: '只停在原地辨声摸底，先确定危险再决定下一拍走向。',
      skillBadge: listenVal !== undefined ? `${listenSkill} ${isDnd && listenVal >= 0 ? `+${listenVal}` : listenVal}` : listenSkill,
      oddsPercent: listenOdds.percent,
      oddsLabel: listenOdds.label,
      risk: 'check',
      riskLabel: '警戒检定',
      howItWorks: isDnd
        ? '只触发 1 次 1d20 + 察觉检定（不受昏暗视觉影响），适合先探虚实。'
        : '只触发 1 次 1d100 聆听检定（不受昏暗视觉影响），点数 ≤ 聆听值即成功。',
      consequence: '成功：提前听到隐藏声源或暗门动静；失败：只听到寻常背景声。'
    });

    if (secondHotspot) {
      alt.push({
        id: `alt_spot_${secondHotspot.id}`,
        label: `细看「${secondHotspot.title}」`,
        actionText: secondHotspot.actionDraft,
        iconKind: 'search',
        branchTag: '微观细节',
        shortPitch: secondHotspot.flavor || `专注检视「${location}」这一处细节，不惊动其他区域。`,
        skillBadge: searchVal !== undefined ? `${searchSkill}${searchValText}` : (secondHotspot.checkHint ?? '细节观察'),
        oddsPercent: searchOdds.percent,
        oddsLabel: searchOdds.label,
        risk: isDarkNow ? 'risky' : 'check',
        riskLabel: '聚焦一处',
        howItWorks: `仅聚焦当前场景里的「${secondHotspot.title}」做单拍检查，避免一次性跳过多段剧情。`,
        consequence: '成功：挖掘该物件专属的破绽或线索；失败：暂未看出端倪，可切换其他方向。'
      });
    } else if (latestClue) {
      const studySkill = isDnd ? '调查' : '图书馆使用';
      const studyVal = selfInv?.skills[studySkill];
      const studyOdds = computeOdds(studyVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
      alt.push({
        id: 'alt_clue_deep',
        label: `细研「${latestClue.title}」`,
        actionText: `我把刚找到的线索「${latestClue.title}」单独拿出来比对细节，看看上面有没有年份、暗号或去向提示，先不急着离开这里。`,
        iconKind: 'search',
        branchTag: '物证比对',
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
        label: '环顾陈设与退路',
        actionText: `我先不触碰任何物件，站在「${location}」原地细看摆设、门栓方向和逃生退路。`,
        iconKind: 'search',
        branchTag: '稳妥观察',
        shortPitch: '零接触远观现场格局与门窗，避免一上来就踩进机关。',
        skillBadge: '谨慎观察',
        oddsPercent: null,
        oddsLabel: '稳妥探路',
        risk: 'safe',
        riskLabel: '安全观察',
        howItWorks: '先向主持人询问场景局部异常与门锁状况，不贸然跨步或强行破案。',
        consequence: '稳妥掌握环境布局，为下一拍行动留足余地。'
      });
    }

    if (boostGear && selfInv && !(boostGear.effect.type === 'grant_bonus_die' && selfInv.pendingBonusDie)) {
      const isMomentum = boostGear.effect.type === 'grant_momentum';
      alt.push({
        id: `alt_use_${boostGear.id}`,
        label: `启用「${boostGear.name}」助阵`,
        actionText: `我拿出随身的「${boostGear.name}」，为接下来的关键行动提前做好万全准备。`,
        iconKind: 'specialty',
        branchTag: '道具蓄势',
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
        branchTag: '线索拼图',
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
      const stealthSkill = isDnd ? '隐匿' : '潜行';
      const stealthVal = selfInv?.skills[stealthSkill];
      const stealthOdds = computeOdds(stealthVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
      alt.push({
        id: 'alt_stealth_peek',
        label: isDnd ? '借阴影隐匿前探' : '放轻脚步贴边潜探',
        actionText: `我压低重心紧贴「${location}」阴影边缘慢慢挪动半步，先看清暗角情况而不惊动任何人。`,
        iconKind: 'listen',
        branchTag: '潜行卡位',
        shortPitch: '贴边隐蔽前探一小步，优先抢占先手视野与掩体。',
        skillBadge: stealthVal !== undefined ? `${stealthSkill} ${isDnd && stealthVal >= 0 ? `+${stealthVal}` : stealthVal}` : stealthSkill,
        oddsPercent: stealthOdds.percent,
        oddsLabel: stealthOdds.label,
        risk: 'check',
        riskLabel: '潜行检定',
        howItWorks: `只做一小步隐匿移动与观察，可能触发「${stealthSkill}」检定；绝不直接冲进下一幕。`,
        consequence: '成功：不被察觉地抢先看见目标破绽；失败：衣角或脚步发出轻微声响。'
      });
    }

    if (secondSkill) {
      const scoreText = isDnd
        ? `${secondSkill.value >= 0 ? `+${secondSkill.value}` : secondSkill.value}`
        : `${secondSkill.value}`;
      const altSpecOdds = computeOdds(secondSkill.value, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
      alt.push({
        id: 'alt_second_specialty',
        label: `用「${secondSkill.name}」切入当下`,
        actionText: `我留在「${location}」里，改用自己拿手的「${secondSkill.name}」试探眼前的异常之处。`,
        iconKind: 'specialty',
        branchTag: '专长试探',
        shortPitch: '换一项拿手本领对眼前这一细节单点突破，走向也会跟着改变！',
        skillBadge: `${secondSkill.name} ${scoreText}`,
        oddsPercent: altSpecOdds.percent,
        oddsLabel: altSpecOdds.label,
        risk: 'check',
        riskLabel: '创意尝试',
        howItWorks: isDnd
          ? `调用你的次强项「${secondSkill.name} (${scoreText})」进行单步 1d20 检定。`
          : `调用你的拿手技能「${secondSkill.name} (${scoreText})」进行单步 1d100 检定。`,
        consequence: '成功：打开常规搜索之外的剧情分支；失败：局势生出小波折，继续由你拍板。'
      });
    }
    if (!secondSkill) alt.push(pauseToObserve());
    return alt;
  }

  // Stance 2: 交涉博弈 (roleplay attitude, persuasion, bluff/intimidation, insight)
  if (stance === 2) {
    const psychSkill = isDnd ? '洞悉' : '心理学';
    const psychVal = selfInv?.skills[psychSkill];
    const psychOdds = computeOdds(psychVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    const pressureSkill = isDnd ? '威吓' : (selfInv?.skills['威吓'] !== undefined ? '威吓' : '话术');
    const pressureVal = selfInv?.skills[pressureSkill];
    const pressureOdds = computeOdds(pressureVal, isDnd, 13, hasBonusDie ? 'bonus' : 'none');
    const talkSkill = isDnd ? '游说' : (selfInv?.skills['说服'] !== undefined ? '说服' : '话术');
    const talkVal = selfInv?.skills[talkSkill];
    const talkOdds = computeOdds(talkVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');

    const socialSet: BeginnerActionOption[] = [
      visibleNpc
        ? {
            id: 'social_empathy',
            label: `稳住「${visibleNpc.name}」情绪顺势问话`,
            actionText: `我放柔语气向「${visibleNpc.name}」开口安抚，先不急着动手，问清刚才究竟是哪一步出了差错。`,
            iconKind: 'talk',
            branchTag: '温和套话',
            shortPitch: '用同理心与耐心建立信任，让对方主动开口给出真话与时间点。',
            skillBadge: talkVal !== undefined ? `${talkSkill} ${isDnd && talkVal >= 0 ? `+${talkVal}` : talkVal}` : talkSkill,
            oddsPercent: talkOdds.percent,
            oddsLabel: talkOdds.label,
            risk: 'safe',
            riskLabel: '温和交涉',
            howItWorks: `优先进行温和口风的一句问答，观察「${visibleNpc.name}」的态度变化，不强行跳过当前对话。`,
            consequence: '有助于拉近关系解锁私藏线索；即便无果也可立刻改换态度。'
          }
        : aliveEnemy
          ? {
              id: 'social_parley_enemy',
              label: `隔空喊话稳住「${aliveEnemy.name}」`,
              actionText: `我抬手示意暂缓动手，盯着「${aliveEnemy.name}」高声追问：“站住！是谁指使你到「${location}」来的？”`,
              iconKind: 'talk',
              branchTag: '战前喊话',
              shortPitch: '先用语言试探敌方来路与底线，看能不能套出幕后指使或拖延对方。',
              skillBadge: talkVal !== undefined ? `${talkSkill} ${isDnd && talkVal >= 0 ? `+${talkVal}` : talkVal}` : talkSkill,
              oddsPercent: talkOdds.percent,
              oddsLabel: talkOdds.label,
              risk: 'check',
              riskLabel: '敌前谈判',
              howItWorks: '用一句对话在当前对峙中争取喘息与情报，不直接替你结算开打或擒拿。',
              consequence: '成功：可能动摇对手或套出名字；失败：对方更加戒备。'
            }
          : {
              id: 'social_call_out',
              label: '出声试探「附近可有人在」',
              actionText: `我在「${location}」停步试探性地轻咳一声，低声开口看看附近是否有人回应或暗中张望。`,
              iconKind: 'talk',
              branchTag: '试探回应',
              shortPitch: '用温和试探打破僵局，引出可能藏在暗处的相关人物。',
              skillBadge: talkSkill,
              oddsPercent: null,
              oddsLabel: '角色扮演',
              risk: 'safe',
              riskLabel: '自由台词',
              howItWorks: '发出一条简短的角色试探台词，看现场环境和声音给出怎样的反馈。',
              consequence: '零耗损试探周围反应，适合慢慢铺开人物关系。'
            },
      {
        id: 'social_read_room',
        label: visibleNpc ? `察言观色看穿「${visibleNpc.name}」` : '留神察看言行破绽',
        actionText: visibleNpc
          ? `我不打断「${visibleNpc.name}」，只是不动声色盯着对方的眼神、手势与前后措辞，判断哪半句话在隐瞒什么。`
          : `我回忆并核对眼下「${location}」的细节反常，留神是否有人刻意留下误导或隐瞒了关键一步。`,
        iconKind: 'listen',
        branchTag: '洞察真伪',
        shortPitch: '不盲信第一句话，抓出犹豫、矛盾与真正藏着秘密的那一处。',
        skillBadge: psychVal !== undefined ? `${psychSkill} ${isDnd && psychVal >= 0 ? `+${psychVal}` : psychVal}` : psychSkill,
        oddsPercent: psychOdds.percent,
        oddsLabel: psychOdds.label,
        risk: 'check',
        riskLabel: '心理洞察',
        howItWorks: `触发 1 次「${psychSkill}」观察判断，聚焦眼前这人的微表情或矛盾细节。`,
        consequence: '成功：直接看穿谎言或心虚点；失败：对方掩饰得滴水不漏。'
      },
      {
        id: 'social_bluff_pressure',
        label: aliveEnemy ? `虚张声势吓阻「${aliveEnemy.name}」` : '亮出底牌施压逼问',
        actionText: aliveEnemy
          ? `我故意加重语气朝「${aliveEnemy.name}」冷喝一声，佯装后援已经封住出口，逼对方露出破绽。`
          : `我话锋一转抛出手头已发现的疑点，观察${visibleNpc ? `「${visibleNpc.name}」` : '在场的人'}听到后的第一反应，步步紧逼但不动手。`,
        iconKind: 'specialty',
        branchTag: '施压博弈',
        shortPitch: '走强硬或虚张声势路线，往往能逼出平常问不出来的猛料！',
        skillBadge: pressureVal !== undefined ? `${pressureSkill} ${isDnd && pressureVal >= 0 ? `+${pressureVal}` : pressureVal}` : pressureSkill,
        oddsPercent: pressureOdds.percent,
        oddsLabel: pressureOdds.label,
        risk: 'risky',
        riskLabel: '强硬博弈',
        howItWorks: `尝试以「${pressureSkill}」施压试探，剧情走向会朝更紧张的对峙发展。`,
        consequence: '成功：当场震慑并撬出关键信息；失败：可能引起对方抵触或戒备升级。'
      },
      {
        id: 'social_team_huddle',
        label: '暂停脚步与同伴对表分工',
        actionText: `我先按住动作，低声同身边伙伴简短碰头：“先别一窝蜂上——我们确认下先查左近哪一处，各自留神什么。”`,
        iconKind: 'discuss',
        branchTag: '控速商议',
        shortPitch: '放慢半拍和队友核对线索与职责，稳稳把控剧情走向与节奏。',
        oddsPercent: null,
        oddsLabel: '稳住节奏',
        risk: 'safe',
        riskLabel: '安全协作',
        howItWorks: '纯团队对话互动，不会消耗体力或理智，也绝对不会越权推进剧情。',
        consequence: '把主动权牢牢留在自己手中，适合联机开黑定战术。'
      }
    ];
    return socialSet;
  }

  // Stance 3: 另辟蹊径 (hold still, alternate hotspot, risky stunt, alternate route)
  if (stance === 3) {
    const thirdSkillVal = thirdSkill?.value;
    const thirdScoreText = thirdSkill
      ? isDnd
        ? `${thirdSkill.value >= 0 ? `+${thirdSkill.value}` : thirdSkill.value}`
        : `${thirdSkill.value}`
      : '';
    const thirdOdds = computeOdds(thirdSkillVal, isDnd, 13, hasBonusDie ? 'bonus' : 'none');

    const altRouteSet: BeginnerActionOption[] = [
      {
        id: 'branch_hold_and_watch',
        label: '暂不触碰，先留原地暗中观察',
        actionText: `我留在「${location}」靠门的一侧稳住身形，暂时不动手翻找也不向前迈步，只静看眼前的光影与声音接下来有什么变化。`,
        iconKind: 'listen',
        branchTag: '按兵不动',
        shortPitch: '故意等一拍！看环境或 NPC 会自己露出什么破绽，不急着把剧情推走。',
        skillBadge: '耐心观望',
        oddsPercent: null,
        oddsLabel: '静观其变',
        risk: 'safe',
        riskLabel: '单拍静观',
        howItWorks: '向主持人声明“留在原地等待与观察”，只推进这一瞬的时间变化。',
        consequence: '适合细腻体验沉浸氛围，看看周围会不会主动发生微妙事件。'
      },
      thirdHotspot
        ? {
            id: `branch_spot_${thirdHotspot.id}`,
            label: `转而探查「${thirdHotspot.title}」`,
            actionText: thirdHotspot.actionDraft,
            iconKind: 'search',
            branchTag: '换点细查',
            shortPitch: thirdHotspot.flavor || `改查「${location}」另一侧的细节，避免错过支线伏笔。`,
            skillBadge: searchVal !== undefined ? `${searchSkill}${searchValText}` : (thirdHotspot.checkHint ?? '换点调查'),
            oddsPercent: searchOdds.percent,
            oddsLabel: searchOdds.label,
            risk: isDarkNow ? 'risky' : 'check',
            riskLabel: '局部排查',
            howItWorks: `把本轮镜头完全对准「${thirdHotspot.title}」，一次只做这一件具体动作。`,
            consequence: '往往能带出一条和主路不同的支线发现或物品细节。'
          }
        : {
            id: 'branch_check_exits',
            label: '先逐一检查门窗与退路',
            actionText: `我不急着深入，先逐一试一下「${location}」几扇门窗的锁扣松紧，确认如果真有突发状况往哪里撤。`,
            iconKind: 'search',
            branchTag: '摸清门窗',
            shortPitch: '先确保退路、锁芯与暗格状态，掌握主动权后再决定走哪条线。',
            skillBadge: '谨慎探路',
            oddsPercent: searchOdds.percent,
            oddsLabel: searchOdds.label,
            risk: 'check',
            riskLabel: '细查退路',
            howItWorks: '围绕当前空间的出入口做一轮稳妥试探，不直接切换场景。',
            consequence: '成功：可能发现暗闩或逃生窗口；失败：至少摸清哪些门打不开。'
          },
      thirdSkill
        ? {
            id: 'branch_bold_stunt',
            label: `出奇招用「${thirdSkill.name}」破局`,
            actionText: `我决定不按常理出牌——立刻在「${location}」动用「${thirdSkill.name}」来试探或制造出乎意料的局面！`,
            iconKind: 'specialty',
            branchTag: '奇招走向',
            shortPitch: '偏离稳妥调查线，走更大胆甚至带点风险的创意破局分支！',
            skillBadge: `${thirdSkill.name} ${thirdScoreText}`,
            oddsPercent: thirdOdds.percent,
            oddsLabel: thirdOdds.label,
            risk: 'risky',
            riskLabel: '高风险分歧',
            howItWorks: `把你的「${thirdSkill.name} (${thirdScoreText})」用在非常规点子上，一次只落地这步尝试。`,
            consequence: '成功：开辟意想不到的新剧情线；失败：可能付出体力/声响代价，拉高张力！'
          }
        : {
            id: 'branch_bait_distraction',
            label: '故意扔个小物件引开注意',
            actionText: `我随手摸起脚边一小片碎屑，朝「${location}」斜角轻轻弹过去，听听会不会引出暗处的回应或脚步。`,
            iconKind: 'specialty',
            branchTag: '投石问路',
            shortPitch: '用零成本的小动静试探前方虚实，往往会改写敌人或 NPC 的第一反应。',
            skillBadge: '投石问路',
            oddsPercent: null,
            oddsLabel: '试探虚实',
            risk: 'risky',
            riskLabel: '制造动静',
            howItWorks: '不亲自涉险，先用声响投石问路，让局势的反应先露出来。',
            consequence: '若暗处有人，极可能暴露站位；也可能惊动对方警戒。'
          },
      altTravelLoc
        ? {
            id: `branch_travel_alt_${altTravelLoc.id}`,
            label: `改道先去「${altTravelLoc.name}」`,
            actionText: `我暂不按默认路线走，而是掉头沿着连通方向先前往「${altTravelLoc.name}」一探究竟。`,
            iconKind: 'travel',
            branchTag: '另选路线',
            shortPitch: `改变探索顺序！先绕去「${altTravelLoc.name}」可能会遇见不一样的开场与线索。`,
            skillBadge: altTravelLoc.visited ? '复访改道' : '支线新路',
            oddsPercent: null,
            oddsLabel: '切换路线',
            risk: 'safe',
            riskLabel: '探索分歧',
            howItWorks: `切换至与当下连通的另一地点「${altTravelLoc.name}」，探索顺序完全由你决定。`,
            consequence: '不同抵达顺序会触发差异化的现场观察与 NPC 反应。'
          }
        : {
            id: 'branch_record_fact',
            label: '整理随身物证并做笔记',
            actionText: `我停下脚步在手记上快速画下「${location}」目前的方位草图与疑点清单，防止待会儿混乱。`,
            iconKind: 'discuss',
            branchTag: '手记梳理',
            shortPitch: '放慢一步整理线索头绪，只关注眼前已知物证，绝不跳过剧情。',
            oddsPercent: null,
            oddsLabel: '稳步整理',
            risk: 'safe',
            riskLabel: '零风险整理',
            howItWorks: '用一次简短的笔记整理让主持人顺便帮你校准当前已知线索。',
            consequence: '零耗损梳理推理脉络，为下一步精准拍板做准备。'
          }
    ];
    return altRouteSet;
  }

  // Stance 0 (Default): 聚焦探查 — Context-smart recommended micro-beat cards
  const spotActionText = firstHotspot
    ? firstHotspot.actionDraft
    : isDnd
      ? `我停在「${location}」先不动身去别处，只仔细勘察眼前最可疑的痕迹、机关或符文细节。`
      : `我停在「${location}」先不动身去别处，只打起精神细查眼前这处异常痕迹与随近物件。`;
  const spotShortPitch = firstHotspot?.flavor
    ? `${firstHotspot.flavor.slice(0, 32)}… 只查这一步，不跳过下文。`
    : isDarkNow
      ? '当前昏暗会降低搜查命中率，建议先点亮光源再细查！'
      : '只聚焦当前这一处的物证与痕迹，稳扎稳打推进。';

  const options: BeginnerActionOption[] = [
    {
      id: 'investigate_scene',
      label: isDnd ? `勘察「${location}」` : `细查「${location}」`,
      actionText: spotActionText,
      iconKind: 'search',
      branchTag: firstHotspot ? '聚焦细节' : '微查现场',
      shortPitch: spotShortPitch,
      skillBadge: `${searchSkill}${searchValText}${hasBonusDie ? ' · 奖励骰' : ''}`,
      oddsPercent: searchOdds.percent,
      oddsLabel: searchOdds.label,
      risk: isDarkNow ? 'risky' : 'check',
      riskLabel: isDarkNow ? '昏暗受阻' : '需掷骰检定',
      howItWorks: isDnd
        ? `通常会触发「${searchSkill}${searchValText}」1d20 检定：掷出点数 + 技能加值 ≥ 难度 DC 即成功${isDarkNow ? '（黑暗中吃劣势）' : ''}；只结算当前这一处探查。`
        : `通常会触发「${searchSkill}${searchValText}」1d100 检定：掷出点数 ≤ 技能值即成功（越小越好${isDarkNow ? '；黑暗中吃惩罚骰' : ''}）；只结算当前这一处探查。`,
      consequence: '成功：发现眼前的隐藏线索或微弱异常；失败：暂时一无所获，后续走势仍留给你选择。'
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
      branchTag: '实战对抗',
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
      actionText: `我留在「${location}」走近「${visibleNpc.name}」，顺着对方神情用「${socialSkill}」先问一句关键情况，听完回答再作打算。`,
      iconKind: 'talk',
      branchTag: '人物交涉',
      shortPitch: favoredMatch
        ? `对方最吃「${favoredMatch}」这套！拉近好感可解锁对方隐秘情报。`
        : '只问眼前这一句实情，根据对方反应再决定下一拍。',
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
      actionText: `我停在原地把线索「${latestClue.title}」反复看了一遍，只深挖上面指出的这一条关键细节，看看能指向何处。`,
      iconKind: 'search',
      branchTag: '顺藤摸瓜',
      shortPitch: '只围绕刚拿到的这条线索追问深意，一步步撬开真相。',
      skillBadge: studyVal !== undefined ? `${studySkill} ${isDnd && studyVal >= 0 ? `+${studyVal}` : studyVal}` : '线索推理',
      oddsPercent: studyOdds.percent,
      oddsLabel: studyOdds.label,
      risk: 'check',
      riskLabel: '推理推进',
      howItWorks: isDnd
        ? '系统会结合已有线索，视情况要求「调查 / 奥秘」检定以解开谜题。'
        : '系统会结合已有线索，视情况要求「图书馆使用 / 神秘学 / 灵感」检定来拼出真相。',
      consequence: '成功：挖掘深层含义或明确下一步去向；失败：需要换个角度或找同伴配合尝试。'
    });
  } else {
    const listenSkill = isDnd ? '察觉' : '聆听';
    const listenVal = selfInv?.skills[listenSkill];
    const listenOdds = computeOdds(listenVal, isDnd, 12, hasBonusDie ? 'bonus' : 'none');
    options.push({
      id: 'listen_scout',
      label: isDnd ? '先警戒四周动静' : '停步倾听周围声响',
      actionText: isDnd
        ? '我先停在原处倾听前方动静，同时确认身后的掩体与撤退路线，暂不往里闯。'
        : '我停下脚步仔细聆听四周的微弱声响，同时确认门锁与撤退路线是否安全，暂不往里闯。',
      iconKind: 'listen',
      branchTag: '警戒听声',
      shortPitch: '先听清暗处有没有脚步声或埋伏，不急着把剧情推走。',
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
        branchTag: '驱暗照明',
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
        actionText: `周围太黑了！我停在「${location}」先摸索附近开关或随身照明物，试着只解决照明问题。`,
        iconKind: 'lamp',
        branchTag: '寻找光源',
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
      actionText: `我收拾好随身装备，顺着通道迈步走进「${nextTravelLoc.name}」，先看一眼屋里的第一印象再作打算。`,
      iconKind: 'travel',
      branchTag: '移步换景',
      shortPitch: nextTravelLoc.visited
        ? '回到已探过的地点复查或找人核实新线索（仅完成进门这一步）。'
        : '推门踏入尚未去过的新区域，只停在门口看清第一幕状况！',
      skillBadge: nextTravelLoc.visited ? '返回地点' : '未探区域',
      oddsPercent: null,
      oddsLabel: '切换场景',
      risk: 'safe',
      riskLabel: '安全移动',
      howItWorks: '移动至已解锁的相邻地点「' + nextTravelLoc.name + '」（仅推门落脚，不自动搜完整个房间）。',
      consequence: '零风险切换到新地点展开下一拍探索；原地点线索与状态完整保留。'
    });
  } else if (canDeduce) {
    options.push({
      id: 'open_deduction_board',
      label: '拼合线索推理真相',
      actionText: '我把目前手上的线索摆在一起对照，试着拼出藏在背后的联系。',
      iconKind: 'deduce',
      branchTag: '线索拼图',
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
      actionText: '我压低声音把刚才观察到的情况分享给身边的同伴，先一起商量接下来查左还是查右。',
      iconKind: 'discuss',
      branchTag: '商议分工',
      shortPitch: '交换情报、决定下一步走向，不掉血也不掉理智的安心交流。',
      oddsPercent: null,
      oddsLabel: '零风险对话',
      risk: 'safe',
      riskLabel: '安全零风险',
      howItWorks: '纯角色对话交流，一般不会触发掷骰，文字会直接同步给所有联机队友与主持人。',
      consequence: '零血量/理智损耗，适合稳住节奏决定接下来的剧情走向。'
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

  if (options.length === 3) options.push(pauseToObserve());
  return options;
}

/**
 * Builds 4–5 single-beat micro-branch chips from current public hotspots & pacing stances
 * (never leaks private clues) so players can steer fine-grained scene interactions without skipping plot.
 */
export function buildMicroBranchOptions(
  state: CampaignStateResponse,
  selfActorId?: string | null,
  roomHotspots: RoomHotspotInput[] = [],
  visitedHotspotIds: string[] = [],
  seatId?: string
): MicroBranchOption[] {
  const { projectedState } = state;
  const location = projectedState.scene.location || '当前场景';
  const visited = new Set(visitedHotspotIds);
  const invs = Object.values(projectedState.investigators);
  const selfInv = (selfActorId ? projectedState.investigators[selfActorId] : undefined) ?? invs.find((i) => !i.isEnemy) ?? invs[0];
  const aliveEnemy = invs.find((i) => i.isEnemy && i.hp > 0);
  const currentLocObj = (state.explorationLocations ?? []).find((l) => l.current || l.name === location);
  const visibleNpc =
    currentLocObj ? projectedState.npcTracks?.find(n => n.locationId === currentLocObj.id) : undefined;
  const isCoc = state.campaign.rulesetPackId !== 'dnd5e-subset';

  const chips: MicroBranchOption[] = [];
  roomHotspots = publicPoints(roomHotspots, publicEvidence(projectedState, selfInv?.id, seatId));
  const orderedSpots = [
    ...roomHotspots.filter((h) => !visited.has(h.id)),
    ...roomHotspots.filter((h) => visited.has(h.id))
  ];
  for (const spot of orderedSpots.slice(0, 3)) {
    chips.push({
      id: `micro_spot_${spot.id}`,
      icon: spot.icon || '🔎',
      label: spot.title,
      branchTag: spot.checkHint || '细节微查',
      actionText: spot.actionDraft
    });
  }

  if (aliveEnemy) {
    chips.push({
      id: 'micro_parley_enemy',
      icon: '🗣️',
      label: '喝止试探来者意图',
      branchTag: '交涉牵制',
      actionText: `我举起手先稳住局面，盯着「${aliveEnemy.name}」追问对方受谁指使、究竟在找什么。`
    });
  } else if (visibleNpc) {
    chips.push({
      id: 'micro_watch_npc',
      icon: '👁️',
      label: '盯紧对方神色反应',
      branchTag: '神色试探',
      actionText: `我先不打断「${visibleNpc.name}」，只轻声追问一句最让人在意的时间点，观察对方的反应。`
    });
  }

  chips.push({
    id: 'micro_hold_wait',
    icon: '⏳',
    label: '暂按兵不动，先听静观',
    branchTag: '稳住节奏',
    actionText: `我留在「${location}」原地先不动手也不急着换房间，只留神眼前半刻会发生什么微妙变化。`
  });

  if (isCoc && selfInv && selfInv.luck >= 40) {
    chips.push({
      id: 'micro_check_exit',
      icon: '🚪',
      label: '先核对门锁与退路',
      branchTag: '谨慎卡位',
      actionText: `我伸手轻试「${location}」的门把与窗栓，确认退路是否通畅再决定下一步往哪走。`
    });
  }

  return chips.slice(0, 5);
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
