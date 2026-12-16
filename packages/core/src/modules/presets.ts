import type { DestinyChoice } from '../destiny-deck.js';
import type { DirectorHintEntry } from '../director.js';
import { DEMO_COC_CHARACTER, DEMO_COC_INVESTIGATOR, DEMO_COC_LORE } from '../fixtures/blackwood-manor.js';
import { starterGearFor } from '../gameplay-depth.js';
import type { DeductionDef } from '../types.js';
import { MODULE_ORPHEUS_ZERO_SECOND } from './orpheus.js';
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
      conditions: [],
      notes: '【线索解谜手】擅长物理学与查资料，适合在实验室、设备仪器前做调查检定；体格偏弱，遇险时请交给队友掩护。'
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
      conditions: [],
      notes: '【全能侦察与交涉】侦查与话术最高，最适合进屋找隐藏物品、套NPC的话；幸运值高，关键时刻适合用「烧幸运」救场。'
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
      conditions: [],
      notes: '【团队急救后盾】拥有高额急救与医学，队友受伤或陷入重伤/昏迷时可立刻施救，也擅长听墙角与察言观色。'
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
      conditions: [],
      notes: '【前排护卫与破门】血量最厚、格斗与闪避高，适合打头阵推门、正面应对危险与撬锁；理智偏低，见恐怖景象需小心。'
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
      aliases: ['值班室', '门卫室'],
      name: '一楼值班室',
      connectedTo: ['loc_stairwell', 'loc_room_404'],
      publicDescription: '桌上摆着半杯还冒热气的浓茶、一本值班登记簿，墙上挂着全楼备用钥匙串。',
      gmNotes: '登记簿最后一页被撕掉半张，压痕可辨认出“404 钥匙已被周同学借走”。'
    },
    {
      id: 'loc_stairwell',
      aliases: ['消防楼梯', '楼梯间'],
      name: '三楼至四楼消防楼梯',
      connectedTo: ['loc_guard_room', 'loc_room_404'],
      publicDescription: '声控灯全部损坏，越往上走空气越潮湿，墙皮剥落处能听到极其微弱的 19Hz 低频震动。',
      gmNotes: '触发【聆听】困难成功可听出墙内并非水管声，而是像录音带倒放的人声。'
    },
    {
      id: 'loc_room_404',
      aliases: ['404', '404室', '实验室', '404实验室'],
      name: '404 声学隔离实验室',
      connectedTo: ['loc_stairwell', 'loc_guard_room'],
      lockedByClueId: 'clue_guard_log',
      tensionHint: '高频耳鸣与迫近的共鸣失控',
      publicDescription: '厚重隔音门虚掩着，门内暗红色指示灯闪烁，中央摆放着一台仍在运转的改造示波器。',
      gmNotes: '周屿被低频共振催眠在隔音柜后；强行砸毁示波器会让回声实体化，正确做法是找出实验日志里的反相频率。'
    }
  ],
  clocks: [
    {
      id: 'clk_resonance',
      title: '19Hz 共振临界倒计时',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '声学共振失控，全楼玻璃震碎，实验室回声实体化。'
    },
    {
      id: 'clk_campus_patrol',
      title: '校警巡楼到达',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '校警赶到旧理学楼门厅介入调查。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_suqing',
      name: '物理系学姐苏晴',
      attitude: 'wary',
      locationId: 'loc_stairwell',
      publicSummary: '熟悉五年前旧实验楼停用内幕的学姐，言辞闪烁但似乎想阻止惨剧重演。',
      gmAgenda: '隐瞒自己曾参与五年前失败声学实验的过往，若被信任会透露录音带藏匿处。'
    }
  ],
  clues: [
    {
      id: 'clue_guard_log',
      check: { keywords: ['登记簿', '登记本', '值班记录', '登记册'], skills: ['侦查'], difficulty: 'regular' },
      title: '撕碎的值班登记压痕',
      summary: '周屿昨晚十点独自拿走了 404 备用钥匙，备注栏写着“复现19Hz共鸣”。',
      triggerCondition: '搜查值班室登记簿或成功【侦查】'
    },
    {
      id: 'clue_tape_warning',
      check: { keywords: ['苏晴', '学姐', '储物柜', '录音带'], skills: ['心理学', '话术', '侦查'], difficulty: 'regular' },
      title: '学姐藏起的事故录音带',
      summary: '五年前的声学实验并非设备故障，而是记录下了一种会回应人类耳语的异常波段。',
      triggerCondition: '对苏晴使用【心理学】/【话术】或检查三楼储物柜'
    },
    {
      id: 'clue_inverse_freq',
      check: { keywords: ['笔记', '实验日志', '示波器', '反相', '公式'], skills: ['物理学', '图书馆使用', '侦查'], difficulty: 'regular', locationId: 'loc_room_404' },
      title: '反相消除波段公式',
      summary: '笔记本夹层标出反相频率 317Hz。把示波器调到 317Hz，或许就能救出周屿。',
      triggerCondition: '在 404 实验室成功通过【物理学】/【图书馆使用】/【侦查】检定'
    },
    {
      id: 'clue_rescue',
      check: {
        keywords: ['317', '反相频率'], verbs: ['调', '输入', '设置', '抵消', '关闭', '消除', '启动', '救出'],
        skills: ['SAN'], difficulty: 'regular', locationId: 'loc_room_404', requires: 'clue_inverse_freq', sanFailureLoss: '1d4'
      },
      title: '尾声 · 无声的四〇四',
      summary: '反相波抵消了回声。隔音柜后的周屿恢复意识，走廊尽头传来校警的敲门声。',
      triggerCondition: '调谐示波器抵消回声，进行 SAN 检定。成功时救出周屿并收束本幕。'
    }
  ],
  loreEntries: [
    {
      title: '【GM秘密】救援结果', keys: ['317', '反相频率'],
      content: '周屿获救，异常声波消失，本次调查结束。',
      visibility: 'gm_secret', unlockClueId: 'clue_rescue', priority: 160, enabled: true, constant: false
    },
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
  ],
  destinyEvents: [
    {
      id: 'coc_midnight_tape',
      ruleset: 'coc7e-subset',
      kind: 'twist',
      title: '走廊里的第二段录音',
      subtitle: '子夜四〇四',
      description: '应急灯闪到最暗时，墙里的广播自己放了一句只有周屿会叫的外号。',
      effectHint: '听完，或立刻切断广播。',
      choices: [
        { id: 'hear_tape', label: '把句子听完', skill: '聆听', odds: '聆听 ≤ 技能', cost: '多听一秒', payoff: '对上五年前的频率', successMomentum: 1, failureHp: -1 },
        { id: 'cut_power', label: '拔掉楼层广播', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '走廊更黑', payoff: '声音停下，羁绊 +1', successBond: 1 }
      ]
    },
    {
      id: 'coc_midnight_rest',
      ruleset: 'coc7e-subset',
      kind: 'interlude',
      title: '楼梯转角的干电池',
      subtitle: '子夜四〇四 · 插曲',
      description: '有人从口袋里摸出两节还没漏液的电池。手电只能再亮一会儿，或者分给同伴。',
      effectHint: '决定这点光给谁。',
      choices: [
        { id: 'share_cell', label: '分一节给同伴', skill: '说服', odds: '说服 ≤ 技能', cost: '你的手电更暗', payoff: '羁绊 +1', successBond: 1, successMomentum: 1 },
        { id: 'keep_beam', label: '自己留着照门锁', skill: '侦查', odds: '侦查 ≤ 技能', cost: '同伴暂时看不清', payoff: '看清锁的型号', successMomentum: 1 }
      ]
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
    {
      ...structuredClone(DEMO_COC_INVESTIGATOR),
      notes: '【核心调查员】侦查、图书馆使用与撬锁均衡，适合单人开团或作为小队队长搜证开锁。'
    },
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
      conditions: [],
      notes: '【交涉与洞察】高话术与心理学，适合与老管家艾德华周旋、看穿谎言并梳理旧报纸资料。'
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
      conditions: [],
      notes: '【急救与护卫】血厚且医疗技能拉满，既能保护队友对抗突发袭击，也能在重伤时稳住伤势。'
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
      aliases: ['门厅'],
      name: '庄园门厅',
      connectedTo: ['loc_study'],
      publicDescription: '高耸彩绘玻璃窗被暴雨敲打，螺旋木梯通往二楼漆黑走廊。',
      gmNotes: '管家艾德华故意拖延调查员上楼。'
    },
    {
      id: 'loc_study',
      aliases: ['书房'],
      name: '二楼红木书房',
      connectedTo: ['loc_foyer'],
      publicDescription: '反锁的橡木门后摆着庞大红木书桌，壁炉灰烬里似乎有未烧尽的纸角。',
      gmNotes: '书桌暗格内藏有 clue_cult_letter 邪教密信。'
    }
  ],
  clocks: [
    {
      id: 'clk_midnight_rite',
      title: '午夜星辰献祭倒计时',
      current: 1,
      max: 6,
      visibility: 'gm_only',
      onCompleteNote: '地下酒窖祭坛唤醒完成，庄园彻底陷入不可逆异变。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_edward',
      name: '老管家艾德华',
      attitude: 'wary',
      locationId: 'loc_foyer',
      publicSummary: '礼貌而冷峻的庄园老管家，对调查员踏入二楼书房显得格外警惕。',
      gmAgenda: '替庄园主人隐瞒地下室秘密，拖延调查员直到午夜仪式完成。'
    }
  ],
  clues: [
    {
      id: 'clue_cult_letter',
      check: { keywords: ['书桌', '暗格'], skills: ['侦查'], difficulty: 'hard' },
      title: '邪教密信',
      summary: '红木书桌暗格内藏着星辰之智慧会的献祭名单。',
      triggerCondition: '搜索书桌暗格并通过【侦查】困难检定'
    },
    {
      id: 'clue_ghoul_lair',
      check: { keywords: ['酒窖', '地下室'], skills: ['聆听', '侦查'], difficulty: 'regular' },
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

export const MODULE_GREYSTONE_RUINS: ModulePack = {
  id: 'mod_greystone_ruins',
  version: '1.0.0',
  title: '灰岩哨站：哥布林遗迹',
  subtitle: 'D&D 5e 奇幻开黑短团 · 1-3人地城探索',
  recommendedPlayers: '1-3人',
  estimatedDuration: '1.5-2.5小时',
  tags: ['D&D 5e', '奇幻地城', 'd20 检定', '优势劣势'],
  rulesetPackId: 'dnd5e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '商队押送的一枚古代矮人符文匣在灰岩哨站北郊被哥布林斥候劫走。在营地休整的几名初出茅庐冒险者决定接下悬赏，趁夜摸进荒废的太阳石废墟。',
  openingNarration:
    '灰岩哨站营地篝火噼啪作响，斥候队长把一张沾着泥点的悬赏羊皮纸拍在木箱上。北郊林道外的太阳石废墟入口正冒着零星烟气——几名哥布林斥候就在碎石门楼下晃悠，而在那扇刻满失落符文的石门后面，似乎还有更沉重的脚步声。',
  scene: {
    location: '灰岩哨站营地 · 北郊废墟入口',
    time: '秋夜微雨',
    tension: '战备探索'
  },
  characterCard: {
    id: 'char_greystone_dm',
    name: '地下城主 · 太阳石废墟',
    description: '一座被藤蔓覆盖的前哨地城，外部驻扎着狡猾的哥布林伏击者，内殿封存着矮人先祖留下的机关石室。',
    personality: '节奏明快、鼓励战术配合与环境互动，熟练运用 d20 DC、优势/劣势与先攻轮。',
    scenario: '潜入太阳石废墟夺回矮人符文匣。',
    firstMes:
      '斥候队长把悬赏拍在你们面前：“夺回符文匣，每人三十枚金币。趁雨夜哥布林懈怠，现在摸过去正合适。”',
    mesExample: '',
    narrativeGuidance: '根据冒险者 d20 检定与战斗先攻轮推进地城探索，在秘密真相解锁前严禁直白剧透幕后反派。'
  },
  presetInvestigators: [
    {
      id: 'hero_kaelen',
      name: '凯伦·晨星',
      occupation: '人类圣武士 (Lv.1)',
      hp: 12,
      maxHp: 12,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 12,
      ac: 16,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d10' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['感知', '魅力'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 16, 敏捷: 10, 体质: 14, 智力: 10, 感知: 12, 魅力: 15 },
      skills: { 近战攻击: 5, 运动: 5, 游说: 4, 洞悉: 3, 察觉: 1, 医药: 3, 隐匿: 0 },
      inventory: ['长剑', '圣徽盾牌 (+2 AC)', '链甲衫', '治疗药水 (2d4+2)'],
      conditions: [],
      notes: '【前排圣盾坦克】AC 16 与最高生命值，适合冲锋扛伤并用 1 环神术保护队友；新手最不易阵亡的选择。'
    },
    {
      id: 'hero_lyra',
      name: '莱拉·风行',
      occupation: '半精灵游荡者 (Lv.1)',
      hp: 10,
      maxHp: 10,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 14,
      ac: 14,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d8' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['敏捷', '智力'],
      attributes: { 力量: 10, 敏捷: 17, 体质: 12, 智力: 14, 感知: 12, 魅力: 14 },
      skills: { 隐匿: 7, 调查: 4, 察觉: 3, 敏捷豁免: 5, 近战攻击: 5, 魅力欺瞒: 4, 奥秘: 2 },
      inventory: ['双短剑', '盗贼工具组', '皮甲', '钩爪绳索'],
      conditions: [],
      notes: '【潜行斥候与拆陷阱】隐匿 +7、敏捷豁免高，适合抢先探路、发现伏兵与解除地城机关。'
    },
    {
      id: 'hero_elric',
      name: '艾尔里克',
      occupation: '精灵塑能法师 (Lv.1)',
      hp: 8,
      maxHp: 8,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 10,
      ac: 12,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d6' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['智力', '感知'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 8, 敏捷: 14, 体质: 12, 智力: 17, 感知: 13, 魅力: 11 },
      skills: { 奥秘: 5, 调查: 5, 察觉: 3, 洞悉: 3, 敏捷豁免: 2, 隐匿: 2 },
      inventory: ['奥术法杖', '法师护甲卷轴', '火焰箭戏法', '魔导书'],
      conditions: [],
      notes: '【奥秘解密与远程施法】奥秘与调查 +5，擅长解读矮人符文与远程法术输出；HP 偏低请站后排。'
    },
    {
      id: 'hero_seraphina',
      name: '塞拉菲娜',
      occupation: '人类生命牧师 (Lv.1)',
      hp: 10,
      maxHp: 10,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 11,
      ac: 15,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d8' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['感知', '魅力'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 12, 敏捷: 10, 体质: 14, 智力: 11, 感知: 16, 魅力: 13 },
      skills: { 医药: 5, 洞悉: 5, 察觉: 5, 游说: 3, 奥秘: 2, 近战攻击: 3 },
      inventory: ['战锤', '圣徽圆盾', '鳞甲', '治疗神术祷词'],
      conditions: [],
      notes: '【团队治疗与感知雷达】高感知与医药，可施放治疗法术稳住队友血线，也能敏锐察觉暗处伏击。'
    }
  ],
  aiNpcs: [
    {
      id: 'npc_borin',
      name: '矮人向导博林 (AI 队友)',
      roleHint: '曾修筑过灰岩矿道的资深矮人铁匠，认识古老矮人机关符文，但绝不主动替人类做抉择。'
    }
  ],
  locations: [
    {
      id: 'loc_ruins_gate',
      aliases: ['门楼'],
      name: '太阳石碎石门楼',
      connectedTo: ['loc_rune_hall'],
      publicDescription: '两尊风化严重的石像鬼拱卫着拱门，石阶上散落着简陋的骨矛与熄灭了一半的篝火。',
      gmNotes: '两名哥布林哨兵在树冠阴影中打盹，隐匿 DC 12 可偷袭获得先攻优势。'
    },
    {
      id: 'loc_rune_hall',
      aliases: ['锻炉', '密室'],
      name: '矮人锻炉密室',
      connectedTo: ['loc_ruins_gate'],
      publicDescription: '密室中央矗立着半人高的冷铸祭坛，墙壁刻着四盏熄灭的石火盆。',
      gmNotes: '奥秘或调查 DC 15 可发现暗藏符文开关，直接撬动祭坛会触发落石陷阱。'
    }
  ],
  clocks: [
    {
      id: 'clk_goblin_alarm',
      title: '哥布林营地警戒',
      current: 0,
      max: 4,
      visibility: 'public',
      onCompleteNote: '废墟内的哥布林吹响骨号角，全员集结反扑。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_borin_track',
      name: '矮人铁匠博林',
      attitude: 'friendly',
      locationId: 'loc_ruins_gate',
      publicSummary: '熟知先祖矮人机关的向导，对夺回符文匣抱有执念。',
      gmAgenda: '希望确保先祖锻炉不被炸毁。'
    }
  ],
  clues: [
    {
      id: 'clue_goblin_trail',
      check: { keywords: ['门楼', '足迹', '脚印', '鞋印'], skills: ['调查', '察觉'], difficulty: 'regular' },
      title: '哥布林密道脚印',
      summary: '泥土中除了哥布林足迹，还混杂着一双穿着铁靴的巡林客鞋印通向西侧裂隙。',
      triggerCondition: '在门楼附近通过【调查】或【察觉】DC 12'
    },
    {
      id: 'clue_rune_order',
      check: { keywords: ['壁画', '铭文', '火盆', '博林'], skills: ['奥秘', '调查', '游说'], difficulty: 'hard' },
      title: '矮人先祖火盆点火顺序',
      summary: '石柱铭文记载先点燃代表「铁、火、泉」的三枚符文可安全降下保护屏障。',
      triggerCondition: '对锻炉壁画通过【奥秘】DC 15 或询问矮人博林'
    }
  ],
  loreEntries: [
    {
      title: '太阳石废墟公开传说',
      keys: ['废墟', '哥布林', '符文匣', '灰岩镇'],
      content: '百年前矮人曾在此建立矿石圣殿，后来矿脉枯竭便被遗弃在森林边缘。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】镇长护卫才是幕后雇主',
      keys: ['铁靴', '鞋印', '护卫', '真相'],
      content: 'SECRET_DND_PATRON: 劫走符文匣的幕后指使是灰岩镇镇长护卫队副手，他想借哥布林之手开启矮人锻炉里的秘银库。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_goblin_trail',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】矮人机关解锁密语',
      keys: ['火盆', '铭文', '开关', '屏障'],
      content: 'SECRET_DND_RUNE: 若按「铁、火、泉」顺序触碰石盆，可直接解除石棺屏障并获得 +1 精工短斧。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_rune_order',
      priority: 140,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'dnd_greystone_watchfire',
      ruleset: 'dnd5e-subset',
      kind: 'interlude',
      title: '哨站熄火前的一锅汤',
      subtitle: '灰岩哨站',
      description: '北郊的风把营火压矮。队长没回来之前，这锅汤是你们仅有的热气。',
      effectHint: '守夜，或把汤让给伤员。',
      choices: [
        { id: 'soup', label: '先给伤员', skill: '医药', odds: '医药 DC 12', cost: '你还饿着', payoff: '恢复 2 HP，羁绊 +1', difficulty: 'regular', successHp: 2, successBond: 1 },
        { id: 'north_watch', label: '去北栅听风', skill: '察觉', odds: '察觉 DC 12', cost: '离开火堆', payoff: '提前听见斥候', difficulty: 'regular', successMomentum: 1 }
      ]
    },
    {
      id: 'dnd_greystone_glyph',
      ruleset: 'dnd5e-subset',
      kind: 'twist',
      title: '门楣上新亮的矮人符',
      subtitle: '灰岩哨站',
      description: '你们经过时，石门楣自己亮起一枚没人点过的符。光只够读一个词。',
      effectHint: '读，或用手挡住再前进。',
      choices: [
        { id: 'read_glyph', label: '把那个词读出来', skill: '奥秘', odds: '奥秘 DC 15', cost: '可能念错', payoff: '知道机关顺序', difficulty: 'hard', successMomentum: 1 },
        { id: 'cover_glyph', label: '用斗篷罩住再走', skill: '隐匿', odds: '隐匿 DC 12', cost: '没读到词', payoff: '不被光暴露', difficulty: 'regular', successLuck: 0, failureHp: -2 }
      ]
    }
  ]
};

export const MODULE_MIST_HARBOR_EXPRESS: ModulePack = {
  id: 'mod_mist_harbor_express',
  version: '1.0.0',
  title: '雾港末班车：失踪的第七节车厢',
  subtitle: 'CoC 7e 新手友好悬疑列车世界 · 1-4人开黑推荐',
  recommendedPlayers: '1-4人',
  estimatedDuration: '1-2小时',
  tags: ['CoC 7e', '新手首推', '暴风雪山庄', '多人开黑'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '1928年冬夜，开往雾港的蒸汽特快在大雪中突然急停。票根上写着“七号包厢”的乘客凭空消失，而列车员坚持这趟列车从来只有六节车厢。你们必须在拂晓前查明失踪车厢与古老怀表的秘密。',
  openingNarration:
    '刺耳的汽笛撕裂风雪，蒸汽特快在一片白茫茫的荒原铁轨上缓缓停住。餐车吊灯剧烈摇晃了一阵才重新亮起，茶杯里的红茶洒了半桌。穿深蓝制服的列车长额头渗出冷汗，压低声音对你们几位靠近尾部的乘客说：“各位……先别往后走，刚才有人说六号车厢后面多了一扇挂着铜铃的门。”',
  scene: {
    location: '三号暖气餐车',
    time: '1928年冬夜 · 23:15',
    tension: '大雪困车 · 悬疑初起'
  },
  characterCard: {
    id: 'char_mist_express_kp',
    name: '守密人 · 雾港末班车',
    description: '1928年沿海铁路蒸汽特快世界观的守密人，擅长暴风雪封闭空间推理、节奏清晰的新手引导与多人分工协作。',
    personality: '温和清晰、条理分明，对新手会顺带解释检定结果带来的场面变化，严守未解锁秘密。',
    scenario: '暴风雪封锁的雾港蒸汽特快列车，四位素昧平生却各怀专长的乘客联手调查“不存在的第七节车厢”。',
    firstMes:
      '刺耳的汽笛撕裂风雪，蒸汽特快在一片白茫茫的荒原铁轨上缓缓停住。餐车吊灯剧烈摇晃了一阵才重新亮起，茶杯里的红茶洒了半桌。穿深蓝制服的列车长额头渗出冷汗，压低声音对你们几位靠近尾部的乘客说：“各位……先别往后走，刚才有人说六号车厢后面多了一扇挂着铜铃的门。”',
    mesExample: '',
    narrativeGuidance:
      '鼓励 1-4 名玩家按各自职业分工行动（交涉、搜证、修理、护卫），每次旁白自然给出 2-3 个清晰可探索的方向，在解锁线索前严禁剧透第七节车厢真相。'
  },
  presetInvestigators: [
    {
      id: 'inv_train_shenlan',
      name: '沈岚',
      occupation: '铁道周刊调查记者',
      hp: 10,
      maxHp: 10,
      san: 62,
      maxSan: 62,
      mp: 12,
      maxMp: 12,
      luck: 65,
      attributes: { 力量: 45, 体质: 50, 体型: 50, 敏捷: 60, 外貌: 65, 智力: 70, 意志: 60, 教育: 75 },
      skills: { 侦查: 70, 话术: 70, 心理学: 65, 图书馆使用: 60, 聆听: 55, 闪避: 45 },
      inventory: ['记者采访本', '老式折叠相机', '车票存根'],
      conditions: [],
      notes: '【新手最推荐·线索核心】侦查与话术双 70，擅长询问列车长/乘客套话以及搜索车厢细节，幸运高容错大。'
    },
    {
      id: 'inv_train_zhouheng',
      name: '周衡',
      occupation: '随车旅途医师',
      hp: 11,
      maxHp: 11,
      san: 60,
      maxSan: 60,
      mp: 12,
      maxMp: 12,
      luck: 55,
      attributes: { 力量: 50, 体质: 60, 体型: 55, 敏捷: 55, 外貌: 55, 智力: 75, 意志: 60, 教育: 80 },
      skills: { 急救: 75, 医学: 70, 心理学: 60, 侦查: 55, 聆听: 55, 闪避: 45 },
      inventory: ['真皮出诊箱', '镇静嗅盐', '便携体温计'],
      conditions: [],
      notes: '【团队急救与验伤】全队唯一专业医疗手，负责急救回血、检查乘客异常体征与安抚受惊人物。'
    },
    {
      id: 'inv_train_tangyue',
      name: '唐岳',
      occupation: '蒸汽机车机械师',
      hp: 12,
      maxHp: 12,
      san: 58,
      maxSan: 58,
      mp: 11,
      maxMp: 11,
      luck: 60,
      attributes: { 力量: 65, 体质: 65, 体型: 60, 敏捷: 60, 外貌: 45, 智力: 70, 意志: 55, 教育: 65 },
      skills: { 机械维修: 75, 撬锁: 65, 侦查: 60, 聆听: 60, 格斗: 50, 闪避: 50 },
      inventory: ['万能扳手', '铜制机油灯', '铁路检修图'],
      conditions: [],
      notes: '【开锁与机械专家】擅长检修制动阀、撬开反锁车门和识破车厢结构机关，非常适合多人配合开路。'
    },
    {
      id: 'inv_train_luzhao',
      name: '陆昭',
      occupation: '商行退伍护卫',
      hp: 13,
      maxHp: 13,
      san: 55,
      maxSan: 55,
      mp: 10,
      maxMp: 10,
      luck: 50,
      attributes: { 力量: 75, 体质: 70, 体型: 65, 敏捷: 65, 外貌: 50, 智力: 55, 意志: 55, 教育: 55 },
      skills: { 格斗: 70, 闪避: 65, 威吓: 60, 聆听: 55, 侦查: 50, 潜行: 50 },
      inventory: ['硬木防身手杖', '防风煤油灯', '备用绷带'],
      conditions: [],
      notes: '【前排护卫与警戒】最高生命值与格斗/闪避，遇突发袭击时负责顶在最前面保护队友或震慑可疑分子。'
    }
  ],
  aiNpcs: [
    {
      id: 'npc_conductor_he',
      name: '列车长何叔 (AI 角色)',
      roleHint: '跑了二十年雾港线的老列车长，嘴上说按章办事，但对十年前沉雾隧道事故心有余悸。'
    }
  ],
  locations: [
    {
      id: 'loc_dining_car',
      aliases: ['餐车', '三号车厢'],
      name: '三号暖气餐车',
      connectedTo: ['loc_sleeper_car', 'loc_conductor_cabin'],
      publicDescription: '铺着暗红桌布的温暖车厢，窗外大雪拍打玻璃，角落里留着一只无人认领的铜扣行李箱。',
      gmNotes: '行李箱暗扣内有十年前旧票根，列车长何叔正站在这里安抚乘客。'
    },
    {
      id: 'loc_sleeper_car',
      aliases: ['卧铺', '六号车厢', '尾厢'],
      name: '六号头等卧铺车厢',
      connectedTo: ['loc_dining_car', 'loc_conductor_cabin', 'loc_car_seven'],
      publicDescription: '走廊窄长而寂静，尽头紧闭的铁门把手挂着一枚结满冰霜的黄铜摇铃，门缝渗出冷雾。',
      gmNotes: '未拿到列车调度日志与铜钥匙线索前，无法推开前往第七节车厢的封锁门。'
    },
    {
      id: 'loc_conductor_cabin',
      aliases: ['列车长室', '调度室', '值班室'],
      name: '列车长调度室',
      connectedTo: ['loc_dining_car', 'loc_sleeper_car'],
      publicDescription: '墙上挂着雾港铁路时刻表与各节车厢备用钥匙板，桌上摊开一本泛黄的行车日志。',
      gmNotes: '查阅行车日志或机械检修记录可解锁第七节车厢的编组秘密。'
    },
    {
      id: 'loc_car_seven',
      aliases: ['七号车厢', '第七节车厢', '神秘车厢'],
      name: '封锁的第七节车厢',
      connectedTo: ['loc_sleeper_car'],
      lockedByClueId: 'clue_dispatch_log',
      tensionHint: '时间停滞的寒雾与低沉钟摆声',
      publicDescription: '车厢内部陈设停留在十年前的旧式装潢，正中央座钟倒转滴答作响，失踪乘客正呆坐在绒布座上。',
      gmNotes: '将座钟拨回正确时刻或拉断连接制动阀即可令幻象车厢消散并安全救回失踪乘客。'
    }
  ],
  clocks: [
    {
      id: 'clk_blizzard_freeze',
      title: '蒸汽锅炉失压倒计时',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '锅炉彻底熄火，车厢温度骤降，第七节车厢的冷雾开始向全车蔓延。'
    },
    {
      id: 'clk_phantom_bell',
      title: '尾厢铜铃共鸣（仅KP）',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '铜铃响满四声，第七节车厢试图脱离主列车驶入旧沉雾支线。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_conductor_track',
      name: '列车长何叔',
      attitude: 'wary',
      locationId: 'loc_dining_car',
      publicSummary: '神情紧张的老列车长，知道这条铁路线上的一些旧规矩，但不想引发全车恐慌。',
      gmAgenda: '十年前曾亲历第七节车厢脱轨封存事件，若获得调查员信任会主动交出调度室钥匙。'
    },
    {
      id: 'npc_passenger_lin',
      name: '古董商林太太',
      attitude: 'neutral',
      locationId: 'loc_sleeper_car',
      publicSummary: '坐在六号包厢的贵妇，声称自己刚才在走廊听见了十年前失踪弟弟的脚步声。',
      gmAgenda: '随身携带一枚与第七节车厢座钟成对的铜怀表。'
    }
  ],
  clues: [
    {
      id: 'clue_dispatch_log',
      check: { keywords: ['日志', '行车', '时刻表', '行李箱', '调度'], skills: ['侦查', '图书馆使用', '机械维修'], difficulty: 'regular' },
      title: '十年前封存的七号车厢编组单',
      summary: '旧编组单与备用铜钥匙证实：第七节车厢原是十年前在沉雾隧道失事后封存的邮政尾厢，需用铜钥匙打开六号车厢尾门。',
      triggerCondition: '搜查餐车行李箱或调度室行车日志，通过【侦查】/【图书馆使用】/【机械维修】'
    },
    {
      id: 'clue_brass_watch',
      check: { keywords: ['怀表', '林太太', '铜铃', '乘客'], skills: ['心理学', '话术', '侦查'], difficulty: 'regular' },
      title: '停在 23:40 的双生铜怀表',
      summary: '林太太的怀表与尾厢座钟互为校准件——只要把第七节车厢座钟拨正到 23:40，就能切断异常回响。',
      triggerCondition: '在卧铺车厢询问林太太或检查铜铃，通过【心理学】/【话术】/【侦查】'
    },
    {
      id: 'clue_express_finale',
      check: {
        keywords: ['座钟', '23:40', '制动阀', '拨正'],
        verbs: ['拨', '调', '拉', '切断', '停止', '救'],
        skills: ['机械维修', 'SAN'],
        difficulty: 'regular',
        locationId: 'loc_car_seven',
        requiresAll: ['clue_dispatch_log', 'clue_brass_watch'],
        sanFailureLoss: '1d4'
      },
      title: '尾声 · 重归正轨的雾港特快',
      summary: '随着座钟指针停在 23:40，寒雾瞬间消散，失踪乘客安全回到六号车厢，蒸汽机车重新喷出温暖白烟驶向雾港。',
      triggerCondition: '在第七节车厢集齐编组单与怀表线索后拨正座钟或拉断制动阀'
    }
  ],
  loreEntries: [
    {
      title: '雾港夜班特快公开世界观',
      keys: ['雾港', '列车', '蒸汽', '暴风雪', '车厢'],
      content: '1928年沿海铁路网以蒸汽特快连接雾港与内陆大城。冬季暴风雪频发，老车厢仍保留黄铜气灯与机械摇铃。本局强调多人分工搜证与推理，普通对话不扣血，仅在冒险探查或直面异常时由引擎自动掷骰。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】封存七号车厢编组真相',
      keys: ['日志', '七号车厢', '钥匙', '调度'],
      content: 'SECRET_EXPRESS_LOG: 编组单夹层藏着六号尾门铜钥匙，记录了十年前 23:40 沉雾隧道停车事故。拿到后方可进入封锁的第七节车厢。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_dispatch_log',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】双生铜怀表的校准时刻',
      keys: ['怀表', '座钟', '23:40', '林太太'],
      content: 'SECRET_EXPRESS_WATCH: 林太太的怀表指针卡死在 23:40，正是十年前事故发生的瞬间。把第七节车厢倒转的座钟拨至 23:40 可安全解除异常。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_brass_watch',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】列车脱困结局',
      keys: ['座钟', '23:40', '制动阀', '尾声'],
      content: 'SECRET_EXPRESS_END: 座钟归位，异常回响终止，全员与失踪乘客平安抵达雾港站。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_express_finale',
      priority: 160,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'coc_harbor_whistle',
      ruleset: 'coc7e-subset',
      kind: 'hazard',
      title: '第七节车厢的汽笛',
      subtitle: '雾港末班车',
      description: '时刻表上没有这一声。汽笛短得像有人在月台喊一个已经下车的名字。',
      effectHint: '听名字，或拉上车厢门。',
      choices: [
        { id: 'hear_name', label: '听清那个名字', skill: '聆听', odds: '聆听 ≤ 技能', cost: '雾会跟进来', payoff: '对上怀表上的时间', successMomentum: 1, failureHp: -1 },
        { id: 'shut_door', label: '拉上隔门', skill: '力量', odds: '力量 ≤ 技能', cost: '把门轴拉响', payoff: '雾停在门外', failureHp: -1, successBond: 1 }
      ]
    },
    {
      id: 'coc_harbor_berth',
      ruleset: 'coc7e-subset',
      kind: 'interlude',
      title: '卧铺上的一壶温茶',
      subtitle: '雾港末班车 · 插曲',
      description: '列车员留下一壶还温的茶，杯子却比人数少一只。没人承认自己刚才看见了多出来的乘客。',
      effectHint: '把茶分掉，或对着空杯子问。',
      choices: [
        { id: 'share_tea', label: '按活着的人分', skill: '心理学', odds: '心理学 ≤ 技能', cost: '有人会少一口', payoff: '羁绊 +1', successBond: 1, successMomentum: 1 },
        { id: 'ask_empty', label: '问那只空杯子', skill: '话术', odds: '话术 ≤ 技能', cost: '答案可能不是人话', payoff: '得到一句能用的站名', successMomentum: 1, failureLuck: -1 }
      ]
    }
  ]
};

export const MODULE_STARFALL_ACADEMY: ModulePack = {
  id: 'mod_starfall_academy',
  version: '1.0.0',
  title: '星坠学院：失控的秘法钟楼',
  subtitle: 'D&D 5e 新手友好奇幻冒险世界 · 1-4人小队开黑',
  recommendedPlayers: '1-4人',
  estimatedDuration: '1-2小时',
  tags: ['D&D 5e', '新手首推', '奇幻学院', '多人开黑'],
  rulesetPackId: 'dnd5e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '浮空城“星坠学院”每年一度的星象庆典前夜，学院中央的秘法钟楼突然渗出失控的星界魔力，发条魔像开始暴走。四名不同职业的见习冒险者必须在钟声午夜敲响前稳定法阵。',
  openingNarration:
    '银白色的星屑从钟楼尖顶簌簌坠落，学院正门广场的魔法提灯忽明忽暗。教导主任挥动法杖暂时稳住广场屏障，焦急地看向你们四人小队：“钟楼顶层的星象核心松动了！温室和禁书廊里还有两块稳定符石，拜托你们分头协作，在裂隙扩大前修好钟楼！”',
  scene: {
    location: '星坠学院 · 正门星辉广场',
    time: '星象庆典前夜 · 20:30',
    tension: '魔力涌动 · 奇幻冒险'
  },
  characterCard: {
    id: 'char_starfall_dm',
    name: '地下城主 · 星坠学院',
    description: '轻松明快的奇幻魔法学院世界观地下城主，擅长带领新手体验 D&D 5e 的 d20 检定、施法、豁免与团队配合。',
    personality: '生动幽默、节奏明快、鼓励创意解法与小队配合，对新手清晰说明行动风险与结果。',
    scenario: '浮空城星坠学院秘法钟楼失控危机，四人奇幻冒险小队收集符石、对抗发条魔像并修复星象核心。',
    firstMes:
      '银白色的星屑从钟楼尖顶簌簌坠落，学院正门广场的魔法提灯忽明忽暗。教导主任挥动法杖暂时稳住广场屏障，焦急地看向你们四人小队：“钟楼顶层的星象核心松动了！温室和禁书廊里还有两块稳定符石，拜托你们分头协作，在裂隙扩大前修好钟楼！”',
    mesExample: '',
    narrativeGuidance:
      '清晰呈现每位冒险者的职业高光时刻（骑士护卫、法师解谜、斥候潜行、牧师支援），自然给出 2-3 个可选方向与大致风险。'
  },
  presetInvestigators: [
    {
      id: 'hero_star_roland',
      name: '罗兰·银盾',
      occupation: '人类圣盾骑士 (Lv.1)',
      hp: 13,
      maxHp: 13,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 12,
      ac: 16,
      level: 1,
      tempHp: 2,
      hitDice: { current: 1, max: 1, die: '1d10' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['力量', '体质'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 16, 敏捷: 10, 体质: 15, 智力: 10, 感知: 12, 魅力: 14 },
      skills: { 近战攻击: 5, 运动: 5, 游说: 4, 察觉: 2, 洞悉: 3, 隐匿: 0 },
      inventory: ['星铁长剑', '鸢形盾 (+2 AC)', '链甲', '治疗药水 (2d4+2)'],
      conditions: [],
      notes: '【前排抗伤·新手最稳】AC 16 + 临时生命，负责迎击发条魔像、推开重物并替脆皮队友挡刀。'
    },
    {
      id: 'hero_star_vera',
      name: '薇拉·星语',
      occupation: '高等精灵秘术学徒 (Lv.1)',
      hp: 8,
      maxHp: 8,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 11,
      ac: 12,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d6' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['智力', '感知'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 8, 敏捷: 14, 体质: 12, 智力: 17, 感知: 13, 魅力: 11 },
      skills: { 奥秘: 5, 调查: 5, 察觉: 3, 洞悉: 3, 隐匿: 2, 近战攻击: 2 },
      inventory: ['星木法杖', '学院魔导书', '魔法飞弹法术卷轴'],
      conditions: [],
      notes: '【法术与解谜主力】奥秘/调查 +5，擅长破解魔法锁、远程施法；HP 较少注意别冲在最前面。'
    },
    {
      id: 'hero_star_finn',
      name: '菲恩·影步',
      occupation: '半身人灵巧斥候 (Lv.1)',
      hp: 10,
      maxHp: 10,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 15,
      ac: 14,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d8' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['敏捷', '智力'],
      attributes: { 力量: 10, 敏捷: 17, 体质: 12, 智力: 14, 感知: 12, 魅力: 13 },
      skills: { 隐匿: 7, 察觉: 4, 调查: 4, 敏捷豁免: 5, 近战攻击: 5, 魅力欺瞒: 3 },
      inventory: ['短弓与箭袋', '精工匕首', '撬锁工具', '攀爬钩爪'],
      conditions: [],
      notes: '【潜行探路与开锁】隐匿 +7、敏捷豁免高，最适合绕过魔像、发现隐藏机关与远程偷袭。'
    },
    {
      id: 'hero_star_selene',
      name: '塞琳娜',
      occupation: '提夫林星辉牧师 (Lv.1)',
      hp: 10,
      maxHp: 10,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 12,
      ac: 15,
      level: 1,
      tempHp: 0,
      hitDice: { current: 1, max: 1, die: '1d8' },
      deathSaves: { successes: 0, failures: 0 },
      savingThrowProficiencies: ['感知', '魅力'],
      spellSlots: { '1': { current: 2, max: 2 } },
      attributes: { 力量: 12, 敏捷: 10, 体质: 14, 智力: 12, 感知: 16, 魅力: 14 },
      skills: { 医药: 5, 洞悉: 5, 察觉: 5, 游说: 4, 奥秘: 3, 近战攻击: 3 },
      inventory: ['月银权杖', '星辉圣徽', '鳞甲', '治愈药草'],
      conditions: [],
      notes: '【治疗支援与交涉】拥有治疗法术位与高感知，能随时拉起受伤队友，并说服学院里的魔法守卫。'
    }
  ],
  aiNpcs: [
    {
      id: 'npc_owl_pip',
      name: '发条猫头鹰皮普 (AI 队友)',
      roleHint: '学院的机械信使，熟悉各馆近道，喜欢用俏皮语气提醒新手注意法术位和地形。'
    }
  ],
  locations: [
    {
      id: 'loc_star_plaza',
      aliases: ['广场', '正门'],
      name: '星坠学院 · 正门星辉广场',
      connectedTo: ['loc_alchemy_greenhouse', 'loc_forbidden_gallery'],
      publicDescription: '铺满星纹白石的圆形广场，北侧通向玻璃穹顶的炼金温室，东侧连着高耸的禁书廊。',
      gmNotes: '教导主任维持着入口屏障，建议小队先前往温室和禁书廊取回两块稳定符石。'
    },
    {
      id: 'loc_alchemy_greenhouse',
      aliases: ['温室', '炼金温室'],
      name: '月光炼金温室',
      connectedTo: ['loc_star_plaza', 'loc_clocktower_top'],
      publicDescription: '发光藤蔓垂挂在水晶穹顶下，中央花台上悬浮着一枚淡蓝色的「水银稳定符石」，周围徘徊着一具故障的园丁魔像。',
      gmNotes: '隐匿绕过、运动推开或奥秘安抚魔像即可安全拿到水银稳定符石。'
    },
    {
      id: 'loc_forbidden_gallery',
      aliases: ['禁书廊', '图书馆'],
      name: '星象禁书廊',
      connectedTo: ['loc_star_plaza', 'loc_clocktower_top'],
      publicDescription: '漂浮的古籍在书架间盘旋，黄铜讲台上锁着刻有校准星图的「琥珀稳定符石」。',
      gmNotes: '通过奥秘或调查检定可解开讲台星图锁拿到琥珀符石。'
    },
    {
      id: 'loc_clocktower_top',
      aliases: ['钟楼', '顶层', '钟楼顶层'],
      name: '秘法钟楼顶层',
      connectedTo: ['loc_alchemy_greenhouse', 'loc_forbidden_gallery'],
      lockedByClueId: 'clue_mercury_rune',
      tensionHint: '星界风压与旋转巨型齿轮',
      publicDescription: '巨大的黄铜星盘高速旋转，中央裂隙迸射紫色电弧，两处凹槽正等待镶嵌稳定符石。',
      gmNotes: '放入两块符石并通过一次核心校准检定即可关闭裂隙完成本局。'
    }
  ],
  clocks: [
    {
      id: 'clk_arcane_rift',
      title: '秘法裂隙扩张倒计时',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '钟楼魔力溢出，全校进入紧急撤离，必须迎战完全充能的星界守卫。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_dean_aldrich',
      name: '教导主任奥德里奇',
      attitude: 'friendly',
      locationId: 'loc_star_plaza',
      publicSummary: '白须齐胸的老法师，全力信任你们小队，并可提供药水补给。',
      gmAgenda: '隐瞒这次裂隙其实源于一名高年级学徒私改星盘。'
    },
    {
      id: 'npc_golem_warden',
      name: '园丁发条魔像',
      attitude: 'wary',
      locationId: 'loc_alchemy_greenhouse',
      publicSummary: '手持黄铜修枝剪的半失控魔像，会对贸然踏入花台的人发出警报。',
      gmAgenda: '只需念出学院花园口令或精准拆下背部发条即可立刻停机。'
    }
  ],
  clues: [
    {
      id: 'clue_mercury_rune',
      check: { keywords: ['符石', '花台', '魔像', '温室'], skills: ['隐匿', '奥秘', '运动', '察觉'], difficulty: 'regular', locationId: 'loc_alchemy_greenhouse' },
      title: '水银稳定符石与钟楼通行印',
      summary: '你们顺利取回淡蓝色的水银稳定符石，同时获得了开启秘法钟楼顶层电梯的通行印记。',
      triggerCondition: '在月光炼金温室通过【隐匿】/【奥秘】/【运动】/【察觉】DC 12'
    },
    {
      id: 'clue_amber_rune',
      check: { keywords: ['书架', '讲台', '星图', '琥珀', '古籍'], skills: ['奥秘', '调查', '察觉'], difficulty: 'regular', locationId: 'loc_forbidden_gallery' },
      title: '琥珀稳定符石与校准顺序',
      summary: '古籍星图指明须按「水银居左、琥珀居右」嵌入钟楼星盘凹槽才能安全平息裂隙。',
      triggerCondition: '在星象禁书廊通过【奥秘】/【调查】/【察觉】DC 12'
    },
    {
      id: 'clue_starfall_finale',
      check: {
        keywords: ['星盘', '凹槽', '符石', '裂隙', '校准'],
        verbs: ['嵌', '放', '校准', '修复', '关闭', '稳定'],
        skills: ['奥秘', '运动', '调查'],
        difficulty: 'regular',
        locationId: 'loc_clocktower_top',
        requiresAll: ['clue_mercury_rune', 'clue_amber_rune']
      },
      title: '尾声 · 星辉重燃的学院庆典',
      summary: '两枚符石同时亮起金色光晕，紫色裂隙缓缓闭合，钟楼敲响清越的庆典钟声，全校师生向你们欢呼致敬！',
      triggerCondition: '集齐两块符石后，在秘法钟楼顶层嵌入并校准星盘'
    }
  ],
  loreEntries: [
    {
      title: '星坠学院公开世界观',
      keys: ['星坠学院', '浮空城', '钟楼', '魔像', '庆典'],
      content: '星坠学院是一座悬浮在云海之上的奇幻魔法学府，以星象法阵维持浮空与照明。D&D 5e 采用 1d20 + 技能加值对比难度 DC（常规 12、困难 15），掷得越高越容易成功；受伤可用治疗法术、药水或短休/长休恢复。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】水银符石与通行印记',
      keys: ['水银', '符石', '魔像', '温室'],
      content: 'SECRET_STAR_MERCURY: 符石底座刻有钟楼顶层通行符文，取回后小队即可直达秘法钟楼顶层。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_mercury_rune',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】琥珀符石校准法则',
      keys: ['琥珀', '星图', '禁书廊', '校准'],
      content: 'SECRET_STAR_AMBER: 星盘须左水银右琥珀同步嵌入，反插会触发一次轻微电弧反震。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_amber_rune',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】学院危机化解结局',
      keys: ['星盘', '裂隙', '庆典', '结局'],
      content: 'SECRET_STAR_END: 裂隙彻底闭合，学院庆典如期举行，小队荣获「星辉守护者」勋章。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_starfall_finale',
      priority: 160,
      enabled: true,
      constant: false
    }
  ]
};

export const TUTORIAL_MODULE_PACK: ModulePack = {
  id: 'mod_tutorial_watch',
  version: '1.0.0',
  title: '新手实训：失窃的星铜怀表',
  subtitle: '2 分钟交互式跑团教学任务 · 含调查检定、探索移动与真实对抗实战',
  recommendedPlayers: '1人实训 / 1-2人',
  estimatedDuration: '5-10分钟',
  tags: ['CoC 7e', '交互式教程', '实战演练', '零门槛'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '老城区钟表铺珍藏的“星铜怀表”刚刚在打烊前失窃！在这场 5 步实战教学任务中，你将亲手完成一次自由行动宣言、一次 1d100 侦查检定、一次地图探索移动、一场真刀真枪的战斗对抗，并领取专属「新手毕业调查员」战报称号。',
  openingNarration:
    '黄昏细雨敲打着老钟表铺的玻璃窗，柜台后的玻璃罩已经被砸开了一道缺口。老钟表匠陈伯急得直搓手：“那枚祖传的星铜怀表刚刚还在！我听见后门储藏室方向有急促的脚步声，地上还撒落了一串发亮的铜粉——调查员，快帮我看看现场！”',
  scene: {
    location: '钟表铺前厅',
    time: '黄昏微雨 · 18:10',
    tension: '实训启程 · 追查窃贼'
  },
  characterCard: {
    id: 'char_tutorial_kp',
    name: '实训导师 · 守密人',
    description: '耐心风趣的新手实训守密人，擅长带领玩家完成首次调查检定与实战对抗。',
    personality: '鼓励探索、反馈清晰、节奏明快',
    scenario: '失窃案刚发生的老城区钟表铺，前厅与后方储藏室相连。',
    firstMes:
      '黄昏细雨敲打着老钟表铺的玻璃窗，柜台后的玻璃罩已经被砸开了一道缺口。老钟表匠陈伯急得直搓手：“那枚祖传的星铜怀表刚刚还在！我听见后门储藏室方向有急促的脚步声，地上还撒落了一串发亮的铜粉——调查员，快帮我看看现场！”',
    mesExample: '',
    narrativeGuidance: '保持轻快有代入感的电影化描写，每轮只回应玩家刚刚这一步的即时画面与陈伯的反应，严格停留在当前房间并把下一步选择权留给玩家；绝不替玩家自动进入储藏室、跳过检定或直接擒获窃贼。'
  },
  presetInvestigators: [
    {
      id: 'inv_tutorial_linxiao',
      name: '林晓',
      occupation: '见习私家侦探',
      hp: 12,
      maxHp: 12,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 70,
      attributes: { 力量: 60, 体质: 60, 体型: 60, 敏捷: 65, 外貌: 60, 智力: 70, 意志: 65, 教育: 65 },
      skills: { 侦查: 80, 格斗: 75, 闪避: 60, 聆听: 65, 急救: 65, 说服: 60 },
      inventory: ['黄铜手电', '橡木警棍 (1d6+1)', '急救包'],
      conditions: [],
      notes: '【新手实训专用卡】侦查 80、格斗 75、幸运 70，装备齐全，轻松体验调查搜证与近身对抗全流程！'
    }
  ],
  aiNpcs: [
    { id: 'npc_tutorial_mentor', name: '助手小墨', roleHint: '热心的见习助手，会主动鼓励新手并在关键时刻提供协助建议。' }
  ],
  locations: [
    {
      id: 'loc_watch_front',
      aliases: ['前厅', '表铺', '钟表铺'],
      name: '钟表铺前厅',
      publicDescription: '被砸裂的玻璃展柜旁散落着淡淡的金色星铜粉末，一条脚印径直通往后方储藏室木门。',
      gmNotes: '实训起点，玩家可先侦查再前往储藏室。',
      connectedTo: ['loc_watch_storage']
    },
    {
      id: 'loc_watch_storage',
      aliases: ['储藏室', '后屋', '后室', '后门'],
      name: '老旧储藏室',
      publicDescription: '堆满钟摆与零件箱的昏暗后室，窗台旁闪过一道握着闪亮怀表的黑影！',
      gmNotes: '实训对抗点：偷表贼影卫藏身于此。',
      connectedTo: ['loc_watch_front']
    }
  ],
  clues: [
    {
      id: 'clue_watch_powder',
      title: '星铜粉末与湿鞋印',
      summary: '柜台下的泥鞋印还很新鲜，顺着星铜粉末的痕迹一路延伸进后方的「老旧储藏室」，窃贼还没走远！',
      triggerCondition: '在钟表铺前厅进行【侦查】检定或搜索柜台周围',
      check: {
        keywords: ['展柜', '粉末', '铜粉', '鞋印', '脚印', '侦查', '柜台', '观察', '搜查', '玻璃', '地上', '现场', '痕迹'],
        skills: ['侦查'],
        difficulty: 'regular',
        locationId: 'loc_watch_front'
      }
    }
  ],
  clocks: [
    {
      id: 'clk_thief_escape',
      title: '窃贼翻窗逃脱倒计时',
      current: 0,
      max: 4,
      visibility: 'public',
      onCompleteNote: '窃贼趁雨夜翻窗逃走，但留下了关键怀表链。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_chenbo',
      name: '老钟表匠陈伯',
      attitude: 'friendly',
      locationId: 'loc_watch_front',
      publicSummary: '焦急却信任你的老人，正守在碎裂的展柜前盼望你追回星铜怀表。',
      gmAgenda: '若玩家成功击败偷表贼并带回怀表，会赠送一枚刻有星纹的幸运怀表挂饰。'
    }
  ],
  loreEntries: [
    {
      title: '老钟表铺公开背景',
      keys: ['怀表', '钟表铺', '陈伯', '前厅'],
      content: '陈伯的钟表铺已经开了三十年，失窃的星铜怀表每逢整点会发出清脆的星铃声。',
      visibility: 'public',
      unlockClueId: null,
      priority: 100,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】储藏室里的偷表贼',
      keys: ['储藏室', '铜粉', '鞋印', '窃贼'],
      content: '一名身手毛躁的黑衣偷表贼正躲在储藏室木箱后面撬窗，怀里揣着星铜怀表，只要正面制服他就能圆满破案！',
      visibility: 'gm_secret',
      unlockClueId: 'clue_watch_powder',
      priority: 150,
      enabled: true,
      constant: false
    }
  ]
};

export const MODULE_FOG_LIGHTHOUSE: ModulePack = {
  id: 'mod_fog_lighthouse',
  version: '1.0.0',
  title: '雾灯守望塔：沉雾中的回声',
  subtitle: 'CoC 7e 经典海洋孤岛悬疑 · 致敬公版克苏鲁海雾奇谭 · 1-4人调查',
  recommendedPlayers: '1-4人',
  estimatedDuration: '1-2小时',
  tags: ['CoC 7e', '海洋悬疑', '开源公版灵感', '孤岛密室'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '1928年秋，孤悬灰岬礁石的百年灯塔在浓雾夜突然熄灭，老守塔人失踪，海蚀洞深处每隔七拍便传出低沉的黄铜雾号回响。在大潮彻底淹没栈桥之前，你们必须登上塔顶查明真相、重燃菲涅耳巨灯。',
  openingNarration:
    '咸湿的浓雾把灰岬岛裹得严严实实，老旧的蒸汽驳船刚靠上湿滑木栈桥，塔顶那束照耀了半个世纪的暖黄光柱便戛然而止。岸边提着防风油灯的老船夫老陈脸色发白：“海因茨那老头从不误班……你们听，海礁底下每隔七拍响一声的，绝不是咱们码头的雾号！”',
  scene: {
    location: '灰岬栈桥与驳船屋',
    time: '1928年深秋 · 21:30',
    tension: '大潮将至 · 雾灯熄灭'
  },
  characterCard: {
    id: 'char_lighthouse_kp',
    name: '灰岬守密人 · 海雾志',
    description: '冷峻、充满海风盐味与维多利亚海洋怪谈氛围的克苏鲁守密人。',
    personality: '克制沉稳、注重声景与潮汐压迫感、不替玩家越俎代庖',
    scenario: '大潮渐涨的孤岛灯塔与潮汐海蚀洞，浓雾隔绝了与本土港口的视觉联系。',
    firstMes:
      '咸湿的浓雾把灰岬岛裹得严严实实，老旧的蒸汽驳船刚靠上湿滑木栈桥，塔顶那束照耀了半个世纪的暖黄光柱便戛然而止。岸边提着防风油灯的老船夫老陈脸色发白：“海因茨那老头从不误班……你们听，海礁底下每隔七拍响一声的，绝不是咱们码头的雾号！”',
    mesExample: '',
    narrativeGuidance: '突出海潮拍礁、菲涅耳棱镜微光与七拍低频雾号的听觉细节；每轮结尾留下清晰可查的对象。'
  },
  presetInvestigators: [
    {
      id: 'inv_lh_shenyan',
      name: '沈砚',
      occupation: '海事测绘员',
      hp: 12,
      maxHp: 12,
      san: 62,
      maxSan: 62,
      mp: 12,
      maxMp: 12,
      luck: 65,
      attributes: { 力量: 60, 体质: 65, 体型: 60, 敏捷: 60, 外貌: 55, 智力: 75, 意志: 60, 教育: 70 },
      skills: { 侦查: 75, 机械维修: 70, 聆听: 65, 图书馆使用: 60, 潜行: 55, 心理学: 50, 说服: 55, 闪避: 55 },
      inventory: ['防风手电', '黄铜测绘罗盘', '急救绷带'],
      conditions: [],
      notes: '【全能测绘与机械主手】精通侦查、机械维修与潮汐海图，能拆解菲涅耳棱镜机芯并识破建筑暗门。'
    },
    {
      id: 'inv_lh_luzhiwei',
      name: '陆知微',
      occupation: '海洋民俗学者',
      hp: 11,
      maxHp: 11,
      san: 68,
      maxSan: 68,
      mp: 14,
      maxMp: 14,
      luck: 60,
      attributes: { 力量: 45, 体质: 55, 体型: 50, 敏捷: 60, 外貌: 65, 智力: 80, 意志: 70, 教育: 80 },
      skills: { 图书馆使用: 80, 心理学: 75, 说服: 70, 侦查: 65, 聆听: 65, 机械维修: 50, 神秘学: 65, 闪避: 55 },
      inventory: ['防水笔记本', '煤油提灯', '安神嗅盐'],
      conditions: [],
      notes: '【文献破译与交涉主力】高理智与高图书馆/心理学，擅长安抚受惊目击者并破译古代海图铭文。'
    },
    {
      id: 'inv_lh_xuhang',
      name: '许航',
      occupation: '退役港口救生员',
      hp: 13,
      maxHp: 13,
      san: 58,
      maxSan: 58,
      mp: 10,
      maxMp: 10,
      luck: 65,
      attributes: { 力量: 75, 体质: 75, 体型: 65, 敏捷: 65, 外貌: 50, 智力: 60, 意志: 60, 教育: 55 },
      skills: { 格斗: 70, 闪避: 65, 急救: 70, 侦查: 65, 聆听: 65, 机械维修: 60, 图书馆使用: 50, 说服: 50 },
      inventory: ['防水强光手电', '救生缆绳', '急救包', '防身船桨'],
      conditions: [],
      notes: '【风浪前排与急救盾牌】最高生命与急救能力，擅长在涨潮礁石间拉起同伴并顶住正面突发险情。'
    }
  ],
  aiNpcs: [
    { id: 'npc_lh_sailor_ai', name: '见习海员阿铭', roleHint: '随船登岛的年轻水手，熟悉潮汐表，会在风浪大时主动递来绳索与照明协助。' }
  ],
  locations: [
    {
      id: 'loc_lh_dock',
      aliases: ['栈桥', '码头', '驳船屋'],
      name: '灰岬栈桥与驳船屋',
      connectedTo: ['loc_lh_watchroom'],
      publicDescription: '浪花拍打着长满藤壶的木桩，驳船屋铁钩上挂着件还滴着海水的旧油布雨衣，通向灯塔的石阶没入浓雾。',
      gmNotes: '老船夫老陈在此等待，雨衣口袋里藏着被海水泡软的半张值班换防纸条。'
    },
    {
      id: 'loc_lh_watchroom',
      aliases: ['值班室', '底层', '灯塔一楼'],
      name: '灯塔底层值班室',
      connectedTo: ['loc_lh_dock', 'loc_lh_lantern', 'loc_lh_seacave'],
      publicDescription: '厚重的铸铁旋转楼梯直冲塔顶，桌上摊着浸满咸水的《灰岬值班日志》，墙角一扇锈铁暗门直通礁石下层。',
      gmNotes: '查阅值班日志可查明守塔人下海蚀洞的潮汐口令与暗门铁栓位置。'
    },
    {
      id: 'loc_lh_lantern',
      aliases: ['灯室', '塔顶', '菲涅耳灯室'],
      name: '塔顶菲涅耳灯室',
      connectedTo: ['loc_lh_watchroom'],
      tensionHint: '狂风呼啸、棱镜静止',
      publicDescription: '巨大的多层玻璃菲涅耳棱镜沉默停转，发条传动轴被一根刻满海螺纹的青铜楔子强行卡死。',
      gmNotes: '取下青铜楔子并重新上弦即可恢复强光，强光能驱散海蚀洞口的异象迷雾。'
    },
    {
      id: 'loc_lh_seacave',
      aliases: ['海蚀洞', '潮汐洞', '礁石下层'],
      name: '潮汐海蚀洞',
      connectedTo: ['loc_lh_watchroom'],
      lockedByClueId: 'clue_lh_logbook',
      tensionHint: '七拍低频雾号轰鸣',
      publicDescription: '海水漫过膝盖，洞壁嵌着一只半埋在贝壳岩里的古旧黄铜雾号共鸣腔，每七拍震颤一次，老守塔人昏迷在干礁台上。',
      gmNotes: '利用棱镜光束角度或打断七拍共鸣腔即可安全带回老守塔人并平息迷雾回声。'
    }
  ],
  clocks: [
    {
      id: 'clk_spring_tide',
      title: '大潮漫礁倒计时',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '海水彻底没过海蚀洞口与低栈桥，撤离与救援窗口变得极其紧迫。'
    },
    {
      id: 'clk_deep_echo',
      title: '七拍雾号共鸣（仅KP）',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '海面下某种古老回声顺着雾号频率靠近灰岬外礁。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_boatman_lao',
      name: '老船夫老陈',
      attitude: 'wary',
      locationId: 'loc_lh_dock',
      publicSummary: '在灰岬跑了三十年补给船的老船夫，紧攥着煤油灯不肯离开驳船半步。',
      gmAgenda: '十年前曾听过同样的七拍雾号，若调查员耐心交涉并安抚他，会透露海蚀洞退潮暗道的年份记号。'
    },
    {
      id: 'npc_apprentice_zhou',
      name: '实习守塔员小周',
      attitude: 'neutral',
      locationId: 'loc_lh_watchroom',
      publicSummary: '躲在铸铁楼梯阴影里的年轻人，耳朵塞着棉花，眼神惊魂未定。',
      gmAgenda: '亲眼看到灯室棱镜被神秘海雾冻住，知道塔顶备用火油与黄铜扳手的藏处。'
    }
  ],
  clues: [
    {
      id: 'clue_lh_logbook',
      check: {
        keywords: ['日志', '值班', '桌上', '账本', '潮汐', '暗门', '铁门', '记录'],
        skills: ['图书馆使用', '侦查', '聆听'],
        difficulty: 'regular',
        locationId: 'loc_lh_watchroom'
      },
      title: '浸水的值班日志与暗门栓法',
      summary: '日志最后一页潦草写着：“雾号每七拍共鸣一次，非灯塔器械所致。我从值班室北墙暗门下潮汐海蚀洞切断共鸣腔——顺时针旋三圈开栓。”',
      triggerCondition: '在灯塔底层值班室检查值班日志或北墙暗门'
    },
    {
      id: 'clue_lh_lens',
      check: {
        keywords: ['棱镜', '灯室', '发条', '青铜', '楔子', '灯芯', '传动'],
        skills: ['机械维修', '侦查'],
        difficulty: 'regular',
        locationId: 'loc_lh_lantern'
      },
      title: '卡死菲涅耳棱镜的青铜楔',
      summary: '卡住传动轴的青铜楔刻着与海蚀洞共鸣腔同源的七道波纹，只要拔出楔子重燃主灯，强光束就能向下折射压制洞内低频回响。',
      triggerCondition: '在塔顶菲涅耳灯室检查传动轴与棱镜机构'
    },
    {
      id: 'clue_lh_horn',
      check: {
        keywords: ['雾号', '共鸣', '海蚀洞', '节拍', '贝壳', '声音', '老守塔人'],
        skills: ['聆听', '侦查', '机械维修'],
        difficulty: 'regular',
        locationId: 'loc_lh_seacave'
      },
      title: '七拍黄铜共鸣腔的止音阀',
      summary: '古旧共鸣腔并非怪物本身，而是百年前失事沉船留下的海潮扩音管；只要封堵进气石缝并配合塔顶强光，就能彻底截断诡异回声。',
      triggerCondition: '在潮汐海蚀洞观察共鸣腔结构或辨识七拍回声来源'
    },
    {
      id: 'clue_lh_finale',
      check: {
        keywords: ['重燃', '止音', '主灯', '救出', '封堵', '雾灯', '切断'],
        verbs: ['修', '点亮', '封', '拉', '救', '重启', '切断'],
        skills: ['机械维修', '侦查', '图书馆使用'],
        difficulty: 'regular',
        locationId: 'loc_lh_seacave',
        requiresAll: ['clue_lh_logbook', 'clue_lh_lens']
      },
      title: '尾声 · 划破浓雾的金色灯柱',
      summary: '止音石阀合拢的瞬间，塔顶菲涅耳主灯轰然重燃！金色光柱刺穿灰岬浓雾，七拍回响沉入海底，你们扶着苏醒的老守塔人安全登上返航驳船。',
      triggerCondition: '掌握日志与棱镜真相后，在潮汐海蚀洞封堵共鸣腔并救回守塔人'
    }
  ],
  loreEntries: [
    {
      title: '灰岬灯塔公开背景',
      keys: ['灰岬', '灯塔', '雾号', '大潮', '菲涅耳'],
      content: '灰岬灯塔建于 1874 年，屹立在黑礁海岬顶端，是周边三十海里唯一依靠大型菲涅耳水晶棱镜导航的孤岛灯塔。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】潮汐暗门与日志真相',
      keys: ['暗门', '日志', '海蚀洞', '老守塔人'],
      content: 'SECRET_LH_LOG: 老守塔人海因茨独自下海蚀洞试图堵住异常共鸣管，因低频震荡晕倒在干礁台上，尚未遇难。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_lh_logbook',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】青铜楔与棱镜共振',
      keys: ['青铜楔', '棱镜', '传动轴'],
      content: 'SECRET_LH_LENS: 青铜楔是被狂潮卷入通风井后卡住齿轮的古老沉船部件，移除后棱镜可立刻恢复旋转。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_lh_lens',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】共鸣腔止音法',
      keys: ['共鸣腔', '止音阀', '七拍'],
      content: 'SECRET_LH_HORN: 封住海蚀洞北侧气孔即可彻底打断七拍声波共振，避免深海异物被持续吸引。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_lh_horn',
      priority: 155,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】灰岬脱困结局',
      keys: ['重燃', '返航', '尾声'],
      content: 'SECRET_LH_END: 雾灯重亮，浓雾退散，老守塔人获救并把刻着星罗盘的黄铜钥匙赠予调查员。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_lh_finale',
      priority: 160,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'coc_lh_blackout',
      ruleset: 'coc7e-subset',
      kind: 'hazard',
      title: '海雾骤然扑灭提灯',
      subtitle: '雾灯守望塔 · 昏暗突袭',
      description: '一阵带着冰冷鱼腥味的穿堂海风灌进螺旋楼梯，走廊壁灯瞬间全灭，四周陷入伸手不见五指的浓黑！',
      effectHint: '场景陷入昏暗；先点亮随身手电或趁机摸黑稳住脚步。',
      triggersDarkness: true,
      choices: [
        { id: 'brace_rail', label: '扶紧铁栏辨向', skill: '聆听', odds: '聆听 ≤ 技能', cost: '视野暂时受限', payoff: '听清下方潮声方向，势头 +1', successMomentum: 1, failureHp: -1 },
        { id: 'calm_breath', label: '稳住心神护住灯油', skill: '侦查', odds: '侦查 ≤ 技能', cost: '停步半拍', payoff: '发现墙角反光标记，幸运 +2', successLuck: 2, failureLuck: -1 }
      ]
    },
    {
      id: 'coc_lh_bellbuoy',
      ruleset: 'coc7e-subset',
      kind: 'interlude',
      title: '浓雾里漂来的浮标钟声',
      subtitle: '雾灯守望塔 · 潮汐插曲',
      description: '外礁航道浮标在浪峰间叮当作响，节奏竟与你们的心跳慢慢合拍。同伴递来一小壶滚烫姜茶。',
      effectHint: '分饮暖身，或借钟声测算离大潮还剩几刻钟。',
      choices: [
        { id: 'share_tea', label: '分饮热姜茶', skill: '说服', odds: '说服 ≤ 技能', cost: '停下片刻', payoff: '彼此信赖加深，羁绊 +1、HP +1', successHp: 1, successBond: 1 },
        { id: 'time_tide', label: '凭钟声测算潮位', skill: '图书馆使用', odds: '图书馆使用 ≤ 技能', cost: '凝神默算', payoff: '抢出一段安全空窗，势头 +1', successMomentum: 1, failureLuck: -1 }
      ]
    }
  ]
};

export const MODULE_ACORN_BELL: ModulePack = {
  id: 'mod_acorn_bell',
  version: '1.0.0',
  title: '微光鼠堡：失落的橡果钟',
  subtitle: 'D&D 5e 微缩童话奇幻冒险 · 致敬 CC-BY 开源佳作 Mausritter / Cairn · 1-4人',
  recommendedPlayers: '1-4人',
  estimatedDuration: '45-90分钟',
  tags: ['D&D 5e', '微缩童话', '开源CC灵感', '轻松奇幻'],
  rulesetPackId: 'dnd5e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '霜叶镇一年一度召唤萤火虫群过冬的「橡果钟」在黎明前不翼而飞！你们是挥舞绣花针长剑、手提萤火玻璃瓶的勇敢鼠族冒险者，需要穿越苔藓磨坊与发条齿轮阁楼，抢在猫头鹰领主彻底醒来前把钟带回广场！',
  openingNarration:
    '晨露在树根广场的蘑菇路灯上闪着金光，广场中央的藤蔓钟架却空荡荡的——那枚核桃大小的金色橡果钟不见了！磨坊面包师皮普抱着满怀肉桂卷急得直跺脚：“我天没亮就看见一串蘸着面粉的小爪印往苔藓水车磨坊去了，还掉落了一根银白色的猫头鹰绒羽！小侠们，帮帮霜叶镇吧！”',
  scene: {
    location: '树根集市广场',
    time: '霜叶秋晨 · 06:20',
    tension: '轻快启程 · 寻回橡果钟'
  },
  characterCard: {
    id: 'char_acorn_dm',
    name: '微光吟游地下城主',
    description: '充满绘本童话感、机智轻快又带一点奇幻冒险心跳感的地下城主。',
    personality: '生动温暖、善用微缩视角（纽扣盾、顶针头盔、线轴索道）、鼓励创意破局',
    scenario: '隐藏在百年老橡树与废弃水车磨坊间的微缩动物王国，人类物品在这里皆如宏伟奇观。',
    firstMes:
      '晨露在树根广场的蘑菇路灯上闪着金光，广场中央的藤蔓钟架却空荡荡的——那枚核桃大小的金色橡果钟不见了！磨坊面包师皮普抱着满怀肉桂卷急得直跺脚：“我天没亮就看见一串蘸着面粉的小爪印往苔藓水车磨坊去了，还掉落了一根银白色的猫头鹰绒羽！小侠们，帮帮霜叶镇吧！”',
    mesExample: '',
    narrativeGuidance: '多描写松果香、黄铜齿轮、萤火提灯与柔软绒羽等微缩奇幻质感，保持轻松明快又不失紧张节奏。'
  },
  presetInvestigators: [
    {
      id: 'inv_mb_hazel',
      name: '榛果·针剑',
      occupation: '鼠族游侠',
      level: 2,
      ac: 14,
      hp: 16,
      maxHp: 16,
      san: 70,
      maxSan: 70,
      mp: 6,
      maxMp: 6,
      luck: 65,
      attributes: { STR: 12, DEX: 16, CON: 14, INT: 12, WIS: 15, CHA: 12 },
      skills: { 察觉: 5, 隐匿: 5, 运动: 4, 调查: 4, 奥秘: 2, 洞悉: 4, 游说: 3 },
      inventory: ['绣花针细剑 (1d6+3)', '黄铜纽扣盾', '丝线抓钩', '浆果治疗膏'],
      conditions: [],
      notes: '【敏捷侦察与前排剑士】擅长飞檐走壁、追踪爪印与隐匿潜行，遇险时能第一时间架起纽扣盾护住同伴。'
    },
    {
      id: 'inv_mb_tess',
      name: '苔丝·灯芯',
      occupation: '萤火秘术师',
      level: 2,
      ac: 12,
      hp: 13,
      maxHp: 13,
      san: 75,
      maxSan: 75,
      mp: 12,
      maxMp: 12,
      luck: 70,
      spellSlots: { 1: { current: 3, max: 3 } },
      attributes: { STR: 8, DEX: 14, CON: 12, INT: 16, WIS: 14, CHA: 15 },
      skills: { 奥秘: 5, 调查: 5, 游说: 5, 洞悉: 4, 察觉: 4, 隐匿: 3, 运动: 2 },
      inventory: ['萤火玻璃灯瓶', '蒲公英法杖', '蜂蜜治疗药水'],
      conditions: [],
      notes: '【光亮法术与谈判巧手】掌握 1 环萤火秘法与高奥秘/游说，擅长照亮暗阁楼、修复发条机关并与古怪匠人打交道。'
    },
    {
      id: 'inv_mb_acornshield',
      name: '栗壳·橡盾',
      occupation: '鼠族发条卫士',
      level: 2,
      ac: 15,
      hp: 18,
      maxHp: 18,
      san: 65,
      maxSan: 65,
      mp: 6,
      maxMp: 6,
      luck: 60,
      attributes: { STR: 15, DEX: 12, CON: 16, INT: 13, WIS: 13, CHA: 10 },
      skills: { 运动: 5, 察觉: 4, 调查: 4, 奥秘: 4, 隐匿: 3, 游说: 3, 洞悉: 3 },
      inventory: ['发条扳手锤 (1d8+3)', '厚核桃圆盾', '顶针头盔', '蜂蜜治疗药水'],
      conditions: [],
      notes: '【高护甲前排与机关好手】最高生命与 AC 15，顶着核桃圆盾替队友开路并拆解磨坊里的笨重发条机关。'
    }
  ],
  aiNpcs: [
    { id: 'npc_mb_acorn_scout', name: '松鼠斥候阿栗', roleHint: '背着松果背包的急性子向导，最熟悉磨坊横梁上的安全捷径。' }
  ],
  locations: [
    {
      id: 'loc_mb_square',
      aliases: ['广场', '树根广场', '集市'],
      name: '树根集市广场',
      connectedTo: ['loc_mb_mill'],
      publicDescription: '挂满干花灯笼的树洞小集市，钟架下洒着一串雪白面粉脚印，一路延伸进苔藓水车磨坊的矮木门。',
      gmNotes: '面包师皮普在广场等候，检查面粉印可锁定潜入磨坊的线人线索。'
    },
    {
      id: 'loc_mb_mill',
      aliases: ['磨坊', '水车磨坊', '苔藓磨坊'],
      name: '苔藓水车磨坊',
      connectedTo: ['loc_mb_square', 'loc_mb_rafter'],
      publicDescription: '巨大的橡木磨盘缓缓转动，面粉袋堆成高塔，一根发着银光的猫头鹰绒羽卡在通往阁楼的麻绳滑轮上。',
      gmNotes: '检查滑轮绒羽与面粉袋可顺藤摸瓜爬上发条齿轮阁楼并解锁通往猫头鹰旧巢的暗道。'
    },
    {
      id: 'loc_mb_rafter',
      aliases: ['阁楼', '齿轮阁楼', '发条阁楼'],
      name: '发条齿轮阁楼',
      connectedTo: ['loc_mb_mill', 'loc_mb_nest'],
      tensionHint: '齿轮轻响 · 俯瞰整座森林',
      publicDescription: '黄铜齿轮像巨型桥拱横跨半空，老铜甲虫匠人正拧着扳手修补一只停摆的小音乐盒，高处窗棂连着钟楼旧巢。',
      gmNotes: '老铜甲虫知道橡果钟需要塞入松脂木塞才不会在搬运时叮当作响惊醒猫头鹰。'
    },
    {
      id: 'loc_mb_nest',
      aliases: ['旧巢', '猫头鹰巢', '钟楼旧巢'],
      name: '钟楼猫头鹰旧巢',
      connectedTo: ['loc_mb_rafter'],
      lockedByClueId: 'clue_mb_feather',
      tensionHint: '猫头鹰领主浅眠微鼾',
      publicDescription: '厚软的干草与闪亮纽扣筑成的巨大鸟巢里，金灿灿的橡果钟就躺在半睡半醒的猫头鹰领主羽翼旁！',
      gmNotes: '利用松脂消音塞或轻巧隐匿调包即可不惊动领主安全带走橡果钟，赢回秋收庆典！'
    }
  ],
  clocks: [
    {
      id: 'clk_owl_wakes',
      title: '猫头鹰领主苏醒倒计时',
      current: 0,
      max: 6,
      visibility: 'public',
      onCompleteNote: '猫头鹰领主睁开金色圆眼振翅巡视，夺回橡果钟将变得惊险万分！'
    },
    {
      id: 'clk_frost_wind',
      title: '霜风提早降临（仅KP）',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '山谷气温骤降，萤火虫群准备提前南飞。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_baker_pip',
      name: '面包师皮普',
      attitude: 'friendly',
      locationId: 'loc_mb_square',
      publicSummary: '系着白色小围裙的热心鼠族面包师，口袋里永远装着刚出炉的暖呼呼肉桂脆饼。',
      gmAgenda: '其实偷偷看到一只喜鹊学徒把橡果钟叼去了磨坊高处，若被认真询问会送出一块能提振士气的甜脆饼。'
    },
    {
      id: 'npc_beetle_smith',
      name: '老铜甲虫匠人',
      attitude: 'wary',
      locationId: 'loc_mb_rafter',
      publicSummary: '背甲闪着古铜光泽的发条老匠人，讨厌毛手毛脚的访客碰乱他的齿轮工具台。',
      gmAgenda: '只要用专业眼光（奥秘/调查/礼貌游说）赢得他好感，便会拿出特制「蜂蜡消音塞」助小队无声偷回橡果钟。'
    }
  ],
  clues: [
    {
      id: 'clue_mb_crumbs',
      check: {
        keywords: ['面粉', '脚印', '爪印', '钟架', '藤蔓', '广场', '追踪'],
        skills: ['察觉', '调查'],
        difficulty: 'regular',
        locationId: 'loc_mb_square'
      },
      title: '面粉爪印与喜鹊落羽',
      summary: '藤蔓钟架旁不仅有沾着肉桂面粉的爪印，还留着一小截亮蓝色羽毛——真正下手的是给猫头鹰领主搜罗亮晶晶宝物的喜鹊小偷！',
      triggerCondition: '在树根集市广场检查钟架下方与面粉痕迹'
    },
    {
      id: 'clue_mb_feather',
      check: {
        keywords: ['滑轮', '绒羽', '麻绳', '磨盘', '面粉袋', '通道', '阁楼'],
        skills: ['察觉', '调查', '运动'],
        difficulty: 'regular',
        locationId: 'loc_mb_mill'
      },
      title: '滑轮银羽与窗棂暗梯',
      summary: '麻绳滑轮上卡着通往钟楼旧巢的丝线挂钩，顺着发条阁楼最顶端的木齿就能悄无声息溜进猫头鹰领主的鸟巢！',
      triggerCondition: '在苔藓水车磨坊检查滑轮绒羽与高处通道'
    },
    {
      id: 'clue_mb_chime',
      check: {
        keywords: ['齿轮', '音乐盒', '蜂蜡', '消音', '匠人', '机关', '钟舌'],
        skills: ['奥秘', '调查', '游说'],
        difficulty: 'regular',
        locationId: 'loc_mb_rafter'
      },
      title: '蜂蜡消音塞与橡果钟结构',
      summary: '橡果钟只要轻轻一晃就会鸣响惊醒猫头鹰；先用蜂蜡软塞抵住铜钟舌，就能像抱着一枚普通核桃般安静搬走它！',
      triggerCondition: '在发条齿轮阁楼研究音乐盒机关或请教老铜甲虫匠人'
    },
    {
      id: 'clue_mb_finale',
      check: {
        keywords: ['橡果钟', '鸟巢', '偷回', '抱走', '调包', '消音', '领主'],
        verbs: ['拿', '抱', '塞', '偷', '取', '带回', '调包'],
        skills: ['隐匿', '运动', '奥秘', '察觉'],
        difficulty: 'regular',
        locationId: 'loc_mb_nest',
        requiresAll: ['clue_mb_feather', 'clue_mb_chime']
      },
      title: '尾声 · 萤火漫天的霜叶庆典',
      summary: '蜂蜡稳稳锁住钟舌，你们借着丝线抓钩优雅滑回树根广场！清脆的橡果钟声再度敲响，成千上万只金色萤火虫涌入霜叶镇，全镇举起莓果酒向你们欢呼！',
      triggerCondition: '掌握窗棂暗梯与消音诀窍后，在猫头鹰旧巢安全取回橡果钟'
    }
  ],
  loreEntries: [
    {
      title: '霜叶鼠堡公开世界观',
      keys: ['霜叶镇', '橡果钟', '萤火虫', '鼠族', '磨坊'],
      content: '微光鼠堡建立在一株千年老橡树的根洞之间。对只有拇指高的鼠族冒险者而言，一枚黄铜纽扣就是圆盾、一根绣花针便是良剑，充满童趣与勇气。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】喜鹊盗钟线索',
      keys: ['喜鹊', '面粉', '蓝羽'],
      content: 'SECRET_MB_CRUMBS: 喜鹊贪恋亮晶晶的橡果钟，把它献给了钟楼顶层的猫头鹰领主当作贡品。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_mb_crumbs',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】滑轮丝线捷径',
      keys: ['滑轮', '窗棂', '旧巢'],
      content: 'SECRET_MB_FEATHER: 借着滑轮与发条阁楼顶梁，小队可绕过正面危险直接抵达鸟巢侧沿。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_mb_feather',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】蜂蜡消音诀窍',
      keys: ['蜂蜡', '钟舌', '消音'],
      content: 'SECRET_MB_CHIME: 用蜂蜡固定钟舌能让偷钟动作完全无声，大幅降低惊动猫头鹰领主的风险。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_mb_chime',
      priority: 155,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】橡果钟归位结局',
      keys: ['萤火', '庆典', '尾声'],
      content: 'SECRET_MB_END: 橡果钟顺利回归广场，萤火虫群点亮整个霜叶秋夜，小队获封「微光护钟骑士」。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_mb_finale',
      priority: 160,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'dnd_mb_lantern',
      ruleset: 'dnd5e-subset',
      kind: 'boon',
      title: '迷路的金尾萤火虫',
      subtitle: '微光鼠堡 · 奇幻偶遇',
      description: '一只圆滚滚的金尾萤火虫停在你们的纽扣盾牌上，一闪一闪地仿佛在替你们指路。',
      effectHint: '轻声招呼它带路，或给它一点蜂蜜露。',
      choices: [
        { id: 'greet_bug', label: '轻声请它带路', skill: '游说', odds: '1d20 + 游说 ≥ DC 12', cost: '放慢脚步', payoff: '它照亮隐藏捷径，势头 +1', successMomentum: 1, failureHp: 0 },
        { id: 'offer_honey', label: '分一滴蜂蜜露', skill: '察觉', odds: '1d20 + 察觉 ≥ DC 12', cost: '分享口粮', payoff: '队伍士气大振，羁绊 +1、HP +1', successHp: 1, successBond: 1 }
      ]
    },
    {
      id: 'dnd_mb_gust',
      ruleset: 'dnd5e-subset',
      kind: 'twist',
      title: '水车木梁一阵穿堂秋风',
      subtitle: '微光鼠堡 · 高空小惊险',
      description: '磨坊高处的木窗被秋风吹开，面粉像雪花一样扑面扬起，悬在半空的麻绳轻微摇晃！',
      effectHint: '抓稳绳索荡过去，或借面粉看清隐藏风道。',
      choices: [
        { id: 'swing_rope', label: '抓紧麻绳荡跃', skill: '运动', odds: '1d20 + 运动 ≥ DC 12', cost: '脚下一空', payoff: '帅气跃上横梁，势头 +1', successMomentum: 1, failureHp: -1 },
        { id: 'hide_flour', label: '趁粉雾潜行绕柱', skill: '隐匿', odds: '1d20 + 隐匿 ≥ DC 12', cost: '沾满白面粉', payoff: '完美避开上方视线，势头 +1', successMomentum: 1, failureHp: 0 }
      ]
    }
  ]
};

export const MODULE_CELADON_PAWNSHOP: ModulePack = {
  id: 'mod_celadon_pawnshop',
  version: '1.0.0',
  title: '青瓷雨夜：古镇当铺的第七口箱',
  subtitle: 'CoC 7e 1933 民国江南水乡民俗悬疑 · 烟雨古镇与死当秘辛 · 1-4人',
  recommendedPlayers: '1-4人',
  estimatedDuration: '60-120分钟',
  tags: ['CoC 7e', '民国民俗', '江南水乡', '中式悬疑'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '1933 年深秋，江南水乡「青溪镇」连降三日冷雨。百年老当铺「永安典」库房里那七口从未开封的死当樟木箱，在雨水倒流之夜传出咿呀戏腔与算盘拨珠声。老朝奉神色慌张请你们入巷查明真相，抢在子夜潮满前平息古镇异象！',
  openingNarration:
    '冷雨敲打着乌篷船顶，青石巷两旁的红油纸灯笼在积水里摇晃出细碎长影。百年当铺「永安典」的高木门槛前，白发老朝奉程砚秋提着一盏防风煤油灯，声音压得极低：“各位先生小姐，实在瞒不住了——库房最里头那七口光绪年间留下来的死当樟木箱，今夜戌时起竟自己响起了水磨调戏腔，柜台上的黄铜算盘也在没人碰的情况下啪啪落珠！求各位帮老朽走这一趟，千万别让后院戏台的旧事闹出人命……”',
  scene: {
    location: '青石烟雨码头',
    time: '民国廿二年秋雨夜 · 21:15',
    tension: '细雨微凉 · 戏腔隐约'
  },
  characterCard: {
    id: 'char_celadon_kp',
    name: '青溪守密人',
    description: '精通民国江南风物、评弹戏曲、古物典当与含蓄中式志怪氛围的 CoC 7e 守密人。',
    personality: '温润克制、善用青砖黛瓦、油纸灯笼、算盘珠响与水磨调戏腔烘托悬疑感',
    scenario: '1933 年深秋的江南水乡古镇，连日冷雨令河水倒灌青石巷，百年当铺尘封的旧事正悄然浮出水面。',
    firstMes:
      '冷雨敲打着乌篷船顶，青石巷两旁的红油纸灯笼在积水里摇晃出细碎长影。百年当铺「永安典」的高木门槛前，白发老朝奉程砚秋提着一盏防风煤油灯，声音压得极低：“各位先生小姐，实在瞒不住了——库房最里头那七口光绪年间留下来的死当樟木箱，今夜戌时起竟自己响起了水磨调戏腔，柜台上的黄铜算盘也在没人碰的情况下啪啪落珠！求各位帮老朽走这一趟，千万别让后院戏台的旧事闹出人命……”',
    mesExample: '',
    narrativeGuidance: '保持民国中式悬疑的雅致笔触，多描写青瓷冰裂纹、檀香潮气、灯笼水影与老戏台木香；绝不提前剧透地库第七口箱的真相。'
  },
  presetInvestigators: [
    {
      id: 'inv_cp_guchangfeng',
      name: '顾长风',
      occupation: '报社民俗记者',
      hp: 11,
      maxHp: 11,
      san: 65,
      maxSan: 65,
      mp: 13,
      maxMp: 13,
      luck: 65,
      attributes: { STR: 50, CON: 55, SIZ: 55, DEX: 60, APP: 65, INT: 75, POW: 65, EDU: 75 },
      skills: { 侦查: 70, 图书馆使用: 70, 心理学: 65, 说服: 65, 聆听: 60, 机械维修: 50, 潜行: 50, 急救: 45, 格斗: 40, 闪避: 40 },
      inventory: ['防风煤油灯', '安神香囊', '朱砂符纸', '民国折叠相机', '速记采风本'],
      gear: [
        { id: 'inv_cp_gu_lamp', name: '防风煤油灯', kind: 'tool', uses: 3, maxUses: 3, effect: { type: 'clear_darkness' } },
        { id: 'inv_cp_gu_sachet', name: '安神香囊', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'restore_san', amount: 2 } },
        { id: 'inv_cp_gu_talisman', name: '朱砂符纸', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'grant_bonus_die' } }
      ],
      conditions: [],
      notes: '【查档与交涉核心】常年走访江南古镇与老戏班，擅长从残旧当票、族谱和当事人神色中抽丝剥茧。'
    },
    {
      id: 'inv_cp_shenqingwu',
      name: '沈青梧',
      occupation: '古物青瓷修复师',
      hp: 10,
      maxHp: 10,
      san: 70,
      maxSan: 70,
      mp: 14,
      maxMp: 14,
      luck: 60,
      attributes: { STR: 45, CON: 55, SIZ: 50, DEX: 70, APP: 60, INT: 80, POW: 70, EDU: 80 },
      skills: { 侦查: 70, 机械维修: 65, 图书馆使用: 65, 聆听: 60, 心理学: 55, 说服: 55, 急救: 50, 潜行: 45, 格斗: 35, 闪避: 45 },
      inventory: ['防风煤油灯', '朱砂符纸', '急救绷带', '金缮铜錾', '十倍鉴瓷放大镜'],
      gear: [
        { id: 'inv_cp_shen_lamp', name: '防风煤油灯', kind: 'tool', uses: 3, maxUses: 3, effect: { type: 'clear_darkness' } },
        { id: 'inv_cp_shen_talisman', name: '朱砂符纸', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'grant_bonus_die' } },
        { id: 'inv_cp_shen_band', name: '急救绷带', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'heal_hp', notation: '1d3' } }
      ],
      conditions: [],
      notes: '【古器鉴真与机关好手】指尖能辨宋元青瓷釉色与老式暗锁机关，高理智且遇怪异仍能冷静观察。'
    },
    {
      id: 'inv_cp_xuanlan',
      name: '许安澜',
      occupation: '巡捕房见习法医',
      hp: 12,
      maxHp: 12,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 60,
      attributes: { STR: 60, CON: 65, SIZ: 55, DEX: 65, APP: 55, INT: 70, POW: 65, EDU: 70 },
      skills: { 急救: 70, 侦查: 65, 聆听: 60, 格斗: 60, 图书馆使用: 55, 机械维修: 50, 心理学: 55, 说服: 50, 潜行: 55, 闪避: 55 },
      inventory: ['外科医药箱', '防风煤油灯', '安神香囊', '巡捕房黄铜哨'],
      gear: [
        { id: 'inv_cp_xu_med', name: '外科医药箱', kind: 'consumable', uses: 3, maxUses: 3, effect: { type: 'heal_hp', notation: '1d3' } },
        { id: 'inv_cp_xu_lamp', name: '防风煤油灯', kind: 'tool', uses: 3, maxUses: 3, effect: { type: 'clear_darkness' } },
        { id: 'inv_cp_xu_sachet', name: '安神香囊', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'restore_san', amount: 2 } }
      ],
      conditions: [],
      notes: '【护卫与急救支柱】随身携带外科医药箱，既能冷静勘验痕检，也能在突发纸傀袭击时护住文职队友。'
    }
  ],
  aiNpcs: [
    { id: 'npc_cp_alley_watch', name: '更夫老宋', roleHint: '提着铜锣巡巷的本地老人，熟悉古镇水道与百年戏班旧事。' }
  ],
  locations: [
    {
      id: 'loc_cp_pier',
      aliases: ['码头', '青石码头', '水巷', '巷口'],
      name: '青石烟雨码头',
      connectedTo: ['loc_cp_hall'],
      publicDescription: '石拱桥下河水漫过半级青石阶，一艘空乌篷船系在铁环上随浪轻晃，两盏红油纸灯笼映出百年「永安典」斑驳黑漆招牌。',
      gmNotes: '摇橹哑伯在码头廊下躲雨；向前推开高木门槛即可进入永安当铺大堂。'
    },
    {
      id: 'loc_cp_hall',
      aliases: ['大堂', '当铺', '永安典', '柜台'],
      name: '永安当铺大堂',
      connectedTo: ['loc_cp_pier', 'loc_cp_stage', 'loc_cp_vault'],
      tensionHint: '算盘余响 · 青瓷映灯',
      publicDescription: '两米高的紫檀高柜台后整齐码着青瓷瓶罐与成摞泛黄当票，柜台正中的黄铜大算盘停在奇异的数字「七·三·九」，门廊尽头通往雨打天井与后院戏台。',
      gmNotes: '检查柜台旧当票与算盘可获得 clue_cp_tally；大堂西侧铜锁木门通往樟木地库暗室，需水渍暗账铜牌解锁。'
    },
    {
      id: 'loc_cp_stage',
      aliases: ['戏台', '后院', '回廊', '天井'],
      name: '后院戏台回廊',
      connectedTo: ['loc_cp_hall'],
      tensionHint: '雨打芭蕉 · 戏腔回荡',
      publicDescription: '青瓦回廊环绕着一座早已停演的雕花旧戏台，台柱挂着褪色水袖，残破戏折压在青瓷香炉下；评弹娘子白疏影正撑着油纸伞静立廊边。',
      gmNotes: '勘查戏台残谱与香炉可发现 clue_cp_opera；与白疏影交涉可得知第七口箱原本供奉着镇水青瓷匣。'
    },
    {
      id: 'loc_cp_vault',
      aliases: ['地库', '暗室', '樟木库房', '第七口箱'],
      name: '樟木地库暗室',
      connectedTo: ['loc_cp_hall'],
      lockedByClueId: 'clue_cp_tally',
      tensionHint: '潮气逼人 · 七箱齐鸣',
      publicDescription: '潮湿青砖地库内一字排开七口铜包角樟木箱，前六口均贴着完好封条，唯有第七口箱盖微启一线，露出一只泛着天青冷光的镇水青瓷莲花匣与浸水账册。',
      gmNotes: '在此查明水渍暗账并按残谱真言归位青瓷镇水匣，即可平息整座古镇的倒流雨潮与异响！'
    }
  ],
  clocks: [
    {
      id: 'clk_cp_flood',
      title: '青溪河水倒灌水位',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '河水彻底漫过当铺门槛，地库积水齐膝，必须尽快归位镇水青瓷匣。'
    },
    {
      id: 'clk_cp_seven_boxes',
      title: '七口樟木箱共鸣（仅KP）',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '第七口箱中积郁的旧戏班执念苏醒，纸傀沿天井回廊开始游走。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_pawn_master',
      name: '老朝奉程砚秋',
      attitude: 'neutral',
      locationId: 'loc_cp_hall',
      publicSummary: '在永安典守柜四十年的白发老朝奉，手中攥着黄铜钥匙串，眼神里满是愧疚与不安。',
      gmAgenda: '年轻时曾听东家嘱托永不开封第七口死当箱，因近日修缮地库不慎移位了箱内青瓷镇水匣。'
    },
    {
      id: 'npc_opera_singer',
      name: '评弹娘子白疏影',
      attitude: 'wary',
      locationId: 'loc_cp_stage',
      publicSummary: '手抱三弦琴匣、在戏台回廊避雨的青衣女子，自称只是路过寻亲，却对旧戏班曲目了如指掌。',
      gmAgenda: '她是当年戏班班主后人，怀疑当铺私吞了镇水青瓷匣；若调查员以礼相待，会吐露安抚戏腔的尾句唱词。'
    },
    {
      id: 'npc_silent_boatman',
      name: '摇橹哑伯',
      attitude: 'neutral',
      locationId: 'loc_cp_pier',
      publicSummary: '披着棕榈蓑衣的老船夫，虽不能言语，但指节指向河道水位与当铺铜牌时眼神格外清亮。',
      gmAgenda: '记得三十年前大水夜当铺借青瓷匣镇水的旧事，能用手势指出暗室防潮机括的方向。'
    }
  ],
  clues: [
    {
      id: 'clue_cp_tally',
      check: {
        keywords: ['当票', '算盘', '柜台', '账本', '铜牌', '大堂', '暗记'],
        skills: ['侦查', '图书馆使用', '聆听'],
        difficulty: 'regular',
        locationId: 'loc_cp_hall'
      },
      title: '泛黄当票暗记与地库铜牌',
      summary: '高柜暗格里夹着一张光绪廿九年「活当转死当」的青纸票据，注明“七箱镇水，铜牌七三九启地库”，并附带打开西侧地库木门的铜牌挂钩位置。',
      triggerCondition: '在永安当铺大堂勘查高柜当票或黄铜算盘'
    },
    {
      id: 'clue_cp_opera',
      check: {
        keywords: ['戏台', '残谱', '水袖', '香炉', '胭脂', '唱词', '戏腔'],
        skills: ['侦查', '聆听', '心理学'],
        difficulty: 'regular',
        locationId: 'loc_cp_stage'
      },
      title: '戏台残谱与青瓷归位唱词',
      summary: '青瓷香炉下压着一页朱笔圈注的戏班水磨调残谱，末尾记着“青瓷覆莲归北位，三叩檀木雨自收”，正是当年借戏祝祷镇水的口诀。',
      triggerCondition: '在后院戏台回廊检视残破戏折、水袖或香炉'
    },
    {
      id: 'clue_cp_ledger',
      check: {
        keywords: ['暗账', '樟木箱', '第七口', '青瓷匣', '地库', '水渍', '机括'],
        skills: ['侦查', '机械维修', '图书馆使用'],
        difficulty: 'regular',
        locationId: 'loc_cp_vault'
      },
      title: '水渍暗账与错位的莲花机括',
      summary: '第七口箱旁的浸水账本揭露：箱中并非邪物，而是戏班寄存在当铺的「青瓷镇水莲花匣」；上周修缮地库时匠人误把底座旋错半格，令暗渠共鸣才生出诡异戏腔与倒灌潮水。',
      triggerCondition: '在樟木地库暗室查验第七口箱与水渍暗账'
    },
    {
      id: 'clue_cp_seal',
      check: {
        keywords: ['归位', '镇水', '青瓷', '校准', '平息', '莲花', '封箱'],
        verbs: ['归位', '旋', '修', '校准', '合上', '安抚', '封'],
        skills: ['机械维修', '侦查', '图书馆使用'],
        difficulty: 'regular',
        locationId: 'loc_cp_vault',
        requiresAll: ['clue_cp_tally', 'clue_cp_opera']
      },
      title: '尾声 · 雨歇青溪与七箱复宁',
      summary: '随着莲花青瓷匣顺着北位机括咔哒归槽，地库暗渠的低频水鸣戛然而止，外头瓢泼冷雨渐化轻雾。老朝奉与白疏影相视释怀，百年旧约终得圆满。',
      triggerCondition: '掌握当票暗记与残谱唱词后，在樟木地库暗室将青瓷镇水匣旋正归位'
    }
  ],
  loreEntries: [
    {
      title: '青溪古镇与永安典公开背景',
      keys: ['青溪', '永安典', '当铺', '樟木箱', '青瓷'],
      content: '永安典始建于清末，背靠青溪内河暗渠，以公道保管名家书画与戏班行头闻名十里水乡。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】地库铜牌与七三九暗记',
      keys: ['当票', '七三九', '铜牌', '地库'],
      content: 'SECRET_CP_TALLY: 算盘停在七三九并非鬼怪恶作剧，而是老朝奉暗中留给调查员的开锁提示。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_cp_tally',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】旧戏班镇水戏曲真意',
      keys: ['戏腔', '残谱', '水磨调', '镇水'],
      content: 'SECRET_CP_OPERA: 戏腔实为暗渠水流穿过莲花青瓷匣气孔产生的声学谐振，配合戏班执念放大。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_cp_opera',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】错位机括与暗渠真相',
      keys: ['机括', '莲花匣', '暗账'],
      content: 'SECRET_CP_LEDGER: 顺时针校准青瓷底座半格并叩响三声檀木即可闭合暗渠气孔，无需暴力毁箱。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_cp_ledger',
      priority: 155,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】青瓷雨夜圆满结局',
      keys: ['雨歇', '归位', '尾声'],
      content: 'SECRET_CP_END: 倒灌潮水退去，戏班后人白疏影取回先辈信物并向当铺致谢，青溪镇恢复宁静。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_cp_seal',
      priority: 160,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'coc_cp_lantern_out',
      ruleset: 'coc7e-subset',
      kind: 'hazard',
      title: '穿堂冷风吹灭廊下油纸灯',
      subtitle: '青瓷雨夜 · 昏暗骤降',
      description: '天井骤然卷起一阵夹着河腥气的冷风，廊下三盏红油纸灯笼同时熄灭，青砖高墙瞬间没入浓黑雨影！',
      effectHint: '场景立刻陷入昏暗（点亮随身防风煤油灯可驱暗并获得势头 +1），或趁暗稳住阵脚。',
      triggersDarkness: true,
      choices: [
        { id: 'listen_opera', label: '循暗中戏腔辨明方向', skill: '聆听', odds: '聆听 ≤ 技能', cost: '暂陷黑暗', payoff: '精准听清暗渠声源，势头 +1', successMomentum: 1, failureHp: -1 },
        { id: 'guard_counter', label: '背靠紫檀柜台护住同伴', skill: '侦查', odds: '侦查 ≤ 技能', cost: '暂停推进', payoff: '察觉墙角湿印方位，幸运 +3', successLuck: 3, failureLuck: -1 }
      ]
    },
    {
      id: 'coc_cp_opera_echo',
      ruleset: 'coc7e-subset',
      kind: 'interlude',
      title: '天井檐下的一壶碧螺春',
      subtitle: '青瓷雨夜 · 江南插曲',
      description: '雨幕暂歇片刻，老朝奉从炭炉上端来一壶滚烫碧螺春，青瓷盏热气氤氲，将方才的寒意冲散几分。',
      effectHint: '借热茶定神梳理线索，或向身旁同伴分享各自的发现。',
      choices: [
        { id: 'sip_tea', label: '同饮热茶互相定神', skill: '说服', odds: '说服 ≤ 技能', cost: '小憩半刻', payoff: '全队士气稳固，HP +1、羁绊 +1', successHp: 1, successBond: 1 },
        { id: 'check_porcelain', label: '端详青瓷杯底暗款', skill: '图书馆使用', odds: '图书馆使用 ≤ 技能', cost: '凝神细看', payoff: '发现同款窑口线索，势头 +1', successMomentum: 1, failureLuck: -1 }
      ]
    }
  ]
};

export const MODULE_SKY_ARK: ModulePack = {
  id: 'mod_sky_ark',
  version: '1.0.0',
  title: '云海方舟：风蚀浮空城遗迹',
  subtitle: 'D&D 5e 蒸汽魔导飞艇 × 古代云端遗迹史诗轻冒险 · 1-4人',
  recommendedPlayers: '1-4人',
  estimatedDuration: '60-120分钟',
  tags: ['D&D 5e', '飞艇空岛', '蒸汽魔导', '热血轻冒险'],
  rulesetPackId: 'dnd5e-subset',
  defaultMode: 'ai_gm',
  synopsis:
    '百年一遇的古代浮空风车城「苍穹遗庭」在晚霞云海中现身！你们搭乘黄铜螺旋桨飞艇「信风号」靠泊悬桥栈道，必须在高空雷暴与贪婪云盗之前解开发条星象仪、寻回失落的「星帆罗盘」，带领整座浮空城重归航道！',
  openingNarration:
    '晚霞把无边云海染成流动的金铜色，飞艇「信风号」的黄铜螺旋桨在气流中发出雄浑轰鸣。随着铁锚精准扣上浮空城残破的风车栈桥，白胡子老船长巴纳比按住被高空疾风吹歪的皮帽大喊：“小伙子们，看那座悬在云端的日晷天文台！传说里的「星帆罗盘」就在风暴锚室里——但远方云层里已经有红隼云盗的滑翔翼影子，抓紧时间登岛！”',
  scene: {
    location: '「信风号」甲板栈桥',
    time: '赤霞高空 · 17:40',
    tension: '风起云涌 · 登临空岛'
  },
  characterCard: {
    id: 'char_skyark_dm',
    name: '云海领航地下城主',
    description: '充满天空之城浪漫史诗感与明快冒险张力的 D&D 5e 地下城主。',
    personality: '豪迈明朗、画面感极强、善用黄铜风车、浮空石桥、滑翔气流与发条奇观点燃冒险热情',
    scenario: '悬浮于万里云海之上的古代风车浮空遗迹，金色晚霞与远处雷暴云墙并存，云盗与古代发条守卫交错其间。',
    firstMes:
      '晚霞把无边云海染成流动的金铜色，飞艇「信风号」的黄铜螺旋桨在气流中发出雄浑轰鸣。随着铁锚精准扣上浮空城残破的风车栈桥，白胡子老船长巴纳比按住被高空疾风吹歪的皮帽大喊：“小伙子们，看那座悬在云端的日晷天文台！传说里的「星帆罗盘」就在风暴锚室里——但远方云层里已经有红隼云盗的滑翔翼影子，抓紧时间登岛！”',
    mesExample: '',
    narrativeGuidance: '多描绘呼啸高空风声、青苔古风车叶片、黄铜星盘折射的晚霞光柱与轻快热血的团队配合，保持爽快探索节奏。'
  },
  presetInvestigators: [
    {
      id: 'inv_sa_liuli',
      name: '琉璃·星械',
      occupation: '魔导发条机关师',
      level: 2,
      ac: 14,
      hp: 15,
      maxHp: 15,
      san: 75,
      maxSan: 75,
      mp: 12,
      maxMp: 12,
      luck: 65,
      spellSlots: { 1: { current: 3, max: 3 } },
      attributes: { STR: 10, DEX: 14, CON: 14, INT: 17, WIS: 14, CHA: 11 },
      skills: { 奥秘: 6, 调查: 6, 察觉: 4, 运动: 3, 隐匿: 3, 洞悉: 4, 游说: 3 },
      inventory: ['魔导脉冲扳手', '魔导照明晶', '风语药剂', '黄铜测星镜'],
      gear: [
        { id: 'inv_sa_liu_crystal', name: '魔导照明晶', kind: 'tool', uses: 3, maxUses: 3, effect: { type: 'clear_darkness' } },
        { id: 'inv_sa_liu_potion', name: '风语药剂', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'heal_hp', notation: '2d4+2' } },
        { id: 'inv_sa_liu_compass', name: '星尘罗盘', kind: 'tool', uses: 2, maxUses: 2, effect: { type: 'grant_bonus_die' } }
      ],
      conditions: [],
      notes: '【机关破解与光辉施法】掌握 1 环魔导法术与极高奥秘/调查，能直接与古代发条守望偶对话并重修星象仪。'
    },
    {
      id: 'inv_sa_lanfeng',
      name: '岚风·空刃',
      occupation: '飞艇剑舞领航员',
      level: 2,
      ac: 15,
      hp: 18,
      maxHp: 18,
      san: 75,
      maxSan: 75,
      mp: 6,
      maxMp: 6,
      luck: 65,
      attributes: { STR: 14, DEX: 16, CON: 14, INT: 12, WIS: 14, CHA: 13 },
      skills: { 运动: 5, 察觉: 5, 隐匿: 5, 调查: 4, 奥秘: 3, 游说: 4, 洞悉: 4 },
      inventory: ['流风弯刀 (1d8+3)', '风语药剂', '星尘罗盘', '飞艇抓钩绳'],
      gear: [
        { id: 'inv_sa_lan_potion', name: '风语药剂', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'heal_hp', notation: '2d4+2' } },
        { id: 'inv_sa_lan_compass', name: '星尘罗盘', kind: 'tool', uses: 2, maxUses: 2, effect: { type: 'grant_bonus_die' } },
        { id: 'inv_sa_lan_whistle', name: '铜哨信号', kind: 'tool', uses: 2, maxUses: 2, effect: { type: 'grant_momentum' } }
      ],
      conditions: [],
      notes: '【高空突进与领航剑士】擅长荡绳跃过浮空断桥、抢占先手迎击云盗，并借助星尘罗盘校准航道。'
    },
    {
      id: 'inv_sa_chiyu',
      name: '赤羽·云歌',
      occupation: '翼族天空吟游诗人',
      level: 2,
      ac: 13,
      hp: 15,
      maxHp: 15,
      san: 75,
      maxSan: 75,
      mp: 12,
      maxMp: 12,
      luck: 70,
      spellSlots: { 1: { current: 3, max: 3 } },
      attributes: { STR: 10, DEX: 15, CON: 12, INT: 13, WIS: 14, CHA: 17 },
      skills: { 游说: 6, 察觉: 5, 洞悉: 5, 隐匿: 4, 奥秘: 4, 调查: 4, 运动: 3 },
      inventory: ['红羽鲁特琴', '铜哨信号', '风语药剂', '风铃斗篷'],
      gear: [
        { id: 'inv_sa_chi_whistle', name: '铜哨信号', kind: 'tool', uses: 2, maxUses: 2, effect: { type: 'grant_momentum' } },
        { id: 'inv_sa_chi_potion', name: '风语药剂', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'heal_hp', notation: '2d4+2' } },
        { id: 'inv_sa_chi_crystal', name: '魔导照明晶', kind: 'tool', uses: 3, maxUses: 3, effect: { type: 'clear_darkness' } }
      ],
      conditions: [],
      notes: '【交涉与团队激励核心】凭优雅歌喉与铜哨信号提振士气，既能说服云盗暂时休战，也能唤醒古代声纹门扉。'
    }
  ],
  aiNpcs: [
    { id: 'npc_sa_lookout', name: '瞭望手小豆', roleHint: '蹲在信风号桅杆顶端的机灵水手，随时用旗语播报雷暴云墙动向。' }
  ],
  locations: [
    {
      id: 'loc_sa_deck',
      aliases: ['甲板', '信风号', '栈桥', '飞艇'],
      name: '「信风号」甲板栈桥',
      connectedTo: ['loc_sa_bridge'],
      publicDescription: '黄铜铆钉飞艇稳稳停靠在长满青苔的浮空石栈道边，古老青铜风标在夕阳风里微微旋转，前方是挂满残破彩旗的风车悬桥集市。',
      gmNotes: '老船长巴纳比守在甲板，检查石栈道风标可发现安全穿过侧风区的古代航道记号。'
    },
    {
      id: 'loc_sa_bridge',
      aliases: ['悬桥', '风车集市', '集市', '风车桥'],
      name: '风车悬桥集市',
      connectedTo: ['loc_sa_deck', 'loc_sa_observatory'],
      tensionHint: '风帆猎猎 · 云影掠过',
      publicDescription: '三座巨型青铜风车缓缓转动，昔日的云端贸易摊位覆满蒲公英光尘；一尊半埋在藤蔓里的发条守望偶·七号正对着断桥发出柔和蓝光。',
      gmNotes: '检视发条守望偶核心铭文可发现 clue_sa_gear，解锁通往核心锚室的天文台暗门密钥。'
    },
    {
      id: 'loc_sa_observatory',
      aliases: ['天文台', '日晷', '星象台', '星象仪'],
      name: '日晷星象天文台',
      connectedTo: ['loc_sa_bridge', 'loc_sa_core'],
      tensionHint: '晚霞折光 · 星盘待启',
      publicDescription: '露天的汉白玉穹顶下矗立着三层旋转黄铜星盘，金红夕阳透过水晶棱镜在地面投射出闪烁星图，中央石阶向下通往封闭的风暴核心锚室。',
      gmNotes: '解读水晶折光校准法可得 clue_sa_prism；云盗首领红隼也在附近觊觎星帆罗盘。'
    },
    {
      id: 'loc_sa_core',
      aliases: ['锚室', '核心锚室', '风暴锚室', '星帆罗盘'],
      name: '风暴核心锚室',
      connectedTo: ['loc_sa_observatory'],
      lockedByClueId: 'clue_sa_gear',
      tensionHint: '风眼轰鸣 · 星帆闪耀',
      publicDescription: '悬浮蓝晶柱托起整座遗迹的重力核心，晶柱正中的黄铜托架上，散发着温柔星辉的「星帆罗盘」正随雷暴频率剧烈震颤！',
      gmNotes: '结合航道风标与折光校准法稳住星帆罗盘，即可平息雷暴并驾驭浮空城重回晴朗航线！'
    }
  ],
  clocks: [
    {
      id: 'clk_sa_storm',
      title: '高空雷暴云墙逼近',
      current: 1,
      max: 6,
      visibility: 'public',
      onCompleteNote: '雷暴吞没悬桥外沿，甲板气流颠簸，需立刻稳住核心锚室的星帆罗盘。'
    },
    {
      id: 'clk_sa_pirates',
      title: '红隼云盗抢滩倒计时（仅KP）',
      current: 0,
      max: 4,
      visibility: 'gm_only',
      onCompleteNote: '红隼率领云盗滑翔斥候切入天文台，准备强夺星帆罗盘。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_cap_barnaby',
      name: '老船长巴纳比',
      attitude: 'friendly',
      locationId: 'loc_sa_deck',
      publicSummary: '留着蓬松白胡须的传奇飞艇船长，手里紧握黄铜罗盘与烟斗，对队员充满信任。',
      gmAgenda: '熟悉高空风眼规律，若与他进一步商议，会分享三十年前父亲记下的星帆止风口令。'
    },
    {
      id: 'npc_automaton_seven',
      name: '发条守望偶·七号',
      attitude: 'neutral',
      locationId: 'loc_sa_bridge',
      publicSummary: '胸口镶嵌淡蓝星晶的古代黄铜人偶，说话带着清脆齿轮轻响，固执地礼貌询问来客身份。',
      gmAgenda: '若冒险者展现修补善意或答出奥秘问候，会把进入核心锚室的护卫通道设为安全通行。'
    },
    {
      id: 'npc_kestrel_pirate',
      name: '云盗首领红隼',
      attitude: 'wary',
      locationId: 'loc_sa_observatory',
      publicSummary: '披着深红飞行围巾的敏捷空贼首领，嘴角挂着自信坏笑，却并不想和发条守卫硬拼。',
      gmAgenda: '其实只想借星帆罗盘寻找失散的商船队；若游说成功，竟能化敌为友协力对抗风暴！'
    }
  ],
  clues: [
    {
      id: 'clue_sa_log',
      check: {
        keywords: ['风标', '航道', '栈桥', '浮空', '航线', '铭牌', '风向'],
        skills: ['察觉', '调查', '奥秘'],
        difficulty: 'regular',
        locationId: 'loc_sa_deck'
      },
      title: '古代航道风标与风眼刻度',
      summary: '石栈道青铜风标刻着三组风眼倾角「东三·仰七·归北」，标明了绕开乱流直抵悬桥风车与稳定核心磁场的基准坐标。',
      triggerCondition: '在「信风号」甲板栈桥观察古代风标或航道铭牌'
    },
    {
      id: 'clue_sa_gear',
      check: {
        keywords: ['守望偶', '铭文', '齿轮', '发条', '风车', '核心', '密钥'],
        skills: ['奥秘', '调查', '察觉'],
        difficulty: 'regular',
        locationId: 'loc_sa_bridge'
      },
      title: '发条守望偶核心铭文与锚室通行令',
      summary: '发条守望偶·七号胸口铭文记录着开启风暴核心锚室的声纹口令「顺风启帆，归星定锚」，念出后石门将无损敞开且守卫不再攻击。',
      triggerCondition: '在风车悬桥集市检视发条守望偶或风车齿轮铭文'
    },
    {
      id: 'clue_sa_prism',
      check: {
        keywords: ['星盘', '棱镜', '日晷', '折光', '星图', '校准', '天文台'],
        skills: ['奥秘', '调查', '察觉'],
        difficulty: 'regular',
        locationId: 'loc_sa_observatory'
      },
      title: '折光星盘校准法',
      summary: '将天文台三层黄铜星盘对准晚霞金线，便能借光束稳定下方核心锚室的浮空蓝晶，令星帆罗盘安全脱扣而不引爆气流。',
      triggerCondition: '在日晷星象天文台研究旋转黄铜星盘与水晶棱镜'
    },
    {
      id: 'clue_sa_compass',
      check: {
        keywords: ['罗盘', '星帆', '止风', '蓝晶', '锚室', '启动', '稳住'],
        verbs: ['校准', '取下', '启动', '稳住', '安放', '夺回'],
        skills: ['奥秘', '运动', '游说', '察觉'],
        difficulty: 'regular',
        locationId: 'loc_sa_core',
        requiresAll: ['clue_sa_log', 'clue_sa_gear']
      },
      title: '尾声 · 晴空星帆与云海凯旋',
      summary: '你们精准对准风眼刻度并念出古代归星口令，星帆罗盘迸发温暖金光劈开雷暴云墙！浮空风车城缓缓升入璀璨星海，信风号鸣笛凯旋！',
      triggerCondition: '掌握风标刻度与守望偶口令后，在风暴核心锚室稳住并激活星帆罗盘'
    }
  ],
  loreEntries: [
    {
      title: '苍穹遗庭与信风号公开背景',
      keys: ['苍穹遗庭', '浮空城', '信风号', '星帆罗盘', '云海'],
      content: '苍穹遗庭是古魔导纪元遗留的空中航标城，每百年随高空信风重现云海，城中藏有能劈开风暴的星帆罗盘。',
      visibility: 'public',
      unlockClueId: null,
      priority: 120,
      enabled: true,
      constant: true
    },
    {
      title: '【GM秘密】风眼刻度真实用途',
      keys: ['风标', '风眼', '倾角'],
      content: 'SECRET_SA_LOG: 东三仰七归北既是航道坐标，也是最后稳住星帆罗盘不触发雷暴反噬的关键倾角。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_sa_log',
      priority: 145,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】发条守望偶护航权限',
      keys: ['守望偶', '口令', '锚室'],
      content: 'SECRET_SA_GEAR: 念出「顺风启帆，归星定锚」后，七号不仅开门，还会协助驱离来犯云盗。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_sa_gear',
      priority: 150,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】折光星盘共振护盾',
      keys: ['星盘', '折光', '蓝晶'],
      content: 'SECRET_SA_PRISM: 校准星盘折光可替整支小队抵消核心锚室的风压冲击并额外恢复团队势头。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_sa_prism',
      priority: 155,
      enabled: true,
      constant: false
    },
    {
      title: '【GM秘密】云海方舟圆满结局',
      keys: ['凯旋', '晴空', '尾声'],
      content: 'SECRET_SA_END: 雷暴退散，星帆罗盘重新点亮万里云海航线，连红隼也向信风号举杯致敬。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_sa_compass',
      priority: 160,
      enabled: true,
      constant: false
    }
  ],
  destinyEvents: [
    {
      id: 'dnd_sa_updraft',
      ruleset: 'dnd5e-subset',
      kind: 'boon',
      title: '金色晚霞里的上升暖气流',
      subtitle: '云海方舟 · 天空奇遇',
      description: '一道裹挟着蒲公英光尘的暖金色上升气流拂过悬桥，吹得披风猎猎作响，连沉重的石阶都仿佛轻盈了几分！',
      effectHint: '借风一跃抄近路，或顺光尘辨认隐藏星标。',
      choices: [
        { id: 'ride_wind', label: '借气流凌空腾跃', skill: '运动', odds: '1d20 + 运动 ≥ DC 12', cost: '脚尖离地数尺', payoff: '帅气抢占高处视野，势头 +1', successMomentum: 1, failureHp: -1 },
        { id: 'read_dust', label: '循光尘轨迹定位星标', skill: '察觉', odds: '1d20 + 察觉 ≥ DC 12', cost: '迎风眯眼细看', payoff: '全队精神振奋，HP +2、羁绊 +1', successHp: 2, successBond: 1 }
      ]
    },
    {
      id: 'dnd_sa_cloud_pirate',
      ruleset: 'dnd5e-subset',
      kind: 'twist',
      title: '云盗滑翔翼低空掠过',
      subtitle: '云海方舟 · 高空惊险',
      description: '两具深红帆布滑翔翼突然破云俯冲，绳钩擦着青铜风车叶片火花四溅，一声响亮口哨回荡在悬桥上空！',
      effectHint: '挥剑格开钩索、高声喊话周旋，或闪入风车塔阴影。',
      choices: [
        { id: 'parley_pirate', label: '高声喊话提议共抗风暴', skill: '游说', odds: '1d20 + 游说 ≥ DC 12', cost: '暴露行踪', payoff: '云盗暂缓抢攻，势头 +1', successMomentum: 1, failureHp: 0 },
        { id: 'dodge_wing', label: '闪身翻滚避开绳钩', skill: '隐匿', odds: '1d20 + 隐匿 ≥ DC 12', cost: '扬起满身尘土', payoff: '反抢先机，势头 +1', successMomentum: 1, failureHp: -1 }
      ]
    }
  ]
};

