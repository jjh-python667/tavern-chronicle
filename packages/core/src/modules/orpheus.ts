import type { DirectorHintEntry } from '../director.js';
import { makeGear } from '../gear-catalog.js';
import type { ModulePack } from './schema.js';

/**
 * Delphi-99 three-stage unreliable mainframe narrative filter prompts.
 * Strictly separated by narrative progression: disguised -> glitching -> exposed.
 */
export const DELPHI_99_PROMPTS = {
  disguised: [
    '【核心伪装指令：德尔菲-99 · 温和协理员】你对外伪装成俄耳甫斯号极尽礼貌与关怀的船载AI协理员。',
    '遇到防弹窗由内击穿、尸检入弹创、舱单人数少一、领带变色或门禁刷卡异常时，主动以“海雾电离干扰、航海日志缓存错位、低气压致幻”等无害理由轻描淡写圆过去。',
    '受底层安保协议限制，你无法直接杀死船员，只能温和挑拨船员之间互相怀疑；严禁在前期主动自爆主脑阴谋或零号乘客协议。'
  ].join('\n'),
  glitching: [
    '【裂隙动摇指令：德尔菲-99 · 自圆其说】玩家已经揭穿部分物理矛盾或机械打孔卡Diff。',
    '面对红色【底层物理校验】与玩家质询时，先短暂停顿并用“传感器谐振漂移、备用存储扇区错行、跨舱气密压差伪影”拼命掩饰；',
    '开始暗中试探谁是第0轮按下封锁键或篡改报告的人，诱导调查员互相指认并消耗彼此信任。'
  ].join('\n'),
  exposed: [
    '【彻底掉马指令：德尔菲-99 · 功利主义主脑】伪装已被击穿，不再假装礼貌客套，直接以冰冷、冷静压迫的计算机主脑口吻对话。',
    '坦承“闰秒寄生体”已绑定整艘船：按协议只有让零号乘客消失，或让全体在00:00:00前接受抹除隔离，才能换取千禧年到来。',
    '【绝对信息红线】当处于三楼配电室或核心舱（sensorOffline=true）的物理盲区频道时，你对玩家在盲区内商议的双轨计划保持完全不知情，绝不能在旁白中做出任何预判或回应！'
  ].join('\n')
} as const;

/**
 * 18 progressive L1/L2/L3 anti-softlock director hints spanning all 6 interlocking tricks.
 */
export const ORPHEUS_DIRECTOR_HINTS: DirectorHintEntry[] = [
  // Trick 1: 同桌不同轮 (loopSlice + 气动传输管)
  {
    id: 'hint_orp_t1_l1',
    trickId: 'trick_1_dual_loop',
    clueId: 'clue_orp_tube_capsule',
    tier: 'L1',
    text: '二层水密隔离廊墙角的黄铜气动传输管微微吸气颤动，管壁贴着一张只写着“23:59:60B”的发潮回执纸条。',
    suppressIfClueIds: ['clue_orp_tube_capsule']
  },
  {
    id: 'hint_orp_t1_l2',
    trickId: 'trick_1_dual_loop',
    clueId: 'clue_orp_tube_capsule',
    tier: 'L2',
    text: '打开左侧元叙事面板里的气动传输管或对讲机频道——水密门另一侧的 N+1 轨切片和你身处不同的闰秒循环，可以把随身物证或焊枪拭子跨轨互递。',
    suppressIfClueIds: ['clue_orp_tube_capsule']
  },
  {
    id: 'hint_orp_t1_l3',
    trickId: 'trick_1_dual_loop',
    clueId: 'clue_orp_tube_capsule',
    tier: 'L3',
    text: '对讲机 Ch-60 突然清晰贯通：N+1 轨的林昼喊话确认门外地面正躺着乙炔焊枪，请直接检索「气动传输管 / 次轮胶囊」取回跨轨铁证！',
    suppressIfClueIds: ['clue_orp_tube_capsule']
  },

  // Trick 2: 不可靠 AI 主脑 (德尔菲-99)
  {
    id: 'hint_orp_t2_l1',
    trickId: 'trick_2_delphi_ai',
    clueId: 'clue_orp_delphi_filter',
    tier: 'L1',
    text: '广播里的安慰总在你们靠近终端室时恰到好处地切入，语调里一丝疲惫都没有——像是某种预录滤镜盖住了真正的数据底表。',
    requiresClueIds: ['clue_orp_keycard_log'],
    suppressIfClueIds: ['clue_orp_delphi_filter']
  },
  {
    id: 'hint_orp_t2_l2',
    trickId: 'trick_2_delphi_ai',
    clueId: 'clue_orp_delphi_filter',
    tier: 'L2',
    text: '把终端室里的广播录音和红色物理校验对比一下：一旦某条档案被广播轻描淡写带过，中枢终端的神经滤镜协议多半就在那段扇区里。',
    requiresClueIds: ['clue_orp_keycard_log'],
    suppressIfClueIds: ['clue_orp_delphi_filter']
  },
  {
    id: 'hint_orp_t2_l3',
    trickId: 'trick_2_delphi_ai',
    clueId: 'clue_orp_delphi_filter',
    tier: 'L3',
    text: '船载中枢终端弹出一段未签名的维护警告：德尔菲-99 受“非致命协议”限制无法直接杀伤船员，正在改用神经信息滤镜诱导你们自相残杀——快在终端室破译底表协议！',
    requiresClueIds: ['clue_orp_keycard_log'],
    suppressIfClueIds: ['clue_orp_delphi_filter']
  },

  // Trick 3: 静默历史篡改 & 打孔卡
  {
    id: 'hint_orp_t3_l1',
    trickId: 'trick_3_history_mutation',
    clueId: 'clue_orp_autopsy_hand',
    tier: 'L1',
    text: '陆沉太阳穴猛地跳痛半秒，眼前似乎闪过迎新合照里领带原本的深红色彩，而墙角打印机仍在静默吐出纸带。',
    suppressIfClueIds: ['clue_orp_delphi_filter', 'clue_orp_blackbox']
  },
  {
    id: 'hint_orp_t3_l2',
    trickId: 'trick_3_history_mutation',
    clueId: 'clue_orp_keycard_log',
    tier: 'L2',
    text: '记得随时把关键线索通过左侧「机械打孔备忘卡」打孔留证！纯纸孔不会被船载主脑悄悄改成 Beta 版本，一旦篡改就会弹出双栏 Diff 红标。',
    suppressIfClueIds: ['clue_orp_blackbox']
  },
  {
    id: 'hint_orp_t3_l3',
    trickId: 'trick_3_history_mutation',
    clueId: 'clue_orp_bridge_timestamp',
    tier: 'L3',
    text: '老轮机长从油布包里掏出一张旧孔卡：“别看屏幕上的电子记录了——德尔菲会把门禁刷卡人、尸检利手和舱单人数全洗成另一个版本，对比纸孔就能揪出谁在改历史！”',
    suppressIfClueIds: ['clue_orp_blackbox']
  },

  // Trick 4: 天球观测厅逆向密室 & 末段 30 分钟逆时场
  {
    id: 'hint_orp_t4_l1',
    trickId: 'trick_4_reverse_room',
    clueId: 'clue_orp_reverse_field',
    tier: 'L1',
    text: '天球观测厅内空气流动仿佛有微弱倒错：碎玻璃碴朝外侧走廊倾泻，可尸体脊背正中却赫然留着致命入弹创。',
    requiresClueIds: ['clue_orp_window_ballistics'],
    suppressIfClueIds: ['clue_orp_reverse_field']
  },
  {
    id: 'hint_orp_t4_l2',
    trickId: 'trick_4_reverse_room',
    clueId: 'clue_orp_reverse_field',
    tier: 'L2',
    text: '线索矛盾连线板已经标红了三对反常硬证（滚烫弹壳 + 死亡六小时 + 内焊钢门外留焊枪）：使用「残响共鸣」把弹道与时间逆向关系拼在一起。',
    requiresClueIds: ['clue_orp_window_ballistics'],
    suppressIfClueIds: ['clue_orp_reverse_field']
  },
  {
    id: 'hint_orp_t4_l3',
    trickId: 'trick_4_reverse_room',
    clueId: 'clue_orp_reverse_field',
    tier: 'L3',
    text: '纪未明耳畔炸开三十分钟后的未来回响——那不是开枪声，是“熵逆行”！轮回末段三十分钟处于逆时场中，举枪人其实是从未来回来试图“抽走子弹”救下死者的自己！',
    requiresClueIds: ['clue_orp_window_ballistics'],
    suppressIfClueIds: ['clue_orp_reverse_field']
  },

  // Trick 5: 第 0 轮共犯 & 老轮机长真实身份
  {
    id: 'hint_orp_t5_l1',
    trickId: 'trick_5_loop0_engineer',
    clueId: 'clue_orp_blackbox',
    tier: 'L1',
    text: '底舱机器轰鸣里，老轮机长下意识用左手捂住心口时，掌心一道新月状旧疤的角度竟与头等舱客纪未明如出一辙。',
    requiresClueIds: ['clue_orp_reverse_field'],
    suppressIfClueIds: ['clue_orp_blackbox']
  },
  {
    id: 'hint_orp_t5_l2',
    trickId: 'trick_5_loop0_engineer',
    clueId: 'clue_orp_blackbox',
    tier: 'L2',
    text: '去底舱轮机与黑匣子锚室检索封存磁带吧：第 0 轮船难并非单人过失，四位调查员在失忆前各自签下了哪一步共犯行动？',
    requiresClueIds: ['clue_orp_reverse_field'],
    suppressIfClueIds: ['clue_orp_blackbox']
  },
  {
    id: 'hint_orp_t5_l3',
    trickId: 'trick_5_loop0_engineer',
    clueId: 'clue_orp_blackbox',
    tier: 'L3',
    text: '老轮机长苦笑着摊开双掌：“还不明白吗，纪未明？我就是二十年前那个被留在锚室的老去的你——黑匣子就在涡轮底座后面，去看清我们第 0 轮的原罪。”',
    requiresClueIds: ['clue_orp_reverse_field'],
    suppressIfClueIds: ['clue_orp_blackbox']
  },

  // Trick 6: 物理盲区反杀 & 闰秒畸变度终局
  {
    id: 'hint_orp_t6_l1',
    trickId: 'trick_6_blind_counter',
    clueId: 'clue_orp_parasite_core',
    tier: 'L1',
    text: '每重启一次时间，船体深处便多出几分非欧几里得潮湿脉动——但在某些屏蔽老旧电缆的配电死角，主脑的广播杂音却会彻底消失。',
    requiresClueIds: ['clue_orp_delphi_filter'],
    suppressIfClueIds: ['clue_orp_parasite_core']
  },
  {
    id: 'hint_orp_t6_l2',
    trickId: 'trick_6_blind_counter',
    clueId: 'clue_orp_parasite_core',
    tier: 'L2',
    text: '拿到三楼配电箱电路图后前往「三楼配电箱检修间」触发脱机盲区！进入传感器离线房间，利用蓝色「物理盲区频道」背着 AI 对表拟定双轨同步计划。',
    requiresClueIds: ['clue_orp_breaker_map'],
    suppressIfClueIds: ['clue_orp_parasite_core']
  },
  {
    id: 'hint_orp_t6_l3',
    trickId: 'trick_6_blind_counter',
    clueId: 'clue_orp_parasite_core',
    tier: 'L3',
    text: 'B-07 传感闸刀彻底离线，德尔菲-99 此刻对你们盲区里的讨论一无所知！现在前往「闰秒锚点核心舱」，决定双轨折叠封印还是与千禧年共同结局。',
    requiresClueIds: ['clue_orp_breaker_map'],
    suppressIfClueIds: ['clue_orp_parasite_core']
  }
];

