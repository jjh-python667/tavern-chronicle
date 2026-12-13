import type { BestiaryTemplate } from './bestiary.js';
import type { InvestigatorState } from './types.js';

export const TEMPLATE_SCENARIO_MARKDOWN = `# 雾岭灯塔的第十三声钟
## 开场与背景
暴风雨夜，荒废十年的雾岭灯塔忽然亮起淡绿色光束。你们乘坐小艇登岛避雨，却发现码头的木桩上系着一封写有你们名字的蜡封信。

## 地点：码头栈桥
- 连通：灯塔一层值班室
- 描述：海浪拍打着湿滑的木桩，空气中弥漫着盐雾与淡淡的臭氧味。

## 地点：灯塔一层值班室
- 连通：码头栈桥、螺旋楼梯塔顶
- 描述：桌上的航海日志翻开在十年前的今天，煤油灯芯还是温热的。

## 地点：螺旋楼梯塔顶
- 连通：灯塔一层值班室
- 解锁线索：clue_lighthouse_key
- 描述：巨大的菲涅尔透镜中央嵌着一块刻满星纹的青铜棱镜。

## 【GM秘密】灯塔守望者的真实契约
十年前的守塔人并没有溺亡，而是用青铜棱镜与深海回声达成了换取渔村平安的契约。成功检定【图书馆使用】或【侦查】查阅日志后，可解锁线索 clue_lighthouse_key 并前往塔顶决定摧毁或延续棱镜。`;

