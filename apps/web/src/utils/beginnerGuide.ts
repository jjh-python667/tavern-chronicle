import type { CampaignStateResponse, GameEvent, InvestigatorState } from '../types/api';

export interface BeginnerActionOption {
  id: string;
  label: string;
  actionText: string;
  iconKind: 'search' | 'talk' | 'listen' | 'discuss' | 'specialty' | 'heal';
  shortPitch: string;
  skillBadge?: string;
  oddsPercent?: number | null;
  oddsLabel: string;
  risk: 'safe' | 'check' | 'risky';
  riskLabel: string;
  howItWorks: string;
  consequence: string;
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

function pickBestSpecialtySkill(inv: InvestigatorState | undefined, isDnd: boolean): { name: string; value: number } | null {
  if (!inv) return null;
  const skip = isDnd ? new Set(['察觉', '调查']) : new Set(['侦查', '聆听']);
  const sorted = Object.entries(inv.skills)
    .filter(([k]) => !skip.has(k))
    .sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return null;
  return { name: sorted[0][0], value: sorted[0][1] };
}

function computeOdds(
  skillVal: number | undefined,
  isDnd: boolean,
  dc = 12
): { percent: number; label: string } {
  if (skillVal === undefined) {
    return { percent: 55, label: '胜算中等' };
  }
  const pct = isDnd
    ? Math.max(5, Math.min(95, Math.round(((21 - (dc - skillVal)) / 20) * 100)))
    : Math.max(5, Math.min(95, Math.round(skillVal)));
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
 * Builds spoiler-free beginner action cards strictly from already-projected public state (Invariant I-4).
 */
export function buildBeginnerActionOptions(
  state: CampaignStateResponse,
  selfActorId?: string | null
): BeginnerActionOption[] {
  const isDnd = state.campaign.rulesetPackId === 'dnd5e-subset';
  const { projectedState } = state;
  const location = projectedState.scene.location || '当前场景';
  const invs = Object.values(projectedState.investigators);
  const selfInv = (selfActorId ? projectedState.investigators[selfActorId] : undefined) ?? invs[0];
  const latestClue = projectedState.discoveredClues[projectedState.discoveredClues.length - 1];
  const exploreLocs = state.explorationLocations ?? [];
  const currentLocObj = exploreLocs.find((l) => l.current || l.name === location);
  const visibleNpc =
    (currentLocObj ? projectedState.npcTracks?.find((n) => n.locationId === currentLocObj.id) : undefined) ??
    projectedState.npcTracks?.[0];
  const nextTravelLoc =
    exploreLocs.find((l) => !l.current && !l.locked && (currentLocObj?.connectedTo?.includes(l.id) ?? false)) ??
    exploreLocs.find((l) => !l.current && !l.locked);
  const isDarkNow = Boolean(projectedState.sceneDarkness && !projectedState.illuminated);
  const bestSkill = pickBestSpecialtySkill(selfInv, isDnd);

  const searchSkill = isDnd ? '察觉' : '侦查';
  const searchVal = selfInv?.skills[searchSkill];
  const searchValText =
    searchVal === undefined ? '' : isDnd ? ` (${searchVal >= 0 ? `+${searchVal}` : searchVal})` : ` (${searchVal})`;
  const searchOdds = computeOdds(searchVal, isDnd, 12);

  const options: BeginnerActionOption[] = [
    {
      id: 'investigate_scene',
      label: isDnd ? `勘察「${location}」` : `细查「${location}」`,
      actionText: isDnd
        ? `我放慢脚步，仔细勘察「${location}」周围的可疑痕迹、机关、符文与隐藏路径。`
        : `我打起精神，仔细搜查「${location}」里的异常痕迹、物件与可能被忽略的细节。`,
      iconKind: 'search',
      shortPitch: '找隐藏物证、暗格或机关，是推动剧情最稳的一步。',
      skillBadge: `${searchSkill}${searchValText}`,
      oddsPercent: searchOdds.percent,
      oddsLabel: searchOdds.label,
      risk: 'check',
      riskLabel: '需掷骰检定',
      howItWorks: isDnd
        ? `通常会触发「${searchSkill}${searchValText}」1d20 检定：掷出点数 + 技能加值 ≥ 难度 DC 即成功。`
        : `通常会触发「${searchSkill}${searchValText}」1d100 检定：掷出点数 ≤ 技能值即成功（越小越好）。`,
      consequence: '成功：发现隐藏线索、捷径或提前避险；失败：暂时一无所获，或浪费时间让局势变紧。'
    }
  ];

  if (visibleNpc) {
    const socialSkill = isDnd
      ? (selfInv?.skills['游说'] !== undefined ? '游说' : '洞悉')
      : (selfInv?.skills['说服'] !== undefined ? '说服' : selfInv?.skills['话术'] !== undefined ? '话术' : '心理学');
    const socialVal = selfInv?.skills[socialSkill];
    const socialOdds = computeOdds(socialVal, isDnd, 12);
    options.push({
      id: 'talk_npc',
      label: `找「${visibleNpc.name}」套话`,
      actionText: `我走近「${visibleNpc.name}」，礼貌地自我介绍并打听这里刚刚发生了什么异常。`,
      iconKind: 'talk',
      shortPitch: '主动搭话套出内幕，拉近好感或察觉对方是否在隐瞒。',
      skillBadge: socialVal !== undefined ? `${socialSkill} ${isDnd && socialVal >= 0 ? `+${socialVal}` : socialVal}` : socialSkill,
      oddsPercent: socialOdds.percent,
      oddsLabel: socialOdds.label,
      risk: 'check',
      riskLabel: '社交检定',
      howItWorks: isDnd
        ? '若对方有所隐瞒，会触发「游说 / 洞悉」1d20 检定决定对方是否松口。'
        : '若对方紧张或隐瞒，会触发「说服 / 话术 / 心理学」1d100 检定判断是否察觉破绽。',
      consequence: '成功：NPC 态度变好并透露关键情报；失败：可能引起对方警惕，甚至拒绝继续合作。'
    });
  } else if (latestClue) {
    const studySkill = isDnd ? '调查' : '图书馆使用';
    const studyVal = selfInv?.skills[studySkill];
    const studyOdds = computeOdds(studyVal, isDnd, 12);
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
    const listenOdds = computeOdds(listenVal, isDnd, 12);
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

  if (isDarkNow) {
    options.push({
      id: 'light_darkness',
      label: '摸索照亮黑暗环境',
      actionText: `周围太黑了！我停下来检查随身照明物，试着在「${location}」寻找应急灯源或点亮手电驱散黑暗。`,
      iconKind: 'search',
      shortPitch: '黑暗会让视觉类检定受阻，建议优先使用右侧背包里的手电/提灯/火把。',
      skillBadge: '照明驱暗',
      oddsPercent: null,
      oddsLabel: '优先照明',
      risk: 'safe',
      riskLabel: '环境应对',
      howItWorks: '若右侧角色卡「随身装备与道具」里有手电、提灯或火把，点击「使用」可立刻驱散黑暗并提振团队势头。',
      consequence: '驱散昏暗后视觉检定不再吃惩罚骰/劣势，大幅提升后续搜证成功率。'
    });
  } else if (nextTravelLoc && (state.timeline.length > 1 || Boolean(latestClue))) {
    options.push({
      id: `travel_${nextTravelLoc.id}`,
      label: `前往「${nextTravelLoc.name}」`,
      actionText: `我收拾好随身装备，顺着通道前往「${nextTravelLoc.name}」继续探查。`,
      iconKind: 'listen',
      shortPitch: '探索已连通的新区域，寻找新线索、NPC 或推进主线进度。',
      skillBadge: '探索移动',
      oddsPercent: null,
      oddsLabel: '切换场景',
      risk: 'safe',
      riskLabel: '安全移动',
      howItWorks: '直接移动至已解锁的相邻地点（也可以随时点击上方「探索图」自由选择任意已解锁地点）。',
      consequence: '零风险切换到新地点展开下一幕调查；原地点线索与状态完整保留。'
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

  if (selfInv && selfInv.hp > 0 && selfInv.hp <= Math.ceil(selfInv.maxHp * 0.6)) {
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
  } else if (bestSkill) {
    const scoreText = isDnd
      ? `${bestSkill.value >= 0 ? `+${bestSkill.value}` : bestSkill.value}`
      : `${bestSkill.value}`;
    const specOdds = computeOdds(bestSkill.value, isDnd, 13);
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
    default:
      return null;
  }
}
