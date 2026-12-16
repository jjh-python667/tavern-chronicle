/**
 * v4.0 Hidden Easter Eggs Codex & Per-Module Difficulty/Potential Profiles.
 * Pure, deterministic, 100% browser-safe (ZERO Zod or Node imports).
 */

import type { DeductionDifficulty } from '../director.js';
import type { CampaignPlayStyle } from '../types.js';

export type EasterEggRarity = 'secret' | 'mythic' | 'crossover';

export type DifficultyTierKey = 'story' | 'classic' | 'hardcore';

export interface EasterEggDef {
  id: string;
  /** Official module id, or 'universal' for cross-world meta easter eggs */
  moduleId: string;
  moduleTitle: string;
  title: string;
  badge: string;
  rarity: EasterEggRarity;
  /** Cryptic, non-spoiler hint displayed while still veiled in the Codex */
  hint: string;
  /** Rich theatrical narrative reveal unlocked on discovery */
  storyReveal: string;
  /** Tabletop reward / keepsake flavor note */
  rewardNote: string;
  /** Any single phrase match triggers (case-insensitive substring) */
  triggerKeywords: string[];
  /** Optional conjunctive token groups: matches if EVERY group matches at least one token */
  triggerGroups?: string[][];
  /** Optional clue IDs required before this egg can unlock */
  requiredClueIds?: string[];
  /** If true, holding all requiredClueIds unlocks the egg automatically even without keyword text */
  clueAutoUnlock?: boolean;
}

export interface DifficultyPacingCurve {
  tier: DifficultyTierKey;
  label: string;
  badge: string;
  /** Relative pacing multiplier for non-lethal crisis clocks (advisory / director pacing) */
  clockSpeedMultiplier: number;
  /** Turns stalled before AI Director may offer an in-world subtle hint (0 = disabled) */
  hintCadenceTurns: number;
  failForwardGrace: 'generous' | 'standard' | 'unforgiving';
  devilsBargainAvailable: boolean;
  sanAndHpPressure: 'gentle' | 'balanced' | 'brutal';
  summary: string;
}

export interface ModuleDifficultyProfile {
  moduleId: string;
  title: string;
  /** Baseline challenge rating (1..5 stars) */
  starRating: 1 | 2 | 3 | 4 | 5;
  /** Effective rating adjusted by active playStyle/difficulty (1..5 stars) */
  effectiveStarRating: 1 | 2 | 3 | 4 | 5;
  activeTier: DifficultyTierKey;
  /** Narrative depth & replay potential descriptor */
  storyPotential: string;
  /** 1..5 branching drama & replay potential rating */
  potentialRating: 1 | 2 | 3 | 4 | 5;
  recommendedParty: string;
  /** 1..5 solo playability & companion enjoyment score */
  soloFriendlyRating: 1 | 2 | 3 | 4 | 5;
  endingCount: number;
  endingHighlights: string[];
  easterEggCount: number;
  signatureHook: string;
  difficultyNotes: Record<DifficultyTierKey, string>;
  pacingCurve: DifficultyPacingCurve;
  allPacingCurves: Record<DifficultyTierKey, DifficultyPacingCurve>;
}

/**
 * 28 handcrafted Hidden Easter Eggs spanning ALL 11 official campaigns (2 each)
 * plus 6 universal cross-world Tavern Chronicle meta discoveries.
 */