export const TEMPLATE_MODULE_COC_JSON = {
  id: 'mod_tpl_coc_custom',
  version: '1.0.0',
  title: '自制 CoC 调查模组模版（可修改）',
  subtitle: '标准 1–4 人悬疑调查结构：含预设卡、连通地图、线索锁与双时钟',
  recommendedPlayers: '1–4 人',
  estimatedDuration: '1.5 小时',
  tags: ['CoC 7e', '自制模版', '新手友好'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis: '把这里替换成你的世界观简介（对所有玩家公开，绝不剧透幕后黑幕）。',
  openingNarration: '把这里替换成开场白：描述当前时间、天气、感官细节，并抛出一个立刻能吸引玩家调查的异常事件。',
  scene: { location: '老街书店大厅', time: '1926年秋夜 · 21:30', tension: '悬疑初起' },
  characterCard: {
    id: 'char_tpl_coc',
    name: '自制模组守密人',
    description: '冷静克制的悬疑叙事主持人。',
    personality: '注重感官细节与逻辑推演',
    scenario: '一座隐藏着失踪书商秘密的旧书店。',
    firstMes: '门铃响过之后，空无一人的柜台后方传来了翻书声。',
    mesExample: '',
    narrativeGuidance: '用第二人称描写，检定失败时给出合理代价而非僵硬卡关。'
  },
  presetInvestigators: [
    {
      id: 'inv_tpl_1',
      name: '林川',
      occupation: '自由撰稿人',
      hp: 11,
      maxHp: 11,
      san: 65,
      maxSan: 65,
      mp: 13,
      maxMp: 13,
      luck: 60,
      attributes: { 力量: 50, 体质: 55, 敏捷: 60, 智力: 70, 意志: 65, 教育: 70 },
      skills: { 侦查: 70, 图书馆使用: 70, 聆听: 55, 心理学: 55, 话术: 60, 闪避: 45, 格斗: 40 },
      inventory: ['手电筒', '采访笔记本', '急救包'],
      conditions: [],
      notes: '擅长搜查线索与翻阅档案的通用调查员模版。'
    }
  ],
  aiNpcs: [],
  locations: [
    {
      id: 'loc_lobby',
      name: '老街书店大厅',
      publicDescription: '高耸的橡木书架间弥漫着旧纸香，柜台下露出一角泛黄账本。',
      gmNotes: '账本记录了地下室密码线索。',
      connectedTo: ['loc_cellar']
    },
    {
      id: 'loc_cellar',
      name: '尘封地下室',
      publicDescription: '木门后是湿冷的石阶，空气中飘浮着淡淡的蜡油味。',
      gmNotes: '藏有失踪书商留下的关键仪式笔记。',
      connectedTo: ['loc_lobby'],
      lockedByClueId: 'clue_ledger'
    }
  ],
  clues: [
    {
      id: 'clue_ledger',
      title: '夹层账本与铜钥匙',
      summary: '书商在失踪前三天反复划掉同一行借阅记录，并藏了一把地下室铜钥匙。',
      triggerCondition: '在书店大厅搜查柜台或通过【侦查】检定',
      locationId: 'loc_lobby'
    }
  ],
  clocks: [
    { id: 'clk_midnight', title: '午夜钟声倒计时', current: 0, max: 6, visibility: 'public', onCompleteNote: '钟声敲响，幕后黑手现身。' }
  ],
  npcTracks: [
    { id: 'npc_clerk', name: '店员阿明', attitude: 'wary', locationId: 'loc_lobby', publicSummary: '神色紧张的年轻店员，一直盯着地下室木门。', gmAgenda: '其实目击了昨晚闯入者，但害怕遭到报复。' }
  ],
  loreEntries: [
    {
      title: '老街书店公开背景',
      keys: ['书店', '账本', '大厅'],
      content: '这座书店经营了四十年，以收藏罕见的地方志与民俗孤本闻名。',
      visibility: 'public',
      unlockClueId: null,
      priority: 10,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】地下室真相',
      keys: ['地下室', '铜钥匙', '仪式'],
      content: '地下室里封印着一本会改写读者记忆的古抄本，需摧毁或重新封存才能脱险。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_ledger',
      priority: 20,
      enabled: true,
      constant: false
    }
  ]
};

export const TEMPLATE_CHARACTER_JSON: InvestigatorState = {
  id: 'inv_custom_tpl',
  name: '苏明远',
  occupation: '民俗考古研究生',
  hp: 11,
  maxHp: 11,
  san: 65,
  maxSan: 65,
  mp: 13,
  maxMp: 13,
  luck: 60,
  attributes: { 力量: 50, 体质: 55, 敏捷: 60, 智力: 75, 意志: 65, 教育: 75 },
  skills: { 侦查: 70, 考古学: 75, 图书馆使用: 70, 神秘学: 55, 聆听: 55, 急救: 50, 闪避: 45, 格斗: 40 },
  inventory: ['强光手电', '地质锤 (1d6)', '急救包', '考古手记'],
  conditions: [],
  notes: '擅长解读遗迹铭文、辨认机关痕迹并在危急时刻包扎队友。'
};

export const TEMPLATE_BESTIARY_PACK_JSON: BestiaryTemplate[] = [
  {
    id: 'custom_clockwork_hound',
    rulesetPackId: 'coc7e-subset',
    name: '发条猎犬',
    category: '机械异常',
    threat: '中危',
    summary: '发出齿轮咔哒声的黄铜猎犬，行动迅捷，弱点在颈部发条核心。',
    hp: 12,
    sanLossHint: '0/1d4',
    attributes: { 力量: 65, 体质: 60, 敏捷: 75, 意志: 40 },
    skills: { 格斗: 55, 闪避: 45, 聆听: 70 },
    defaultAttack: { name: '金属撕咬', skillOrBonus: 55, damage: '1d6+1' }
  },
  {
    id: 'custom_frost_knight',
    rulesetPackId: 'dnd5e-subset',
    name: '霜纹骑士',
    category: '不死守卫',
    threat: '高危',
    summary: '披挂寒冰板甲的古代禁卫，挥舞寒霜长剑，需要队伍集火破防。',
    hp: 24,
    ac: 15,
    level: 2,
    attributes: { 力量: 16, 敏捷: 10, 体质: 15, 智力: 8, 感知: 10, 魅力: 10 },
    skills: { 近战攻击: 5, 运动: 5, 察觉: 2 },
    defaultAttack: { name: '霜冻重斩', skillOrBonus: 5, damage: '1d8+3' }
  }
];

/**
 * Normalizes imported bestiary JSON packs.
 * Accepts BOTH our native BestiaryTemplate[] format AND common GitHub 5e/DiceCombats stat blocks
 * (`armorClass`, `hitPoints.average`, `abilities`, `actions`).
 */
export function parseImportedBestiaryPack(
  raw: unknown,
  fallbackRuleset: 'coc7e-subset' | 'dnd5e-subset' = 'dnd5e-subset'
): { templates: BestiaryTemplate[]; errors: string[] } {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { monsters?: unknown[] }).monsters)
      ? (raw as { monsters: unknown[] }).monsters
      : raw && typeof raw === 'object' && Array.isArray((raw as { entries?: unknown[] }).entries)
        ? (raw as { entries: unknown[] }).entries
        : raw && typeof raw === 'object'
          ? [raw]
          : [];

  if (list.length === 0) {
    return { templates: [], errors: ['未在 JSON 中找到有效的怪物条目（应为数组或单个怪物对象）。'] };
  }

  const templates: BestiaryTemplate[] = [];
  const errors: string[] = [];

  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`第 ${idx + 1} 项不是合法对象`);
      return;
    }
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : '';
    if (!name) {
      errors.push(`第 ${idx + 1} 项缺少怪物名称 name`);
      return;
    }

    const ruleset: 'coc7e-subset' | 'dnd5e-subset' =
      obj.rulesetPackId === 'coc7e-subset' || obj.rulesetPackId === 'dnd5e-subset'
        ? obj.rulesetPackId
        : obj.armorClass !== undefined || obj.ac !== undefined
          ? 'dnd5e-subset'
          : fallbackRuleset;

    const rawHp =
      typeof obj.hp === 'number'
        ? obj.hp
        : obj.hitPoints && typeof obj.hitPoints === 'object' && typeof (obj.hitPoints as { average?: unknown }).average === 'number'
          ? (obj.hitPoints as { average: number }).average
          : typeof obj.hitPoints === 'number'
            ? obj.hitPoints
            : 12;
    const hp = Math.max(1, Math.min(500, Math.round(rawHp)));

    const rawAc =
      typeof obj.ac === 'number'
        ? obj.ac
        : typeof obj.armorClass === 'number'
          ? obj.armorClass
          : ruleset === 'dnd5e-subset'
            ? 13
            : undefined;

    const firstAction = Array.isArray(obj.actions) && obj.actions[0] && typeof obj.actions[0] === 'object'
      ? (obj.actions[0] as Record<string, unknown>)
      : null;
    const nativeAtk = obj.defaultAttack && typeof obj.defaultAttack === 'object'
      ? (obj.defaultAttack as Record<string, unknown>)
      : null;

    const atkName =
      (typeof nativeAtk?.name === 'string' && nativeAtk.name.trim()) ||
      (typeof firstAction?.name === 'string' && firstAction.name.trim()) ||
      (ruleset === 'dnd5e-subset' ? '猛击' : '格斗');
    const atkDmgFromDesc =
      typeof firstAction?.description === 'string'
        ? firstAction.description.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)/i)?.[1]?.replace(/\s+/g, '')
        : undefined;
    const atkDamage =
      (typeof nativeAtk?.damage === 'string' && nativeAtk.damage.trim()) ||
      atkDmgFromDesc ||
      (ruleset === 'dnd5e-subset' ? '1d6+2' : '1d6');
    const atkBonus =
      typeof nativeAtk?.skillOrBonus === 'number'
        ? nativeAtk.skillOrBonus
        : ruleset === 'dnd5e-subset'
          ? 4
          : 50;

    const threatRaw = obj.threat;
    const threat: BestiaryTemplate['threat'] =
      threatRaw === '低危' || threatRaw === '中危' || threatRaw === '高危'
        ? threatRaw
        : hp >= 20
          ? '高危'
          : hp >= 12
            ? '中危'
            : '低危';

    const rawAttrs =
      obj.attributes && typeof obj.attributes === 'object'
        ? (obj.attributes as Record<string, number>)
        : obj.abilities && typeof obj.abilities === 'object'
          ? (obj.abilities as Record<string, number>)
          : ruleset === 'dnd5e-subset'
            ? { 力量: 12, 敏捷: 12, 体质: 12, 智力: 8, 感知: 10, 魅力: 8 }
            : { 力量: 60, 体质: 60, 敏捷: 55, 意志: 50 };

    const rawSkills =
      obj.skills && typeof obj.skills === 'object'
        ? (obj.skills as Record<string, number>)
        : ruleset === 'dnd5e-subset'
          ? { 近战攻击: atkBonus, 察觉: 2 }
          : { 格斗: atkBonus, 闪避: 35, 侦查: 40 };

    const safeId =
      typeof obj.id === 'string' && /^[A-Za-z0-9_-]{2,64}$/.test(obj.id)
        ? obj.id
        : `custom_mob_${idx + 1}_${Math.abs(name.charCodeAt(0) * 31 + hp).toString(36)}`;

    templates.push({
      id: safeId,
      rulesetPackId: ruleset,
      name,
      category: typeof obj.category === 'string' ? obj.category : typeof obj.type === 'string' ? obj.type : '自定义敌对',
      threat,
      summary:
        typeof obj.summary === 'string' && obj.summary.trim()
          ? obj.summary.trim()
          : typeof firstAction?.description === 'string'
            ? firstAction.description.slice(0, 80)
            : '来自外部 JSON 模版导入的敌对遭遇单位。',
      hp,
      ...(rawAc !== undefined ? { ac: Math.max(1, Math.min(30, Math.round(rawAc))) } : {}),
      level: typeof obj.level === 'number' ? obj.level : 1,
      ...(typeof obj.sanLossHint === 'string' ? { sanLossHint: obj.sanLossHint } : {}),
      attributes: rawAttrs,
      skills: rawSkills,
      defaultAttack: { name: atkName, skillOrBonus: atkBonus, damage: atkDamage }
    });
  });

  return { templates, errors };
}