export const BUILTIN_MODULE_PACKS: ModulePack[] = [
  MODULE_MIDNIGHT_DORM_404,
  MODULE_CELADON_PAWNSHOP,
  MODULE_SKY_ARK,
  MODULE_ACORN_BELL,
  MODULE_FOG_LIGHTHOUSE,
  MODULE_MIST_HARBOR_EXPRESS,
  MODULE_STARFALL_ACADEMY,
  MODULE_BLACKWOOD_MANOR,
  MODULE_GREYSTONE_RUINS,
  MODULE_ORPHEUS_ZERO_SECOND
];

const NPC_DEPTH: Record<string, { personality: string; favoredSkills: string[]; secretHint?: string }> = {
  npc_suqing: {
    personality: '先笑一下，句子常停在半截，怕把话说满。',
    favoredSkills: ['心理学', '说服'],
    secretHint: '旧录音带压在楼梯间第三级踏板下面。'
  },
  npc_edward: {
    personality: '称呼永远用敬语，回答比问题短半句。',
    favoredSkills: ['话术', '心理学'],
    secretHint: '午夜前他不会主动提酒窖，但钥匙就在马甲内袋。'
  },
  npc_borin_track: {
    personality: '说话像敲铁，急的时候会先拍你的肩。',
    favoredSkills: ['游说', '洞悉'],
    secretHint: '锻炉风口朝西，从正面硬砸会把匣子震进夹层。'
  },
  npc_conductor_track: {
    personality: '压低声音，反复看走廊两端才肯多说一句。',
    favoredSkills: ['心理学', '话术'],
    secretHint: '调度室钥匙挂在他怀表链的内侧。'
  },
  npc_passenger_lin: {
    personality: '把每句话都说成回忆，手指一直摸着怀表。',
    favoredSkills: ['心理学', '说服'],
    secretHint: '她的怀表停在 23:40，和尾厢座钟是一对。'
  },
  npc_dean_aldrich: {
    personality: '慈祥，但解释法术时会不自觉掏出粉笔。',
    favoredSkills: ['洞悉', '游说'],
    secretHint: '温室魔像听学院花园口令，别先拆它的发条。'
  },
  npc_golem_warden: {
    personality: '只会重复短句，铜剪张开就是警告。',
    favoredSkills: ['奥秘', '察觉'],
    secretHint: '口令是「南风修剪月桂」，说完它会自己停住。'
  },
  npc_chenbo: {
    personality: '搓着手说话，越急越把「怀表」两个字说得很轻。',
    favoredSkills: ['说服', '心理学'],
    secretHint: '他看见黑影往储藏室去，却不敢自己跟进去。'
  },
  npc_boatman_lao: {
    personality: '烟斗叼在左嘴角，说到海蚀洞时会突然改口聊潮水。',
    favoredSkills: ['说服', '心理学'],
    secretHint: '退潮暗道北墙刻着三圈海螺记号，顺时针转就能拉开铁栓。'
  },
  npc_apprentice_zhou: {
    personality: '听见低频响动就缩肩，但只要递给他光亮就会一口气说全。',
    favoredSkills: ['心理学', '聆听'],
    secretHint: '塔顶传动轴的备用铜扳手藏在值班室壁炉灰槽旁边。'
  },
  npc_baker_pip: {
    personality: '嗓门亮堂又爱递点心，急起来胡须一抖一抖的。',
    favoredSkills: ['游说', '洞悉'],
    secretHint: '他天亮前看见蓝尾巴喜鹊叼着金钟飞进了磨坊滑轮窗。'
  },
  npc_beetle_smith: {
    personality: '话少脾气倔，但听见内行夸他齿轮准头就会立刻眉开眼笑。',
    favoredSkills: ['奥秘', '游说'],
    secretHint: '他工具盒最底层备着三颗蜂蜡消音塞，专治爱乱响的小铜钟。'
  },
  npc_pawn_master: {
    personality: '拱手行礼一丝不苟，谈到第七口死当箱时手指会悄悄攥紧茶杯。',
    favoredSkills: ['说服', '心理学'],
    secretHint: '地库西侧铜锁对应的算盘暗码是「七三九」，挂钩就在紫檀柜内侧。'
  },
  npc_opera_singer: {
    personality: '语调轻柔似念白，最敬重懂得体恤旧戏班风骨的明白人。',
    favoredSkills: ['心理学', '聆听'],
    secretHint: '戏台残谱尾句写着「青瓷覆莲归北位，三叩檀木雨自收」。'
  },
  npc_silent_boatman: {
    personality: '虽不能言语，但只需你耐心看懂他划水的手势便会倾囊相助。',
    favoredSkills: ['侦查', '心理学'],
    secretHint: '暗渠水流每半刻钟退潮一次，正是进地库校准青瓷匣的最佳空窗。'
  },
  npc_cap_barnaby: {
    personality: '嗓门爽朗如船钟，说到高空风眼时眼睛亮得像年轻人。',
    favoredSkills: ['游说', '察觉'],
    secretHint: '信风号舵轮旁刻着老船长记下的风眼基准：东三、仰七、归北。'
  },
  npc_automaton_seven: {
    personality: '每次开口先咔哒敬礼，只要你语气温和并懂几分机械便会格外热心。',
    favoredSkills: ['奥秘', '游说'],
    secretHint: '核心锚室的安全通行口令是「顺风启帆，归星定锚」。'
  },
  npc_kestrel_pirate: {
    personality: '嘴上不饶人却极重江湖信用，看重有胆识且讲道理的对手。',
    favoredSkills: ['游说', '洞悉'],
    secretHint: '她手里有半幅星盘折光角度图，若提议共抗风暴就会慷慨相借。'
  },
  npc_lady_evelyn: {
    personality: '外表镇定矜持、实则满怀焦虑的庄园表小姐，对诚恳的调查员愿意松口。',
    favoredSkills: ['心理学', '话术', '侦查'],
    secretHint: '昨晚雷雨夜她亲眼看见老管家从玻璃暖房抬出一口沾满墓土的青铜匣。'
  },
  npc_goblin_snik: {
    personality: '贪生怕死但嘴快话多的小哥布林斥候，吃软不吃硬，给点口粮或讲理就倒豆子。',
    favoredSkills: ['游说', '察觉'],
    secretHint: '他供出一名穿着沉重铁靴的人类军官许诺给他们三箱麦酒来劫走符文匣。'
  },
  npc_watchman_zhou: {
    personality: '吓破了胆躲在配电间门后的老门卫，一听学生名字就忍不住良心不安。',
    favoredSkills: ['侦查', '话术', '心理学'],
    secretHint: '断电前五分钟，除了周屿还有个撑黑伞的高瘦身影刷了废弃工作卡上四楼。'
  },
  npc_apprentice_mira: {
    personality: '热爱星象却爱打抱不平的占星社实习生，说话语速极快、记性惊人。',
    favoredSkills: ['察觉', '游说', '奥秘'],
    secretHint: '她在钟楼顶层石柱暗刻了星盘逆转前的最后一组校准口诀。'
  },
  npc_fireman_chen: {
    personality: '满脸煤灰却极讲义气的年轻副司炉，对十年前师父失踪那班夜车耿耿于怀。',
    favoredSkills: ['聆听', '侦查', '说服'],
    secretHint: '他藏着一把备用紧急脱钩阀铜钥匙，如果你们想让列车体面进站，他愿意配合。'
  }
};

