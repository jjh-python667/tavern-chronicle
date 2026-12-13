export interface DestinyCard {
  id: string;
  ruleset: 'coc7e-subset' | 'dnd5e-subset';
  kind: 'boon' | 'twist' | 'hazard' | 'encounter';
  title: string;
  subtitle: string;
  description: string;
  effectHint: string;
  momentumDelta?: number;
  luckDelta?: number;
  hpDelta?: number;
  spawnEnemyTemplateId?: string;
}

export const COC_DESTINY_DECK: DestinyCard[] = [
  {
    id: 'coc_dest_insight',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '灵光乍现',
    subtitle: '命运眷顾 · 势头 +1',
    description: '尘封的记忆碎片突然串联起来，你在细微处发现了一条原本险些错过的逻辑线索。',
    effectHint: '全队团队势头 +1（可在下一次关键检定消耗势头获得 +1 奖励骰）。',
    momentumDelta: 1
  },
  {
    id: 'coc_dest_supply',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '意外补给箱',
    subtitle: '命运眷顾 · 幸运 +5',
    description: '你在角落的旧帆布包里摸出了备用电池、绷带与一盏完好的煤油灯。',
    effectHint: '当前角色幸运 +5，全队士气提振（团队势头 +1）。',
    momentumDelta: 1,
    luckDelta: 5
  },
  {
    id: 'coc_dest_powercut',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '灯光骤灭',
    subtitle: '局势突变 · 危机升温',
    description: '头顶的钨丝灯剧烈闪烁两下后彻底熄灭，整片走廊陷入伸手不见五指的死寂。',
    effectHint: '黑暗笼罩当前场景，建议立刻照明或进行「聆听」防范潜伏威胁。'
  },
  {
    id: 'coc_dest_whisper',
    ruleset: 'coc7e-subset',
    kind: 'hazard',
    title: '墙后低语',
    subtitle: '理智警告 · 暗流涌动',
    description: '冰冷的墙体另一侧传来含混不清的诵念声，仿佛有人正贴着砖缝念出你们的名字。',
    effectHint: '诡异氛围陡升！推荐进行一次 `/sc 0/1d4` 理智检定，或立刻撤离该位置。'
  },
  {
    id: 'coc_dest_ambush_cultist',
    ruleset: 'coc7e-subset',
    kind: 'encounter',
    title: '阴影截击',
    subtitle: '突发遭遇 · 狂热教徒现身',
    description: '暗处闪出一道披着潮湿雨衣的身影，手中的黄铜仪式匕首在微光下寒芒毕露！',
    effectHint: '建议立刻从怪物图鉴刷出「狂热教徒」进入实战对抗，或尝试说服/撤退。',
    spawnEnemyTemplateId: 'coc_cultist'
  },
  {
    id: 'coc_dest_trap',
    ruleset: 'coc7e-subset',
    kind: 'hazard',
    title: '松动机关',
    subtitle: '环境险情 · HP -1',
    description: '脚下腐朽的木板突然塌陷，飞溅的木刺与铁钉划伤了你的小腿！',
    effectHint: '当前行动角色受到 1 点擦伤，请留意周围是否存在人为布置的陷阱。',
    hpDelta: -1
  },
  {
    id: 'coc_dest_ally_note',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '匿名纸条',
    subtitle: '悬疑转折 · 势头 +1',
    description: '门缝下悄然滑进一张字迹颤抖的便笺：“别相信穿着制服的人，钥匙在钟摆后面。”',
    effectHint: '团队势头 +1，剧情出现新怀疑对象，适合与同伴讨论真伪。',
    momentumDelta: 1
  },
  {
    id: 'coc_dest_second_wind',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '冷静呼吸',
    subtitle: '命运眷顾 · 恢复 1 HP',
    description: '你强迫自己稳住紊乱的呼吸，重新包扎好擦伤，眼神再度变得锐利而坚定。',
    effectHint: '当前角色恢复 1 点 HP，且团队势头 +1。',
    hpDelta: 1,
    momentumDelta: 1
  }
];

