import { DEMO_COC_CHARACTER, DEMO_COC_INVESTIGATOR, DEMO_COC_LORE } from '../fixtures/blackwood-manor.js';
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
      aliases: ['值班室'],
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
      aliases: ['404'],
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
      check: { keywords: ['笔记', '实验日志', '示波器', '反相', '公式'], skills: ['物理学', '图书馆使用'], difficulty: 'regular', locationId: 'loc_room_404' },
      title: '反相消除波段公式',
      summary: '笔记本夹层标出反相频率 317Hz。把示波器调到 317Hz，或许就能救出周屿。',
      triggerCondition: '在 404 实验室成功通过【图书馆使用】或【物理学】检定'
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
      conditions: []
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
      conditions: []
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
      conditions: []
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
  ]
};

export const BUILTIN_MODULE_PACKS: ModulePack[] = [
  MODULE_MIDNIGHT_DORM_404,
  MODULE_BLACKWOOD_MANOR,
  MODULE_GREYSTONE_RUINS
];