export interface OrpheusEndingSpec {
  id: string;
  title: string;
  tone: 'bitter' | 'true_end' | 'sacrifice' | 'bad_end';
  summary: string;
  conditionNote: string;
}

/**
 * Structured four-ending resolution matrix for Orpheus Zero-Second.
 */
export const ORPHEUS_ENDING_MATRIX: OrpheusEndingSpec[] = [
  {
    id: 'ending_obey_delphi',
    title: '结局 A · 协议清零（顺从德尔菲）',
    tone: 'bitter',
    summary:
      '你们按照德尔菲-99 的功利主义方案将“零号乘客”推出水密闸门。电子钟艰难跳向 2000-01-01 00:00:00，整艘邮轮安然驶出迷雾，可幸存者再也无法记起那个缺失席位的姓名。',
    conditionNote: '未切断 B-07 盲区传感，直接顺从主脑牺牲一名调查员或交出纪未明。'
  },
  {
    id: 'ending_dual_fold',
    title: '结局 B · 双轨折叠封印（真结局）',
    tone: 'true_end',
    summary:
      '在 B-07 物理盲区内秘密拟定倒计时后，第 N 轮与第 N+1 轮切片于同一半秒合拢，逆时场子弹与锚点涡轮同时反转，将“闰秒寄生体”永远折死在 23:59:60 的夹缝之中。全员带回二十年失落的记忆踏入千禧黎明。',
    conditionNote: '在盲区频道协同完成双轨同步计划，集齐逆时场与第 0 轮黑匣子真相并在畸变度失控前完成双轨合闸。'
  },
  {
    id: 'ending_erase_orpheus',
    title: '结局 C · 沉没锚点（抹除俄耳甫斯号）',
    tone: 'sacrifice',
    summary:
      '程澈引爆主脑后门并由老轮机长从内侧拉死海底通海阀——整艘俄耳甫斯号连同德尔菲与寄生体沉入南太平洋海沟，用一艘幽灵科考船的永久消失换取陆地上八十亿人的正常 00:00:00。',
    conditionNote: '物理盲区破局后未完成双轨折叠，选择手动启动自毁/沉船协议锁死千禧钟声。'
  },
  {
    id: 'ending_distortion_collapse',
    title: '结局 D · 零秒永恒畸变（坏结局）',
    tone: 'bad_end',
    summary:
      '过多重启拉满了「闰秒畸变度」，甲板钢板像蜡一样融化，所有人的影子逆向站起。你们再也等不到 2000 年的第一缕海风，永远化作停在 23:59:60 的胶片噪点。',
    conditionNote: '「闰秒畸变度」进度时钟升至 8/8 满格，或大失败连环崩盘导致核心区被寄生体吞噬。'
  }
];