export const CAMPAIGN_EASTER_EGGS: EasterEggDef[] = [
  // 1. 新手实训：失窃的星铜怀表 (mod_tutorial_watch)
  {
    id: 'egg_watch_reverse_chime',
    moduleId: 'mod_tutorial_watch',
    moduleTitle: '新手实训：失窃的星铜怀表',
    title: '星铜倒鸣三声',
    badge: '⏳',
    rarity: 'secret',
    hint: '听说把老表匠的星铜怀表表冠逆时针轻旋，会听见一段不属于现在的铃音。',
    storyReveal:
      '你试着将星铜怀表的黄铜表冠逆时针轻旋半圈——表盖“咔嗒”弹开内层暗镜，微雕小字在煤油灯下泛起暖金光泽：「致每一位推开酒馆木门的新人旅者——别忘却你掷出的第一颗命运之骰。」',
    rewardNote: '获得隐藏纪念铭牌「初骰见证者」，本幕角色士气高涨（叙事风味奖励）。',
    triggerKeywords: ['星铜倒鸣', '倒拨怀表', '逆时针转表冠', '表盖内侧'],
    triggerGroups: [
      ['怀表', '表冠', '发条', '星铜', '表盖'],
      ['逆时针', '倒拨', '倒转', '反拧', '倒鸣', '逆转', '内侧']
    ]
  },
  {
    id: 'egg_watch_apprentice_tea',
    moduleId: 'mod_tutorial_watch',
    moduleTitle: '新手实训：失窃的星铜怀表',
    title: '修表台的歪齿轮与温茶',
    badge: '🍵',
    rarity: 'secret',
    hint: '若有人肯给焦急的老钟表匠斟一盏热茶，或细看他修表台下的小抽屉……',
    storyReveal:
      '递上热茶的间隙，你瞥见陈伯工作台最里层用红绒布裱着一枚歪歪扭扭的初学铜齿轮——老人摩挲着茶杯低声叹道：“当年带过的笨手小徒弟车坏的第一块零件，我一直留着。手笨，心却不坏。”',
    rewardNote: '解锁师徒温情伏笔，感受老钟表匠刀子嘴豆腐心的一面！',
    triggerKeywords: ['工作台暗屉', '陈伯热茶', '歪齿轮'],
    triggerGroups: [
      ['热茶', '倒茶', '茶壶', '工作台', '暗屉', '抽屉'],
      ['陈伯', '老钟表匠', '学徒', '齿轮']
    ]
  },

  // 2. 子夜四〇四：旧实验楼怪谈 (mod_midnight_dorm_404)
  {
    id: 'egg_dorm_radiator_three_knocks',
    moduleId: 'mod_midnight_dorm_404',
    moduleTitle: '子夜四〇四：旧实验楼怪谈',
    title: '404 暖气片的三下回叩',
    badge: '🔧',
    rarity: 'secret',
    hint: '老理学楼的铸铁暖气管贯通整栋楼——如果对着它有节奏地轻敲三下呢？',
    storyReveal:
      '你抬手在冰凉的铸铁暖气片上敲了三下。寂静两秒后，铁管深处竟清晰传回一段急促却有节奏的金属摩斯回叩，管夹缝里还滑出一张写着周屿冷笑话的便利贴：「谁半夜敲暖气吵醒物理系，请自动交两串烧烤赔罪！」',
    rewardNote: '触发隐藏校园怪谈彩蛋，感受到室友的幽默回音并令全队士气大振！',
    triggerKeywords: ['敲暖气片', '暖气片敲三下', '暖气管三下', '叩暖气', '老周的保温杯', '暖气管'],
    triggerGroups: [
      ['暖气片', '暖气管', '铁管', '管道', '保温杯'],
      ['敲三下', '轻敲', '三下', '叩三下', '敲击', '老周']
    ]
  },
  {
    id: 'egg_dorm_tape_b_side',
    moduleId: 'mod_midnight_dorm_404',
    moduleTitle: '子夜四〇四：旧实验楼怪谈',
    title: '磁带 B 面的旧毕业歌',
    badge: '📼',
    rarity: 'mythic',
    hint: '五年前封存的那盘声学磁带，似乎从来没有人翻到背面听过。',
    storyReveal:
      '你将发潮的旧磁带翻到 B 面按下播放。令人毛骨悚然的 19Hz 电流噪点骤然褪去，取而代之的是一段失真却温暖的木吉他合唱与笑声——那是五年前声学社在天台录下的未发行毕业歌。苏晴红了眼眶，走廊压抑的寒意也随之消散大半。',
    rewardNote: '解锁神话级情感彩蛋「未寄出的毕业合唱」，大幅抚平团队紧张感！',
    triggerKeywords: ['磁带B面', '磁带b面', '录音带B面', '翻面播放磁带'],
    triggerGroups: [
      ['磁带', '录音带', '母带'],
      ['B面', 'b面', '翻面', '背面', '反面']
    ]
  },

  // 3. 布莱克伍德庄园的回声 (mod_blackwood_manor)
  {
    id: 'egg_manor_waltz_reverse',
    moduleId: 'mod_blackwood_manor',
    moduleTitle: '布莱克伍德庄园的回声',
    title: '留声机逆转的真名圆舞曲',
    badge: '🎻',
    rarity: 'secret',
    hint: '宴会厅角落那台黄铜留声机，如果把唱盘倒转或掀开绒布底盘……',
    storyReveal:
      '你轻抬黄铜唱针掀开黑胶绒垫，一枚泛着冷光的家族银戒正用封蜡粘在铜轴内侧，旁边刻着老布莱克伍德颤抖的拉丁家训：「风暴可以吞没悬崖，但绝不能令布莱克伍德之名蒙尘。」',
    rewardNote: '解锁维多利亚密室彩蛋「老主人的遗戒」，珍藏一份沉甸甸的家族徽记！',
    triggerKeywords: ['留声机倒放', '黑胶底盘', '反转唱盘', '锡兰红茶', '福尔马林音乐盒'],
    triggerGroups: [
      ['留声机', '唱盘', '唱片', '唱针', '音乐盒', '肖像画'],
      ['倒放', '反转', '倒转', '掀开', '底盘', '背面', '暗格', '坠盒']
    ]
  },
  {
    id: 'egg_manor_moon_orchid',
    moduleId: 'mod_blackwood_manor',
    moduleTitle: '布莱克伍德庄园的回声',
    title: '夜绽兰的银露秘药',
    badge: '🌙',
    rarity: 'mythic',
    hint: '暴雨敲打玻璃暖房时，惨白夜绽兰的花瓣尖端凝着几滴微亮露珠。',
    storyReveal:
      '你小心翼翼以洁净玻璃瓶承接下三滴夜绽兰花露。淡银色清香瞬间冲散满室福尔马林与墓土腐气——据植物志零星记载，此露原是老庄园主专门培育、用来抵御地底星辰低语的天然安神药。',
    rewardNote: '获得秘闻典藏「夜绽银露」，直面地下酒窖异象时格外沉着冷静！',
    triggerKeywords: ['夜绽兰露水', '采集花露', '收集兰花露'],
    triggerGroups: [
      ['夜绽兰', '兰花', '花瓣', '玻璃暖房'],
      ['露水', '花露', '采摘', '收集', '滴']
    ]
  },

  // 4. 灰岩哨站：哥布林遗迹 (mod_greystone_ruins)
  {
    id: 'egg_greystone_sunstone_ale',
    moduleId: 'mod_greystone_ruins',
    moduleTitle: '灰岩哨站：哥布林遗迹',
    title: '博林私藏的「失落太阳石麦酒」',
    badge: '🍺',
    rarity: 'secret',
    hint: '跟老铁匠博林聊起矮人先祖最引以为傲的蜂蜜麦酒，看看他会不会眼睛一亮？',
    storyReveal:
      '一听你提起「失落的太阳石麦酒」，平时像铁砧一样硬邦邦的矮人向导博林顿时哈哈大笑，从胡子后面解下一只祖传锡酒壶塞进你们手里：“好眼光！先祖锻炉不光打斧头，这壶加了烤麦芽与山谷蜜的烈酒才叫真宝贝——喝一口，我教你们唱一段免踩陷阱的矿工歌！”',
    rewardNote: '解锁矮人酒馆彩蛋「太阳石之酿」，赢得博林最高信赖与矿道捷径歌谣！',
    triggerKeywords: ['太阳石麦酒', '失落麦酒', '矮人麦酒', '向博林讨酒', '矮人酒歌', '先祖锤印'],
    triggerGroups: [
      ['博林', '矮人', '铁匠'],
      ['麦酒', '酒壶', '太阳石酒', '酿酒', '喝一杯', '酒歌', '锤印']
    ]
  },
  {
    id: 'egg_greystone_snik_crown',
    moduleId: 'mod_greystone_ruins',
    moduleTitle: '灰岩哨站：哥布林遗迹',
    title: '斯尼克的锡勺「外交王冠」',
    badge: '👑',
    rarity: 'secret',
    hint: '躲在断柱中庭发抖的哥布林斥候斯尼克，其实只想要一份干粮或亮晶晶的小礼物。',
    storyReveal:
      '接过你递来的肉干与一枚闪亮小饰品，斯尼克激动得耳朵直抖，当场把一只弯柄锡勺顶在头上宣布自己是“灰岩外交大使”！他不仅用炭块在石砖上标出全部白骨绊索，还模仿了一段护卫队副手威严却滑稽的咳嗽声。',
    rewardNote: '解锁地城喜剧彩蛋「锡勺外交官」，避开哥布林绊索并赢得额外情报！',
    triggerKeywords: ['斯尼克王冠', '给斯尼克干粮', '送斯尼克礼物'],
    triggerGroups: [
      ['斯尼克', '胆小哥布林', '哥布林斥候'],
      ['干粮', '肉干', '食物', '金币', '礼物', '王冠', '锡勺']
    ]
  },

  // 5. 雾港末班车：失踪的第七节车厢 (mod_mist_harbor_express)
  {
    id: 'egg_express_19hz_whistle',
    moduleId: 'mod_mist_harbor_express',
    moduleTitle: '雾港末班车：失踪的第七节车厢',
    title: '19Hz 跨频汽笛回响',
    badge: '🚂',
    rarity: 'crossover',
    hint: '风雪中的蒸汽汽笛似乎藏着某种奇特低频——如果把频率调到 19Hz 会听见什么？',
    storyReveal:
      '当你们将声波或收音频率校准至 19Hz 的一刹那，车窗霜花凝出细密几何涟漪——极远处的信号里竟夹杂着另一座雨夜实验楼的微弱回声，紧接着一位沙哑的老司炉在白噪中低语：“握紧手里的表，别在风雪隧道里慌乱停死。”',
    rewardNote: '解锁跨剧本联动彩蛋「19Hz 共鸣频率」（联动《子夜四〇四》）！',
    triggerKeywords: ['19Hz', '19hz', '十九赫兹', '调频19', '铜铃三响'],
    triggerGroups: [
      ['频率', '调频', '汽笛', '示波', '铜铃'],
      ['19', '十九', '低频', '共振', '三响']
    ]
  },
  {
    id: 'egg_express_seat_7_tea',
    moduleId: 'mod_mist_harbor_express',
    moduleTitle: '雾港末班车：失踪的第七节车厢',
    title: '给空座斟满的第七杯红茶',
    badge: '☕',
    rarity: 'secret',
    hint: '三号餐车或六号卧铺里那只总是多出来的空茶杯，如果有人礼貌地为它斟满热红茶……',
    storyReveal:
      '琥珀色热红茶刚注入那只无人认领的骨瓷杯，袅袅白雾竟在空气中微微颔首，仿佛一位戴着圆顶礼帽的绅士向你们脱帽致意。下一秒，一枚刻着十年前「沉雾号 07」字样的纯银行李牌悄然滑落在茶碟边缘。',
    rewardNote: '解锁温柔幽灵彩蛋「第七位乘客的谢意」，平复尾厢怨气！',
    triggerKeywords: ['第七杯红茶', '给空杯倒茶', '给空座斟茶', '餐车红茶'],
    triggerGroups: [
      ['空杯', '空座', '多出来的杯子', '第七位乘客', '第七杯', '餐车'],
      ['倒茶', '斟茶', '红茶', '热茶', '敬茶']
    ]
  },

  // 6. 星坠学院：失控的秘法钟楼 (mod_starfall_academy)
  {
    id: 'egg_starfall_pip_biscuit',
    moduleId: 'mod_starfall_academy',
    moduleTitle: '星坠学院：失控的秘法钟楼',
    title: '发条猫头鹰皮普的星糖饼干',
    badge: '🦉',
    rarity: 'secret',
    hint: '机械信使皮普虽然是发条造物，但据说极爱听人夸它羽毛光亮，也馋一口学院的星糖点心或润滑油。',
    storyReveal:
      '得到一小块星糖饼干（外加两滴精炼发条油）后，皮普开心地把黄铜小脑袋原地旋转了整整 360 度，发出风铃般的“咕噜叮当”声，随即振翅指向广场日晷底座——那里竟藏着教导主任备用的星辉提神粉与捷径密阶！',
    rewardNote: '解锁学院萌宠彩蛋「皮普的秘密补给」，收获可爱互动与学院秘闻！',
    triggerKeywords: ['喂皮普', '星糖饼干', '给皮普上油', '银杏书签', '发条鸟', '炼金猫', '星露茶'],
    triggerGroups: [
      ['皮普', '发条猫头鹰', '机械猫头鹰', '发条鸟'],
      ['饼干', '糖', '点心', '上油', '抚摸', '夸', '喂', '星露茶']
    ]
  },
  {
    id: 'egg_starfall_aurora_chime',
    moduleId: 'mod_starfall_academy',
    moduleTitle: '星坠学院：失控的秘法钟楼',
    title: '子夜前的第八重星象谐音',
    badge: '✨',
    rarity: 'mythic',
    hint: '星象禁书廊的古谱里曾提到，除七大常驻星座外，还藏着一道只在庆典前夜共鸣的“第八星轨”。',
    storyReveal:
      '你顺着星图暗纹轻触第八枚隐藏星位，整座浮空学院上空骤然铺开漫天翡翠与琥珀交织的极光幕布！连失控的园丁魔像都呆呆仰起头放下铜剪，广场所有星纹地砖同步泛起温暖的守护微光。',
    rewardNote: '解锁奇观神话彩蛋「浮空极光夜」，为全队赋予史诗般的庆典高光！',
    triggerKeywords: ['第八星座', '第八星轨', '星象谐音', '极光共鸣'],
    triggerGroups: [
      ['第八', '隐藏星座', '星象谐音', '逆穹'],
      ['星图', '星盘', '共鸣', '演奏', '触碰']
    ]
  },

  // 7. 雾灯守望塔：沉雾中的回声 (mod_fog_lighthouse)
  {
    id: 'egg_lighthouse_seven_knock',
    moduleId: 'mod_fog_lighthouse',
    moduleTitle: '雾灯守望塔：沉雾中的回声',
    title: '回敬大海的「三短一长」归航灯语',
    badge: '🔔',
    rarity: 'mythic',
    hint: '面对黑礁外海浓雾中传来的七拍雾号，如果有人用手电或油灯向海面打出古老的「三短一长」归航信号……',
    storyReveal:
      '你举起灯光向墨黑雾海有节奏地闪烁「三短一长」。数息静默后，外礁迷雾深处回荡起三声温暖浑厚的古帆船铜钟——那是三十年前迷航的水手终于听懂了归港指引，浓雾中仿佛掠过一抹致敬的白帆剪影。',
    rewardNote: '解锁深海诗意彩蛋「迷航帆船的回礼」，开启万船归港真结局的绝佳氛围铺垫！',
    triggerKeywords: ['三短一长', '归航灯语', '向海面打灯语'],
    triggerGroups: [
      ['灯语', '信号', '手电', '油灯', '闪烁'],
      ['三短一长', '归航', '海面', '迷雾', '莫尔斯']
    ]
  },
  {
    id: 'egg_lighthouse_brass_barnacle',
    moduleId: 'mod_fog_lighthouse',
    moduleTitle: '雾灯守望塔：沉雾中的回声',
    title: '藤壶壳里的 1874 建塔纪念币',
    badge: '🐚',
    rarity: 'secret',
    hint: '灰岬栈桥最老那根长满藤壶的木桩缝隙里，似乎卡着一枚历经半世纪海风的黄铜圆片。',
    storyReveal:
      '撬开层层白壳藤壶后，一枚印着 1874 年菲涅耳灯塔浮雕的古老黄铜纪念币滑入掌心，背面刻着首任守塔人的铭文：「只要塔顶还有一缕光，黑夜便永远无法吞没航船。」',
    rewardNote: '获得海洋典藏「1874 守望者铜币」，令老船夫老陈瞬间刮目相看！',
    triggerKeywords: ['1874纪念币', '建塔纪念币', '撬开藤壶', '漂流瓶', '老船夫烟斗', '海盐晶'],
    triggerGroups: [
      ['藤壶', '木桩', '栈桥', '1874', '老船夫'],
      ['铜币', '纪念币', '撬', '缝隙', '罗盘', '烟斗', '漂流瓶']
    ]
  },

  // 8. 微光鼠堡：失落的橡果钟 (mod_acorn_bell)
  {
    id: 'egg_acorn_cinnamon_tribute',
    moduleId: 'mod_acorn_bell',
    moduleTitle: '微光鼠堡：失落的橡果钟',
    title: '献给猫头鹰领主的肉桂脆饼',
    badge: '🥐',
    rarity: 'mythic',
    hint: '听说连高高在上的猫头鹰领主，在秋晨刚醒时也抵挡不了面包师皮普烤的暖烘烘肉桂香气。',
    storyReveal:
      '你鼓起勇气把一块还冒着热气的肉桂脆饼轻轻推到鸟巢边缘。庞大的雪白猫头鹰领主睁开一只琥珀金眼，好奇地啄了一小口，羽冠竟然惬意地蓬松起来，朝你们这群拇指高的小骑士优雅地点了点头！',
    rewardNote: '解锁童话绝赞彩蛋「领主的下午茶」，和平交涉橡果钟瞬间事半功倍！',
    triggerKeywords: ['肉桂饼干', '肉桂脆饼给猫头鹰', '肉桂卷给猫头鹰', '喂猫头鹰肉桂', '松果蜜', '蓝莓派'],
    triggerGroups: [
      ['肉桂', '脆饼', '肉桂卷', '饼干', '点心', '面包'],
      ['猫头鹰', '领主', '鸟巢', '献给', '递给', '分享']
    ]
  },
  {
    id: 'egg_acorn_beetle_waltz',
    moduleId: 'mod_acorn_bell',
    moduleTitle: '微光鼠堡：失落的橡果钟',
    title: '老铜甲虫的秋夜八音盒曲',
    badge: '🪲',
    rarity: 'secret',
    hint: '发条齿轮阁楼里脾气倔强的老铜甲虫，正偷偷修补着一只精致的微缩音乐盒。',
    storyReveal:
      '听见你发自内心地赞叹他的齿轮咬合精度并帮他轻旋发条，老铜甲虫漆黑的触须害羞地弯了弯。黄铜滚筒缓缓转动，奏出一曲叮咚清澈的《霜叶圆舞曲》，他趁机偷偷别了一枚迷你金橡果别针在你的纽扣盾上！',
    rewardNote: '解锁工匠羁绊彩蛋「金橡果徽针」，赢得老铜甲虫的倾囊相助！',
    triggerKeywords: ['八音盒圆舞曲', '夸老铜甲虫', '给音乐盒上弦'],
    triggerGroups: [
      ['音乐盒', '八音盒', '铜甲虫', '老甲虫'],
      ['上弦', '夸', '赞美', '演奏', '齿轮', '修好']
    ]
  },

  // 9. 青瓷雨夜：古镇当铺的第七口箱 (mod_celadon_pawnshop)
  {
    id: 'egg_celadon_abacus_739',
    moduleId: 'mod_celadon_pawnshop',
    moduleTitle: '青瓷雨夜：古镇当铺的第七口箱',
    title: '「七·三·九」黄铜算盘三清诀',
    badge: '🧮',
    rarity: 'secret',
    hint: '永安典紫檀高柜上的老黄铜算盘，若按古法归位「七·三·九」并轻叩檀木三声……',
    storyReveal:
      '随着你干脆利落拨响「七、三、九」并三叩紫檀柜沿，算盘珠发出一连串青瓷般清越的回音，高柜侧缘悄然弹开一格极小的香木暗匣——里面静卧着一枚百年朱砂平安扣与老东家题的四个楷字：「以诚镇水」。',
    rewardNote: '解锁江南民俗彩蛋「算盘三清诀」，获得百年平安扣庇佑！',
    triggerKeywords: ['算盘三清', '拨七三九', '算盘739', '三叩紫檀', '清零算盘', '七三九'],
    triggerGroups: [
      ['算盘', '紫檀柜', '高柜'],
      ['七三九', '739', '三叩', '拨珠', '归零', '清零']
    ]
  },
  {
    id: 'egg_celadon_opera_encore',
    moduleId: 'mod_celadon_pawnshop',
    moduleTitle: '青瓷雨夜：古镇当铺的第七口箱',
    title: '评弹娘子的《青溪安澜》清唱',
    badge: '🎭',
    rarity: 'mythic',
    hint: '若真心敬重老戏班风骨，不妨在雨打芭蕉的天井回廊请白疏影拨响三弦，共唱那段安澜尾声。',
    storyReveal:
      '白疏影微敛油纸伞，纤指轻拢三弦，清亮婉转的水磨调顺着细雨飘满整座天井。刹那间，原本诡谲阴冷的戏腔与水声竟化作和谐清雅的江南评弹合鸣，红油纸灯笼在水洼里漾开一圈圈温柔涟漪。',
    rewardNote: '解锁中式美学彩蛋「烟雨青溪调」，极大增进白疏影信任并驱散阴霾！',
    triggerKeywords: ['青溪安澜', '请白疏影清唱', '共唱水磨调', '三弦调音', '桂花酿'],
    triggerGroups: [
      ['白疏影', '评弹', '三弦', '水磨调'],
      ['清唱', '安澜', '唱一段', '合鸣', '弹奏', '听戏', '调音']
    ]
  },

  // 10. 云海方舟：风蚀浮空城遗迹 (mod_sky_ark)
  {
    id: 'egg_skyark_barnaby_pipe',
    moduleId: 'mod_sky_ark',
    moduleTitle: '云海方舟：风蚀浮空城遗迹',
    title: '巴纳比船长的「云鲸迁徙星图」',
    badge: '🧭',
    rarity: 'secret',
    hint: '白胡子老船长巴纳比的黄铜罗盘夹层里，似乎珍藏着他父亲年轻时在云海见过的奇景。',
    storyReveal:
      '见你向他致敬并追问老船长的旧云海传说，巴纳比哈哈笑着弹开罗盘暗盖——一片薄如蝉翼的蓝晶玻璃上绘着发着金光的古代云鲸迁徙航道！远空晚霞中，仿佛真有一尾庞大优雅的云鲸翻跃过金铜色云浪。',
    rewardNote: '解锁天空史诗彩蛋「云鲸之歌」，点燃整艘「信风号」的浪漫冒险士气！',
    triggerKeywords: ['云鲸星图', '巴纳比旧航图', '船长罗盘夹层', '船长烟斗'],
    triggerGroups: [
      ['巴纳比', '老船长'],
      ['烟斗', '父亲', '旧航图', '星图', '干杯', '罗盘', '云鲸']
    ]
  },
  {
    id: 'egg_skyark_automaton_tea',
    moduleId: 'mod_sky_ark',
    moduleTitle: '云海方舟：风蚀浮空城遗迹',
    title: '发条守望偶·七号的百年迎宾礼',
    badge: '⚙️',
    rarity: 'secret',
    hint: '发条守望偶·七号在风车悬桥守候了百年，或许最渴望的只是一次合乎古礼的郑重问候。',
    storyReveal:
      '看到你依古魔导礼节郑重行礼并报出温和问候，七号胸口的淡蓝星晶开心得一闪一闪！它咔哒一声立正敬礼，从腹腔格里优雅端出一只巴掌大的黄铜托盘，上面摆着两颗百年不化的结晶云糖：“欢迎归航，尊敬的星帆领航员。”',
    rewardNote: '解锁天空之城致敬彩蛋「结晶云糖礼」，七号将全力为你敞开护航通道！',
    triggerKeywords: ['向七号行礼', '向七号敬礼', '发条礼节', '守望偶下午茶', '结晶云糖'],
    triggerGroups: [
      ['守望偶', '七号', '发条人偶'],
      ['行礼', '敬礼', '鞠躬', '早安', '您好', '礼貌', '下午茶', '顺风启帆']
    ]
  },

  // 11. 零秒乘客：俄耳甫斯号 (mod_orpheus_zero_second)
  {
    id: 'egg_orpheus_watchmaker_reverse',
    moduleId: 'mod_orpheus_zero_second',
    moduleTitle: '零秒乘客：俄耳甫斯号',
    title: '23:59:60 逆鸣怀表（跨时空回响）',
    badge: '🕰️',
    rarity: 'mythic',
    hint: '时间停滞的邮轮上，如果试着把旧铜怀表逆向轻拨，或对着空白打孔卡屏息聆听……',
    storyReveal:
      '逆向轻旋旧铜怀表的瞬间，两道一顺一逆的滴答声仿佛隔着深海与光阴遥相共振，耳畔甚至掠过一丝老城区钟表铺的熟悉微响——一道温暖的金色残影在眼前一闪而过：启航前夜，众人在甲板海风下举杯约定“绝不落下一个同伴”。',
    rewardNote: '解锁旗舰隐藏彩蛋「逆鸣残章」（联动《失窃的星铜怀表》）！',
    triggerKeywords: ['双表逆鸣', '倒放怀表', '怀表对表', '两块怀表贴在一起', '第零位乘客', '零号打孔卡'],
    triggerGroups: [
      ['怀表', '旧铜怀表', '船钟', '打孔卡'],
      ['倒转', '倒放', '逆鸣', '对表', '老轮机长', '贴在一起', '重合', '零号']
    ]
  },
  {
    id: 'egg_orpheus_delphi_poem',
    moduleId: 'mod_orpheus_zero_second',
    moduleTitle: '零秒乘客：俄耳甫斯号',
    title: '德尔菲隐藏扇区的《俄耳甫斯回望诗》',
    badge: '🖥️',
    rarity: 'crossover',
    hint: '冷酷功利的主脑德尔菲-99 底层，是否还残留着某位程序员当年偷偷藏下的“为什么叫俄耳甫斯号”？',
    storyReveal:
      '当你向终端追问船名「俄耳甫斯」的由来，绿色 CRT 字符忽然剧烈抖动了 0.6 秒，在底层注释扇区打印出一行未经主脑授权的诗句——「神话里俄耳甫斯因为回头失去所爱；别再回头盯着上一秒的灰烬了，船长，牵紧身旁的人往前踏出这一秒。」',
    rewardNote: '解锁元叙事传奇彩蛋「未授权的诗行」，触及冰冷代码背后残留的一丝人类温柔！',
    triggerKeywords: ['为什么叫俄耳甫斯', '俄耳甫斯回望诗', '扇区00:00:00'],
    triggerGroups: [
      ['俄耳甫斯', '船名', '命名', '神话', '回头'],
      ['德尔菲', '主脑', '终端', '问', '为何', '为什么', '扇区']
    ]
  },

  // Universal Cross-World Meta Easter Eggs (moduleId: 'universal')
  {
    id: 'egg_meta_scroll_zero',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '《酒馆编年史 · 零号羊皮卷》',
    badge: '📜',
    rarity: 'crossover',
    hint: '据说在十一个世界的任意一处古老角落，留心寻找“零号羊皮卷”或“酒馆秘闻”，会触碰到炉火彼端的回响。',
    storyReveal:
      '你在不起眼的夹缝里触到了一丝不属于此地的松木炉火微温，隐约浮现出一行琥珀色烫金水印——《酒馆编年史 · 零号羊皮卷》：「十一方世界皆映于同一盏煤油灯下，而书写终章的笔，始终握在推门入座的你手中。」',
    rewardNote: '解锁跨世界最高荣誉彩蛋「零号羊皮卷见证者」！',
    triggerKeywords: ['零号羊皮卷', '酒馆编年史', '编年史酒馆', '酒馆秘闻', '寻找隐藏彩蛋']
  },
  {
    id: 'egg_meta_tavern_cat',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '琥珀眼黑猫的幸运铜币',
    badge: '🐈‍⬛',
    rarity: 'crossover',
    hint: '若你在任何角落偶遇一只琥珀色眼睛的黑猫，试着停下来轻轻摸一摸或喂它一点零嘴吧。',
    storyReveal:
      '阴影里悄无声息踱出一只毛色如墨、双眸如琥珀火光的黑猫。它舒服地眯起眼蹭了蹭你的掌心，轻轻放下一枚尚带炉火余温的黄铜幸运币，转身跃入光影缝隙——仿佛它正是自由穿梭于十一个世界的真正掌柜。',
    rewardNote: '解锁跨世界萌宠传奇彩蛋「酒馆黑猫的青睐」！',
    triggerKeywords: ['摸猫', '黑猫', '喂猫', '撸猫', '酒馆黑猫']
  },
  {
    id: 'egg_meta_table_knock',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '桌底粉笔字与敲三下木头',
    badge: '🪵',
    rarity: 'secret',
    hint: '老派冒险者相信「敲三下木头」能挡走霉运，有时还能摸到前人留在桌底暗格的小秘密。',
    storyReveal:
      '你指节轻叩三下旧木桌面，指尖意外触到桌沿下方一道极浅的粉笔刻痕——那是上一桌陌生冒险者留下的歪斜留言：「别怕掷出 100，最精彩的故事往往从翻车那一步才真正开始！」',
    rewardNote: '解锁跑团前辈致敬彩蛋「上一桌的粉笔留言」！',
    triggerKeywords: ['敲三下木头', '敲木头', '桌底暗格', '摸桌底']
  },
  {
    id: 'egg_meta_lucky_coin',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '立于边缘的黄铜命运硬币',
    badge: '🪙',
    rarity: 'secret',
    hint: '犹豫不决时，试着在桌面上抛一枚硬币交给命运裁决吧。',
    storyReveal:
      '你屈指弹出一枚磨损的黄铜硬币。它在木桌或青石上旋转了足足七秒，竟不可思议地稳稳直立在边缘——随后朝你微笑般倒向正面，露出隐约的二十面骰徽记！',
    rewardNote: '解锁酒馆桌游礼仪彩蛋「命运的眨眼」，此刻直觉往往最准！',
    triggerKeywords: ['抛硬币', '掷硬币', '幸运硬币', '抛一枚硬币', '扔硬币']
  },
  {
    id: 'egg_meta_tavern_toast',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '跨越位面的「敬下一轮好骰子」',
    badge: '🍻',
    rarity: 'secret',
    hint: '无论身在深海、古镇还是高空飞艇，在紧要关头与同伴举杯致意「敬好骰子」是冒险者最古老的祝福。',
    storyReveal:
      '你们举起手边仅有的茶盏、水壶或麦酒轻碰一声：“敬下一轮好骰子！”恍惚间仿佛听见遥远酒馆壁炉噼啪作响，整支小队的紧张与疲惫被这一声温暖的碰杯悄然融化。',
    rewardNote: '解锁酒馆羁绊彩蛋「炉火碰杯礼」，愿大成功常伴你的骰盘！',
    triggerKeywords: ['敬好骰子', '敬下一轮好骰子', '举杯干杯', '敬冒险', '敬同伴', '先喝口热茶', '坐下来烤火']
  },
  {
    id: 'egg_meta_fourth_wall_dice',
    moduleId: 'universal',
    moduleTitle: '跨世界 · 酒馆编年史',
    title: '以铁起誓 · 骰子之神的微笑',
    badge: '🎲',
    rarity: 'mythic',
    hint: '当孤胆旅人向骰子之神祈祷、对着骰子轻吹一口气，或效仿古老行吟诗人的传统「以铁起誓」……',
    storyReveal:
      '你按住随身金属饰物立下庄重誓言——虚空中仿佛掠过一声清脆的黄铜二十面骰落盘声。命运女神从不篡改真实概率，但她永远偏爱敢于直面未知的传奇主角！',
    rewardNote: '解锁开源灵魂致敬彩蛋「铁誓见证」（致敬 Ironsworn 誓言精神）！',
    triggerKeywords: ['骰子之神', '吹口气掷骰', '以铁起誓', '立下铁誓', '大成功护体', '祈祷出大成功']
  }
];

