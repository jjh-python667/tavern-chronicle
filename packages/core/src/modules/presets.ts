import { DEMO_COC_CHARACTER, DEMO_COC_INVESTIGATOR, DEMO_COC_LORE, DEMO_TAVERN_CHARACTER, DEMO_TAVERN_LORE } from '../fixtures/blackwood-manor.js';
import type { ModulePack } from './schema.js';

export const MODULE_MIDNIGHT_DORM_404: ModulePack = {
  id: 'mod_midnight_dorm_404',
  version: '1.0.0',
  title: '子夜四〇四：旧实验楼怪谈',
  subtitle: '高校宿舍开黑短团 · 2-4人校园微恐调查',
  recommendedPlayers: '2-4人',
  estimatedDuration: '1.5-2.5小时',
  tags: ['CoC 7e', '校园悬疑', '新手友好', '同学开黑首推'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '暴雨停电的周五深夜，你们所在大学的旧理学实验楼四层突然重新亮起暗红色应急灯。三天前独自留校做毕业实验的室友周屿失去联系，手机最后定位在早已封闭的 404 声学实验室。',
  openingNarration:
    '午夜十一点半，整个校区刚经历了一场短暂跳闸。雨点斜敲在旧理学楼斑驳的铁门上，门卫老周却不知去向，只留下一串还挂在值班室钩子上的黄铜钥匙。抬头望去，四楼走廊尽头的 404 室窗户正透出一抹极不正常的暗红光晕——那里五年前就因为“低频共振事故”贴上了封条。',
  scene: {
    location: '旧理学实验楼 · 一楼门厅',
    time: '周五深夜 23:30 · 停电暴雨',
    tension: '微恐调查'
  },
  characterCard: {
    id: 'char_dorm_kp',
    name: '守密人 · 旧实验楼怪谈',
    description: '一座建于上世纪八十年代的老旧实验楼，混凝土走廊在雨夜回荡着类似心跳的低频嗡鸣。',
    personality: '擅长校园日常吐槽与骤然降临的诡异反差，节奏紧凑适合多人轮流行动。',
    scenario: '深夜潜入旧实验楼寻找失踪室友周屿。',
    firstMes:
      '午夜十一点半，整个校区刚经历了一场短暂跳闸。四楼 404 室窗户透出暗红应急灯，门卫值班室空无一人。',
    mesExample: '',
    narrativeGuidance: '轮流关注在场每位同学调查员的反应，保持校园微恐与调查线索交织的爽快节奏。'
  },
  presetInvestigators: [
    {
      id: 'inv_dorm_chenmo',
      name: '陈默',
      occupation: '物理系大三生',
      hp: 11,
      maxHp: 11,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 60,
      skills: { 侦查: 60, 聆听: 55, 图书馆使用: 65, 物理学: 70, 机械维修: 50, 潜行: 45, 闪避: 45 },
      inventory: ['强光手电', '校园一卡通', '便携频谱App'],
      conditions: []
    },
    {
      id: 'inv_dorm_linxia',
      name: '林夏',
      occupation: '校报摄影记者',
      hp: 10,
      maxHp: 10,
      san: 60,
      maxSan: 60,
      mp: 13,
      maxMp: 13,
      luck: 65,
      skills: { 侦查: 70, 心理学: 60, 话术: 60, 潜行: 55, 攀爬: 50, 闪避: 50, 图书馆使用: 55 },
      inventory: ['单反相机', '备用电池', '录音笔'],
      conditions: []
    },
    {
      id: 'inv_dorm_gulan',
      name: '顾岚',
      occupation: '医学院实习生',
      hp: 11,
      maxHp: 11,
      san: 60,
      maxSan: 60,
      mp: 12,
      maxMp: 12,
      luck: 55,
      skills: { 急救: 70, 医学: 65, 侦查: 55, 心理学: 55, 聆听: 55, 闪避: 45, 神秘学: 30 },
      inventory: ['便携急救包', '医用橡胶手套', '保温杯'],
      conditions: []
    },
    {
      id: 'inv_dorm_zhao',
      name: '赵阳',
      occupation: '校散打队成员',
      hp: 13,
      maxHp: 13,
      san: 55,
      maxSan: 55,
      mp: 10,
      maxMp: 10,
      luck: 50,
      skills: { 格斗: 70, 闪避: 60, 侦查: 50, 聆听: 50, 威吓: 60, 撬锁: 40, 潜行: 40 },
      inventory: ['防风打火机', '折叠撬棍', '运动绷带'],
      conditions: []
    }
  ],
  aiNpcs: [
    {
      id: 'npc_xuejie',
      name: '学姐苏晴 (AI 队友)',
      roleHint: '上一届声学社社长，熟悉实验楼地形但似乎隐瞒了五年前退学学长的一段往事。'
    }
  ],
  locations: [
    {
      id: 'loc_guard_room',
      name: '一楼值班室',
      publicDescription: '桌上摆着半杯还冒热气的浓茶、一本值班登记簿，墙上挂着全楼备用钥匙串。',
      gmNotes: '登记簿最后一页被撕掉半张，压痕可辨认出“404 钥匙已被周同学借走”。'
    },
    {
      id: 'loc_stairwell',
      name: '三楼至四楼消防楼梯',
      publicDescription: '声控灯全部损坏，越往上走空气越潮湿，墙皮剥落处能听到极其微弱的 19Hz 低频震动。',
      gmNotes: '触发【聆听】困难成功可听出墙内并非水管声，而是像录音带倒放的人声。'
    },
    {
      id: 'loc_room_404',
      name: '404 声学隔离实验室',
      publicDescription: '厚重隔音门虚掩着，门内暗红色指示灯闪烁，中央摆放着一台仍在运转的改造示波器。',
      gmNotes: '周屿被低频共振催眠在隔音柜后；强行砸毁示波器会让回声实体化，正确做法是找出实验日志里的反相频率。'
    }
  ],
  clues: [
    {
      id: 'clue_guard_log',
      title: '撕碎的值班登记压痕',
      summary: '周屿昨晚十点独自拿走了 404 备用钥匙，备注栏写着“复现19Hz共鸣”。',
      triggerCondition: '搜查值班室登记簿或成功【侦查】'
    },
    {
      id: 'clue_tape_warning',
      title: '学姐藏起的事故录音带',
      summary: '五年前的声学实验并非设备故障，而是记录下了一种会回应人类耳语的异常波段。',
      triggerCondition: '对苏晴使用【心理学】/【话术】或检查三楼储物柜'
    },
    {
      id: 'clue_inverse_freq',
      title: '反相消除波段公式',
      summary: '在实验台笔记本夹层找到正确的反相频率参数，可安全关闭示波器救出周屿。',
      triggerCondition: '在 404 实验室成功通过【图书馆使用】或【物理学】检定'
    }
  ],
  loreEntries: [
    {
      title: '旧理学楼公开背景',
      keys: ['实验楼', '门厅', '值班室', '周屿', '404'],
      content: '旧理学楼建于1987年，五年前四楼声学实验室发生过一次停电事故后便长期封存，下学期即将拆除。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】值班室撕页真相',
      keys: ['登记簿', '值班室', '钥匙', '老周'],
      content: 'SECRET_GUARD_LOG: 老周并非失踪，而是听到四楼异常脚步声后躲进了地下配电室反锁门。登记簿压痕证实周屿借走了钥匙。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_guard_log',
      priority: 140,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】五年前事故录音与苏晴的隐瞒',
      keys: ['苏晴', '学姐', '录音', '五年前', '事故'],
      content: 'SECRET_TAPE_WARNING: 苏晴其实是来销毁自己哥哥五年前留下的磁带，那段低频声波会在黑暗中模仿熟人声音诱导人推开隔音柜。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_tape_warning',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】反相波段解法与最终对峙',
      keys: ['示波器', '404', '反相', '隔音柜', '周屿'],
      content: 'SECRET_INVERSE_FREQ: 示波器连接着大楼广播线路。在物理学/图书馆使用检定成功后获得反相频率 317Hz 即可安全救出昏迷的周屿（触发 SAN 检定 0/1d4）。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_inverse_freq',
      priority: 160,
      enabled: true,
      constant: false
    }
  ]
};

export const MODULE_BLACKWOOD_MANOR: ModulePack = {
  id: 'mod_blackwood_manor',
  version: '1.0.0',
  title: '布莱克伍德庄园的回声',
  subtitle: '经典维多利亚古宅调查 · 1-3人',
  recommendedPlayers: '1-3人',
  estimatedDuration: '1.5-2小时',
  tags: ['CoC 7e', '古宅调查', '克苏鲁'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis: '暴雨深夜踏入老布莱克伍德的悬崖古宅，寻找失踪遗嘱与地下室隐藏的百年真相。',
  openingNarration: DEMO_COC_CHARACTER.firstMes,
  scene: {
    location: '布莱克伍德庄园 · 门厅',
    time: '1924年秋 · 暴雨深夜',
    tension: '悬疑警戒'
  },
  characterCard: {
    id: DEMO_COC_CHARACTER.id,
    name: DEMO_COC_CHARACTER.name,
    description: DEMO_COC_CHARACTER.description,
    personality: DEMO_COC_CHARACTER.personality,
    scenario: DEMO_COC_CHARACTER.scenario,
    firstMes: DEMO_COC_CHARACTER.firstMes,
    mesExample: DEMO_COC_CHARACTER.mesExample,
    narrativeGuidance: DEMO_COC_CHARACTER.narrativeGuidance
  },
  presetInvestigators: [
    structuredClone(DEMO_COC_INVESTIGATOR),
    {
      id: 'inv_sulan',
      name: '苏岚',
      occupation: '报社专栏记者',
      hp: 10,
      maxHp: 10,
      san: 62,
      maxSan: 62,
      mp: 12,
      maxMp: 12,
      luck: 60,
      skills: { 侦查: 65, 话术: 70, 心理学: 60, 图书馆使用: 60, 聆听: 50, 闪避: 45 },
      inventory: ['记者证', '速写本', '袖珍手电'],
      conditions: []
    },
    {
      id: 'inv_chenzhou',
      name: '陈舟',
      occupation: '退伍外科医生',
      hp: 12,
      maxHp: 12,
      san: 58,
      maxSan: 58,
      mp: 11,
      maxMp: 11,
      luck: 50,
      skills: { 急救: 75, 医学: 70, 格斗: 55, 侦查: 50, 聆听: 55, 闪避: 50 },
      inventory: ['外科医药箱', '黄铜怀表'],
      conditions: []
    }
  ],
  aiNpcs: [
    {
      id: 'npc_edward',
      name: '老管家艾德华 (AI NPC)',
      roleHint: '面无表情的老管家，袖口隐约有福尔马林气味。'
    }
  ],
  locations: [
    {
      id: 'loc_foyer',
      name: '庄园门厅',
      publicDescription: '高耸彩绘玻璃窗被暴雨敲打，螺旋木梯通往二楼漆黑走廊。',
      gmNotes: '管家艾德华故意拖延调查员上楼。'
    },
    {
      id: 'loc_study',
      name: '二楼红木书房',
      publicDescription: '反锁的橡木门后摆着庞大红木书桌，壁炉灰烬里似乎有未烧尽的纸角。',
      gmNotes: '书桌暗格内藏有 clue_cult_letter 邪教密信。'
    }
  ],
  clues: [
    {
      id: 'clue_cult_letter',
      title: '邪教密信',
      summary: '红木书桌暗格内藏着星辰之智慧会的献祭名单。',
      triggerCondition: '搜索书桌暗格并通过【侦查】困难检定'
    },
    {
      id: 'clue_ghoul_lair',
      title: '地下室掘墓隧道',
      summary: '酒窖石墙后连通着百年地下墓穴。',
      triggerCondition: '进入酒窖并成功【聆听】或【侦查】'
    }
  ],
  loreEntries: DEMO_COC_LORE.map((l) => ({
    title: l.title,
    keys: l.keys,
    secondaryKeys: l.secondaryKeys,
    content: l.content,
    visibility: l.visibility,
    unlockClueId: l.unlockClueId ?? null,
    priority: l.priority,
    enabled: l.enabled,
    constant: Boolean(l.constant)
  }))
};

export const MODULE_LANTERN_TAVERN: ModulePack = {
  id: 'mod_lantern_tavern',
  version: '1.0.0',
  title: '雾都夜色：提灯者酒馆',
  subtitle: '自由叙事群像酒馆 · 1-4人（含 AI 老板娘）',
  recommendedPlayers: '1-4人',
  estimatedDuration: '不限时长 / 轻松闲聊',
  tags: ['自由酒馆', '蒸汽朋克', '角色扮演'],
  rulesetPackId: 'freeform-tavern',
  defaultMode: 'tavern',
  synopsis: '雾都下城区的中立情报酒馆，几位带着各自秘密的旅人在酸雨夜推门而入，围绕昨晚七号码头的幽灵船展开交易与试探。',
  openingNarration: DEMO_TAVERN_CHARACTER.firstMes,
  scene: {
    location: '提灯者酒馆 · 橡木吧台',
    time: '雨夜 21:30',
    tension: '微醺与交易'
  },
  characterCard: {
    id: DEMO_TAVERN_CHARACTER.id,
    name: DEMO_TAVERN_CHARACTER.name,
    description: DEMO_TAVERN_CHARACTER.description,
    personality: DEMO_TAVERN_CHARACTER.personality,
    scenario: DEMO_TAVERN_CHARACTER.scenario,
    firstMes: DEMO_TAVERN_CHARACTER.firstMes,
    mesExample: DEMO_TAVERN_CHARACTER.mesExample,
    narrativeGuidance: DEMO_TAVERN_CHARACTER.narrativeGuidance
  },
  presetInvestigators: [],
  aiNpcs: [
    {
      id: 'npc_irene',
      name: '老板娘艾琳 (AI 角色)',
      roleHint: '提灯者酒馆老板娘，熟知雾都暗巷线报。'
    }
  ],
  locations: [],
  clues: [],
  loreEntries: DEMO_TAVERN_LORE.map((l) => ({
    title: l.title,
    keys: l.keys,
    secondaryKeys: l.secondaryKeys,
    content: l.content,
    visibility: l.visibility,
    unlockClueId: l.unlockClueId ?? null,
    priority: l.priority,
    enabled: l.enabled,
    constant: Boolean(l.constant)
  }))
};

export const BUILTIN_MODULE_PACKS: ModulePack[] = [
  MODULE_MIDNIGHT_DORM_404,
  MODULE_BLACKWOOD_MANOR,
  MODULE_LANTERN_TAVERN
];