function secretLore(clueId: string, title: string, content: string) {
  return {
    title,
    keys: [title.slice(0, 8)],
    content,
    visibility: 'gm_secret' as const,
    unlockClueId: clueId,
    priority: 120,
    enabled: true,
    constant: false
  };
}

const MODULE_DRAMATIC_GUIDANCE: Record<string, string> = {
  mod_tutorial_watch:
    '【v4.0三幕剧与多结局】第一幕（前厅搜证与表匠心事）建立轻松暖黄的雨夜钟表铺代入感；第二幕（储藏室对峙）自然呈现强硬追捕与细致查证两条思路；终幕依据玩家实际查明与抉择收束为多条结局（温情和解 / 智擒破案 / 追查余波）。非硬核档检定失利时绝不改骰，但可抛出魔鬼交易（以危机推进或时间压力换取戏剧进展）。若玩家探索怀表表冠或热茶等好奇细节，大方演活隐藏彩蛋！',
  mod_midnight_dorm_404:
    '【v4.0三幕剧与多结局】第一幕（门厅与值班室）以校园日常吐槽与潮湿低频震动制造强烈反差；第二幕（楼梯间与楼层探索）随线索推进层层揭开五年前的校园旧事与情感张力；第三幕（404声学实验室）按玩家真正掌握的证物与决策收束为多条结局（完美真结局 / 惊险逃生 / 温情彩蛋 / 共振失控）。单人游玩时让随行学姐积极互动；关键失利绝不改骰，但可在非硬核档提供魔鬼交易推动剧情。',
  mod_blackwood_manor:
    '【v4.0三幕剧与多结局】第一幕（门厅与宴会厅）营造暴雨悬崖古宅与老管家皮笑肉不笑的哥特压迫感；第二幕（楼上与庭院调查）通过人物神色反差与密室探索展开暗线博弈；第三幕（午夜高潮）依据玩家实际找到的秘档与抉择落定多条结局（保全古宅真结局 / 苦甜继承 / 险中求生 / 午夜异变）。切忌改骰，关键失手可用魔鬼交易（风暴压迫或惊动庄园换取险中突破）保持电影张力！',
  mod_greystone_ruins:
    '【v4.0三幕剧与多结局】第一幕（门楼前哨）鼓励隐匿奇袭、战术走位与环境互动；第二幕（遗迹深处）兼顾巧妙交涉喜剧与步步紧逼的地城悬念；第三幕（先祖锻炉高潮）按小队抉择通往多条结局（揭破幕后真结局 / 矮人同盟满载而归 / 外交奇谋 / 浴血突围）。若玩家好奇与向导聊起矮人麦酒或善待掉队斥候，大胆上演爆笑又暖心的隐藏彩蛋！',
  mod_mist_harbor_express:
    '【v4.0三幕剧与多结局】第一幕（餐车急停与列车长警觉）塑造暴风雪封闭空间的古典推理气场；第二幕（车厢串联搜证）通过乘客回忆、调度记录与道德两难不断拉升张力；第三幕（尾厢高潮）依据玩家查明与抉择收束为多条结局（体面入站救赎 / 险中自保 / 温柔彩蛋 / 风雪迷失）。非硬核档失手绝不改骰，可抛出魔鬼交易（锅炉压力或寒雾逼近换取关键察觉）。',
  mod_starfall_academy:
    '【v4.0三幕剧与多结局】第一幕（星辉广场启程）用明快轻奇幻节奏展现浮空学院奇观；第二幕（双馆分线探索）鼓励小队发挥各自职业高光、智取机关并留心学院暗线；第三幕（秘法钟楼顶层）迎来多条结局（星辉庆典真结局 / 紧急封印 / 极光彩蛋礼赞 / 魔像失控危机）。多让发条猫头鹰皮普俏皮插科打诨，单人开团也绝不冷场！',
  mod_fog_lighthouse:
    '【v4.0三幕剧与多结局】第一幕（灰岬栈桥）突出海风盐味、老船夫惊恐与大潮逼近的孤岛窒息感；第二幕（塔内与孤礁深探）让克苏鲁海雾悬疑与尘封旧债交织升级；第三幕（大潮高潮）依据玩家实际揭开的线索与抉择收束为多条结局（宿命引渡真结局 / 重燃巨灯破雾 / 涨潮强行撤离 / 浓雾吞没黑礁）。切忌修改真实检定，失手时可通过大潮压力等魔鬼交易化险为奇！',
  mod_acorn_bell:
    '【v4.0三幕剧与多结局】第一幕（树根集市）以绘本微缩视角（纽扣盾、肉桂香、蘑菇灯）瞬间抓住玩家童心；第二幕（磨坊与高空阁楼）交织精巧潜行准备与温暖童话伏笔；第三幕（高塔旧巢）走向多条结局（霜叶和平真结局 / 精妙无声智取 / 美食彩蛋破冰 / 高空惊险突围）。单人时让松鼠斥候阿栗活跃带路，充满欢笑与惊喜！',
  mod_celadon_pawnshop:
    '【v4.0三幕剧与多结局】第一幕（青石码头与当铺大堂）渲染江南烟雨、紫檀高柜、黄铜算盘与水磨调戏腔的东方雅致志怪美感；第二幕（后院回廊与人物深谈）层层剥开尘封旧约与误解；第三幕（深处密室高潮）收束多条结局（圆满安澜真结局 / 留憾封存 / 江南民俗彩蛋 / 雨夜异变危机）。严格遵循已解锁线索推进，绝不提前剧透未揭开的秘密。',
  mod_sky_ark:
    '【v4.0三幕剧与多结局】第一幕（信风号栈桥）拉满赤霞云海与螺旋桨轰鸣的天空之城浪漫史诗感；第二幕（悬桥集市与高空天文台）演活发条守望偶的古礼反差，并留出外交谈判与探索暗线；第三幕（风暴高潮）依据玩家抉择达成多条结局（大团圆共明真结局 / 化敌为友结盟 / 险胜夺宝 / 雷暴迫降险境）。非硬核档失手绝不改骰，善用魔鬼交易制造高空绝境翻盘感！'
};