export const DIFFICULTY_PACING_CURVES: Record<DifficultyTierKey, DifficultyPacingCurve> = {
  story: {
    tier: 'story',
    label: '剧情沉浸档',
    badge: '🕊️',
    clockSpeedMultiplier: 0.75,
    hintCadenceTurns: 2,
    failForwardGrace: 'generous',
    devilsBargainAvailable: true,
    sanAndHpPressure: 'gentle',
    summary: '容错友好、节奏舒展；关键检定失利自动开启 Fail-Forward 与魔鬼交易，确保单人或新手都能顺畅体验全部高潮与多结局。'
  },
  classic: {
    tier: 'classic',
    label: '经典博弈档',
    badge: '🧭',
    clockSpeedMultiplier: 1.0,
    hintCadenceTurns: 3,
    failForwardGrace: 'standard',
    devilsBargainAvailable: true,
    sanAndHpPressure: 'balanced',
    summary: '原汁原味 CoC 7e / D&D 5e 严谨桌游张力；动态导演适度防卡关并提供魔鬼交易选择，每一颗真实骰子与资源取舍都举足轻重。'
  },
  hardcore: {
    tier: 'hardcore',
    label: '深渊硬核档',
    badge: '🕳️',
    clockSpeedMultiplier: 1.25,
    hintCadenceTurns: 0,
    failForwardGrace: 'unforgiving',
    devilsBargainAvailable: false,
    sanAndHpPressure: 'brutal',
    summary: '关闭动态导演扶助、自动连线与魔鬼交易，危机倒计时压迫感拉满；全凭玩家观察笔记、严谨推理与战术协同破局。'
  }
};