export const DND_DESTINY_DECK: DestinyCard[] = [
  {
    id: 'dnd_dest_heroic_surge',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '英雄之潮',
    subtitle: '战意沸腾 · 势头 +1',
    description: '古老的冒险歌谣在脑海中回响，全队士气高涨，配合默契度瞬间拉满！',
    effectHint: '团队势头 +1（可随时消耗势头为下一次检定赋予优势）。',
    momentumDelta: 1
  },
  {
    id: 'dnd_dest_shrine',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '星辉微光',
    subtitle: '神恩庇佑 · 恢复 3 HP',
    description: '一缕残留的星辰祝福从古老石碑上洒落，温暖的微光抚平了你身上的伤痕。',
    effectHint: '当前角色恢复 3 点 HP，并获得团队势头 +1。',
    hpDelta: 3,
    momentumDelta: 1
  },
  {
    id: 'dnd_dest_goblin_raid',
    ruleset: 'dnd5e-subset',
    kind: 'encounter',
    title: '哨兵突袭',
    subtitle: '突发遭遇 · 哥布林斥候伏击',
    description: '石柱阴影后传来尖锐的口哨声，一名举着弯刀的哥布林斥候猛然跃出！',
    effectHint: '建议立刻从怪物图鉴刷出「哥布林斥候」并开启先攻轮展开战术对抗！',
    spawnEnemyTemplateId: 'dnd_goblin_scout'
  },
  {
    id: 'dnd_dest_arcane_surge',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '奥术涌流',
    subtitle: '魔网波动 · 势头 +1',
    description: '空气中游离的秘法微粒骤然加速旋转，施法者指尖泛起夺目的蓝金色电弧。',
    effectHint: '团队势头 +1，本场景施法与奥秘检定极具戏剧效果！',
    momentumDelta: 1
  },
  {
    id: 'dnd_dest_dart_trap',
    ruleset: 'dnd5e-subset',
    kind: 'hazard',
    title: '压力板暗箭',
    subtitle: '地城机关 · HP -2',
    description: '咔哒一声轻响，墙面石雕口中射出数枚锈蚀吹箭，擦过你的护甲边缘！',
    effectHint: '当前角色损失 2 HP，建议后续前进前先做「察觉 / 调查」排查陷阱。',
    hpDelta: -2
  },
  {
    id: 'dnd_dest_secret_cache',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '冒险者遗囊',
    subtitle: '地城奇遇 · 势头 +1',
    description: '你在塌方碎石下找到了一只刻印着银盾徽记的皮囊，里面还留着前人的地图残片。',
    effectHint: '团队势头 +1，可借此向主持人或 AI 追问隐藏密道的走向。',
    momentumDelta: 1
  },
  {
    id: 'dnd_dest_construct_wake',
    ruleset: 'dnd5e-subset',
    kind: 'encounter',
    title: '齿轮苏醒',
    subtitle: '高压遭遇 · 秘法构装体启动',
    description: '沉寂百年的黄铜雕像眼眶骤然亮起红光，沉重的金属脚步震得地砖微微发颤！',
    effectHint: '强敌逼近！可刷出「失控秘法构装体」体验 Boss 级团队协作对抗。',
    spawnEnemyTemplateId: 'dnd_arcane_construct'
  },
  {
    id: 'dnd_dest_rally',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '背水鼓舞',
    subtitle: '战友羁绊 · 恢复 2 HP',
    description: '队友坚实的一声呼喊驱散了疲惫，你紧握武器重新站稳战阵！',
    effectHint: '当前角色恢复 2 HP，团队势头 +1。',
    hpDelta: 2,
    momentumDelta: 1
  }
];

export function listDestinyDeck(rulesetPackId: string): DestinyCard[] {
  return rulesetPackId === 'dnd5e-subset' ? DND_DESTINY_DECK : COC_DESTINY_DECK;
}

export function pickDestinyCardByIndex(rulesetPackId: string, oneBasedIndex: number): DestinyCard {
  const deck = listDestinyDeck(rulesetPackId);
  const idx = Math.abs(Math.floor(oneBasedIndex) - 1) % deck.length;
  return deck[idx];
}