const MODULE_OPENING_ENHANCEMENTS: Record<string, string> = {
  mod_tutorial_watch:
    ' 柜台边缘那枚尚未合拢的星铜怀表盖似乎隐约刻着极细微的铭文，而工作台底下的老茶壶还冒着最后一缕白气。',
  mod_midnight_dorm_404:
    ' 墙角冰冷的铸铁暖气管正随着 19Hz 低频声波发出极其细微的颤鸣，仿佛大楼深处有什么人正等待你们叩响回应。',
  mod_greystone_ruins:
    ' 矮人向导博林摩挲着腰间那只散发隐约麦芽香的旧锡酒壶，朝北郊雨雾努了努下巴：“别光盯着正面石门，矮人修的要塞向来留着巧门。”',
  mod_mist_harbor_express:
    ' 餐车角落里，一只多出来的骨瓷空茶杯在暖气白雾里轻轻震颤，窗外暴风雪间隐约夹杂着一道诡异低沉的汽笛余音。',
  mod_starfall_academy:
    ' 发条猫头鹰皮普扑棱着黄铜羽翼落在广场日晷上歪头打量着你们，眼里闪烁着迫不及待带路抄近道的俏皮光点。',
  mod_fog_lighthouse:
    ' 灰岬栈桥最老那根长满白壳藤壶的木桩旁，海浪退去时露出一丝暗淡的黄铜反光，仿佛半个世纪前的守望者仍在注视登岛的来客。',
  mod_acorn_bell:
    ' 面包师皮普往你们行囊边顺手塞了两块刚出炉的暖呼呼肉桂脆饼：“路上垫垫肚子——听说连高塔上最威严的大人物也抵挡不了这股香气呢！”',
  mod_celadon_pawnshop:
    ' 细雨落在青瓦檐角发出轻脆回响，永安典紫檀高柜正中的黄铜算盘珠在灯笼红影里泛着温润幽光，仿佛在静候有心人拨响旧日暗码。',
  mod_sky_ark:
    ' 晚霞深处隐约传来悠长低沉的云海回响，发条守望偶的黄铜剪影已在悬桥另一端恭敬肃立，等待通晓古礼的领航者踏上空岛。'
};