interface ModuleProfileSeed {
  moduleId: string;
  title: string;
  starRating: 1 | 2 | 3 | 4 | 5;
  potentialRating: 1 | 2 | 3 | 4 | 5;
  soloFriendlyRating: 1 | 2 | 3 | 4 | 5;
  storyPotential: string;
  recommendedParty: string;
  endingCount: number;
  endingHighlights: string[];
  signatureHook: string;
  difficultyNotes: Record<DifficultyTierKey, string>;
}

const MODULE_DIFFICULTY_SEEDS: Record<string, ModuleProfileSeed> = {
  mod_tutorial_watch: {
    moduleId: 'mod_tutorial_watch',
    title: '新手实训：失窃的星铜怀表',
    starRating: 1,
    potentialRating: 4,
    soloFriendlyRating: 5,
    storyPotential: '零门槛互动教学 × 师徒温情双线反转',
    recommendedParty: '1人实训 / 1-2人',
    endingCount: 3,
    endingHighlights: ['师徒和解归还（真结局）', '智擒破案送官', '顺藤追查雨夜买主'],
    signatureHook: '2 分钟完整体验自由宣言、1d100 调查、房间探索与正面交锋',
    difficultyNotes: {
      story: '新手启蒙最佳节奏，陈伯与小墨会温柔点拨每一步检定与和解线索。',
      classic: '窃贼翻窗倒计时紧凑，须在四轮内兼顾搜证、交涉或格斗截击。',
      hardcore: '无导演提示；若惊动门外巡警或错失木箱听音，窃贼极易翻窗遁走！'
    }
  },
  mod_acorn_bell: {
    moduleId: 'mod_acorn_bell',
    title: '微光鼠堡：失落的橡果钟',
    starRating: 2,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '绘本微缩潜行 × 零战斗和平童话真结局',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['霜叶和平之约（真结局）', '无声智取神偷', '萤火机智突围', '领主苏醒惊险撤离'],
    signatureHook: '纽扣圆盾与绣花针细剑，在猫头鹰领主眼皮底下完成精妙潜行或温暖和解',
    difficultyNotes: {
      story: '童话绘本氛围拉满，镇民与老匠人乐于给出温暖实用的探索提示。',
      classic: '猫头鹰苏醒时钟步步紧逼，潜行路线与道具时机需要团队巧思配合。',
      hardcore: '一旦发出异响立刻面临领主正面威压，极度考验隐匿与路线规划。'
    }
  },
  mod_starfall_academy: {
    moduleId: 'mod_starfall_academy',
    title: '星坠学院：失控的秘法钟楼',
    starRating: 2,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '浮空魔导解谜 × 学院暗线调查支线',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['星辉庆典大捷（真结局）', '紧急封锁裂隙', '奥术极光隐藏礼赞', '魔像暴走议会接管'],
    signatureHook: '双符石分线探索 + 魔像智取 + 高空星盘裂隙压轴对决',
    difficultyNotes: {
      story: '鼓励法术创意与无伤智取魔像，新手轻松感受 D&D 5e 施法与团队高光。',
      classic: '法术位与裂隙倒计时需合理分配，分头寻觅符石效率最高。',
      hardcore: '议会封校时钟悄然逼近，错判星盘将承受剧烈奥术反震与强敌迎战。'
    }
  },
  mod_mist_harbor_express: {
    moduleId: 'mod_mist_harbor_express',
    title: '雾港末班车：失踪的第七节车厢',
    starRating: 2,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '暴风雪密室列车 × 道德抉择双线收束',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['体面入站救赎（真结局）', '紧急脱险求生', '第七杯红茶温柔送别', '蒸汽熄火困死雪原'],
    signatureHook: '只有六节车厢的夜班蒸汽特快，多出的铜铃门后封存着十年前的午夜',
    difficultyNotes: {
      story: '经典暴风雪山庄悬疑入门，线索环环相扣且可安心与每位乘客深聊。',
      classic: '锅炉失压与尾厢异象双时钟施压，在稳妥自保与冒险救赎间做艰难抉择。',
      hardcore: '寒雾蔓延与理智考验骤增，绝不能在暴风雪隧道中贸然失误。'
    }
  },
  mod_greystone_ruins: {
    moduleId: 'mod_greystone_ruins',
    title: '灰岩哨站：哥布林遗迹',
    starRating: 3,
    potentialRating: 5,
    soloFriendlyRating: 4,
    storyPotential: '经典地城潜入 × 幕后阴谋大反转',
    recommendedParty: '1-3人',
    endingCount: 4,
    endingHighlights: ['揭破幕后阴谋（双倍悬赏真结局）', '矮人先祖同盟满载而归', '机智外交奇谋', '营地号角浴血突围'],
    signatureHook: '表面讨伐哥布林，深挖却撞破隐藏在灰岩镇背后的古老秘银暗流',
    difficultyNotes: {
      story: '地形互动与趣味外交支线轻松触发，战斗容错友好且爽感十足。',
      classic: '标准 D&D 5e 战术地城：善用隐匿伏击、推柱封路与矮人机关避开陷阱。',
      hardcore: '一旦吹响骨号角且强敌拦截，将同时面对双面夹击与高致死地城机关！'
    }
  },
  mod_midnight_dorm_404: {
    moduleId: 'mod_midnight_dorm_404',
    title: '子夜四〇四：旧实验楼怪谈',
    starRating: 3,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '校园声学微恐 × 五年旧事双线解谜',
    recommendedParty: '2-4人（单人亦佳）',
    endingCount: 4,
    endingHighlights: ['完美消弭回声（真结局）', '惊险断电脱逃', 'B面毕业歌温情彩蛋', '低频共振失控'],
    signatureHook: '停电暴雨夜的 404 声学实验室，19Hz 低频回声正模仿熟人的声音呼唤你',
    difficultyNotes: {
      story: '校园吐槽与微恐张力平衡极佳，随行学姐与值班人物会自然推进情感线。',
      classic: '切忌冲动砸毁实验器材，需在共振临界前完成多楼层线索联动。',
      hardcore: '校警与共振双压迫、SAN 值损耗尖锐，错一步便会让回声在黑暗中实体化！'
    }
  },
  mod_sky_ark: {
    moduleId: 'mod_sky_ark',
    title: '云海方舟：风蚀浮空城遗迹',
    starRating: 3,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '天空之城史诗 × 化敌为友双城共明',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['双城共明大团圆（真结局）', '空贼破风结盟', '抢夺罗盘险胜脱险', '雷暴云墙迫降险境'],
    signatureHook: '在万里赤霞云海上飞跃风车悬桥，迎战雷暴并探索古代空岛核心秘辛',
    difficultyNotes: {
      story: '轻快热血的空中奇观之旅，外交结盟与星盘解谜顺畅酣畅。',
      classic: '高空雷暴与敌对抢滩双线倒计时交织，外交、奥秘与高空机动缺一不可。',
      hardcore: '风暴风压与发条守卫毫不留情，必须以精准策略与护盾化险为夷。'
    }
  },
  mod_celadon_pawnshop: {
    moduleId: 'mod_celadon_pawnshop',
    title: '青瓷雨夜：古镇当铺的第七口箱',
    starRating: 3,
    potentialRating: 5,
    soloFriendlyRating: 5,
    storyPotential: '民国江南中式志怪 × 百年古镇旧约',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['雨歇青溪·百年圆满（真结局）', '烟雨评弹安澜秘辛', '强封地库留憾脱身', '河水倒灌纸傀游巷'],
    signatureHook: '雨夜青石巷的算盘落珠与水磨调戏腔，揭开光绪年间死当七箱的守镇旧闻',
    difficultyNotes: {
      story: '雅致沉静的中式民俗探秘，煤油灯、安神香囊与戏曲文韵相得益彰。',
      classic: '青溪水位倒灌与七箱异象双向施压，须理顺当票、戏台与地库关联。',
      hardcore: '黑暗压迫感极强且检定惩罚严苛，暴力蛮干将直接引爆倒灌灾厄！'
    }
  },
  mod_fog_lighthouse: {
    moduleId: 'mod_fog_lighthouse',
    title: '雾灯守望塔：沉雾中的回声',
    starRating: 4,
    potentialRating: 5,
    soloFriendlyRating: 4,
    storyPotential: '克苏鲁孤岛海雾 × 三十年旧债引渡真章',
    recommendedParty: '1-4人',
    endingCount: 4,
    endingHighlights: ['灯柱引渡·万船归港（真结局）', '重燃菲涅耳破雾救人', '涨潮强行救援撤离', '深海回声吞没黑礁'],
    signatureHook: '大潮将没孤岛栈桥，菲涅耳巨灯熄灭背后藏着七拍海底雾号与尘封旧债',
    difficultyNotes: {
      story: '保留经典克苏鲁孤岛孤寂感，给予充分线索去探索最具诗意的真结局。',
      classic: '涨潮倒计时与浓雾断光危机接踵而至，上下塔与孤礁的动线规划非常讲究。',
      hardcore: '无手把手指引，大潮一旦封死栈桥便成绝地孤岛，每次检定皆关乎生死！'
    }
  },
  mod_blackwood_manor: {
    moduleId: 'mod_blackwood_manor',
    title: '布莱克伍德庄园的回声',
    starRating: 4,
    potentialRating: 5,
    soloFriendlyRating: 4,
    storyPotential: '维多利亚哥特古宅 × 家族遗产与午夜献祭',
    recommendedParty: '1-3人',
    endingCount: 4,
    endingHighlights: ['终结仪式保全古宅（真结局）', '继承人执掌家族秘密', '烈火脱身惊险求生', '午夜星辰降临古宅'],
    signatureHook: '老管家滴水不漏的微笑、山洪断路的悬崖古宅，与地下深处迫近的午夜钟声',
    difficultyNotes: {
      story: '哥特氛围浓烈，古宅各厅室人物与暗线提供清晰巧妙的潜入破局路线。',
      classic: '高难度古宅搜证 + 午夜暗表 + 暴雨断路三重压力，经典硬派 CoC！',
      hardcore: '庄园危机时刻紧逼且无任何导演提示，一步踏错便会在暴雨孤宅直面古神仪式。'
    }
  },
  mod_orpheus_zero_second: {
    moduleId: 'mod_orpheus_zero_second',
    title: '零秒乘客：俄耳甫斯号',
    starRating: 5,
    potentialRating: 5,
    soloFriendlyRating: 4,
    storyPotential: '3A 旗舰元叙事神作 × 双轨时空 × 不可靠 AI 主脑',
    recommendedParty: '1-4人（首开推荐剧情沉浸档）',
    endingCount: 4,
    endingHighlights: ['破局真结局', '舍己救世终局', '顺从协议终局', '零秒永恒畸变'],
    signatureHook: '六大环环相扣元叙事诡计：同桌双轨、静默记录篡改、机械打孔卡与物理盲区反制',
    difficultyNotes: {
      story: '强烈推荐首开档位！开启矛盾连线板、自动打孔 Diff 对比、免费残响共鸣与 18 条 L1-L3 渐进提示。',
      classic: '保留矛盾连线板与轻度导演，残响共鸣消耗少量幸运，极具烧脑成就感。',
      hardcore: '终极硬核推理殿堂！关闭自动连线与动态导演，全靠纸孔核对与人脑破译全部诡计！'
    }
  }
};