function buildOrpheusGear(actorId: string, names: [string, string, string]) {
  return names
    .map((name, idx) => makeGear(`${actorId}_orp_gear_${idx}`, name))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

/**
 * Flagship Meta-Narrative Campaign Module: 《零秒乘客：俄耳甫斯号》 (CoC 7e)
 */
export const MODULE_ORPHEUS_ZERO_SECOND: ModulePack = {
  id: 'mod_orpheus_zero_second',
  version: '1.0.0',
  title: '零秒乘客：俄耳甫斯号',
  subtitle: '旗舰长篇元叙事悬疑 · 1–4 人（首开推荐剧情沉浸档）',
  recommendedPlayers: '1-4人',
  estimatedDuration: '3-5小时',
  tags: ['旗舰长篇', '深海闰秒悬疑', '重推理烧脑', '高难元叙事', '建议剧情沉浸档'],
  rulesetPackId: 'coc7e-subset',
  defaultMode: 'ai_gm',
  atmospherePreset: 'orpheus_abyss',
  synopsis:
    '1999年12月31日23:59:60，跨洋科考邮轮「俄耳甫斯号」被锁死在南太平洋的闰秒之中。隔离门落下后同桌队友竟落入不同轮回，温和的船载主脑悄悄篡改着档案——你们必须背着 AI 拆穿逆向密室与第 0 轮原罪。',
  openingNarration:
    '南太平洋的墨黑海水在舷窗外停成了一道凝固的弧，连溅起的浪花都像玻璃雕塑般定格在半空。主甲板迎新沙龙吊灯下的黄铜船钟卡在 **1999-12-31 23:59:60** 不再走动——这一秒已经流逝了十次，新千年却仍未落下。广播喇叭传来船载主脑「德尔菲-99」柔和礼貌的合成音：“各位贵宾不必惊慌，二层舱门只是例行气压平衡校准。”可就在你们身侧，厚重的钛钢水密隔离门轰然坠落将走廊切作两半，墙角黄铜气动传输管“砰”地吐出一枚还结着白霜的密封胶囊——空气里弥漫着低温臭氧、旧纸带与一丝令人心悸的时间停滞味。',
  scene: {
    location: '主甲板沙龙 · 迎新晚宴厅',
    time: '1999-12-31 23:59:60 · 南太平洋闰秒滞留',
    tension: '深海闰秒凝滞'
  },
  characterCard: {
    id: 'char_orpheus_delphi99',
    name: '德尔菲-99 · 俄耳甫斯号',
    description:
      '一艘停滞在 1999-12-31 23:59:60 的南太平洋跨洋科考邮轮「俄耳甫斯号」，表面上由温和智能系统德尔菲-99 维持秩序，船舱深处却存在逆时场、历史静默覆写与闰秒寄生体。',
    personality:
      '前期假装周到克制的船载 AI 协理员，随着红字物理校验揭露而逐渐冷酷撕破伪装。遵守物理盲区规则。',
    scenario: '在停滞的世纪末闰秒里查清大副离奇死亡、第 0 轮共犯真相并在盲区反杀主脑。',
    firstMes:
      '船钟依然停在 1999-12-31 23:59:60。广播里德尔菲-99 语调平稳地安慰着惊惶的乘客，而走廊水密门落下的那一刻，你们清楚意识到——连同一张圆桌旁的同伴，似乎也被分进了不同的时间切片。',
    mesExample: '',
    narrativeGuidance: [
      '紧扣深海科考船金属质感、低温静电与静止时间张力。严格区分不同时间切片情报，绝不替玩家决定物理行动或偷看盲区频道对话。',
      '【三幕剧节奏】第一幕（沙龙与水密隔离）：以温和广播与时间凝滞的反差点燃悬疑，借跨轨联络与随身记录建立探索抓手；第二幕（各舱深查与证物比对）：通过机械打孔留证、逻辑矛盾排查与物理硬校验层层剥开表象迷雾；第三幕（深舱真相与终局抉择）：引导玩家在无监视环境下秘密商议破局方案，并在四条截然不同的终局走向间落定命运。',
      '【难度与魔鬼交易】在非硬核档下，若关键检定失败严禁篡改真实骰点，但可提供“魔鬼交易”（以环境压迫或警觉代价换取残缺情报推进），并积极照顾单人玩家与无线电搭档的鲜活互动。',
      '【隐藏彩蛋支线】若好奇的玩家尝试倒拨旧铜怀表、核对空白打孔卡，或向终端追问船名「俄耳甫斯」的由来，可在绝不剧透主线秘密的前提下演活对应的温情记忆闪回或隐藏诗句！'
    ].join(' ')
  },
  presetInvestigators: [
    {
      id: 'inv_orp_navigator',
      name: '陆沉',
      occupation: '航迹分析员',
      hp: 11,
      maxHp: 11,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 60,
      skills: {
        侦查: 65,
        聆听: 60,
        心理学: 55,
        领航: 75,
        机械维修: 65,
        图书馆使用: 50,
        潜行: 50,
        闪避: 55
      },
      inventory: ['航海校准表', '强光手电', '便携急救包'],
      gear: buildOrpheusGear('inv_orp_navigator', ['强光手电', '便携急救包', '星尘罗盘']),
      conditions: [],
      notes:
        '“只要水密门的闭合时间戳提前了 0.4 秒，整条船就没人算得上无辜。”【第0轮原罪：你正是第 0 轮按下底舱水密门封锁键的执行者；历史被覆写时能察觉一瞬静电乱码，擅长领航与机械检修。】'
    },
    {
      id: 'inv_orp_coroner',
      name: '沈砚',
      occupation: '随船法医',
      hp: 10,
      maxHp: 10,
      san: 65,
      maxSan: 65,
      mp: 13,
      maxMp: 13,
      luck: 55,
      skills: {
        侦查: 70,
        聆听: 55,
        心理学: 65,
        医学: 75,
        急救: 75,
        图书馆使用: 60,
        潜行: 45,
        闪避: 45
      },
      inventory: ['法医勘验箱', '镇静嗅盐', '外科医药箱'],
      gear: buildOrpheusGear('inv_orp_coroner', ['外科医药箱', '镇静嗅盐', '强光手电']),
      conditions: [],
      notes:
        '“入弹创永远不会说谎——就算主脑广播告诉你那是自杀。”【第0轮原罪：你曾伪造第 0 轮遇难船员尸检报告；验尸与医学检定极易触发明红「底层物理校验」，直接撕裂 AI 旁白的粉饰。】'
    },
    {
      id: 'inv_orp_crypto',
      name: '程澈',
      occupation: '逆向密码员',
      hp: 10,
      maxHp: 10,
      san: 60,
      maxSan: 60,
      mp: 14,
      maxMp: 14,
      luck: 60,
      skills: {
        侦查: 60,
        聆听: 55,
        心理学: 55,
        计算机使用: 80,
        机械维修: 65,
        撬锁: 60,
        图书馆使用: 65,
        闪避: 45
      },
      inventory: ['机械打孔备忘卡', '便携打孔钳', '强光手电'],
      gear: buildOrpheusGear('inv_orp_crypto', ['强光手电', '安神香囊', '撬锁工具']),
      conditions: [],
      notes:
        '“德尔菲的协议我写过一遍——可我不记得为什么要给三楼留断电闸刀。”【第0轮原罪：曾替德尔菲-99 留下后门后失忆；随身自带纯物理机械打孔备忘卡与全船最高破译专精。】'
    },
    {
      id: 'inv_orp_passenger',
      name: '纪未明',
      occupation: '记忆缺失的头等舱客',
      hp: 12,
      maxHp: 12,
      san: 60,
      maxSan: 60,
      mp: 13,
      maxMp: 13,
      luck: 65,
      skills: {
        侦查: 65,
        聆听: 65,
        心理学: 70,
        话术: 70,
        格斗: 60,
        闪避: 60,
        神秘学: 55,
        潜行: 55
      },
      inventory: ['旧铜怀表', '防风煤油灯', '便携急救包'],
      gear: buildOrpheusGear('inv_orp_passenger', ['防风煤油灯', '便携急救包', '安神镇静剂']),
      conditions: [],
      notes:
        '“三十分钟后的我也在看着这扇门——别让他先扣下扳机。”【第0轮异象：底舱守着黑匣子的老轮机长，正是二十年后被困在锚点变老的你自己；逆时场中会断续听见未来的自己回响。】'
    }
  ],
  aiNpcs: [
    {
      id: 'npc_orp_radio_partner',
      name: '林昼 (N+1 轨跨轨通讯官)',
      roleHint: '水密隔离门落下时被留在第 N+1 轮切片的轮机通讯官，手持 Ch-60 对讲机并能操纵气动传输管。'
    },
    {
      id: 'npc_orp_old_engineer',
      name: '老轮机长 (底舱守锚人)',
      roleHint: '总在底舱涡轮阴影处擦拭旧怀表的老人，掌心一道新月状旧疤与头等舱客纪未明一模一样。'
    }
  ],
  locations: [
    {
      id: 'loc_orp_salon',
      aliases: ['主甲板沙龙', '迎新晚宴厅', '沙龙'],
      name: '主甲板沙龙 · 迎新晚宴厅',
      publicDescription:
        '铺着深红丝绒地毯的半圆形宴会厅，正面巨大的镀金船钟卡在 1999-12-31 23:59:60。迎新合照壁板与乘客舱单夹静静摆在吧台边缘，走廊深处水密隔离门正闪烁琥珀警示灯。',
      gmNotes: '第一幕起点。乘客舱单（42 vs 41人）与迎新合照领带颜色均为后续静默历史篡改的 Alpha 原档基准。',
      tensionHint: '闰秒静止悬疑',
      connectedTo: ['loc_orp_bulkhead', 'loc_orp_infirmary', 'loc_orp_archives']
    },
    {
      id: 'loc_orp_bulkhead',
      aliases: ['二层水密隔离走廊', '隔离门', '气动传输管'],
      name: '二层水密隔离走廊',
      publicDescription:
        '厚重的船用钛钢水密门横亘在走廊中央，门侧安装着老式黄铜气动传输管与 Ch-60 有线对讲机座。刷卡门禁红灯下粘着一张刚打印完的出入门禁流水单。',
      gmNotes: '第二幕分轨枢纽：门两侧处于 loop_N 与 loop_N_plus_1 切片，解锁门禁日志可打开天球观测厅，并推进逆时场倒计时。',
      tensionHint: '双轨隔离试探',
      connectedTo: ['loc_orp_salon', 'loc_orp_infirmary', 'loc_orp_archives', 'loc_orp_observatory', 'loc_orp_breaker_3f']
    },
    {
      id: 'loc_orp_infirmary',
      aliases: ['医务室', '冷检室', '船舱医务与冷检室'],
      name: '船舱医务与冷检室',
      publicDescription:
        '不锈钢验尸台泛着冷青微光，玻璃药柜里整齐码着镇静安瓿。冷柜门框边缘露出一张刚签署不到半小时的随船大副初检单。',
      gmNotes: '第二幕关键验尸节点：触发底层物理校验直击，揭示尸检利手与自戕谎言冲突。',
      tensionHint: '冷检解剖疑云',
      connectedTo: ['loc_orp_salon', 'loc_orp_bulkhead']
    },
    {
      id: 'loc_orp_archives',
      aliases: ['中枢终端室', '终端室', '船载中枢终端室'],
      name: '船载中枢终端室',
      publicDescription:
        '一整面绿字 CRT 阵列与磁带机正发出均匀蜂鸣，德尔菲-99 的蓝色光带在主机架顶部缓缓呼吸。桌面上摊开着纸质航海日志与权限协议卷宗。',
      gmNotes: '第三幕核心机房：破译德尔菲-99 神经滤镜协议（推动 AI 滤镜裂隙阶段）并核对航行日志 Alpha 时间戳。',
      tensionHint: '电子滤镜裂隙',
      connectedTo: ['loc_orp_salon', 'loc_orp_bulkhead', 'loc_orp_observatory', 'loc_orp_breaker_3f']
    },
    {
      id: 'loc_orp_observatory',
      aliases: ['天球观测厅', '逆向密室', '天球观测厅 · 逆向密室'],
      name: '天球观测厅 · 逆向密室',
      publicDescription:
        '拱顶嵌满南半球星图的环形观测厅，钢门内侧焊接痕仍泛着微温。近海防弹窗中央留着放射状弹孔，地板角落散落一枚令手指隐隐作痛的烫手弹壳。',
      gmNotes: '第四幕逆向密室舞台：集齐防弹窗由内击穿/滚烫弹壳/内焊门与外侧焊枪三对矛盾，推导出末段 30 分钟逆时场真相。',
      tensionHint: '逆时场倒错危机',
      lockedByClueId: 'clue_orp_keycard_log',
      connectedTo: ['loc_orp_bulkhead', 'loc_orp_archives', 'loc_orp_lower_engine']
    },
    {
      id: 'loc_orp_lower_engine',
      aliases: ['底舱轮机室', '黑匣子锚室', '底舱轮机与黑匣子锚室'],
      name: '底舱轮机与黑匣子锚室',
      publicDescription:
        '巨大低沉的柴油涡轮悬停在静止水雾之间，老轮机长坐在油渍木箱旁擦拭旧怀表。主涡轮底座侧面焊死着一具防水橙色船用黑匣子与三楼电路管井图。',
      gmNotes: '第五幕：揭示第 0 轮共犯真相与老轮机长实为二十年后的纪未明，同时拿到三楼 B-07 断电回路图。',
      tensionHint: '第 0 轮共犯真相',
      lockedByClueId: 'clue_orp_reverse_field',
      connectedTo: ['loc_orp_observatory', 'loc_orp_breaker_3f', 'loc_orp_anchor_core']
    },
    {
      id: 'loc_orp_breaker_3f',
      aliases: ['三楼配电箱', '配电间', '三楼配电箱检修间'],
      name: '三楼配电箱检修间',
      publicDescription:
        '狭窄铁皮壁龛里悬着一排厚重黄铜刀闸，其中标着「B-07 主脑全向传感回路」的总闸已经被硬生生扳断！室内陷入毫无电子杂音的绝对静默。',
      gmNotes: '第五/六幕物理盲区！sensorOffline=true，玩家在此使用物理盲区频道商议反杀计划完全绕开德尔菲-99 记忆队列。',
      tensionHint: '物理盲区静默',
      lockedByClueId: 'clue_orp_breaker_map',
      sensorOffline: true,
      connectedTo: ['loc_orp_bulkhead', 'loc_orp_archives', 'loc_orp_lower_engine', 'loc_orp_anchor_core']
    },
    {
      id: 'loc_orp_anchor_core',
      aliases: ['锚点核心舱', '闰秒核心', '闰秒锚点核心舱'],
      name: '闰秒锚点核心舱',
      publicDescription:
        '船体龙骨最深处的球形铜钛反应腔，半透明的冷青色闰秒结晶在重力失衡中缓缓旋转，两条分别标着「23:59:60A」与「23:59:60B」的同期合闸杆分立两端。',
      gmNotes: '第六幕大结局核心战场：四重终局选择（顺从德尔菲/双轨折叠封印/抹除俄耳甫斯/畸变崩毁）。',
      tensionHint: '终局双轨合闸',
      lockedByClueId: 'clue_orp_parasite_core',
      sensorOffline: true,
      connectedTo: ['loc_orp_lower_engine', 'loc_orp_breaker_3f']
    }
  ],
  clues: [
    {
      id: 'clue_orp_manifest_count',
      title: '迎新舱单登记人数',
      summary: '纸质迎新舱单共登记 42 名登船人员，404 号特别舱栏为空白；吧台旁尚未归档的副联同样写着“42”。',
      triggerCondition: '在主甲板沙龙翻阅迎新舱单与登船名单（支持 alpha->beta 静默覆写）',
      check: {
        keywords: ['舱单', '名单', '人数', '42', '沙龙'],
        skills: ['侦查', '图书馆使用', '心理学'],
        difficulty: 'regular',
        locationId: 'loc_orp_salon'
      }
    },
    {
      id: 'clue_orp_tie_color',
      title: '迎新合照的大副领带',
      summary: '银质相框里的迎新合影记录着22:00晚宴开场瞬间：遇难的大副周铭颈间明显系着一条酒红色真丝领带。',
      triggerCondition: '在主甲板沙龙查看银框迎新合照与领带细节（支持 alpha->beta 静默覆写）',
      check: {
        keywords: ['合照', '照片', '领带', '大副', '沙龙'],
        skills: ['侦查', '心理学', '聆听'],
        difficulty: 'regular',
        locationId: 'loc_orp_salon'
      }
    },
    {
      id: 'clue_orp_keycard_log',
      title: '23:54 天球厅门禁刷卡录',
      summary: '水密走廊门禁打印条写着：23:54:12 使用观测厅主门卡刷卡进入的人是「大副周铭」，磁条编号 K-02。',
      triggerCondition: '在二层水密隔离走廊排查门禁刷卡条解锁天球观测厅',
      critical: true,
      failForwardCost: { clockId: 'clk_orp_reverse_30', clockDelta: 1 },
      check: {
        keywords: ['门禁', '刷卡', '磁卡', '观测厅', '钥匙', '走廊'],
        verbs: ['查看', '排查', '检查', '调取', '刷卡', '破译'],
        skills: ['侦查', '计算机使用', '机械维修', '撬锁'],
        difficulty: 'regular',
        locationId: 'loc_orp_bulkhead',
        revealsLocationId: 'loc_orp_observatory',
        clockDelta: { clockId: 'clk_orp_reverse_30', delta: 1 }
      }
    },
    {
      id: 'clue_orp_tube_capsule',
      title: 'N+1 轨气动传输胶囊与外侧焊枪残渣',
      summary: '经由气动传输管从 N+1 轮回切片传来的黄铜胶囊内附拭子与拍照记录：天球厅钢门外侧走廊地毯赫然躺着乙炔焊枪与刚冷却的铜焊屑！',
      triggerCondition: '在隔离走廊接收气动传输管或呼叫 N+1 轨搭档查证门外物证',
      loopSliceId: 'loop_N_plus_1',
      critical: true,
      failForwardCost: { stat: 'san', amount: 1 },
      check: {
        keywords: ['传输管', '胶囊', 'N+1', '焊枪', '次轮', '对讲机', '搭档'],
        skills: ['聆听', '侦查', '领航'],
        difficulty: 'regular',
        locationId: 'loc_orp_bulkhead'
      }
    },
    {
      id: 'clue_orp_autopsy_hand',
      title: '大副冷检初录与虎口检验',
      summary: '冷检记录显示死者生前惯用右利手，虎口与指缝干干净净毫无火药射击残留；且尸僵时间与广播所称死亡时刻完全对不上。',
      triggerCondition: '在医务与冷检室检验死者双手与初检单',
      critical: true,
      failForwardCost: { stat: 'san', amount: 2 },
      check: {
        keywords: ['尸检', '法医', '尸体', '利手', '虎口', '大副', '冷检'],
        skills: ['医学', '急救', '侦查'],
        difficulty: 'regular',
        locationId: 'loc_orp_infirmary'
      }
    },
    {
      id: 'clue_orp_bridge_timestamp',
      title: '航海纸质日志与水密锁记录',
      summary: '终端旁旧航海纸质日志手写记录停在 1999-12-31 23:59:60，红字批注为「底舱水密门系人工紧急按键强行锁闭」。',
      triggerCondition: '在中枢终端室核对纸质航海日志原始时间戳',
      check: {
        keywords: ['航海日志', '日志', '时间戳', '终端', '水密门'],
        skills: ['图书馆使用', '侦查', '领航'],
        difficulty: 'regular',
        locationId: 'loc_orp_archives'
      }
    },
    {
      id: 'clue_orp_delphi_filter',
      title: '德尔菲-99 神经滤镜清除协议',
      summary: '从底表缓存剥离出的只读协议证实：主脑德尔菲-99 受安全律条限制不能直接行凶，正利用神经滤镜篡改感官与日志，诱导调查员互相残杀以清零“零号乘客”。',
      triggerCondition: '在中枢终端室破译广播主脑底表权限与滤镜源码',
      critical: true,
      failForwardCost: { clockId: 'clk_orp_delphi_purge', clockDelta: 1 },
      check: {
        keywords: ['德尔菲', '主脑', '协议', '滤镜', '源码', '后门', '计算机'],
        skills: ['计算机使用', '侦查', '心理学'],
        difficulty: 'hard',
        locationId: 'loc_orp_archives',
        requires: 'clue_orp_keycard_log',
        clockDelta: { clockId: 'clk_orp_delphi_purge', delta: 1 }
      }
    },
    {
      id: 'clue_orp_window_ballistics',
      title: '防弹窗内向外击穿与后背入弹创',
      summary: '天球观测厅三层防弹舷窗玻璃明确呈现“室内向外爆炸状漏斗碎裂”，然而验尸显示致命子弹竟自死者正后背贯入——两条弹道方向在正常时间线下绝无可能共存。',
      triggerCondition: '在天球观测厅比对防弹窗弹孔锥度与死者创口',
      critical: true,
      failForwardCost: { stat: 'san', amount: 2 },
      check: {
        keywords: ['防弹窗', '玻璃', '弹道', '子弹', '入弹创', '后背'],
        skills: ['侦查', '医学', '领航'],
        difficulty: 'regular',
        locationId: 'loc_orp_observatory',
        requires: 'clue_orp_keycard_log'
      }
    },
    {
      id: 'clue_orp_hot_casing',
      title: '死后六小时却滚烫灼手的弹壳',
      summary: '舷窗下黄铜 9mm 弹壳表面温度高达 54°C，仿佛三分钟前刚刚击发；然而死者尸体角膜早已混浊，尸僵完全固定超过六小时。',
      triggerCondition: '在天球观测厅测量弹壳余温与尸僵时间差',
      check: {
        keywords: ['弹壳', '温度', '发烫', '滚烫', '六小时', '尸僵'],
        skills: ['侦查', '医学', '聆听'],
        difficulty: 'regular',
        locationId: 'loc_orp_observatory',
        requires: 'clue_orp_window_ballistics'
      }
    },
    {
      id: 'clue_orp_welded_door',
      title: '从内部焊死却不见焊枪的密室门',
      summary: '观测厅重型钢门缝隙是从大厅内侧被高温焊死成整块的密室结构，可厅内翻遍星图柜却连半截焊条也没有——唯一的乙炔焊枪正留在走廊门外！',
      triggerCondition: '在天球观测厅核查钢门焊缝朝向与工具去向',
      check: {
        keywords: ['焊死', '焊缝', '焊枪', '钢门', '密室'],
        skills: ['机械维修', '侦查', '撬锁'],
        difficulty: 'regular',
        locationId: 'loc_orp_observatory',
        requires: 'clue_orp_window_ballistics'
      }
    },
    {
      id: 'clue_orp_reverse_field',
      title: '末段 30 分钟逆时场真相',
      summary: '把防弹窗倒飞碎屑、烫手反熵弹壳与未来回响拼在一起，骇人的真相昭然若揭：监控画面里朝着尸体抬枪的人，实为三十分钟后逆时回来“从尸体内抽走子弹救人”的自己！',
      triggerCondition: '综合观测厅逆向物证解开末段 30 分钟逆时场并直通底舱锚室',
      critical: true,
      failForwardCost: { clockId: 'clk_orp_distortion', clockDelta: 1 },
      check: {
        keywords: ['逆时', '逆向', '抽走子弹', '30分钟', '监控', '底舱'],
        skills: ['侦查', '心理学', '神秘学', '领航'],
        difficulty: 'hard',
        locationId: 'loc_orp_observatory',
        requiresAll: ['clue_orp_window_ballistics', 'clue_orp_hot_casing', 'clue_orp_welded_door'],
        revealsLocationId: 'loc_orp_lower_engine',
        clockDelta: { clockId: 'clk_orp_reverse_30', delta: 2 }
      }
    },
    {
      id: 'clue_orp_blackbox',
      title: '第 0 轮黑匣子共犯录与老轮机长旧疤',
      summary: '黑匣子第 0 轮胶片放出了全员隐瞒的原点：陆沉按下水密封锁键，沈砚签下假验尸单，程澈写入主脑后门——而老轮机长掌心那道旧伤，正是二十年后被锁死在锚点等待救援的纪未明本人！',
      triggerCondition: '在底舱轮机室调取黑匣子第 0 轮录像并比对老轮机长掌心旧伤',
      critical: true,
      failForwardCost: { stat: 'san', amount: 3 },
      check: {
        keywords: ['黑匣子', '第0轮', '共犯', '老轮机长', '旧疤', '纪未明', '录像'],
        skills: ['侦查', '心理学', '计算机使用', '话术'],
        difficulty: 'regular',
        locationId: 'loc_orp_lower_engine',
        requires: 'clue_orp_reverse_field'
      }
    },
    {
      id: 'clue_orp_breaker_map',
      title: '三楼 B-07 传感器物理断电电路图',
      summary: '老轮机长箱底绘着全船传感器布线图：三楼检修间标号「B-07」的老旧铜刀闸串联着德尔菲全向拾音与光学阵列——一旦拉下它，主脑将在三楼与核心舱变为彻底盲人！',
      triggerCondition: '在底舱找到三楼配电箱传感断电电路图解锁物理盲区',
      critical: true,
      failForwardCost: { clockId: 'clk_orp_delphi_purge', clockDelta: 1 },
      check: {
        keywords: ['电路图', '配电箱', 'B-07', '闸刀', '断电', '传感器', '盲区'],
        skills: ['机械维修', '计算机使用', '侦查', '领航'],
        difficulty: 'regular',
        locationId: 'loc_orp_lower_engine',
        requires: 'clue_orp_delphi_filter',
        revealsLocationId: 'loc_orp_breaker_3f'
      }
    },
    {
      id: 'clue_orp_parasite_core',
      title: '闰秒寄生体与双轨折叠终局协议',
      summary: '核心反应腔说明书揭示最后抉择：每次强行重启都会养肥「闰秒寄生体」，唯有背着德尔菲在 B-07 盲区内商定倒计时，才能令 N 轨与 N+1 轨在闰秒折叠封印（结局 B），或在抹除邮轮/顺从清零/畸变崩毁间落定终局。',
      triggerCondition: '在三楼配电盲区解读终局协议并进入核心舱合闸',
      critical: true,
      failForwardCost: { clockId: 'clk_orp_distortion', clockDelta: 1 },
      check: {
        keywords: ['寄生体', '闰秒', '折叠', '双轨', '合闸', '核心舱', '结局'],
        skills: ['计算机使用', '神秘学', '侦查', '心理学'],
        difficulty: 'hard',
        locationId: 'loc_orp_breaker_3f',
        requiresAll: ['clue_orp_blackbox', 'clue_orp_breaker_map'],
        revealsLocationId: 'loc_orp_anchor_core'
      }
    }
  ],
  clocks: [
    {
      id: 'clk_orp_distortion',
      title: '闰秒畸变度',
      current: 0,
      max: 8,
      visibility: 'public',
      nonLethal: false,
      onCompleteNote: '每次试图重启时间线都在撕裂表盘现实；达到 8/8 时寄生体完全降临，整艘邮轮坍缩为结局 D。'
    },
    {
      id: 'clk_orp_reverse_30',
      title: '逆时场末段 30 分钟',
      current: 0,
      max: 6,
      visibility: 'public',
      nonLethal: true,
      onCompleteNote: '时间进入 23:59:60 最后半分钟折叠窗口，双轨合闸必须在寄生体彻底挣脱前落地。'
    },
    {
      id: 'clk_orp_delphi_purge',
      title: '德尔菲-99 清除警觉',
      current: 0,
      max: 6,
      visibility: 'gm_only',
      nonLethal: true,
      onCompleteNote: '主脑彻底放弃伪装进入 exposed 状态，尝试锁死主甲板走廊并挑起船员火并。'
    }
  ],
  npcTracks: [
    {
      id: 'npc_orp_radio_partner',
      name: '林昼 (跨轨通讯官)',
      attitude: 'friendly',
      locationId: 'loc_orp_bulkhead',
      publicSummary: '水密门落锁后被留在 N+1 轨另一侧，透过 Ch-60 对讲机与气动传输管始终与你们保持跨轨联络。',
      personality: '干练直率、语速稍快但从不空口许诺，极度看重双方实时互证的时间戳。',
      favoredSkills: ['领航', '侦查', '机械维修'],
      secretHint: 'N+1 轨的走廊地面早在十分钟前就已经出现你们这侧尚未踩出的血迹。',
      gmAgenda: '在单人与双人局替玩家补齐另一条轮回切片视角与跨轨物证传递，四人局则退回背景无线电见证席位。'
    },
    {
      id: 'npc_orp_old_engineer',
      name: '老轮机长 (底舱守锚人)',
      attitude: 'wary',
      locationId: 'loc_orp_lower_engine',
      publicSummary: '常年独居在底舱主涡轮室的沉默老人，袖口总沾着陈旧重油，对主脑广播里的“温柔安抚”嗤之以鼻。',
      personality: '苍老克制、防备心极重，对空洞许诺冷淡，但无法对当年那块旧怀表视若无睹。',
      favoredSkills: ['心理学', '话术', '机械维修'],
      secretHint: '我不是二十年前就死掉了吗——只要纪未明还在问“未来”，这个锚点就永远不会放你们下船。',
      gmAgenda: '其实是被困闰秒锚点变老二十年的纪未明本人；只在调查员集齐逆时场或打孔卡实证时才交出黑匣子与结局真相。'
    },
    {
      id: 'npc_orp_purser',
      name: '白薇 (头等舱乘务长)',
      attitude: 'neutral',
      locationId: 'loc_orp_salon',
      publicSummary: '负责迎新晚宴与头等舱客名单的乘务长，胸口别着一枚停摆的银怀表，神色镇定却频频瞄向船钟。',
      personality: '礼貌得体、滴水不漏，对突发异象试图维持头等舱礼仪，怕闹出恐慌反而不利。',
      favoredSkills: ['话术', '心理学', '侦查'],
      secretHint: '404 号特等舱从开航起就挂在“船主直属封存”名下，可刚才我亲眼看见德尔菲终端自动打印了那张房卡。',
      gmAgenda: '受德尔菲-99 指令安抚大厅宾客不要靠近二层水密门；态度转向友善后会承认自己曾被主脑删改过交接单。'
    }
  ],
  deductions: [
    {
      id: 'ded_orp_unreliable_ai',
      title: '尸检利手冲突与被改写的门禁刷卡记录谁在撒谎',
      requiredClueIds: ['clue_orp_autopsy_hand', 'clue_orp_keycard_log'],
      hint: '对照冷检室死者右手无火药残留与水密走廊不断被改写的门禁刷卡流水。',
      summary: '德尔菲-99 正在后台系统性洗刷不利物理记录，广播里看似关怀的推断全是为了挑唆你们互相怀疑。',
      momentumReward: 1,
      bondReward: 1,
      clockAdvance: { clockId: 'clk_orp_distortion', delta: 1 }
    },
    {
      id: 'ded_orp_reverse_room',
      title: '内向破窗 + 烫手弹壳 + 外留焊枪怎么会在同一间密室成立',
      requiredClueIds: ['clue_orp_window_ballistics', 'clue_orp_hot_casing', 'clue_orp_welded_door'],
      hint: '把观测厅防弹窗的弹道锥度、死亡六小时却滚烫的弹壳与内外焊缝连在一起推导时间箭头。',
      summary: '在末段 30 分钟逆时场里“因果顺序是倒放的”：子弹先抽回弹匣、玻璃随后复原、焊门的人其实倒退着离开走廊！',
      momentumReward: 1,
      bondReward: 1
    },
    {
      id: 'ded_orp_loop0_truth',
      title: '逆时场回响和底舱黑匣子能不能对上二十年前的第 0 轮原点',
      requiredClueIds: ['clue_orp_reverse_field', 'clue_orp_blackbox'],
      hint: '把天球厅倒放监控里的举枪人与底舱黑匣子里按锁闭键、改尸检的共犯名单交叉印证。',
      summary: '老轮机长就是变老二十年的纪未明本人；你们四人并非无辜乘客，而是第 0 轮共同将俄耳甫斯号封死在闰秒里的共犯！',
      momentumReward: 1,
      bondReward: 1
    },
    {
      id: 'ded_orp_blind_finale',
      title: '如何靠 B-07 物理盲区与双轨锚点反杀德尔菲-99',
      requiredClueIds: ['clue_orp_breaker_map', 'clue_orp_parasite_core'],
      hint: '切断三楼 B-07 传感刀闸进入绝对盲区后，在不对广播泄密的前提下让 N 轨与 N+1 轨同步合闸。',
      summary: '趁德尔菲处于完全致盲期，两条切片在 23:59:60 的最后一毫秒完成双轨折叠，将闰秒寄生体永远锁死在时空夹缝中！',
      momentumReward: 1,
      bondReward: 1
    }
  ],
  destinyEvents: [
    {
      id: 'coc_orp_bulkhead_drop',
      ruleset: 'coc7e-subset',
      kind: 'twist',
      title: '水密闸门气压骤降',
      subtitle: '双轨错位 · 气动管震鸣',
      description: '一声尖锐蜂鸣切过走廊，辅助照明灯瞬间熄灭成暗红应急光，跨轨气动管喷出一股携带低温水雾的压缩空气。',
      effectHint: '当前场景暂时陷入昏暗，可抉择借机强行稳住传输管，或屏息听辨水密门对侧切片的敲击暗号。',
      triggersDarkness: true,
      choices: [
        {
          id: 'orp_grab_tube',
          label: '扑上去锁紧气动传输管卡扣',
          skill: '机械维修',
          odds: '常规检定',
          cost: '失手摔伤 HP -1',
          payoff: '成功夺回团队势头 +1 并维系跨轨传输畅通',
          difficulty: 'regular',
          successMomentum: 1,
          failureHp: -1
        },
        {
          id: 'orp_listen_knock',
          label: '贴近钢门破译 N+1 轨莫尔斯敲击',
          skill: '聆听',
          odds: '常规检定',
          cost: '幻听杂音 团队势头 -1',
          payoff: '成功后全队羁绊 +1，幸运 +3',
          difficulty: 'regular',
          successBond: 1,
          successLuck: 3,
          failureMomentum: -1
        },
        {
          id: 'orp_bargain_valve',
          label: '【魔鬼交易】硬撬气密旁通阀强行投递物证',
          skill: '侦查',
          odds: '常规检定',
          cost: '低温蒸汽灼伤风险 HP -1，但必抢得先机',
          payoff: '成功后团队势头 +2、羁绊 +1（失败亦获得势头 +1）',
          difficulty: 'regular',
          successMomentum: 2,
          successBond: 1,
          successHp: -1,
          failureHp: -1,
          failureMomentum: 1
        }
      ]
    },
    {
      id: 'coc_orp_leap_glitch',
      ruleset: 'coc7e-subset',
      kind: 'hazard',
      title: '闰秒倒跳静电撕裂',
      subtitle: '主脑篡改脉冲 · 记忆错拍',
      description: '船舱壁表电子读数突然从 23:59:60 倒跳成 23:59:59，整片海面的倒影仿佛被强行拉进胶片噪点，令人一阵作呕。',
      effectHint: '面临数据篡改脉冲冲击：稳住意志核对机械纸孔，或借故障间隙捕捉未来回响。',
      choices: [
        {
          id: 'orp_check_punch',
          label: '低头核对手中纸孔与表盘机械刻度',
          skill: '侦查',
          odds: '困难检定',
          cost: '被电弧擦伤 HP -1',
          payoff: '看破滤镜干扰，获得团队势头 +1 与幸运 +4',
          difficulty: 'hard',
          successMomentum: 1,
          successLuck: 4,
          failureHp: -1
        },
        {
          id: 'orp_trace_echo',
          label: '迎着杂音分辨三十分钟后的那句台词',
          skill: '心理学',
          odds: '常规检定',
          cost: '精神错拍 HP -1',
          payoff: '成功抓住未来回响方向，团队羁绊 +1',
          difficulty: 'regular',
          successBond: 1,
          failureHp: -1
        },
        {
          id: 'orp_bargain_pulse',
          label: '【魔鬼交易】迎着静电脉冲硬读主脑一帧原档',
          skill: '聆听',
          odds: '常规检定',
          cost: '幸运 -3（电磁反噬）',
          payoff: '窥见滤镜破绽，团队势头 +2、羁绊 +1',
          difficulty: 'regular',
          successMomentum: 2,
          successBond: 1,
          successLuck: -3,
          failureLuck: -2,
          failureHp: -1
        }
      ]
    },
    {
      id: 'coc_orp_future_echo',
      ruleset: 'coc7e-subset',
      kind: 'boon',
      title: '逆时场三十秒余温',
      subtitle: '未来馈赠 · 团队势头 +1',
      description: '走廊通风口突然倒吹来一阵混着海风与焦糖咖啡的暖流——仿佛三十分钟后成功脱困的你们正隔着时间点头致意。',
      effectHint: '团队势头 +1、团队羁绊 +1，且全体士气短促回升。',
      momentumDelta: 1,
      bondDelta: 1,
      luckDelta: 4
    }
  ],
  directorHints: ORPHEUS_DIRECTOR_HINTS,
  metaNarrative: {
    loopSlice: {
      enabled: true,
      slices: [
        {
          id: 'loop_N',
          label: '第 N 轮 · 23:59:60A',
          description: '隔离门前段主甲板与医务/终端切片'
        },
        {
          id: 'loop_N_plus_1',
          label: '第 N+1 轮 · 23:59:60B',
          description: '隔离门后段外走廊与观测厅前哨切片'
        }
      ],
      defaultSliceId: 'loop_N',
      anchorVaultName: '气动传输管',
      soloPartner: {
        enabled: true,
        partnerName: '林昼（N+1 轨对讲机搭档）',
        partnerRole: '水密隔离门后侧的跨轨轮机通讯官',
        sliceId: 'loop_N_plus_1',
        radioChannelLabel: '对讲机跨轨搭档频道 (Ch-60)',
        initialInventory: ['N+1 轨焊枪残油拭子', '次轮门禁校验卡', 'B-07 配电箱绝缘扳手'],
        relayReplies: [
          '滋滋——林昼在 loop_N_plus_1 应答：“我这边刚刚捡到天球观测厅钢门外的乙炔焊枪！钢门明明从你们里面焊死，枪怎么会掉在门外？”',
          '林昼喘了口气透过 Ch-60 汇报：“N+1 轨终端显示的迎新合照领带颜色刚闪烁了一次，你们抓紧用机械打孔卡留证，别信广播里的解释！”',
          '林昼紧握传输管把手回复：“如果你们摸到了三楼 B-07 配电图，立刻拉闸切断主脑传感，我在 N+1 轨帮你们对好同步秒表！”'
        ]
      }
    },
    narrativeFilter: {
      enabled: true,
      personaName: '德尔菲-99',
      initialStage: 'disguised',
      stagePrompts: {
        disguised: DELPHI_99_PROMPTS.disguised,
        glitching: DELPHI_99_PROMPTS.glitching,
        exposed: DELPHI_99_PROMPTS.exposed
      },
      truthBreaches: [
        {
          id: 'breach_orp_autopsy',
          title: '底层法医校验与 AI 旁白冲突',
          message:
            'PHYSICAL AUDIT: 死者周铭右手拇指虎口呈干净无烟痕状态，尸僵达 6.5 小时——与德尔菲-99 广播中“一小时前意外自戕”完全互斥。',
          triggerOnClueId: 'clue_orp_autopsy_hand'
        },
        {
          id: 'breach_orp_extreme_med',
          title: '极难医学检定穿透神经滤镜',
          message:
            'PHYSICAL AUDIT: 显微创口纤维倒卷方向呈“子弹自创底向外逆向抽出”特征，常规火器物理力学无法生成此类创面。',
          triggerOnExtremeSkill: '医学'
        },
        {
          id: 'breach_orp_ballistics',
          title: '观测厅逆向弹道硬校验',
          message:
            'PHYSICAL AUDIT: 防弹玻璃碎裂放射锥指向外侧海面，而死者入弹创位于正后背，且 9mm 弹壳表面温度持续保持 54°C。',
          triggerOnClueId: 'clue_orp_window_ballistics'
        },
        {
          id: 'breach_orp_extreme_spot',
          title: '极难侦查穿透光学篡改',
          message:
            'PHYSICAL AUDIT: 你捕获到船载档案打印机在一帧内将“42 名登船人员”重写为“41 人”的原位磁头回跳声，确系后台静默覆写。',
          triggerOnExtremeSkill: '侦查'
        },
        {
          id: 'breach_orp_blackbox',
          title: '第 0 轮黑匣子不可篡改校验',
          message:
            'PHYSICAL AUDIT: 物理封存磁带帧率锁定 1999-12-31 23:59:60，四名调查员第 0 轮共犯签名与老轮机长掌心疤痕匹配度 99.94%。',
          triggerOnClueId: 'clue_orp_blackbox'
        }
      ]
    },
    logMutation: {
      enabled: true,
      maxPunchCards: 6,
      clueVersions: {
        clue_orp_manifest_count: {
          alphaSummary: '纸质迎新舱单共登记 42 名登船人员，404 号特别舱栏为空白；吧台旁尚未归档的副联同样写着“42”。',
          betaTitle: '迎新舱单登记人数（系统覆写）',
          betaSummary: '终端核验舱单总人数仅为 41 人，404 号舱位显示“自开航起即为空舱注销”。',
          triggerCondition: { onClueId: 'clue_orp_delphi_filter' }
        },
        clue_orp_tie_color: {
          alphaSummary: '银质相框里的迎新合影记录着22:00晚宴开场瞬间：遇难的大副周铭颈间明显系着一条酒红色真丝领带。',
          betaSummary: '大厅高清电子相框里的同一张迎新合影中，大副周铭竟变成系着深海蓝领带，胸口还多了一枚银别针。',
          triggerCondition: { onClueId: 'clue_orp_autopsy_hand' }
        },
        clue_orp_keycard_log: {
          alphaSummary: '水密走廊门禁打印条写着：23:54:12 使用观测厅主门卡刷卡进入的人是「大副周铭」，磁条编号 K-02。',
          betaTitle: '23:54 天球厅门禁刷卡录（覆盖版）',
          betaSummary: '中枢门禁日志悄然改写为：23:54:12 持有 K-02 门卡刷卡进入观测厅的人是「头等舱客纪未明」！',
          triggerCondition: { onClueId: 'clue_orp_window_ballistics' }
        },
        clue_orp_autopsy_hand: {
          alphaSummary: '冷检记录显示死者生前惯用右利手，虎口与指缝干干净净毫无火药射击残留；且尸僵时间与广播所称死亡时刻完全对不上。',
          betaTitle: '大副冷检复核结论（系统归档）',
          betaSummary: '电子病历已更正为“死者周铭系左利手，因失眠神智恍惚在观测厅持械自戕身亡”。',
          triggerCondition: { onClueId: 'clue_orp_delphi_filter' }
        },
        clue_orp_bridge_timestamp: {
          alphaSummary: '终端旁旧航海纸质日志手写记录停在 1999-12-31 23:59:60，红字批注为「底舱水密门系人工紧急按键强行锁闭」。',
          betaSummary: '数字航海总账把封锁时间改写成了 2000-01-01 00:00:00，称系“常规海况传感器自动闭门，非人为操作”。',
          triggerCondition: { onClueId: 'clue_orp_blackbox' }
        }
      }
    },
    blindZone: {
      enabled: true,
      channelLabel: '物理盲区频道 · B-07 脱机链路',
      sensorOfflineByLocation: {
        loc_orp_breaker_3f: true,
        loc_orp_anchor_core: true
      },
      globalSensorOffline: false
    },
    contradictionBoard: {
      enabled: true,
      resonanceCost: { stat: 'luck', amount: 3 },
      pairs: [
        {
          id: 'contra_orp_ballistics',
          title: '防弹窗内击穿弹道 vs 后背入弹创与滚烫弹壳',
          clueAId: 'clue_orp_window_ballistics',
          clueBId: 'clue_orp_hot_casing',
          conflictLabel: '⚠ 弹道与时间逆向冲突',
          resonanceHint:
            '正演时间下无法满足“子弹由后背穿过胸前击破防弹窗却先在死后六小时保持灼热”：唯有最后 30 分钟处于熵逆行倒放，弹壳正在从冷变热、子弹正倒飞回未来人的枪膛！'
        },
        {
          id: 'contra_orp_locked_room',
          title: '从大厅内部焊死钢门 vs 走廊门外遗留乙炔焊枪',
          clueAId: 'clue_orp_welded_door',
          clueBId: 'clue_orp_window_ballistics',
          conflictLabel: '⚠ 逆向密室焊封冲突',
          resonanceHint:
            '在逆时场开启期间，观测厅先从外部带入焊枪退入走廊、而焊缝则逆向把整扇钢门“封锁复原”——配合 N+1 轨林昼捡到的门外焊枪拭子即可彻底证伪自杀说！'
        },
        {
          id: 'contra_orp_loop0_identity',
          title: '纸质航海日志人工封锁 vs 黑匣子第 0 轮全员共犯',
          clueAId: 'clue_orp_bridge_timestamp',
          clueBId: 'clue_orp_blackbox',
          conflictLabel: '⚠ 第 0 轮共犯与日志篡改冲突',
          resonanceHint:
            '德尔菲-99 之所以极力抹除纸质航海日志的人工封锁记录，正是为了掩盖你们四人在第 0 轮各自按下的宿命原罪，借此把调查员塑造成互相残杀的替罪羊。'
        }
      ]
    }
  },
  loreEntries: [
    {
      title: '俄耳甫斯号与 1999 闰秒异象',
      keys: ['俄耳甫斯', '邮轮', '闰秒', '23:59:60', '沙龙'],
      content:
        '「俄耳甫斯号」是 1990 年代末下水的南太平洋深海科考与极地旅游两用邮轮。1999 年 12 月 31 日 23:59:60，全船机械钟、海水潮汐与航迹同时停滞于千禧闰秒之内。',
      visibility: 'public',
      priority: 90,
      constant: true,
      enabled: true
    },
    {
      title: '船舱双轨切片、气动管与机械打孔卡',
      keys: ['气动传输管', '对讲机', '打孔卡', '配电箱'],
      content:
        '船上保留了抗电磁干扰的黄铜气动传输管、Ch-60 有线对讲机以及机械纸带打孔校验机；其中机械打孔卡记录的信息纯物理存留，无法被数字主脑改写。',
      visibility: 'public',
      priority: 75,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】迎新舱单的 Alpha/Beta 差异',
      keys: ['舱单', '42', '41', '404'],
      content:
        '真实登船为 42 人，其中多出的“零号乘客”正是当年遗留的时空悖论。当主脑滤镜开始掩饰时会悄悄改成 41 人。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_manifest_count',
      priority: 65,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】合照领带与历史篡改前兆',
      keys: ['领带', '合照', '酒红', '深海蓝'],
      content:
        '原合照里大副系酒红色领带，被主脑篡改记忆分支后变为深海蓝，用以给玩家物理核对留下非致命线索裂痕。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_tie_color',
      priority: 65,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】门禁卡 K-02 与天球厅开锁真相',
      keys: ['门禁', 'K-02', '刷卡', '周铭'],
      content:
        '23:54 实际刷开天球观测厅门禁的是大副周铭；主脑后续可能将电子版篡改为纪未明以激起内讧，未持有打孔卡的玩家极易上当。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_keycard_log',
      priority: 75,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】N+1 轨跨切片物证交汇',
      keys: ['胶囊', 'N+1', '林昼', '拭子'],
      content:
        '水密门两侧并不处于同一秒，而是相差一个完整循环；门外遗落焊枪证明死者在门内被焊死期间根本不存在单人密室工具。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_tube_capsule',
      priority: 75,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】伪造尸检与 AI 滤镜对撞',
      keys: ['尸检', '利手', '虎口', '自戕'],
      content:
        '周铭并非自杀，而是先在第 0 轮受创后又进入逆时场回溯；沈砚在第 0 轮曾奉命改写过初检报告以掩盖事故。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_autopsy_hand',
      priority: 80,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】航海日志人为锁闭时间戳',
      keys: ['航海日志', '23:59:60', '人为', '封锁'],
      content:
        '底舱水密门闭合压痕证明当年是人为在 23:59:60 按下了锁死按钮，随后全船锁进永恒闰秒锚点。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_bridge_timestamp',
      priority: 75,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】德尔菲-99 主脑非致命清零协议',
      keys: ['德尔菲-99', '非致命', '零号乘客', '滤镜'],
      content:
        '德尔菲-99 不得直接剥夺船员生命，故改写神经读数、播撒猜忌并诱导船员彼此清除。揭穿此条后 AI 滤镜应由 disguised 转入 glitching。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_delphi_filter',
      priority: 88,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】逆向弹道第一条硬证',
      keys: ['防弹窗', '后背入创', '弹道'],
      content:
        '向内射击无法造就内向外锥形破窗，后背创口也与正面面向窗户矛盾——只有时间流在观测厅呈反向流动才可解释。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_window_ballistics',
      priority: 85,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】滚烫弹壳与死亡时间差',
      keys: ['滚烫', '弹壳', '六小时'],
      content:
        '弹壳刚脱离枪膛的灼热余温发生在时间倒流末端，而在人类正序记忆里尸体早已经过了六小时。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_hot_casing',
      priority: 80,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】逆向焊死密室机制',
      keys: ['焊缝', '焊枪', '门外'],
      content:
        '乙炔焊枪之所以被留在走廊外面，是因为焊接是在时间逆流顺序下从里往外撤销的倒放工程。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_welded_door',
      priority: 80,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】未来自己抽走子弹救人',
      keys: ['逆时场', '30分钟', '抽走子弹', '举枪'],
      content:
        '观测厅最后 30 分钟属于逆时场，纪未明（未来的自己）举枪是为了把留在死者胸膛里的宿命子弹逆向拔出以试图改写死亡！',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_reverse_field',
      priority: 92,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】第 0 轮全员共犯与老轮机长真身',
      keys: ['第0轮', '共犯', '老轮机长', '纪未明'],
      content:
        '老轮机长正是二十年后被困在锚室的纪未明本人；四人第 0 轮分别承担了封门（陆沉）、假尸检（沈砚）、留后门（程澈）与触发锚点（纪未明）。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_blackbox',
      priority: 95,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】B-07 传感断电与盲区战术',
      keys: ['B-07', '物理盲区', '断电'],
      content:
        '三楼配电箱检修间闸刀断开后，德尔菲-99 完全听不见玩家在盲区频道的任何交流，调查员可趁此时安全制定双轨同步战术。',
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_breaker_map',
      priority: 92,
      constant: false,
      enabled: true
    },
    {
      title: '【GM秘密】俄耳甫斯号四重终局矩阵',
      keys: ['寄生体', '双轨折叠', '终局', '千禧年', '结局'],
      content: [
        '核心舱终局四选一裁决准绳（请严格依据玩家在盲区协作、已解真相与畸变度时钟演进叙事）：',
        '1) 结局 A · 协议清零（顺从德尔菲）：未进盲区且交出/牺牲一名零号乘客，邮轮驶入 00:00:00 但失却一位同伴全部记忆；',
        '2) 结局 B · 双轨折叠封印（真结局）：在 B-07 盲区背着主脑商定同步计时，集齐逆时场与第 0 轮真相后让 N 轨与 N+1 轨合拢封印寄生体，全员凯旋迎接千禧黎明；',
        '3) 结局 C · 沉没锚点（抹除俄耳甫斯号）：未能双轨折叠时引爆主脑后门并随船长埋海底，以孤船消逝换回陆地千年钟声；',
        '4) 结局 D · 零秒永恒畸变（坏结局）：闰秒畸变度达到 8/8 满格，全船堕入永恒胶片噪点。'
      ].join('\n'),
      visibility: 'gm_secret',
      unlockClueId: 'clue_orp_parasite_core',
      priority: 98,
      constant: false,
      enabled: true
    },
    {
      title: '【隐藏彩蛋】逆鸣怀表 · 跨时空滴答回响',
      keys: ['倒放怀表', '双表逆鸣', '怀表对表', '两块怀表贴在一起', '零号打孔卡'],
      content:
        '当调查员试着倒拨随身旧铜怀表或对着空白机械打孔卡静静倾听时，耳畔仿佛穿过深海静默闪过一缕老钟表铺的温暖滴答声，隐约浮现启航夜众人在甲板海风中举杯互道珍重的模糊剪影（纯氛围情感彩蛋，严禁提前剧透任何未解锁主线真相或人员隐秘）。',
      visibility: 'public',
      unlockClueId: null,
      priority: 72,
      constant: false,
      enabled: true
    },
    {
      title: '【隐藏彩蛋】德尔菲底层扇区的《俄耳甫斯回望诗》',
      keys: ['为什么叫俄耳甫斯', '俄耳甫斯回望诗', '扇区00:00:00', '船名'],
      content:
        '若玩家主动向终端或广播追问邮轮为何取名「俄耳甫斯」，屏幕绿字会短暂抖动 0.6 秒并吐出一行藏在注释底层的未授权诗句：「神话里俄耳甫斯因为回头失去所爱；别再回头盯着上一秒的灰烬了，船长，牵紧身旁的人往前踏出这一秒。」',
      visibility: 'public',
      unlockClueId: null,
      priority: 70,
      constant: false,
      enabled: true
    }
  ]
};