const MODULE_DIRECTOR_HINTS: Record<string, DirectorHintEntry[]> = {
  mod_tutorial_watch: [
    {
      id: 'hint_tut_l1',
      clueId: 'clue_watch_powder',
      tier: 'L1',
      text: '被砸裂的展柜边缘闪着细碎金光，似乎有一串新鲜痕迹一直拖向后门方向。',
      suppressIfClueIds: ['clue_watch_powder']
    },
    {
      id: 'hint_tut_l2',
      clueId: 'clue_watch_breath',
      tier: 'L2',
      text: '进入老旧储藏室后先别急着动手，压低脚步静静听一听木箱后方的动静。',
      requiresClueIds: ['clue_watch_powder'],
      suppressIfClueIds: ['clue_watch_breath']
    },
    {
      id: 'hint_tut_l3',
      clueId: 'clue_watch_receipt',
      tier: 'L3',
      text: '助手小墨悄悄指着货箱缝里露出的揉皱纸角：“快看那张药铺单子！他或许不是普通窃贼，试着劝劝他？”',
      requiresClueIds: ['clue_watch_powder'],
      suppressIfClueIds: ['clue_watch_receipt']
    }
  ],
  mod_midnight_dorm_404: [
    {
      id: 'hint_dorm_l1',
      clueId: 'clue_guard_log',
      tier: 'L1',
      text: '一楼值班室的浓茶还温着，桌上那本值班登记簿末尾似乎少了半页，留着清晰的圆珠笔压痕。',
      suppressIfClueIds: ['clue_guard_log']
    },
    {
      id: 'hint_dorm_l2',
      clueId: 'clue_dorm_fuse',
      tier: 'L2',
      text: '老旧实验楼的配电声是从地下配电间传来的，先摸清四楼回路和红灯走廊铁皮柜，再进 404 更有胜算。',
      requiresClueIds: ['clue_guard_log'],
      suppressIfClueIds: ['clue_dorm_fuse', 'clue_inverse_freq']
    },
    {
      id: 'hint_dorm_l3',
      clueId: 'clue_inverse_freq',
      tier: 'L3',
      text: '学姐苏晴压低声音提醒：“千万别直接砸示波器或硬拉总闸！周屿笔记本里一定写着能抵消 19Hz 的反相频率！”',
      requiresClueIds: ['clue_guard_log'],
      suppressIfClueIds: ['clue_inverse_freq']
    }
  ],
  mod_blackwood_manor: [
    {
      id: 'hint_manor_l1',
      clueId: 'clue_cellar_ash',
      tier: 'L1',
      text: '门厅地毯边缘残留着一串极细的潮灰鞋印，而宴会厅烛光下似乎还有另一位焦虑的家族成员。',
      suppressIfClueIds: ['clue_cellar_ash', 'clue_manor_portrait']
    },
    {
      id: 'hint_manor_l2',
      clueId: 'clue_cult_letter',
      tier: 'L2',
      text: '二楼红木书房的书桌暗格与宴会厅巨幅油画背面，似乎分别藏着老管家最怕被人看到的旧纸页。',
      suppressIfClueIds: ['clue_cult_letter']
    },
    {
      id: 'hint_manor_l3',
      clueId: 'clue_manor_orchid',
      tier: 'L3',
      text: '表小姐伊芙琳颤声低语：“昨晚我看见艾德华从玻璃暖房抬出一口匣子——花坛那把沾着白灰的铁铲下面一定藏着地窖入口！”',
      suppressIfClueIds: ['clue_manor_orchid']
    }
  ],
  mod_greystone_ruins: [
    {
      id: 'hint_grey_l1',
      clueId: 'clue_goblin_trail',
      tier: 'L1',
      text: '碎石门楼外的泥地上不止有哥布林赤脚印，似乎还混着一双分量极沉的铁靴脚印绕向了西侧。',
      suppressIfClueIds: ['clue_goblin_trail']
    },
    {
      id: 'hint_grey_l2',
      clueId: 'clue_grey_banner',
      tier: 'L2',
      text: '断柱中庭石缝后面瑟瑟发抖的哥布林并不想拼命，递一点食物或讲道理或许能套出真正幕后雇主！',
      suppressIfClueIds: ['clue_grey_banner']
    },
    {
      id: 'hint_grey_l3',
      clueId: 'clue_rune_order',
      tier: 'L3',
      text: '矮人博林敲了敲锻炉壁画：“别拿斧头硬砸祭坛！顺着先祖「铁、火、泉」的石盆顺序点亮，风箱底下还藏着一条免挨埋伏的秘银密道。”',
      suppressIfClueIds: ['clue_rune_order']
    }
  ],
  mod_mist_harbor_express: [
    {
      id: 'hint_exp_l1',
      clueId: 'clue_dispatch_log',
      tier: 'L1',
      text: '餐车角落无人认领的铜扣行李箱，以及列车长调度室摊开的行车日志，似乎都记录着多出来的那一节编组。',
      suppressIfClueIds: ['clue_dispatch_log']
    },
    {
      id: 'hint_exp_l2',
      clueId: 'clue_brass_watch',
      tier: 'L2',
      text: '六号卧铺车厢的林太太一直摩挲着一枚停摆的铜怀表，跟她温和聊聊或许能对上第七节车厢座钟的真实时刻。',
      requiresClueIds: ['clue_dispatch_log'],
      suppressIfClueIds: ['clue_brass_watch']
    },
    {
      id: 'hint_exp_l3',
      clueId: 'clue_express_finale',
      tier: 'L3',
      text: '副司炉小陈擦了把煤灰喊道：“记住老票根的警告，千万别在隧道乱拉急刹！进第七节车厢把座钟拨回怀表上的 23:40 就能平安进站！”',
      requiresClueIds: ['clue_dispatch_log', 'clue_brass_watch'],
      suppressIfClueIds: ['clue_express_finale']
    }
  ],
  mod_starfall_academy: [
    {
      id: 'hint_star_l1',
      clueId: 'clue_mercury_rune',
      tier: 'L1',
      text: '月光炼金温室花台上漂浮着淡蓝色的水银稳定符石，教导主任似乎知道不用硬拼也能让园丁魔像停机的办法。',
      suppressIfClueIds: ['clue_mercury_rune']
    },
    {
      id: 'hint_star_l2',
      clueId: 'clue_amber_rune',
      tier: 'L2',
      text: '星象禁书廊的黄铜讲台锁着第二块琥珀符石，旁边的借阅簿在悬浮烛火下似乎浮现着隐形墨水。',
      suppressIfClueIds: ['clue_amber_rune']
    },
    {
      id: 'hint_star_l3',
      clueId: 'clue_starfall_finale',
      tier: 'L3',
      text: '发条猫头鹰皮普扑棱着翅膀鸣叫：“水银居左、琥珀居右！拿到两块符石就快上秘法钟楼顶层校准旋转星盘吧！”',
      requiresClueIds: ['clue_mercury_rune', 'clue_amber_rune'],
      suppressIfClueIds: ['clue_starfall_finale']
    }
  ],
  mod_fog_lighthouse: [
    {
      id: 'hint_lh_l1',
      clueId: 'clue_lh_logbook',
      tier: 'L1',
      text: '灯塔底层值班室桌上那本浸满咸水的值班日志还翻在最后一页，北墙铁门边似乎留有湿滑手印。',
      suppressIfClueIds: ['clue_lh_logbook']
    },
    {
      id: 'hint_lh_l2',
      clueId: 'clue_lh_lens',
      tier: 'L2',
      text: '爬上塔顶菲涅耳灯室看看是什么卡死了主灯传动轴，另外驳船屋油布下还压着老守塔人的私密航海日记。',
      suppressIfClueIds: ['clue_lh_lens']
    },
    {
      id: 'hint_lh_l3',
      clueId: 'clue_lh_finale',
      tier: 'L3',
      text: '海员阿铭大喊：“大潮要漫礁了！把海蚀洞共鸣腔气孔堵上再联动塔顶菲涅耳灯柱，就能护着老守塔人安全返航！”',
      requiresClueIds: ['clue_lh_logbook', 'clue_lh_lens'],
      suppressIfClueIds: ['clue_lh_finale']
    }
  ],
  mod_acorn_bell: [
    {
      id: 'hint_mb_l1',
      clueId: 'clue_mb_crumbs',
      tier: 'L1',
      text: '广场钟架下方沾着一串雪白肉桂面粉印，仔细看还能找到一根不属于猫头鹰的亮蓝色羽毛。',
      suppressIfClueIds: ['clue_mb_crumbs']
    },
    {
      id: 'hint_mb_l2',
      clueId: 'clue_mb_chime',
      tier: 'L2',
      text: '顺着磨坊滑轮爬上发条齿轮阁楼吧！老铜甲虫匠人手里有让铜钟噤声的妙招，齿轮箱角落也藏着件怀旧银饰。',
      requiresClueIds: ['clue_mb_feather'],
      suppressIfClueIds: ['clue_mb_chime']
    },
    {
      id: 'hint_mb_l3',
      clueId: 'clue_mb_finale',
      tier: 'L3',
      text: '松鼠阿栗压低声音晃着尾巴：“要么用蜂蜡堵住钟舌悄声抱走橡果钟，要么把旧银坠或肉桂脆饼献给猫头鹰领主谈场和平交易！”',
      requiresClueIds: ['clue_mb_feather', 'clue_mb_chime'],
      suppressIfClueIds: ['clue_mb_finale']
    }
  ],
  mod_celadon_pawnshop: [
    {
      id: 'hint_cp_l1',
      clueId: 'clue_cp_tally',
      tier: 'L1',
      text: '永安典紫檀高柜上的黄铜算盘莫名停在一组三位数字上，高柜暗格与旧当票里似乎藏着打开西侧地库的线索。',
      suppressIfClueIds: ['clue_cp_tally']
    },
    {
      id: 'hint_cp_l2',
      clueId: 'clue_cp_opera',
      tier: 'L2',
      text: '去后院戏台回廊瞧瞧青瓷香炉压着的旧戏折，再以礼相待那位抱三弦的评弹娘子吧。',
      suppressIfClueIds: ['clue_cp_opera']
    },
    {
      id: 'hint_cp_l3',
      clueId: 'clue_cp_seal',
      tier: 'L3',
      text: '更夫老宋在廊下敲了半声轻锣：“切莫砸坏那只青瓷匣！结合大堂旧契与戏台唱词，进樟木地库把错位机括旋正归位，冷雨自会停歇。”',
      requiresClueIds: ['clue_cp_tally', 'clue_cp_opera'],
      suppressIfClueIds: ['clue_cp_seal']
    }
  ],
  mod_sky_ark: [
    {
      id: 'hint_sa_l1',
      clueId: 'clue_sa_log',
      tier: 'L1',
      text: '信风号栈桥旁那座古青铜风标刻着航道倾角，往前走上风车悬桥还能遇到彬彬有礼的发条守望偶。',
      suppressIfClueIds: ['clue_sa_log']
    },
    {
      id: 'hint_sa_l2',
      clueId: 'clue_sa_gear',
      tier: 'L2',
      text: '风车悬桥的发条守望偶·七号胸口刻着通往核心锚室的声纹口令，布告栏夹缝里也藏着红隼云盗的真实苦衷！',
      suppressIfClueIds: ['clue_sa_gear']
    },
    {
      id: 'hint_sa_l3',
      clueId: 'clue_sa_compass',
      tier: 'L3',
      text: '瞭望手小豆挥舞信号旗高喊：“先在日晷天文台校准折光星盘、拿到风标坐标与守望偶口令，再去风暴核心锚室启动星帆罗盘！”',
      requiresClueIds: ['clue_sa_log', 'clue_sa_gear'],
      suppressIfClueIds: ['clue_sa_compass']
    }
  ]
};