export function normalizeDifficultyTier(
  playStyle?: CampaignPlayStyle | DeductionDifficulty | DifficultyTierKey | string | null
): DifficultyTierKey {
  if (!playStyle) return 'classic';
  const raw = String(playStyle).toLowerCase();
  if (raw === 'story' || raw === 'story_immersion' || raw === 'oneshot') return 'story';
  if (raw === 'hardcore' || raw === 'roguelike' || raw === 'abyss_hardcore') return 'hardcore';
  return 'classic';
}

function clampStars(n: number): 1 | 2 | 3 | 4 | 5 {
  if (n <= 1) return 1;
  if (n >= 5) return 5;
  return Math.round(n) as 1 | 2 | 3 | 4 | 5;
}

export function listEasterEggsForModule(moduleId?: string | null): EasterEggDef[] {
  if (!moduleId) return [...CAMPAIGN_EASTER_EGGS];
  return CAMPAIGN_EASTER_EGGS.filter((egg) => egg.moduleId === moduleId || egg.moduleId === 'universal');
}

export function detectTriggeredEasterEggs(
  moduleId: string | null | undefined,
  text: string,
  discoveredClueIds: readonly string[] = [],
  alreadyFoundIds: readonly string[] = []
): EasterEggDef[] {
  const foundSet = new Set(alreadyFoundIds);
  const clueSet = new Set(discoveredClueIds);
  const normalized = (text || '').trim().toLowerCase();

  const candidates = moduleId
    ? CAMPAIGN_EASTER_EGGS.filter((egg) => egg.moduleId === moduleId || egg.moduleId === 'universal')
    : CAMPAIGN_EASTER_EGGS.filter((egg) => egg.moduleId === 'universal');

  const unlocked: EasterEggDef[] = [];
  for (const egg of candidates) {
    if (foundSet.has(egg.id)) continue;

    if (egg.requiredClueIds && egg.requiredClueIds.length > 0) {
      const hasAllClues = egg.requiredClueIds.every((cid) => clueSet.has(cid));
      if (!hasAllClues) continue;
      if (egg.clueAutoUnlock) {
        unlocked.push(egg);
        continue;
      }
    }

    if (!normalized) continue;

    const directHit = egg.triggerKeywords.some((kw) => normalized.includes(kw.toLowerCase()));
    if (directHit) {
      unlocked.push(egg);
      continue;
    }

    if (egg.triggerGroups && egg.triggerGroups.length > 0) {
      const groupHit = egg.triggerGroups.every((group) =>
        group.some((token) => normalized.includes(token.toLowerCase()))
      );
      if (groupHit) {
        unlocked.push(egg);
      }
    }
  }
  return unlocked;
}