/**
 * Parses an imported character JSON object into a valid InvestigatorState patch/record.
 */
export function parseImportedCharacterTemplate(
  raw: unknown,
  rulesetPackId: string
): { character?: InvestigatorState; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: '角色卡 JSON 必须是一个有效对象。' };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 64) : '';
  if (!name) return { error: '角色卡缺少 name 字段。' };
  const isDnd = rulesetPackId === 'dnd5e-subset' || obj.ac !== undefined;
  const maxHp = Math.max(1, Math.min(999, Math.round(Number(obj.maxHp ?? obj.hp ?? (isDnd ? 12 : 11)))));
  const hp = Math.max(0, Math.min(maxHp, Math.round(Number(obj.hp ?? maxHp))));
  const maxSan = isDnd ? 0 : Math.max(0, Math.min(99, Math.round(Number(obj.maxSan ?? obj.san ?? 60))));
  const san = isDnd ? 0 : Math.max(0, Math.min(maxSan, Math.round(Number(obj.san ?? maxSan))));
  const maxMp = isDnd ? 0 : Math.max(0, Math.min(99, Math.round(Number(obj.maxMp ?? obj.mp ?? 12))));
  const mp = isDnd ? 0 : Math.max(0, Math.min(maxMp, Math.round(Number(obj.mp ?? maxMp))));
  const luck = Math.max(0, Math.min(99, Math.round(Number(obj.luck ?? (isDnd ? 1 : 55)))));

  const skills: Record<string, number> = {};
  if (obj.skills && typeof obj.skills === 'object') {
    for (const [k, v] of Object.entries(obj.skills as Record<string, unknown>)) {
      if (k.trim() && typeof v === 'number' && Number.isFinite(v)) {
        skills[k.trim()] = Math.max(-20, Math.min(99, Math.round(v)));
      }
    }
  }
  if (Object.keys(skills).length === 0) {
    Object.assign(
      skills,
      isDnd
        ? { 察觉: 3, 调查: 3, 隐匿: 2, 说服: 2, 近战攻击: 4 }
        : { 侦查: 65, 聆听: 55, 图书馆使用: 60, 心理学: 50, 急救: 50, 闪避: 40, 格斗: 45 }
    );
  }

  const attributes: Record<string, number> | undefined =
    obj.attributes && typeof obj.attributes === 'object'
      ? Object.fromEntries(
          Object.entries(obj.attributes as Record<string, unknown>)
            .filter(([k, v]) => k.trim() && typeof v === 'number' && Number.isFinite(v))
            .map(([k, v]) => [k.trim(), Math.round(v as number)])
        )
      : undefined;

  const inventory = Array.isArray(obj.inventory)
    ? obj.inventory.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
    : [];
  const conditions = Array.isArray(obj.conditions)
    ? obj.conditions.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
    : [];

  return {
    character: {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `inv_import_${Date.now().toString(36)}`,
      name,
      occupation: typeof obj.occupation === 'string' && obj.occupation.trim() ? obj.occupation.trim() : isDnd ? '冒险者' : '调查员',
      hp,
      maxHp,
      san,
      maxSan,
      mp,
      maxMp,
      luck,
      ...(isDnd ? { ac: Math.max(1, Math.min(40, Math.round(Number(obj.ac ?? 13)))), level: Math.max(1, Math.min(20, Math.round(Number(obj.level ?? 1)))) } : {}),
      ...(attributes && Object.keys(attributes).length > 0 ? { attributes } : {}),
      skills,
      inventory,
      conditions,
      ...(typeof obj.notes === 'string' && obj.notes.trim() ? { notes: obj.notes.trim().slice(0, 2000) } : {})
    }
  };
}