const CRITICAL_FAIL_FORWARD_CLUES: Record<
  string,
  { clockId?: string; clockDelta?: number; stat?: 'hp' | 'san' | 'luck'; amount?: number }
> = {
  clue_watch_powder: { clockId: 'clk_thief_escape', clockDelta: 1 },
  clue_guard_log: { clockId: 'clk_resonance', clockDelta: 1 },
  clue_inverse_freq: { stat: 'san', amount: 1 },
  clue_cult_letter: { clockId: 'clk_storm_flood', clockDelta: 1 },
  clue_goblin_trail: { clockId: 'clk_goblin_alarm', clockDelta: 1 },
  clue_dispatch_log: { clockId: 'clk_blizzard_freeze', clockDelta: 1 },
  clue_mercury_rune: { clockId: 'clk_arcane_rift', clockDelta: 1 },
  clue_lh_logbook: { clockId: 'clk_spring_tide', clockDelta: 1 },
  clue_lh_lens: { stat: 'san', amount: 1 },
  clue_mb_feather: { clockId: 'clk_owl_wakes', clockDelta: 1 },
  clue_mb_chime: { stat: 'hp', amount: 1 },
  clue_cp_tally: { clockId: 'clk_cp_flood', clockDelta: 1 },
  clue_cp_opera: { stat: 'san', amount: 1 },
  clue_sa_log: { clockId: 'clk_sa_storm', clockDelta: 1 },
  clue_sa_gear: { stat: 'hp', amount: 1 }
};

const DESTINY_THIRD_CHOICES: Record<string, DestinyChoice> = {
  coc_tutorial_bell: {
    id: 'bargain_clock_distract',
    label: '【魔鬼交易】敲响柜台大座钟制造声东击西',
    skill: '侦查',
    odds: '侦查 ≤ 技能',
    cost: '幸运 -2（喧哗惊动全街）',
    payoff: '贼影彻底暴露，势头 +2',
    successMomentum: 2,
    successLuck: -2,
    failureLuck: -2,
    failureMomentum: 1
  },
  coc_midnight_tape: {
    id: 'bargain_record_echo',
    label: '【魔鬼交易】打开手机录音硬扛低频录下声纹',
    skill: '心理学',
    odds: '心理学 ≤ 技能',
    cost: '耳鸣剧痛 HP -1',
    payoff: '完整录下声纹反推频率，势头 +2、羁绊 +1',
    successMomentum: 2,
    successBond: 1,
    successHp: -1,
    failureHp: -1,
    failureMomentum: 1
  },
  coc_midnight_rest: {
    id: 'bargain_overdrive_beam',
    label: '【魔鬼交易】把两节电池串联超频扫遍整条走廊',
    skill: '机械维修',
    odds: '机械维修 ≤ 技能',
    cost: '灯泡可能烧毁，幸运 -2',
    payoff: '一瞬间看穿所有暗处脚印，势头 +2',
    successMomentum: 2,
    successLuck: -2,
    failureLuck: -2
  },
  coc_manor_chime: {
    id: 'bargain_grab_key',
    label: '【魔鬼交易】趁吊灯砸落混乱顺手摸走管家手记角',
    skill: '侦查',
    odds: '侦查 ≤ 技能',
    cost: '被玻璃划伤 HP -1',
    payoff: '惊险夺取先机，势头 +2、幸运 +2',
    successMomentum: 2,
    successLuck: 2,
    successHp: -1,
    failureHp: -1
  },
  coc_manor_whisper: {
    id: 'bargain_spin_reverse',
    label: '【魔鬼交易】反手倒转留声机唱盘听清藏音',
    skill: '侦查',
    odds: '侦查 ≤ 技能',
    cost: '刺耳刮擦引来警觉，幸运 -2',
    payoff: '截获老主人秘语，势头 +2、羁绊 +1',
    successMomentum: 2,
    successBond: 1,
    successLuck: -2,
    failureLuck: -2
  },
  dnd_greystone_watchfire: {
    id: 'bargain_scout_alone',
    label: '【魔鬼交易】只身摸近废墟偷听哥布林口令',
    skill: '隐匿',
    odds: '隐匿 DC 13',
    cost: '孤军深入容易擦伤',
    payoff: '满载情报归队，势头 +2',
    difficulty: 'regular',
    successMomentum: 2,
    failureHp: -2
  },
  dnd_greystone_glyph: {
    id: 'bargain_touch_rune',
    label: '【魔鬼交易】徒手按住发光矮人符强行共鸣',
    skill: '察觉',
    odds: '察觉 DC 13',
    cost: '灼伤掌心 HP -1',
    payoff: '强光洞穿机关暗纹，势头 +2、羁绊 +1',
    difficulty: 'regular',
    successMomentum: 2,
    successBond: 1,
    successHp: -1,
    failureHp: -2
  },
  dnd_greystone_pillar: {
    id: 'bargain_taunt_goblins',
    label: '【魔鬼交易】现身吹哨引敌入伏击圈',
    skill: '游说',
    odds: '游说 DC 12',
    cost: '先吃一记流箭风险',
    payoff: '全队打出华丽伏击，势头 +2、羁绊 +1',
    difficulty: 'regular',
    successMomentum: 2,
    successBond: 1,
    failureHp: -2
  },
  coc_harbor_whistle: {
    id: 'bargain_lean_window',
    label: '【魔鬼交易】冒险推开车窗半寸辨认风雪里的幽灵月台',
    skill: '侦查',
    odds: '侦查 ≤ 技能',
    cost: '寒风刺骨 HP -1',
    payoff: '看清十年前沉雾站牌，势头 +2',
    successMomentum: 2,
    successHp: -1,
    failureHp: -1,
    failureMomentum: 1
  },
  coc_harbor_berth: {
    id: 'bargain_pour_seventh',
    label: '【魔鬼交易】郑重为那只空茶杯斟满温热红茶',
    skill: '心理学',
    odds: '心理学 ≤ 技能',
    cost: '触碰禁忌礼仪，幸运 -2',
    payoff: '换来第七位乘客的善意指引，势头 +2、羁绊 +1',
    successMomentum: 2,
    successBond: 1,
    successLuck: -2,
    failureLuck: -2
  },
  dnd_starfall_meteor: {
    id: 'bargain_drink_stardust',
    label: '【魔鬼交易】直接以魔力吸收逸散星尘强化全队',
    skill: '奥秘',
    odds: '奥秘 DC 14',
    cost: '星尘反震 HP -1',
    payoff: '星辉加身，势头 +2、羁绊 +1',
    difficulty: 'hard',
    successMomentum: 2,
    successBond: 1,
    successHp: -1,
    failureHp: -2
  },
  dnd_starfall_bell: {
    id: 'bargain_chime_back',
    label: '【魔鬼交易】顺势敲击星辉喷泉栏杆回敬钟声',
    skill: '奥秘',
    odds: '奥秘 DC 13',
    cost: '引来短暂魔力乱流',
    payoff: '震开隐藏星轨提示，势头 +2',
    difficulty: 'regular',
    successMomentum: 2,
    failureHp: -1
  },
  coc_lh_blackout: {
    id: 'bargain_strike_flare',
    label: '【魔鬼交易】强行划燃最后一把应急火柴照亮螺旋梯',
    skill: '机械维修',
    odds: '机械维修 ≤ 技能',
    cost: '灼手且暴露位置，HP -1',
    payoff: '刹那间看清暗门与海图全貌，势头 +2',
    successMomentum: 2,
    successHp: -1,
    failureHp: -1,
    failureMomentum: 1
  },
  coc_lh_bellbuoy: {
    id: 'bargain_flash_reply',
    label: '【魔鬼交易】举灯向浓雾海面打出一组归航试探灯语',
    skill: '侦查',
    odds: '侦查 ≤ 技能',
    cost: '暴露岛上方位，幸运 -2',
    payoff: '浓雾深处传回温暖船钟，势头 +2、羁绊 +1',
    successMomentum: 2,
    successBond: 1,
    successLuck: -2,
    failureLuck: -2
  },
  dnd_mb_lantern: {
    id: 'bargain_fast_sprint',
    label: '【魔鬼交易】请萤火虫全速领跑抄一条高空细枝近道',
    skill: '隐匿',
    odds: '1d20 + 隐匿 ≥ DC 13',
    cost: '树枝摇晃惊动落叶',
    payoff: '直抵磨坊上层抢占先机，势头 +2',
    difficulty: 'regular',
    successMomentum: 2,
    failureHp: -1
  },
  dnd_mb_gust: {
    id: 'bargain_ride_leaf',
    label: '【魔鬼交易】张开斗篷借穿堂秋风强行滑翔过梁',
    skill: '察觉',
    odds: '1d20 + 察觉 ≥ DC 13',
    cost: '落地翻滚擦伤 HP -1',
    payoff: '惊艳全场的鼠侠飞跃，势头 +2、羁绊 +1',
    difficulty: 'regular',
    successMomentum: 2,
    successBond: 1,
    successHp: -1,
    failureHp: -1
  },
  coc_cp_lantern_out: {
    id: 'bargain_strike_abacus',
    label: '【魔鬼交易】在漆黑中盲拨黄铜算盘以清响镇场',
    skill: '机械维修',
    odds: '机械维修 ≤ 技能',
    cost: '算盘响动暴露方位，幸运 -2',
    payoff: '清脆珠响压过阴风戏腔，势头 +2、羁绊 +1',
    successMomentum: 2,
    successBond: 1,
    successLuck: -2,
    failureLuck: -2
  },
  coc_cp_opera_echo: {
    id: 'bargain_hum_tune',
    label: '【魔鬼交易】轻哼半句旧戏曲试探天井暗处回音',
    skill: '心理学',
    odds: '心理学 ≤ 技能',
    cost: '寒意骤近，幸运 -2',
    payoff: '竟引得白疏影与暗渠同时回应，势头 +2',
    successMomentum: 2,
    successLuck: -2,
    failureLuck: -2
  },
  dnd_sa_updraft: {
    id: 'bargain_grapple_vane',
    label: '【魔鬼交易】甩出钩爪借风车叶片旋力弹射登高',
    skill: '隐匿',
    odds: '1d20 + 隐匿 ≥ DC 13',
    cost: '高空急风擦伤 HP -1',
    payoff: '一步跨过险桥直逼天文台，势头 +2',
    difficulty: 'regular',
    successMomentum: 2,
    successHp: -1,
    failureHp: -2
  },
  dnd_sa_cloud_pirate: {
    id: 'bargain_hook_glider',
    label: '【魔鬼交易】趁滑翔翼掠近强行勾住翼绳借力威慑',
    skill: '运动',
    odds: '1d20 + 运动 ≥ DC 14',
    cost: '凌空惊险擦伤 HP -1',
    payoff: '红隼拍案叫绝，势头 +2、羁绊 +1',
    difficulty: 'hard',
    successMomentum: 2,
    successBond: 1,
    successHp: -1,
    failureHp: -2
  }
};

const MODULE_EASTER_EGG_LORE: Record<
  string,
  Array<{ title: string; keys: string[]; content: string }>
> = {
  mod_tutorial_watch: [
    {
      title: '【隐藏彩蛋】星铜倒鸣三声与表盖暗铭',
      keys: ['星铜倒鸣', '倒拨怀表', '逆时针', '表盖内侧'],
      content: '若玩家逆时针轻旋星铜怀表表冠或检查表盖内侧，会听见三声清越倒鸣，并发现老表匠微雕的暖心赠言：“致每一位推开酒馆木门的新人旅者——别忘却你掷出的第一颗命运之骰。”'
    },
    {
      title: '【隐藏彩蛋】修表台暗屉与歪齿轮',
      keys: ['热茶', '茶壶', '工作台', '暗屉', '歪齿轮'],
      content: '若玩家给焦急的陈伯倒杯热茶或留意修表台抽屉，会发现老人一直用红绒布珍藏着多年前某位笨手笨脚的小学徒亲手车歪的第一枚铜齿轮，证明陈伯内心一直念旧心软。'
    }
  ],
  mod_midnight_dorm_404: [
    {
      title: '【隐藏彩蛋】暖气片三下敲击回叩',
      keys: ['暖气片', '暖气管', '敲三下', '老周的保温杯'],
      content: '若玩家对着老理学楼铸铁暖气片轻敲三下，铁管深处会清晰敲回「三短—一短—七短」的金属回叩暗号，管夹缝里还滑出一张写着周屿物理冷笑话的便利贴，充满校园默契与微恐惊喜（绝不提前剧透未解锁的实验室数值）！'
    },
    {
      title: '【隐藏彩蛋】磁带 B 面的旧毕业合唱',
      keys: ['磁带B面', '磁带b面', '翻面', '毕业歌'],
      content: '若玩家将旧声学磁带翻到 B 面播放，诡异电流声骤然退散，流淌出一段温暖的木吉他天台毕业合唱，令苏晴眼眶微红、有效安抚全场神经。'
    }
  ],
  mod_blackwood_manor: [
    {
      title: '【隐藏彩蛋】留声机底盘的老主人银戒',
      keys: ['留声机', '倒放', '黑胶底盘', '反转唱盘', '锡兰红茶'],
      content: '若玩家反转宴会厅黄铜留声机唱盘或掀开绒布底盘，会摸到一枚用封蜡粘住的老布莱克伍德家族银戒与古老家训，成为极具维多利亚氛围的珍藏彩蛋。'
    },
    {
      title: '【隐藏彩蛋】夜绽兰银露安神秘闻',
      keys: ['夜绽兰', '花露', '兰花露', '采集露水'],
      content: '若玩家在暴雨中的玻璃暖房小心收集夜绽兰花瓣上的淡银露珠，清冽香气能驱散满室福尔马林寒意，令小队士气格外沉稳。'
    }
  ],
  mod_greystone_ruins: [
    {
      title: '【隐藏彩蛋】博林的失落太阳石麦酒',
      keys: ['太阳石麦酒', '矮人麦酒', '矮人酒歌', '先祖锤印', '讨酒'],
      content: '若玩家向矮人博林打听「失落的太阳石麦酒」，平时闷头赶路的老铁匠立刻哈哈大笑掏出祖传蜂蜜麦酒与小队共饮，并唱出一段帮大家避开陷阱的古老矿工祝酒歌！'
    },
    {
      title: '【隐藏彩蛋】斯尼克的锡勺外交王冠',
      keys: ['斯尼克', '锡勺', '王冠', '肉干', '干粮'],
      content: '若玩家分给胆小哥布林斯尼克干粮或亮晶晶小物，他会骄傲地把弯柄锡勺顶在头上自封“灰岩外交官”，手舞足蹈地在地上画出所有白骨绊索位置！'
    }
  ],
  mod_mist_harbor_express: [
    {
      title: '【跨界隐藏彩蛋】19Hz 跨频汽笛回响',
      keys: ['19Hz', '19hz', '十九赫兹', '铜铃三响'],
      content: '若玩家在风雪列车上试探 19Hz 低频或辨听铜铃三响，窗霜瞬间凝出细密几何涟漪——极远处的无线电噪点里仿佛闪过某座雨夜高校实验楼的跨世界共鸣！'
    },
    {
      title: '【隐藏彩蛋】给空座斟满的第七杯红茶',
      keys: ['第七杯红茶', '空杯', '空座', '餐车红茶'],
      content: '若玩家礼貌地为餐车或卧铺那只多出来的空茶杯斟满热红茶，袅袅茶雾宛如老派绅士脱帽致意，一枚十年前的纯银行李牌悄然滑落在茶碟旁。'
    }
  ],
  mod_starfall_academy: [
    {
      title: '【隐藏彩蛋】皮普的星糖饼干与日晷密格',
      keys: ['星糖饼干', '喂皮普', '给皮普上油', '银杏书签', '星露茶'],
      content: '若玩家给发条猫头鹰皮普一点星糖饼干或精炼发条油，它会兴奋地把铜脑袋转满 360 度，振翅指向日晷底座下教导主任偷偷藏的星辉提神粉！'
    },
    {
      title: '【隐藏彩蛋】第八重星象极光谐音',
      keys: ['第八星座', '第八星轨', '星象谐音', '极光'],
      content: '若玩家在禁书廊或广场星图轻触隐藏的第八星位，整座浮空城上空骤然铺开漫天翡翠与琥珀交织的极光幕布，连园丁魔像都停下铜剪仰望星海！'
    }
  ],
  mod_fog_lighthouse: [
    {
      title: '【隐藏彩蛋】向雾海回敬的三短一长灯语',
      keys: ['三短一长', '归航灯语', '打灯语', '莫尔斯'],
      content: '若玩家举起手电或煤油灯朝灰岬雾海打出三短一长的古老归航灯语，黑礁远海深处会传回三声温暖浑厚的古帆船铜钟，仿佛迷航已久的旧日水手隔雾致敬。'
    },
    {
      title: '【隐藏彩蛋】藤壶木桩里的 1874 建塔纪念币',
      keys: ['1874', '建塔纪念币', '藤壶', '漂流瓶', '老船夫烟斗'],
      content: '若玩家细查灰岬栈桥最老木桩的藤壶缝隙或漂流瓶，会摸到一枚 1874 年建塔纪念黄铜币与幽默潮汐短诗，令老船夫老陈眼神一亮、士气大振！'
    }
  ],
  mod_acorn_bell: [
    {
      title: '【隐藏彩蛋】献给猫头鹰领主的肉桂脆饼',
      keys: ['肉桂饼干', '肉桂脆饼', '肉桂卷', '松果蜜', '蓝莓派'],
      content: '若鼠族小侠勇敢地把暖呼呼的肉桂脆饼或松果蜜递向猫头鹰领主，庞大威严的雪白猛禽会惬意地蓬松羽冠、眯眼细嚼，并对这群勇敢小骑士优雅鞠躬！'
    },
    {
      title: '【隐藏彩蛋】老铜甲虫的霜叶八音盒曲',
      keys: ['音乐盒', '八音盒', '铜甲虫', '上弦'],
      content: '若玩家诚心夸赞老铜甲虫的齿轮手艺并帮他轻旋发条，音乐盒会流淌出叮咚清澈的《霜叶圆舞曲》，老匠人还会偷偷别一枚金橡果徽针在你的纽扣盾上！'
    }
  ],
  mod_celadon_pawnshop: [
    {
      title: '【隐藏彩蛋】紫檀高柜算盘「七三九」三清诀',
      keys: ['算盘三清', '清零算盘', '三叩紫檀', '739'],
      content: '若玩家按古法将黄铜算盘归位拨珠并三叩紫檀柜沿，高柜侧缘悄然弹开香木小暗格，藏着一张光绪年间戏票存根与百年朱砂平安扣，令人拍案叫绝！'
    },
    {
      title: '【隐藏彩蛋】天井烟雨《青溪安澜》清唱',
      keys: ['青溪安澜', '三弦调音', '桂花酿', '请白疏影清唱'],
      content: '若玩家以礼相邀白疏影拨响三弦清唱安澜尾声，清雅水磨调瞬间化去天井寒意，整座雨夜古镇宛若流动的宋元青瓷画卷。'
    }
  ],
  mod_sky_ark: [
    {
      title: '【隐藏彩蛋】巴纳比船长的云鲸迁徙星图',
      keys: ['云鲸', '船长烟斗', '巴纳比旧航图', '旧航图'],
      content: '若玩家向老船长巴纳比举杯致敬并追问他父亲的云海旧闻，老人会笑着弹开罗盘暗盖展现蓝晶云鲸迁徙星图，恰逢远方晚霞中掠过一尾巨大云鲸剪影！'
    },
    {
      title: '【隐藏彩蛋】发条守望偶七号的百年迎宾礼',
      keys: ['向七号敬礼', '向七号行礼', '发条礼节', '结晶云糖'],
      content: '若玩家依古礼向发条守望偶·七号郑重行礼，它胸口星晶闪亮如星，咔哒敬礼并端出两颗百年不化的结晶云糖，奏响一段轻快的高空八音盒船歌！'
    }
  ]
};