export function getModuleDifficultyProfile(
  moduleId: string,
  playStyle?: CampaignPlayStyle | DeductionDifficulty | DifficultyTierKey | string | null
): ModuleDifficultyProfile {
  const activeTier = normalizeDifficultyTier(playStyle);
  const seed = MODULE_DIFFICULTY_SEEDS[moduleId] ?? {
    moduleId,
    title: '自定义跑团世界',
    starRating: 3 as const,
    potentialRating: 4 as const,
    soloFriendlyRating: 4 as const,
    storyPotential: '自由探索与动态分支冒险',
    recommendedParty: '1-4人',
    endingCount: 3,
    endingHighlights: ['完美破局', '险胜脱身', '宿命转折'],
    signatureHook: '自由度极高的开放式 TRPG 剧本舞台',
    difficultyNotes: {
      story: '轻松体验故事与人物互动，低致死高代入。',
      classic: '严格遵循桌面规则与公平骰点博弈。',
      hardcore: '关闭导演扶助，全靠战术与记录求生。'
    }
  };

  const starDelta = activeTier === 'story' ? -1 : activeTier === 'hardcore' ? 1 : 0;
  const effectiveStarRating = clampStars(seed.starRating + starDelta);
  const moduleEggCount = CAMPAIGN_EASTER_EGGS.filter((egg) => egg.moduleId === seed.moduleId).length;
  const universalEggCount = CAMPAIGN_EASTER_EGGS.filter((egg) => egg.moduleId === 'universal').length;

  return {
    moduleId: seed.moduleId,
    title: seed.title,
    starRating: seed.starRating,
    effectiveStarRating,
    activeTier,
    storyPotential: seed.storyPotential,
    potentialRating: seed.potentialRating,
    recommendedParty: seed.recommendedParty,
    soloFriendlyRating: seed.soloFriendlyRating,
    endingCount: seed.endingCount,
    endingHighlights: [...seed.endingHighlights],
    easterEggCount: moduleEggCount + universalEggCount,
    signatureHook: seed.signatureHook,
    difficultyNotes: { ...seed.difficultyNotes },
    pacingCurve: { ...DIFFICULTY_PACING_CURVES[activeTier] },
    allPacingCurves: {
      story: { ...DIFFICULTY_PACING_CURVES.story },
      classic: { ...DIFFICULTY_PACING_CURVES.classic },
      hardcore: { ...DIFFICULTY_PACING_CURVES.hardcore }
    }
  };
}

export const ALL_MODULE_DIFFICULTY_IDS = Object.keys(MODULE_DIFFICULTY_SEEDS);