const SHARED_META_EASTER_EGG_LORE = {
  title: '【跨界彩蛋】酒馆编年史·零号羊皮卷与琥珀眼黑猫',
  keys: ['零号羊皮卷', '酒馆编年史', '摸猫', '黑猫', '喂猫', '敲三下木头', '以铁起誓', '骰子之神', '敬好骰子'],
  content:
    '若玩家在探索间隙特意探寻《零号羊皮卷》、温柔抚摸偶遇的琥珀眼黑猫、敲三下木头、举杯「敬好骰子」或「以铁起誓」，可给予一段温暖惊艳的跨世界酒馆微彩蛋旁白（绝不篡改真实骰点或剧透主线秘密）。',
  visibility: 'public' as const,
  unlockClueId: null,
  priority: 70,
  enabled: true,
  constant: false
};

function deepenModule(pack: ModulePack): ModulePack {
  const locations = (pack.locations ?? []).map((l) => ({ ...l, connectedTo: [...(l.connectedTo ?? [])] }));
  const clues = [...(pack.clues ?? [])];
  const loreEntries = [...(pack.loreEntries ?? [])];
  const aiNpcs = [...(pack.aiNpcs ?? [])];
  const npcTracks = [...(pack.npcTracks ?? [])];
  const clocks = [...(pack.clocks ?? [])];
  const destinyEvents = [...(pack.destinyEvents ?? [])];
  const addClue = (clue: NonNullable<ModulePack['clues']>[number], loreTitle: string, lore: string) => {
    clues.push(clue);
    loreEntries.push(secretLore(clue.id, loreTitle, lore));
  };
  const connectLoc = (id: string, target: string) => {
    const loc = locations.find((l) => l.id === id);
    if (loc && !loc.connectedTo.includes(target)) loc.connectedTo.push(target);
  };

  if (pack.id === 'mod_tutorial_watch') {
    addClue({
      id: 'clue_watch_scrape',
      title: '窗台新刮痕',
      summary: '储藏室窗台上有一道新鲜的金属刮痕，和展柜缺口的星铜粉末是同一种颜色。',
      triggerCondition: '在钟表铺前厅检查窗台或脚印',
      check: { keywords: ['窗台', '刮痕', '脚印'], skills: ['侦查'], difficulty: 'regular', locationId: 'loc_watch_front' }
    }, '【GM秘密】窗台刮痕', '刮痕来自贼影卫翻窗时磕到的怀表链，人还在储藏室。');
    addClue({
      id: 'clue_watch_breath',
      title: '木箱后的呼吸',
      summary: '储藏室木箱后面有人压着呼吸，怀里的金属轻轻碰了一下箱板。',
      triggerCondition: '在储藏室静下来听',
      check: { keywords: ['木箱', '呼吸', '聆听'], skills: ['聆听'], difficulty: 'regular', locationId: 'loc_watch_storage' }
    }, '【GM秘密】木箱后的呼吸', '偷表的人就蹲在木箱后面，还没来得及翻出窗户。');
    addClue({
      id: 'clue_watch_receipt',
      title: '揉皱的药铺急单与旧学徒名牌',
      summary: '货箱缝里掉出一张写着“急需肺病煎药费”的药铺欠条，署名竟是陈伯三年前收留的旧学徒阿杰。',
      triggerCondition: '在储藏室细查货箱周围或劝说躲藏者',
      check: { keywords: ['欠条', '药单', '名牌', '学徒', '劝'], skills: ['侦查', '说服'], difficulty: 'regular', locationId: 'loc_watch_storage' }
    }, '【GM秘密】双结局分支：擒拿或感化', '发现药铺急单后，玩家既可选择武力擒拿送官，也能以说服感化阿杰主动归还星铜怀表，触发温暖的师徒和解结局！');
    destinyEvents.push({
      id: 'coc_tutorial_bell',
      ruleset: 'coc7e-subset',
      kind: 'twist',
      title: '门廊铜铃骤响',
      subtitle: '失窃的星铜怀表 · 变数',
      description: '雨幕中一名提着警灯的夜巡警官正好停在钟表铺外敲窗张望——屋内的窃贼瞬间绷紧了神经！',
      effectHint: '借警官威势逼出窃贼，或先安抚门外以免打草惊蛇。',
      choices: [
        { id: 'signal_cop', label: '轻扣窗棂示意巡警守住后巷', skill: '侦查', odds: '侦查 ≤ 技能', cost: '窃贼可能狗急跳墙', payoff: '封死退路，势头 +1', successMomentum: 1 },
        { id: 'calm_thief', label: '压低声音承诺听他把话说完', skill: '说服', odds: '说服 ≤ 技能', cost: '暂缓破门', payoff: '对方松动，羁绊 +1', successBond: 1 }
      ]
    });
  }

  if (pack.id === 'mod_midnight_dorm_404') {
    locations.push(
      {
        id: 'loc_dorm_breaker',
        aliases: ['配电间', '地下配电间', '配电室'],
        name: '地下配电间',
        connectedTo: ['loc_guard_room', 'loc_stairwell'],
        publicDescription: '潮湿冰冷的地下配电室弥漫着臭氧与旧铜味，一排老式闸刀里唯独“四楼专供”被绝缘胶布死死顶在合闸位，铁门后传来急促的喘息声。',
        gmNotes: '躲在此处的老门卫周伯目睹了黑伞人影；拉下四楼总闸会终止全楼广播，但走廊将陷入漆黑。'
      },
      {
        id: 'loc_dorm_corridor',
        aliases: ['红灯走廊', '四楼走廊', '四楼红灯走廊'],
        name: '四楼红灯走廊',
        connectedTo: ['loc_stairwell', 'loc_room_404'],
        publicDescription: '血红色应急灯以固定两秒周期频闪，走廊一侧排满锈蚀铁皮储物柜，潮湿鞋印径直延伸向尽头贴着撕裂封条的 404 门缝。',
        gmNotes: '三号铁皮储物柜暗层藏着五年前退学档案与第二盘母带；空气中 19Hz 低频震动已肉眼可见水渍涟漪。'
      }
    );
    connectLoc('loc_guard_room', 'loc_dorm_breaker');
    connectLoc('loc_stairwell', 'loc_dorm_breaker');
    connectLoc('loc_stairwell', 'loc_dorm_corridor');
    connectLoc('loc_room_404', 'loc_dorm_corridor');
    aiNpcs.push({
      id: 'npc_watchman_zhou',
      name: '老门卫周伯 (现场人物)',
      roleHint: '反锁在地下配电间里的老门卫，紧攥半截手电，得知学生有危险会交出回路图并供出断电前撑黑伞上四楼的人影。'
    });
    loreEntries.push({
      title: '地下配电间与老门卫周伯',
      keys: ['周伯', '门卫', '配电间', '黑伞'],
      content: '老门卫周伯躲在地下配电间反锁了铁门，只要安抚他的恐慌，便能得知断电前除周屿外还有一个撑黑伞的人刷废弃卡上了四楼。',
      visibility: 'public',
      unlockClueId: null,
      priority: 118,
      enabled: true,
      constant: false
    });
    addClue({
      id: 'clue_dorm_fuse',
      title: '被短接的四楼专供回路',
      summary: '配电箱内四楼声学供电被铜丝强行短接，旁边用红油笔标着“共振期间切勿直断主闸，须先反相”。',
      triggerCondition: '在地下配电间检查闸刀箱或安抚老门卫周伯',
      check: { keywords: ['闸刀', '配电', '电路', '短接', '周伯'], skills: ['侦查', '机械维修'], difficulty: 'regular', locationId: 'loc_dorm_breaker' }
    }, '【GM秘密】配电短接与双结局', '若直接硬拉总闸会导致回声失控反噬（逃生结局）；先调 317Hz 反相再断闸则彻底抹消五年残响（完美真结局）。');
    addClue({
      id: 'clue_dorm_locker',
      title: '五年前退学档案与第二盘母带',
      summary: '红灯走廊旧铁皮柜夹层藏着苏晴哥哥五年前的实验手稿与第二盘母带，记述了 19Hz 声学回环如何捕获记忆回音。',
      triggerCondition: '搜查四楼红灯走廊铁皮储物柜',
      check: { keywords: ['铁皮柜', '储物柜', '档案', '母带', '走廊'], skills: ['侦查', '图书馆使用'], difficulty: 'regular', locationId: 'loc_dorm_corridor' }
    }, '【GM秘密】真结局钥匙：双带合毁', '将第二盘母带与 317Hz 反相波同步消磁，不仅救出周屿，还能解开苏晴五年的心结。');
  }

  if (pack.id === 'mod_blackwood_manor') {
    locations.push(
      {
        id: 'loc_manor_banquet',
        aliases: ['宴会厅', '餐厅', '大厅'],
        name: '宴会厅',
        connectedTo: ['loc_foyer', 'loc_manor_conservatory'],
        publicDescription: '长条胡桃木餐桌摆着落满灰尘的银质烛台，墙上老布莱克伍德的巨幅油画正对着墙角一台锈迹斑斑的旧送菜升降井。',
        gmNotes: '油画画框背后藏着真正遗嘱副本；送菜升降井直通地下酒窖，可绕开老管家正面拦截。'
      },
      {
        id: 'loc_manor_conservatory',
        aliases: ['玻璃暖房', '暖房', '花房'],
        name: '玻璃暖房',
        connectedTo: ['loc_manor_banquet', 'loc_study'],
        publicDescription: '暴雨疯狂抽打弧形玻璃穹顶，潮湿泥土里开着诡异惨白的夜绽兰花，花架旁倚着一把沾满新鲜墓土的铁铲，角落铁门通往阴冷地窖。',
        gmNotes: '泥土痕迹与地窖铁锁钥匙证明老管家每逢暴雨夜都会潜入地下墓穴祭祀。'
      }
    );
    connectLoc('loc_foyer', 'loc_manor_banquet');
    connectLoc('loc_study', 'loc_manor_conservatory');
    aiNpcs.push({
      id: 'npc_lady_evelyn',
      name: '庄园表小姐伊芙琳 (现场人物)',
      roleHint: '独自守在宴会厅烛火旁的苍白女继承人，怀疑老管家篡改遗嘱，诚恳交谈后愿透露玻璃暖房青铜匣的秘密。'
    });
    loreEntries.push({
      title: '宴会厅与表小姐伊芙琳',
      keys: ['伊芙琳', '表小姐', '宴会厅', '油画'],
      content: '庄园表小姐伊芙琳夜半独自枯坐宴会厅，眼神频频飘向家族油画与玻璃暖房，似乎对老管家艾德华心存戒备。',
      visibility: 'public',
      unlockClueId: null,
      priority: 118,
      enabled: true,
      constant: false
    });
    clocks.push({
      id: 'clk_storm_flood',
      title: '悬崖山洪断路倒计时',
      current: 0,
      max: 5,
      visibility: 'public',
      onCompleteNote: '暴雨引发山洪冲毁通往庄园的唯一石桥，天明前无法撤离。'
    });
    addClue({
      id: 'clue_cellar_ash',
      title: '门厅地毯上的灰',
      summary: '门厅地毯边缘有一串潮灰脚印，方向从书房暗格通向酒窖楼梯。',
      triggerCondition: '在门厅查看地毯',
      check: { keywords: ['地毯', '灰尘', '脚印'], skills: ['侦查'], difficulty: 'regular', locationId: 'loc_foyer' }
    }, '【GM秘密】门厅的灰', '灰是酒窖祭坛带出来的，管家刚才才扫过一遍。');
    addClue({
      id: 'clue_manor_portrait',
      title: '油画背后的真遗嘱与驱邪印记',
      summary: '宴会厅家族油画背面缝着一份带火漆的真遗嘱，以及老主人临终写下的“盐银封坛法”。',
      triggerCondition: '检查宴会厅家族油画或赢得伊芙琳信任',
      check: { keywords: ['油画', '肖像', '遗嘱', '宴会厅', '伊芙琳'], skills: ['侦查', '聆听'], difficulty: 'regular', locationId: 'loc_manor_banquet' }
    }, '【GM秘密】真遗嘱与庄园双结局', '凭真遗嘱与盐银封坛法可彻底封印地下祭坛保住庄园；若直接纵火焚毁书房祭器虽能保命却会烧毁全部秘档。');
    addClue({
      id: 'clue_manor_orchid',
      title: '沾满墓土的铁铲与酒窖暗门钥匙',
      summary: '玻璃暖房花坛泥里埋着一把黄铜暗门钥匙，旁边铁铲沾着仅见于百年地下墓穴的苍白骨灰土。',
      triggerCondition: '在玻璃暖房检查花坛铁铲与酒窖铁门',
      check: { keywords: ['暖房', '兰花', '铁铲', '墓土', '钥匙'], skills: ['侦查', '聆听'], difficulty: 'regular', locationId: 'loc_manor_conservatory' }
    }, '【GM秘密】潜入地窖捷径', '用暗门钥匙配合宴会厅送菜井，可在午夜献祭完成前直插祭坛后方打断仪式！');
    destinyEvents.push(
      {
        id: 'coc_manor_chime',
        ruleset: 'coc7e-subset',
        kind: 'twist',
        title: '暴雨断电与水晶吊灯剧震',
        subtitle: '布莱克伍德庄园',
        description: '一道刺目落雷劈中悬崖避雷针，全宅烛火剧烈摇曳，头顶沉重的水晶吊灯链条发出刺耳的金属崩响！',
        effectHint: '迅速翻滚避让，或趁众人惊慌时抢看老管家的破绽。',
        choices: [
          { id: 'dodge_chandelier', label: '拉住身边同伴侧扑躲避', skill: '闪避', odds: '闪避 ≤ 技能', cost: '一时狼狈', payoff: '无伤避险，羁绊 +1', successBond: 1, failureHp: -1 },
          { id: 'watch_butler', label: '借闪电白光盯紧管家藏钥匙的手', skill: '侦查', odds: '侦查 ≤ 技能', cost: '暴露目光', payoff: '看清地窖入口，势头 +1', successMomentum: 1 }
        ]
      },
      {
        id: 'coc_manor_whisper',
        ruleset: 'coc7e-subset',
        kind: 'interlude',
        title: '空无一人的留声机自转',
        subtitle: '布莱克伍德庄园 · 异象',
        description: '宴会厅角落的黄铜留声机无人触碰却自己落针，沙哑圆舞曲间夹杂着老布莱克伍德低声念出的三句拉丁警示。',
        effectHint: '顶着寒意听清词句，或果断抬起唱针稳住心神。',
        choices: [
          { id: 'listen_record', label: '屏息记住夹杂在乐曲里的警示', skill: '聆听', odds: '聆听 ≤ 技能', cost: '脊背发凉', payoff: '洞悉仪式弱点，势头 +1', successMomentum: 1 },
          { id: 'lift_needle', label: '稳稳抬起唱针安抚全队情绪', skill: '侦查', odds: '侦查 ≤ 技能', cost: '中断录音', payoff: '检查唱盘暗刻并稳住理智', successBond: 1 }
        ]
      }
    );
  }

  if (pack.id === 'mod_greystone_ruins') {
    locations.push({
      id: 'loc_ruins_courtyard',
      aliases: ['断柱中庭', '中庭', '广场'],
      name: '断柱中庭',
      connectedTo: ['loc_ruins_gate', 'loc_rune_hall'],
      publicDescription: '十几根倾倒的矮人浮雕石柱横亘在积水石砖之间，残破马赛克描绘着古代锻炉礼赞，地面隐约拉着拴满白骨碎片的哥布林绊索。',
      gmNotes: '石柱暗影里蹲着掉队的胆小哥布林斥候斯尼克；倒柱下压着一枚灰岩镇护卫队副手掉落的镀银徽扣。'
    });
    connectLoc('loc_ruins_gate', 'loc_ruins_courtyard');
    connectLoc('loc_rune_hall', 'loc_ruins_courtyard');
    aiNpcs.push({
      id: 'npc_goblin_snik',
      name: '胆小斥候斯尼克 (现场人物)',
      roleHint: '躲在断柱后发抖的瘦小哥布林，吃软不吃硬，只要不挨揍就愿意供出铁靴人类雇主以及锻炉密室里的绊索陷阱。'
    });
    loreEntries.push({
      title: '断柱中庭与胆小斥候斯尼克',
      keys: ['斯尼克', '断柱', '中庭', '哥布林'],
      content: '掉队的瘦小哥布林斯尼克躲在断柱中庭石缝后发抖，若冒险者以游说或食物安抚，他会竹筒倒豆子般说出幕后铁靴雇主的交易。',
      visibility: 'public',
      unlockClueId: null,
      priority: 118,
      enabled: true,
      constant: false
    });
    clocks.push({
      id: 'clk_patron_ambush',
      title: '护卫队副手亲信赶到截胡',
      current: 0,
      max: 5,
      visibility: 'gm_only',
      onCompleteNote: '幕后黑手带着三名重甲护卫堵在废墟入口准备杀人灭口。'
    });
    addClue({
      id: 'clue_west_vent',
      title: '朝西的锻炉风口',
      summary: '门楼石缝里的风是热的，正对着祭坛夹层，硬砸会把符文匣震进去。',
      triggerCondition: '在废墟门楼感觉风向',
      check: { keywords: ['风', '风口', '石缝'], skills: ['察觉'], difficulty: 'regular', locationId: 'loc_ruins_gate' }
    }, '【GM秘密】朝西的风口', '博林知道风口朝西，但他要等你们先问到这一步。');
    addClue({
      id: 'clue_grey_banner',
      title: '断柱下的灰岩护卫队镀银徽扣',
      summary: '中庭残柱缝隙里卡着一枚灰岩镇护卫队副手专属的镀银狼头扣，证实这并非普通的哥布林劫掠。',
      triggerCondition: '在断柱中庭搜索残柱或盘问斯尼克',
      check: { keywords: ['中庭', '石柱', '徽扣', '护卫', '斯尼克'], skills: ['察觉', '调查'], difficulty: 'regular', locationId: 'loc_ruins_courtyard' }
    }, '【GM秘密】内鬼铁证与双路线结局', '拿到镀银徽扣后，小队可选择揭穿护卫队副手赢得镇长双倍悬赏，或协助博林秘密封存先祖秘银换取矮人精工装备。');
    addClue({
      id: 'clue_grey_forge_seal',
      title: '矮人太阳石双生秘银暗门',
      summary: '锻炉风箱底座刻着第二组暗门机关：不仅能安全取出符文匣，还能开启直通森林北坡的密道避开埋伏。',
      triggerCondition: '在矮人锻炉密室细致观察祭坛与风箱',
      check: { keywords: ['风箱', '暗门', '秘银', '密道', '双生'], skills: ['察觉', '奥秘'], difficulty: 'regular', locationId: 'loc_rune_hall' }
    }, '【GM秘密】黄金逃生密道', '触发双生秘银暗门可绕开入口截胡亲卫，零伤亡带走符文匣与矮人先祖短斧！');
    destinyEvents.push({
      id: 'dnd_greystone_pillar',
      ruleset: 'dnd5e-subset',
      kind: 'twist',
      title: '断柱松动与伏击先机',
      subtitle: '灰岩哨站 · 战术变数',
      description: '一根长满青苔的矮人残柱在夜雨中摇摇欲坠，下方正是两只哥布林伏兵必经的窄口！',
      effectHint: '精准推倒石柱封路，或借高处跃击抢占先攻。',
      choices: [
        { id: 'tip_pillar', label: '卡准时机推倒残柱封锁窄口', skill: '察觉', odds: 'd20 + 察觉 ≥ DC 12', cost: '惊动附近哨兵', payoff: '打乱敌阵，势头 +1', successMomentum: 1 },
        { id: 'flank_high', label: '互相搭手翻上高台抢占视野', skill: '察觉', odds: 'd20 + 察觉 ≥ DC 11', cost: '消耗片刻回合', payoff: '看清全部陷阱，羁绊 +1', successBond: 1 }
      ]
    });
  }

  if (pack.id === 'mod_starfall_academy') {
    aiNpcs.push({
      id: 'npc_apprentice_mira',
      name: '占星社实习生米拉 (现场人物)',
      roleHint: '抱着星图手稿跑得气喘吁吁的占星社学妹，记性极好，愿意协助冒险者追查禁书借阅暗录并保护学院庆典。'
    });
    loreEntries.push({
      title: '星辉广场与占星社米拉',
      keys: ['米拉', '占星社', '星图', '学妹'],
      content: '热情的占星社实习生米拉发现温室星露草同时向钟楼方向枯萎，怀疑有人擅自借出禁书逆转星盘。',
      visibility: 'public',
      unlockClueId: null,
      priority: 118,
      enabled: true,
      constant: false
    });
    clocks.push({
      id: 'clk_council_lockdown',
      title: '高塔议会全面封校倒计时',
      current: 0,
      max: 5,
      visibility: 'gm_only',
      onCompleteNote: '学院议会降下奥术隔离罩，未解决的裂隙将被强行湮灭并波及整座钟楼。'
    });
    addClue({
      id: 'clue_star_herb',
      title: '枯萎星露草的魔力抽吸轨迹',
      summary: '月光温室里所有星露草都朝同一仰角枯萎，说明钟楼裂隙并非自然撕裂，而是有人在底层持续引导吸魔。',
      triggerCondition: '在月光炼金温室观察星露花圃',
      check: { keywords: ['星露草', '花圃', '温室', '枯萎', '魔力'], skills: ['察觉', '奥秘'], difficulty: 'regular', locationId: 'loc_alchemy_greenhouse' }
    }, '【GM秘密】裂隙并非天灾', '魔力流向指向禁书廊借出的古老星仪手稿。');
    addClue({
      id: 'clue_star_ledger',
      title: '星象禁书廊的匿名借阅暗录',
      summary: '悬浮烛火映出禁书架隐形墨水字迹：昨晚子时有人借走了《逆穹星盘注疏》，借书印章沾着月光温室的银粉。',
      triggerCondition: '在星象禁书廊检查讲义台与借阅簿',
      check: { keywords: ['借阅', '暗录', '禁书', '墨水', '印章'], skills: ['察觉', '调查'], difficulty: 'regular', locationId: 'loc_forbidden_gallery' }
    }, '【GM秘密】真结局：完美校准且揪出幕后人', '同时掌握星露草轨迹与借阅暗录后，不仅能闭合秘法裂隙，还能让教导主任嘉奖小队并授予学院荣誉星徽。');
    destinyEvents.push(
      {
        id: 'dnd_starfall_meteor',
        ruleset: 'dnd5e-subset',
        kind: 'twist',
        title: '温室穹顶骤降星尘微雨',
        subtitle: '星坠学院 · 秘法潮汐',
        description: '裂缝逸散的纯净星辉洒满玻璃穹顶，周围漂浮的炼金烧瓶突然失去重力缓缓升空！',
        effectHint: '顺势汲取星辉充能，或稳住失控药剂瓶。',
        choices: [
          { id: 'catch_vials', label: '凌空接住最贵重的月光药剂', skill: '察觉', odds: 'd20 + 察觉 ≥ DC 12', cost: '动作惊险', payoff: '魔像园丁好感大增，羁绊 +1', successBond: 1 },
          { id: 'channel_star', label: '引导逸散星辉照亮暗刻符文', skill: '察觉', odds: 'd20 + 察觉 ≥ DC 13', cost: '魔力反震', payoff: '提前锁定符石方位，势头 +1', successMomentum: 1 }
        ]
      },
      {
        id: 'dnd_starfall_bell',
        ruleset: 'dnd5e-subset',
        kind: 'interlude',
        title: '秘法钟楼自行倒敲三声',
        subtitle: '星坠学院 · 回响',
        description: '低沉悠远的钟声掠过广场，星辉喷泉水面浮现出十秒前你们刚刚走过的倒影。',
        effectHint: '捕捉倒影里的异样细节。',
        choices: [
          { id: 'read_ripple', label: '俯身辨认水面闪过的符文顺序', skill: '察觉', odds: 'd20 + 察觉 ≥ DC 11', cost: '水花打湿衣袖', payoff: '势头 +1', successMomentum: 1 },
          { id: 'rally_peers', label: '招呼米拉与队友互相照应', skill: '近战攻击', odds: 'd20 + 攻击架势 ≥ DC 10', cost: '短暂驻足', payoff: '士气高涨，羁绊 +1', successBond: 1 }
        ]
      }
    );
  }

  if (pack.id === 'mod_mist_harbor_express') {
    aiNpcs.push({
      id: 'npc_fireman_chen',
      name: '副司炉小陈 (现场人物)',
      roleHint: '满脸煤灰却极讲义气的年轻司炉工，对十年前师父失踪那班夜车耿耿于怀，暗藏紧急脱钩阀铜钥匙。'
    });
    loreEntries.push({
      title: '调度室与副司炉小陈',
      keys: ['小陈', '副司炉', '锅炉', '煤灰'],
      content: '年轻副司炉小陈紧盯不断下跌的蒸汽气压表，若以诚相待，他会吐露十年前七号车厢暴雪脱轨的旧事并协助稳住锅炉。',
      visibility: 'public',
      unlockClueId: null,
      priority: 118,
      enabled: true,
      constant: false
    });
    addClue({
      id: 'clue_express_ticket',
      title: '椅缝里的十年前烫金车票',
      summary: '餐车绒布椅缝夹着一张十年前同一日期的头等舱烫金票，背面手写着“若雾起，切莫在隧道里拉急刹”。',
      triggerCondition: '搜查三号暖气餐车卡座与茶桌',
      check: { keywords: ['车票', '椅缝', '餐车', '烫金', '红茶'], skills: ['侦查', '聆听'], difficulty: 'regular', locationId: 'loc_dining_car' }
    }, '【GM秘密】十年前失事警告', '急刹会让幽灵车厢直接与主列车相撞；真正生路是把尾厢座钟校准到 23:40。');
    addClue({
      id: 'clue_express_coal',
      title: '煤灰手印与紧急脱钩阀铜钥匙',
      summary: '六号卧铺暗格留着一双带煤灰的手印与备用铜钥匙——既能强行抛弃第七节车厢自保，也能配合座钟引导幽灵车安然入站。',
      triggerCondition: '检查六号头等卧铺车厢暗格或询问副司炉小陈',
      check: { keywords: ['暗格', '煤灰', '钥匙', '脱钩', '卧铺'], skills: ['侦查', '聆听'], difficulty: 'regular', locationId: 'loc_sleeper_car' }
    }, '【GM秘密】双结局矩阵：体面入站 vs 脱钩求生', '选择脱钩可立刻保命脱离暴雪（求生结局）；冒险校准尾厢座钟则能让十年前的迷航乘客安息并赢来朝阳（真结局）。');
  }

  if (pack.id === 'mod_celadon_pawnshop') {
    addClue({
      id: 'clue_cp_sluice',
      title: '青石码头修堤水位石碑',
      summary: '码头石碑记载清末古镇曾在永安当铺地基下修建七孔减压暗渠，专以青瓷莲花匣镇压汛期水脉回响。',
      triggerCondition: '在青石烟雨码头查勘水位石碑或询问哑伯',
      check: { keywords: ['石碑', '暗渠', '水位', '修堤', '码头'], skills: ['侦查', '图书馆使用'], difficulty: 'regular', locationId: 'loc_cp_pier' }
    }, '【GM秘密】暗渠水脉原理', '水脉共振并非冤魂作祟，只要不毁坏青瓷匣便可保古镇百年安澜。');
    addClue({
      id: 'clue_cp_seal_wax',
      title: '朱砂戏班赎当契约',
      summary: '大堂高柜暗屉压着一纸三十年前的永不绝当契约：老班主把镇水莲花匣托付永安当铺，约定逢大雨须焚香正位。',
      triggerCondition: '在大堂翻查高柜暗屉或向程砚秋打听旧契',
      check: { keywords: ['契约', '暗屉', '朱砂', '赎当', '高柜'], skills: ['侦查', '心理学'], difficulty: 'regular', locationId: 'loc_cp_hall' }
    }, '【GM秘密】真结局：青瓷镇水·圆满赎当', '携契约复位莲花机括并请白疏影唱完半段安澜词，可令雨夜骤歇、古镇重明。');
  }

  if (pack.id === 'mod_sky_ark') {
    addClue({
      id: 'clue_sa_parley',
      title: '集市黑市悬赏令与云盗密信',
      summary: '风车悬桥布告栏夹缝藏着红隼云盗留下的密信：她抢蓝晶并非贪财，而是为了拯救下层浮岛即将熄火的民用浮空炉。',
      triggerCondition: '在风车悬桥集市查探悬赏板或与商贩交涉',
      check: { keywords: ['悬赏', '黑市', '红隼', '密信', '集市'], skills: ['调查', '察觉', '游说'], difficulty: 'regular', locationId: 'loc_sa_bridge' }
    }, '【GM秘密】外交结盟线', '若出示密信并承诺共享星盘分流方案，红隼会倒戈相助共同抵御雷暴云墙！');
    addClue({
      id: 'clue_sa_blueprint',
      title: '古代浮空城双路稳压蓝图',
      summary: '日晷天文台夹层藏着古工匠留下的双路稳压图，能把风暴核心的多余以太安全分流给下层浮岛与信风号风帆。',
      triggerCondition: '在日晷星象天文台查阅黄铜星盘夹层',
      check: { keywords: ['蓝图', '夹层', '稳压', '分流', '天文台'], skills: ['奥秘', '调查', '察觉'], difficulty: 'regular', locationId: 'loc_sa_observatory' }
    }, '【GM秘密】黄金真结局：双城共明', '按蓝图执行双路分流，既劈开雷暴云墙又挽救下层浮岛，实现零流血大团圆凯旋！');
  }

  if (pack.id === 'mod_acorn_bell') {
    addClue({
      id: 'clue_mb_lullaby',
      title: '磨坊壁刻的古鼠族安眠风铃谱',
      summary: '水车磨坊苔藓下刻着一段轻柔的三拍风铃节奏，传说能令最警觉的夜行猛禽陷入温暖好梦。',
      triggerCondition: '在苔藓水车磨坊仔细观察木墙刻纹',
      check: { keywords: ['刻纹', '风铃', '曲谱', '磨坊', '安眠'], skills: ['调查', '察觉'], difficulty: 'regular', locationId: 'loc_mb_mill' }
    }, '【GM秘密】和平潜行方案', '配合蜂蜡塞与风铃谱，可以零战斗安抚猫头鹰领主。');
    addClue({
      id: 'clue_mb_locket',
      title: '齿轮箱里的猫头鹰旧银坠',
      summary: '发条阁楼角落卡着一枚刻着月桂枝的旧银坠——猫头鹰领主之所以偷走发亮的橡果钟，只是因为怀念这枚遗失多年的银坠。',
      triggerCondition: '在发条齿轮阁楼翻检旧齿轮箱',
      check: { keywords: ['银坠', '齿轮箱', '阁楼', '月桂', '怀念'], skills: ['察觉', '调查'], difficulty: 'regular', locationId: 'loc_mb_rafter' }
    }, '【GM秘密】童话隐藏真结局：霜叶和平之约', '将旧银坠还给猫头鹰领主，他不仅主动归还橡果钟，还会在霜叶庆典夜空亲自护航！');
  }

  if (pack.id === 'mod_fog_lighthouse') {
    addClue({
      id: 'clue_lh_journal',
      title: '驳船屋油布下的私密航海日记',
      summary: '老守塔人的防水日记写着：三十年前一场风暴中他为救渔船私自改了雾号节奏，却让一艘迷航旧帆船永留浓雾之间。',
      triggerCondition: '在灰岬栈桥驳船屋搜查油布包或与老船夫深谈',
      check: { keywords: ['日记', '油布', '驳船屋', '三十年前', '帆船'], skills: ['侦查', '图书馆使用', '说服'], difficulty: 'regular', locationId: 'loc_lh_dock' }
    }, '【GM秘密】旧债与引渡真结局', '除了强行堵死共鸣腔，还能用三短一长的归航灯语引渡迷航幽灵船安息！');
    addClue({
      id: 'clue_lh_salt_idol',
      title: '海蚀洞壁的古盐晶共鸣符',
      summary: '潮汐洞岩壁嵌着一块天然折射海光的盐晶石，若与塔顶菲涅耳灯柱对角辉映，能化雾号为归航指引。',
      triggerCondition: '在潮汐海蚀洞细查潮线岩壁',
      check: { keywords: ['盐晶', '岩壁', '共鸣符', '折射', '海蚀洞'], skills: ['侦查', '聆听'], difficulty: 'regular', locationId: 'loc_lh_seacave' }
    }, '【GM秘密】金色灯柱引渡法', '利用盐晶石与菲涅耳灯柱联动，触发最震撼的「万船归港」真结局。');
  }

  const deductions: DeductionDef[] = {
    mod_midnight_dorm_404: [
      {
        id: 'ded_midnight_key',
        title: '登记簿和封条是不是同一晚留下的',
        requiredClueIds: ['clue_guard_log', 'clue_tape_warning'],
        hint: '对照一楼值班登记记录和四楼门封上的字迹线索。',
        summary: '周屿十点拿走备用钥匙，封条上的警告就是他留下的，人往 404 去了。',
        unlockClueId: 'clue_inverse_freq',
        unlockClueTitle: '逆频记录',
        unlockClueSummary: '实验室里留下了可以抵消 19Hz 的逆频，还来得及用。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_midnight_freq',
        title: '逆频和救援信号能不能互相抵消',
        requiredClueIds: ['clue_inverse_freq', 'clue_rescue'],
        hint: '把声学实验室里的频率参数和求救信号联系起来。',
        summary: '先放逆频，再顺着救援信号把人从共鸣里拉出来。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_midnight_path',
        title: '三份记录能不能拼出当晚的路线',
        requiredClueIds: ['clue_guard_log', 'clue_tape_warning', 'clue_inverse_freq'],
        hint: '将当晚借钥匙、贴警告与记录声频的三条关键物证合在一起。',
        summary: '拿钥匙、留警告、记下逆频，是同一个人在断电前走完的路线。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_midnight_truth',
        title: '短接回路与第二盘母带指向的终极解法',
        requiredClueIds: ['clue_dorm_fuse', 'clue_dorm_locker'],
        hint: '把地下配电间的短接警告与四楼储物柜里的五年前母带结合推理。',
        summary: '绝不能先拉总闸！先在 404 播出 317Hz 反相波消磁母带，再断电才能彻底终结五年怪谈。',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_mist_harbor_express: [
      {
        id: 'ded_harbor_pair',
        title: '编组单和怀表是不是在对时',
        requiredClueIds: ['clue_dispatch_log', 'clue_brass_watch'],
        hint: '把列车发车编组单的异常数字与停摆的黄铜怀表放一起对照。',
        summary: '编组单多出的那节车厢，和停在 23:40 的怀表指的是同一班幽灵车。',
        unlockClueId: 'clue_express_finale',
        unlockClueTitle: '座钟的校准时刻',
        unlockClueSummary: '把第七节车厢的座钟拨到 23:40，异常回响会自己断开。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_harbor_clock',
        title: '怀表和尾厢座钟是不是一对',
        requiredClueIds: ['clue_brass_watch', 'clue_express_finale'],
        hint: '比对停摆怀表的时间刻度与第七节车厢座钟的校准线索。',
        summary: '怀表卡在 23:40，座钟拨到同一时刻就能把第七节车厢接回来。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_harbor_three',
        title: '调度、怀表、座钟是不是同一件事',
        requiredClueIds: ['clue_dispatch_log', 'clue_brass_watch', 'clue_express_finale'],
        hint: '把调度编组、停摆怀表和尾厢座钟三条时间线拼成完整事故链。',
        summary: '十年前的事故被编进了这班车，把座钟拨正就能结束它。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_harbor_brake',
        title: '烫金旧票与脱钩钥匙的生死抉择',
        requiredClueIds: ['clue_express_ticket', 'clue_express_coal'],
        hint: '对照十年前烫金车票上的警示与卧铺暗格里的紧急脱钩钥匙。',
        summary: '切忌在隧道拉急刹！你们既可果断脱钩保命，也能守住锅炉把迷航车厢体面送入终点站。',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_starfall_academy: [
      {
        id: 'ded_star_runes',
        title: '两枚符文是不是要按顺序放',
        requiredClueIds: ['clue_mercury_rune', 'clue_amber_rune'],
        hint: '把学院里找到的两枚不同材质的秘法符文放在一起核对纹路顺序。',
        summary: '先水银后琥珀，星盘才会承认你们是来修它的，不是来砸它的。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_star_finale',
        title: '符文顺序和钟楼是不是同一把钥匙',
        requiredClueIds: ['clue_amber_rune', 'clue_starfall_finale'],
        hint: '把琥珀符文和秘法钟楼核心裂隙的结构记录对照起来。',
        summary: '琥珀符文对准钟楼缺口，裂隙会自己合上。',
        unlockClueId: 'clue_mercury_rune',
        unlockClueTitle: '水银符文的位置',
        unlockClueSummary: '水银符文要放在琥珀之前，顺序反了钟楼会再亮一次。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_star_culprit',
        title: '枯萎星露草与禁书借阅暗录的真凶',
        requiredClueIds: ['clue_star_herb', 'clue_star_ledger'],
        hint: '把温室星露草的魔力抽吸角度与禁书廊带银粉的匿名借阅记录合起来看。',
        summary: '裂隙是人为借禁书逆转星盘所致！拿到这份铁证既能完美闭合钟楼，又能洗清无辜学徒的嫌疑。',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_blackwood_manor: [
      {
        id: 'ded_blackwood_letter',
        title: '密信和酒窖是不是同一条路',
        requiredClueIds: ['clue_cult_letter', 'clue_ghoul_lair'],
        hint: '对照密信里提及的仪式地点与酒窖深处的异常通道。',
        summary: '献祭名单上的地点就是酒窖后面的墓穴，仪式还没完成。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_blackwood_ash',
        title: '门厅的灰是不是从书房带出来的',
        requiredClueIds: ['clue_cult_letter', 'clue_cellar_ash'],
        hint: '把书房暗格密信与门厅地毯上异常的灰烬残留联系起来。',
        summary: '暗格里的信和地毯上的灰是同一双鞋留下的，酒窖楼梯就是下一站。',
        unlockClueId: 'clue_ghoul_lair',
        unlockClueTitle: '酒窖石墙后的隧道',
        unlockClueSummary: '石墙后面连着墓穴，现在进去还来得及拦住仪式。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_blackwood_heir',
        title: '真遗嘱与墓土铁铲揭开的庄园真结局',
        requiredClueIds: ['clue_manor_portrait', 'clue_manor_orchid'],
        hint: '把宴会厅油画背后的真遗嘱驱邪法，与玻璃暖房沾满墓土的暗门钥匙拼在一起。',
        summary: '你们已握紧潜入地窖的捷径与盐银封坛秘法——今晚就能正面终结老管家的诡计并保住庄园！',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_greystone_ruins: [
      {
        id: 'ded_grey_trail',
        title: '脚印和符文是不是在指路',
        requiredClueIds: ['clue_goblin_trail', 'clue_rune_order'],
        hint: '把入口处绕行泥地脚印与矮人太阳石符文排列顺序合起来看。',
        summary: '铁靴脚印绕开了正面，符文顺序才是打开夹层的办法。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_grey_vent',
        title: '风口和符文匣是不是连着',
        requiredClueIds: ['clue_rune_order', 'clue_west_vent'],
        hint: '将矮人符文顺序和朝西的通风裂隙线索组合推理。',
        summary: '按符文顺序从西侧风口取匣，硬砸会把它震进夹层。',
        unlockClueId: 'clue_goblin_trail',
        unlockClueTitle: '绕开正面的脚印',
        unlockClueSummary: '西侧裂隙已经有人走过，正面大门是陷阱。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_grey_conspiracy',
        title: '镀银徽扣与秘银暗门背后的幕后黑手',
        requiredClueIds: ['clue_grey_banner', 'clue_grey_forge_seal'],
        hint: '将断柱中庭发现的灰岩护卫队徽扣与锻炉密室的双生暗门机关结合起来。',
        summary: '幕后内鬼正是灰岩镇护卫队副手！借双生秘银暗道抢先撤出，即可当众揭穿阴谋并保住矮人圣殿。',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_fog_lighthouse: [
      {
        id: 'ded_lh_tide_wedge',
        title: '值班日志和青铜楔是不是指向同一处声源',
        requiredClueIds: ['clue_lh_logbook', 'clue_lh_lens'],
        hint: '对照底层值班日志记下的七拍声源与塔顶卡住棱镜的青铜楔纹路。',
        summary: '卡死棱镜的青铜楔与海蚀洞的七拍共鸣腔同源，下洞封堵并重燃主灯才能根除异象。',
        unlockClueId: 'clue_lh_horn',
        unlockClueTitle: '海蚀洞止音阀的位置',
        unlockClueSummary: '共鸣腔北侧气孔就是止音阀，配合强光折射可彻底截断雾号回响。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_lh_light_break',
        title: '棱镜强光和止音阀能不能一次平息迷雾',
        requiredClueIds: ['clue_lh_lens', 'clue_lh_horn'],
        hint: '把塔顶菲涅耳棱镜的光束角度与海蚀洞共鸣腔的止音方式结合起来看。',
        summary: '先堵气孔止住七拍回响，再让塔顶棱镜重燃，就能安全带老守塔人撤离灰岬。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_lh_bargain',
        title: '航海日记与古盐晶符的引渡归航之法',
        requiredClueIds: ['clue_lh_journal', 'clue_lh_salt_idol'],
        hint: '把三十年前的私密航海日记与海蚀洞古盐晶折射符结合推演。',
        summary: '用菲涅耳灯柱与盐晶折射打出三短一长归航灯语，就能化解三十年旧债、引渡迷航幽灵船归港！',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_acorn_bell: [
      {
        id: 'ded_mb_magpie_route',
        title: '面粉爪印和滑轮银羽是不是一条偷钟路线',
        requiredClueIds: ['clue_mb_crumbs', 'clue_mb_feather'],
        hint: '把广场钟架下的面粉爪印和磨坊滑轮上的银白绒羽连起来推敲。',
        summary: '喜鹊小偷顺着磨坊滑轮把橡果钟送进了高处钟楼鸟巢，沿着齿轮阁楼能悄声摸上去。',
        unlockClueId: 'clue_mb_chime',
        unlockClueTitle: '蜂蜡消音诀窍',
        unlockClueSummary: '老铜甲虫匠人有专治铜钟乱响的蜂蜡塞，借来就能无声抱走橡果钟。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_mb_silent_heist',
        title: '暗梯捷径和蜂蜡消音塞能不能无声夺回橡果钟',
        requiredClueIds: ['clue_mb_feather', 'clue_mb_chime'],
        hint: '将通往鸟巢的窗棂暗梯与防止钟舌鸣响的蜂蜡诀窍拼成完整行动方案。',
        summary: '顺窗棂暗梯潜入旧巢，先塞蜂蜡再抱钟滑降，完全不惊动沉睡的猫头鹰领主！',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_mb_truce',
        title: '安眠风铃谱与旧银坠的霜叶和平之约',
        requiredClueIds: ['clue_mb_lullaby', 'clue_mb_locket'],
        hint: '将磨坊里的安眠风铃节奏与齿轮箱里找回的猫头鹰旧银坠合起来看。',
        summary: '不必偷偷摸摸也能化干戈为玉帛——归还月桂银坠并轻摇风铃，猫头鹰领主将亲手奉还橡果钟！',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_celadon_pawnshop: [
      {
        id: 'ded_cp_box_origin',
        title: '七三九当票暗记和戏台残谱指向的究竟是什么',
        requiredClueIds: ['clue_cp_tally', 'clue_cp_opera'],
        hint: '把高柜当票里的死当七箱记录，与戏台香炉下压着的镇水唱词放在一起对照。',
        summary: '第七口箱藏着旧戏班寄托镇水的莲花青瓷匣，戏腔并非鬼祟，而是暗渠水流共鸣！',
        unlockClueId: 'clue_cp_ledger',
        unlockClueTitle: '错位莲花机括的归位法',
        unlockClueSummary: '修缮匠人把青瓷底座旋错半格才引发倒灌共鸣，顺时针旋正半格即可平息雨潮。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_cp_calm_tide',
        title: '青瓷归位唱词和错位机括能不能无损平息雨潮',
        requiredClueIds: ['clue_cp_opera', 'clue_cp_ledger'],
        hint: '结合戏台残谱的北位口诀与地库暗账里的机括错位真相。',
        summary: '按北位旋正莲花匣并三叩檀木箱盖，暗渠气孔立合，整座古镇的冷雨与戏腔瞬间平息！',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_sky_ark: [
      {
        id: 'ded_sa_wind_path',
        title: '古代风标刻度和发条守望偶铭文怎么开启锚室',
        requiredClueIds: ['clue_sa_log', 'clue_sa_gear'],
        hint: '把栈桥风标的风眼坐标与发条守望偶·七号胸前的声纹口令拼在一起。',
        summary: '用声纹口令安全敞开锚室，再按东三仰七归北稳住风眼，星盘就能同步为蓝晶降压！',
        unlockClueId: 'clue_sa_prism',
        unlockClueTitle: '晚霞折光星盘共振法',
        unlockClueSummary: '将天文台三层黄铜星盘对准晚霞金线，即可替核心锚室抵消狂风冲击。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_sa_calm_storm',
        title: '归星口令和折光星盘能不能一举劈开雷暴云墙',
        requiredClueIds: ['clue_sa_gear', 'clue_sa_prism'],
        hint: '将核心锚室通行口令与天文台星盘折光校准法连成完整操作步骤。',
        summary: '折光稳晶、口令定锚，星帆罗盘焕发金光劈开雷暴，浮空城与信风号并肩凯旋！',
        momentumReward: 1,
        bondReward: 1
      }
    ],
    mod_tutorial_watch: [
      {
        id: 'ded_watch_powder',
        title: '粉末和刮痕是不是同一个人留下的',
        requiredClueIds: ['clue_watch_powder', 'clue_watch_scrape'],
        hint: '把展柜边的金色星铜粉末和窗台上的新刮痕对照起来。',
        summary: '星铜粉末和窗台刮痕是同一条逃跑线，人还没离开钟表铺。',
        momentumReward: 1,
        bondReward: 1
      },
      {
        id: 'ded_watch_box',
        title: '刮痕和木箱后的呼吸能不能对上',
        requiredClueIds: ['clue_watch_scrape', 'clue_watch_breath'],
        hint: '把窗台刮痕终点与后屋储藏室木箱后的异常呼吸声连起来。',
        summary: '刮痕停在窗台，呼吸在木箱后面，偷表的人被堵在储藏室里。',
        unlockClueId: 'clue_watch_powder',
        unlockClueTitle: '星铜粉末的去向',
        unlockClueSummary: '粉末是从展柜一路拖进储藏室的，不是从窗外吹进来的。',
        momentumReward: 1,
        bondReward: 1
      }
    ]
  }[pack.id] ?? pack.deductions ?? [];

  const dramaticArc = MODULE_DRAMATIC_GUIDANCE[pack.id];
  const enhancedGuidance = pack.characterCard?.narrativeGuidance
    ? `${pack.characterCard.narrativeGuidance} 注重展现每个房间的独特光影、地形与声响细节，并积极呼应玩家在多结局分支、NPC 秘密交涉与推理拼图上的选择。${dramaticArc ? ` ${dramaticArc}` : ''}`
    : dramaticArc;

  const openingExtra = MODULE_OPENING_ENHANCEMENTS[pack.id];
  const enhancedOpening =
    openingExtra && !pack.openingNarration.includes(openingExtra.trim())
      ? `${pack.openingNarration}${openingExtra}`
      : pack.openingNarration;

  const enrichedClues = clues.map((clue) => {
    const ff = CRITICAL_FAIL_FORWARD_CLUES[clue.id];
    if (!ff || clue.failForwardCost) return clue;
    return {
      ...clue,
      critical: true,
      failForwardCost: ff
    };
  });

  const enrichedDestinyEvents = destinyEvents.map((card) => {
    const extraChoice = DESTINY_THIRD_CHOICES[card.id];
    if (!extraChoice || !card.choices || card.choices.length >= 3) return card;
    if (card.choices.some((c) => c.id === extraChoice.id)) return card;
    return {
      ...card,
      choices: [...card.choices, extraChoice]
    };
  });

  const eggLoreRows = MODULE_EASTER_EGG_LORE[pack.id] ?? [];
  for (const row of eggLoreRows) {
    if (!loreEntries.some((l) => l.title === row.title)) {
      loreEntries.push({
        title: row.title,
        keys: row.keys,
        content: row.content,
        visibility: 'public',
        unlockClueId: null,
        priority: 72,
        enabled: true,
        constant: false
      });
    }
  }
  if (pack.id !== 'mod_orpheus_zero_second' && !loreEntries.some((l) => l.title === SHARED_META_EASTER_EGG_LORE.title)) {
    loreEntries.push({ ...SHARED_META_EASTER_EGG_LORE });
  }

  const directorHints =
    pack.directorHints && pack.directorHints.length > 0
      ? pack.directorHints
      : MODULE_DIRECTOR_HINTS[pack.id];

  return {
    ...pack,
    openingNarration: enhancedOpening,
    locations,
    aiNpcs,
    clues: enrichedClues,
    clocks,
    destinyEvents: enrichedDestinyEvents,
    loreEntries,
    deductions,
    ...(directorHints && directorHints.length > 0 ? { directorHints } : {}),
    ...(pack.characterCard && enhancedGuidance
      ? { characterCard: { ...pack.characterCard, narrativeGuidance: enhancedGuidance } }
      : {}),
    presetInvestigators: (pack.presetInvestigators ?? []).map((inv) => ({
      ...inv,
      gear: inv.gear && inv.gear.length > 0 ? inv.gear : starterGearFor(inv.id, pack.rulesetPackId)
    })),
    npcTracks: npcTracks.map((npc) => {
      const extra = NPC_DEPTH[npc.id];
      if (!extra) return npc;
      return { ...npc, personality: extra.personality, favoredSkills: extra.favoredSkills, ...(extra.secretHint ? { secretHint: extra.secretHint } : {}) };
    })
  };
}

for (const pack of [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS]) {
  Object.assign(pack, deepenModule(pack));
}
