import type { DiceSource } from './dice.js';
import type { EventDraft, WorldState } from './types.js';

export interface DestinyChoice {
  id: string;
  label: string;
  skill: string;
  odds: string;
  cost: string;
  payoff: string;
  difficulty?: 'regular' | 'hard' | 'extreme';
  successMomentum?: number;
  failureMomentum?: number;
  successHp?: number;
  failureHp?: number;
  successLuck?: number;
  failureLuck?: number;
  successBond?: number;
  failureBond?: number;
}

export interface DestinyCard {
  id: string;
  ruleset: 'coc7e-subset' | 'dnd5e-subset';
  kind: 'boon' | 'twist' | 'hazard' | 'encounter' | 'interlude';
  title: string;
  subtitle: string;
  description: string;
  effectHint: string;
  momentumDelta?: number;
  luckDelta?: number;
  hpDelta?: number;
  bondDelta?: number;
  triggersDarkness?: boolean;
  spawnEnemyTemplateId?: string;
  choices?: DestinyChoice[];
}

export interface OpenDestiny {
  cardId: string;
  title: string;
  subtitle: string;
  description: string;
  effectHint: string;
  kind: DestinyCard['kind'];
  choices?: DestinyChoice[];
  hidden: boolean;
  revealed: boolean;
  intervened: boolean;
  atmosphereLine: string;
  effectsApplied: boolean;
  momentumDelta: number;
  luckDelta: number;
  hpDelta: number;
  bondDelta: number;
  triggersDarkness?: boolean;
  priorLighting?: { sceneDarkness: boolean; illuminated: boolean };
  actorId: string | null;
  spawnEnemyTemplateId: string | null;
}

export const GENERIC_ATMOSPHERE = [
  '暗处像是有什么醒了过来。',
  '空气忽然沉了一沉，谁都没有先开口。',
  '灯火晃了一下，影子比人多走了一步。',
  '远处传来一声说不清的响动。'
];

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
    subtitle: '局势突变 · 陷入昏暗',
    description: '头顶的钨丝灯剧烈闪烁两下后彻底熄灭，整片走廊陷入伸手不见五指的死寂。',
    effectHint: '场景陷入昏暗（视觉类检定受罚），使用手电/打火机等照明道具可立刻驱散并获得团队势头 +1！',
    triggersDarkness: true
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
  },
  {
    id: 'coc_dest_hearth',
    ruleset: 'coc7e-subset',
    kind: 'interlude',
    title: '雨夜炉火',
    subtitle: '营地插曲 · 羁绊',
    description: '你们挤在同一盏煤油灯下，把湿透的外套烤出白气。谁都还没说出刚才看见了什么。',
    effectHint: '选择如何度过这段短暂的安静。',
    choices: [
      { id: 'share_wound', label: '互相包扎', skill: '急救', odds: '急救 ≤ 技能', cost: '耗掉一卷绷带', payoff: '每人稳住 1 点 HP，羁绊 +1', successHp: 1, successBond: 1, failureHp: 0 },
      { id: 'share_secret', label: '低声交代恐惧', skill: '心理学', odds: '心理学 ≤ 技能', cost: '把软肋说出口', payoff: '团队势头 +1', successMomentum: 1, failureMomentum: 0 }
    ]
  },
  {
    id: 'coc_dest_key',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '生锈的备用钥匙',
    subtitle: '命运眷顾 · 抉择',
    description: '门框夹缝里卡着一枚还带着体温的钥匙，齿痕很新。',
    effectHint: '决定现在用，还是先交给更合适的人。',
    choices: [
      { id: 'try_lock', label: '现在试锁', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '钥匙可能折断', payoff: '打开一条退路，势头 +1', successMomentum: 1, failureHp: -1 },
      { id: 'pass_key', label: '交给同伴', skill: '说服', odds: '说服 ≤ 技能', cost: '你暂时失去主动', payoff: '羁绊 +1，下次对方先手', successBond: 1, successMomentum: 1 }
    ]
  },
  {
    id: 'coc_dest_bells',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '钟声乱了一拍',
    subtitle: '局势突变',
    description: '楼上的钟没有按整点响，而是连着两声短、一声长。像有人在用它计数。',
    effectHint: '听懂节拍，或干脆捂住耳朵。',
    choices: [
      { id: 'count', label: '数清节拍', skill: '聆听', odds: '聆听 ≤ 技能', cost: '多听一秒就多一分暴露', payoff: '摸清对方的节奏', successMomentum: 1 },
      { id: 'cover', label: '堵住耳朵往前走', skill: '意志', odds: '意志 ≤ 技能，失败则 SAN 压力', cost: '错过警告', payoff: '硬闯过去', failureHp: -1, failureLuck: -1 }
    ]
  },
  {
    id: 'coc_dest_mirror',
    ruleset: 'coc7e-subset',
    kind: 'hazard',
    title: '镜里多了一张脸',
    subtitle: '理智警告',
    description: '穿衣镜里的人数对不上。多出来的那张脸正在对你微笑，嘴型却是别人的名字。',
    effectHint: '正视，或砸掉它。',
    choices: [
      { id: 'stare', label: '盯着看清', skill: '心理学', odds: '心理学 ≤ 技能', cost: '失败会失神', payoff: '记住那张脸的特征', successMomentum: 1, failureHp: -1 },
      { id: 'smash', label: '砸碎镜子', skill: '斗殴', odds: '斗殴 ≤ 技能', cost: '响声会引来东西', payoff: '切断凝视', successMomentum: 0, failureHp: -1 },
      { id: 'cover_mirror', label: '用外套罩住', skill: '潜行', odds: '潜行 ≤ 技能', cost: '你少了一件遮挡', payoff: '暂时切断视线', successLuck: 1 }
    ]
  },
  {
    id: 'coc_dest_prints',
    ruleset: 'coc7e-subset',
    kind: 'encounter',
    title: '湿脚印跟上楼',
    subtitle: '突发遭遇',
    description: '你们停下时，楼梯上的水印还在慢慢延伸，像有人赤脚跟在后面，却始终差半步。',
    effectHint: '跟踪、对话，或封住楼梯。',
    choices: [
      { id: 'tail', label: '熄灯跟踪', skill: '潜行', odds: '潜行 ≤ 技能', cost: '可能被反咬', payoff: '看清它从哪扇门出来', successMomentum: 1, failureHp: -1 },
      { id: 'speak', label: '出声询问', skill: '话术', odds: '话术 ≤ 技能', cost: '暴露位置', payoff: '它停住，并留下一句可用的话', successMomentum: 1 },
      { id: 'block', label: '用家具封楼梯', skill: '力量', odds: '力量 ≤ 技能', cost: '堵住自己的退路', payoff: '争取一轮喘息', successHp: 0, failureHp: -1 }
    ]
  },
  {
    id: 'coc_dest_wick',
    ruleset: 'coc7e-subset',
    kind: 'interlude',
    title: '只剩一截灯芯',
    subtitle: '营地插曲',
    description: '煤油灯跳了两下。再这样烧，过道会在你们找到出口前黑掉。',
    effectHint: '修，或者省着点用。',
    choices: [
      { id: 'mend_wick', label: '修剪灯芯', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '手上沾满油', payoff: '照明稳住，势头 +1', successMomentum: 1, failureHp: 0 },
      { id: 'save_oil', label: '改用手电轮流照', skill: '侦查', odds: '侦查 ≤ 技能', cost: '视野变窄', payoff: '发现刚才漏掉的痕迹', successLuck: 2 }
    ]
  },
  {
    id: 'coc_dest_wire',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '半封未发的电报',
    subtitle: '命运眷顾 · 抉择',
    description: '值班桌抽屉里有一张写到一半的电报，收件人被墨水涂掉了，正文还在。',
    effectHint: '破译，或按上面的号码回拨。',
    choices: [
      { id: 'decode', label: '对照密码本', skill: '图书馆使用', odds: '图书馆使用 ≤ 技能', cost: '多耗一刻钟', payoff: '得到一个真名', successMomentum: 1 },
      { id: 'call', label: '按号码回拨', skill: '话术', odds: '话术 ≤ 技能', cost: '对方会知道你们在这儿', payoff: '换来一句警告', successMomentum: 1, failureLuck: -2 }
    ]
  },
  {
    id: 'coc_dest_breath',
    ruleset: 'coc7e-subset',
    kind: 'hazard',
    title: '地板下的呼吸',
    subtitle: '环境险情',
    description: '脚底的木板随着一种缓慢的呼吸起伏。不是风。是有东西贴着夹层在等你们踩实。',
    effectHint: '听，绕，或撬开。',
    choices: [
      { id: 'listen_floor', label: '趴下去听', skill: '聆听', odds: '聆听 ≤ 技能', cost: '脸贴着潮木', payoff: '判断它的大小', successMomentum: 1, failureHp: -1 },
      { id: 'go_around', label: '贴墙绕过去', skill: '潜行', odds: '潜行 ≤ 技能', cost: '放弃正中的线索', payoff: '安全通过', successLuck: 1, failureHp: -1 },
      { id: 'pry', label: '撬开夹层', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '它会先出手', payoff: '先看见它', successMomentum: 1, failureHp: -2 }
    ]
  },
  {
    id: 'coc_dest_old_photo',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '夹在相框里的旧合影',
    subtitle: '悬疑转折 · 抉择',
    description: '墙角跌落的旧玻璃相框背面滑出一张泛黄合照，背景里某个熟悉的身影竟出现在十年前的现场。',
    effectHint: '细看日期、收起来追问当事人，或照原样放回暗中观察。',
    choices: [
      { id: 'inspect_date', label: '借光辨认背面小字', skill: '图书馆使用', odds: '图书馆使用 ≤ 技能', cost: '耽搁片刻', payoff: '发现关键年份线索，势头 +1', successMomentum: 1, failureLuck: -1 },
      { id: 'pocket_photo', label: '收进内袋留作对质', skill: '心理学', odds: '心理学 ≤ 技能', cost: '可能引起失主警觉', payoff: '掌握谈判筹码，幸运 +3', successLuck: 3, failureLuck: -2 }
    ]
  },
  {
    id: 'coc_dest_rain_clock',
    ruleset: 'coc7e-subset',
    kind: 'interlude',
    title: '屋檐下的半杯热茶',
    subtitle: '雨夜插曲 · 羁绊',
    description: '雨点砸在瓦檐上连成一片白噪。你们暂避廊下，分掉最后一壶温茶，趁机把零碎线索重新摆在桌上。',
    effectHint: '互相打气，或趁安静复盘时间线。',
    choices: [
      { id: 'review_clues', label: '一起梳理时间线', skill: '侦查', odds: '侦查 ≤ 技能', cost: '停下休整片刻', payoff: '思路豁然开朗，势头 +1', successMomentum: 1, failureLuck: 0 },
      { id: 'steady_nerves', label: '轻声安抚彼此', skill: '说服', odds: '说服 ≤ 技能', cost: '分享心底顾虑', payoff: '士气回稳，羁绊 +1、HP +1', successHp: 1, successBond: 1 }
    ]
  },
  {
    id: 'coc_dest_devils_bargain',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '暗门后的魔鬼交易',
    subtitle: '悬疑博弈 · 三重抉择',
    description: '一道暗格卡死在关键刻度上，阴影深处却仿佛传来低沉的诱惑——只要你肯付出一点代价，门缝立刻为你敞开。',
    effectHint: '稳健排查、大胆强破，或接下高风险高回报的魔鬼交易。',
    choices: [
      { id: 'steady_probe', label: '稳健摸清暗扣结构', skill: '侦查', odds: '侦查 ≤ 技能', cost: '节奏稍慢', payoff: '无伤洞悉机关，势头 +1', successMomentum: 1 },
      { id: 'force_latch', label: '用工具强行撬开卡榫', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '声响会引来注意', payoff: '立刻破门抢占先机，势头 +1', successMomentum: 1, failureHp: -1 },
      { id: 'accept_bargain', label: '【魔鬼交易】以幸运为筹换取洞察', skill: '心理学', odds: '心理学 ≤ 技能', cost: '透支一丝气运', payoff: '势头 +2、羁绊 +1（失败亦稳住阵脚）', successMomentum: 2, successBond: 1, successLuck: -3, failureLuck: -2, failureMomentum: 1 }
    ]
  },
  {
    id: 'coc_dest_flashback_kit',
    ruleset: 'coc7e-subset',
    kind: 'boon',
    title: '出发前的闪回布置',
    subtitle: '巧思反制 · 闪回抉择',
    description: '眼前看似陷入绝境，你却忽然想起临出发前在风衣内袋或联络人处悄悄留过一手后招！',
    effectHint: '亮出预先备好的小工具、动用暗线口信，或借势虚张声势。',
    choices: [
      { id: 'reveal_tool', label: '掏出早已备好的应急工具', skill: '机械维修', odds: '机械维修 ≤ 技能', cost: '用掉这份压箱底准备', payoff: '局势瞬间盘活，势头 +1、幸运 +2', successMomentum: 1, successLuck: 2 },
      { id: 'call_favor', label: '说出提前打点好的熟人暗号', skill: '话术', odds: '话术 ≤ 技能', cost: '欠对方一份人情', payoff: '化险为夷，羁绊 +1、势头 +1', successBond: 1, successMomentum: 1 },
      { id: 'bluff_escape', label: '【魔鬼交易】孤注一掷虚张声势', skill: '心理学', odds: '心理学 ≤ 技能', cost: '穿帮会陷入被动', payoff: '全场震慑，势头 +2', successMomentum: 2, failureLuck: -3 }
    ]
  },
  {
    id: 'coc_dest_solo_lantern',
    ruleset: 'coc7e-subset',
    kind: 'interlude',
    title: '独行灯影与内心直觉',
    subtitle: '单人旅伴插曲 · 暖心补给',
    description: '风雨声隔绝了外头的喧嚣，随行搭档递来一块手帕，而你脑海里的“直觉”轻声提醒你重看刚刚掠过的一处细节。',
    effectHint: '借这段珍贵留白复盘线索、修整伤势，或与搭档打个小赌提提神。',
    choices: [
      { id: 'trust_gut', label: '倾听直觉重拼线索碎片', skill: '侦查', odds: '侦查 ≤ 技能', cost: '多花半刻沉思', payoff: '灵光再现，势头 +1、幸运 +3', successMomentum: 1, successLuck: 3 },
      { id: 'patch_self', label: '趁静谧重新包扎稳住呼吸', skill: '急救', odds: '急救 ≤ 技能', cost: '耗去一点绷带', payoff: '恢复 2 HP，心神回稳', successHp: 2, failureHp: 1 },
      { id: 'companion_banter', label: '与搭档互开玩笑驱散寒意', skill: '说服', odds: '说服 ≤ 技能', cost: '短暂放下戒备', payoff: '士气高昂，羁绊 +1、势头 +1', successBond: 1, successMomentum: 1 }
    ]
  },
  {
    id: 'coc_dest_solo_omen',
    ruleset: 'coc7e-subset',
    kind: 'encounter',
    title: '暗巷里的匿名递信人',
    subtitle: '单人突发奇遇 · 秘密线报',
    description: '一道裹着雨衣的矮小身影从柱后闪过，把一枚系着红绳的黄铜牌塞进你手心便欲转身消失在雨雾里！',
    effectHint: '追问来历、暗中尾随，或凭老辣眼光记住对方身上的破绽。',
    choices: [
      { id: 'catch_messenger', label: '压低声音叫住并套出实情', skill: '话术', odds: '话术 ≤ 技能', cost: '可能打草惊蛇', payoff: '收获珍贵线报，势头 +1、幸运 +2', successMomentum: 1, successLuck: 2 },
      { id: 'shadow_step', label: '借夜色悄声跟上三步', skill: '潜行', odds: '潜行 ≤ 技能', cost: '雨滑易露声响', payoff: '摸清神秘第三方据点，势头 +1', successMomentum: 1, failureHp: -1 },
      { id: 'read_token', label: '【魔鬼交易】当场亮出诚意交换情报', skill: '心理学', odds: '心理学 ≤ 技能', cost: '暴露己方身份', payoff: '对方留下一句救命真言，势头 +2、羁绊 +1', successMomentum: 2, successBond: 1, failureLuck: -2 }
    ]
  },
  {
    id: 'coc_dest_coop_crossfire',
    ruleset: 'coc7e-subset',
    kind: 'twist',
    title: '一拍即合的双线合击',
    subtitle: '多人协作高光 · 团队配合',
    description: '危险逼近的刹那，你与同伴目光交汇——一人吸引正面注意，另一人绕向侧翼，千载难逢的配合窗口就在眼前！',
    effectHint: '默契佯攻、精准策应，或冒着风险完成极限交叉救援。',
    choices: [
      { id: 'decoy_feint', label: '高声佯攻替同伴拉出空档', skill: '话术', odds: '话术 ≤ 技能', cost: '成为眼前焦点', payoff: '全队势头 +1、羁绊 +1', successMomentum: 1, successBond: 1, failureHp: -1 },
      { id: 'flank_assist', label: '借掩护悄声切入侧面拆招', skill: '潜行', odds: '潜行 ≤ 技能', cost: '拉开队形距离', payoff: '完美反制，势头 +2', successMomentum: 2, failureHp: -1 },
      { id: 'back_to_back', label: '背靠背死守要冲互相照应', skill: '侦查', odds: '侦查 ≤ 技能', cost: '放弃冒进机会', payoff: '滴水不漏，羁绊 +1、HP +1', successBond: 1, successHp: 1 }
    ]
  },
  {
    id: 'coc_dest_coop_vow',
    ruleset: 'coc7e-subset',
    kind: 'interlude',
    title: '暴风雪前的铁誓约定',
    subtitle: '多人羁绊 · 共克时艰',
    description: '局势即将进入最惊险的终盘，你们把各自掌心覆在地图或油灯旁——今晚无论门后是什么，绝不丢下任何一个人。',
    effectHint: '梳理分工、互相检查急救装备，或立下不屈的誓约。',
    choices: [
      { id: 'assign_roles', label: '明确分工并约定紧急暗号', skill: '图书馆使用', odds: '图书馆使用 ≤ 技能', cost: '短暂驻足部署', payoff: '全队默契拉满，势头 +1、羁绊 +1', successMomentum: 1, successBond: 1 },
      { id: 'check_kits', label: '互相清点药包与照明器具', skill: '急救', odds: '急救 ≤ 技能', cost: '共享储备物资', payoff: '稳健回血 1 HP、幸运 +3', successHp: 1, successLuck: 3 },
      { id: 'swear_vow', label: '举盏碰杯立下全员归航之誓', skill: '说服', odds: '说服 ≤ 技能', cost: '立誓则不容退缩', payoff: '燃起高昂斗志，羁绊 +2、势头 +1', successBond: 2, successMomentum: 1 }
    ]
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
  },
  {
    id: 'dnd_dest_campfire',
    ruleset: 'dnd5e-subset',
    kind: 'interlude',
    title: '营火分食',
    subtitle: '营地插曲 · 羁绊',
    description: '雨势小了。锅里只够每人一口热汤，但火光把每个人的脸都照清楚了。',
    effectHint: '决定这口汤怎么分。',
    choices: [
      { id: 'share_soup', label: '先给伤最重的人', skill: '医药', odds: '医药 DC 12', cost: '你自己还饿着', payoff: '目标恢复 2 HP，羁绊 +1', difficulty: 'regular', successHp: 2, successBond: 1 },
      { id: 'story', label: '讲一段真的败仗', skill: '游说', odds: '游说 DC 12', cost: '面子', payoff: '团队势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'watch', label: '你来守前半夜', skill: '察觉', odds: '察觉 DC 12', cost: '少睡一会', payoff: '发现营外的脚印', difficulty: 'regular', successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_spring',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '石盆里的残光',
    subtitle: '神恩 · 抉择',
    description: '三只石盆还剩最后一缕温热的光。喝下去、涂在武器上，或留给后来的人，只能做一件。',
    effectHint: '光只会回应一次。',
    choices: [
      { id: 'drink', label: '喝下', skill: '宗教', odds: '宗教 DC 12', cost: '光就此熄灭', payoff: '恢复 3 HP', difficulty: 'regular', successHp: 3 },
      { id: 'anoint', label: '抹在武器上', skill: '奥秘', odds: '奥秘 DC 15', cost: '下一场之前不能再用', payoff: '团队势头 +1', difficulty: 'hard', successMomentum: 1, failureHp: 0 }
    ]
  },
  {
    id: 'dnd_dest_rune_door',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '会换顺序的符文',
    subtitle: '魔网波动',
    description: '石门上的三枚符文自己交换了位置。你们刚才记住的顺序已经作废。',
    effectHint: '重读，或强行推门。',
    choices: [
      { id: 'reread', label: '重新解读', skill: '奥秘', odds: '奥秘 DC 15', cost: '多站在门口一轮', payoff: '找到正确顺序，势头 +1', difficulty: 'hard', successMomentum: 1 },
      { id: 'shove', label: '合力推门', skill: '运动', odds: '运动 DC 12', cost: '失败会震伤肩膀', payoff: '门开一条缝', difficulty: 'regular', successMomentum: 1, failureHp: -2 }
    ]
  },
  {
    id: 'dnd_dest_rockfall',
    ruleset: 'dnd5e-subset',
    kind: 'hazard',
    title: '拱顶落石',
    subtitle: '地城机关',
    description: '头顶的砌石发出一声干裂。灰尘先落下来，石头还在后头。',
    effectHint: '闪、扛，或找梁柱。',
    choices: [
      { id: 'dive', label: '扑向侧面', skill: '特技', odds: '特技 DC 12', cost: '装备散一地', payoff: '躲开主石', difficulty: 'regular', failureHp: -2 },
      { id: 'shield', label: '举盾罩住同伴', skill: '运动', odds: '运动 DC 15', cost: '你来吃这一下', payoff: '同伴无伤，你掉 2 HP 但羁绊 +1', difficulty: 'hard', successHp: -2, successBond: 1, failureHp: -4 },
      { id: 'pillar', label: '闪到梁柱后', skill: '察觉', odds: '察觉 DC 12', cost: '视线被挡住', payoff: '安全，并看见一条侧道', difficulty: 'regular', successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_whistle',
    ruleset: 'dnd5e-subset',
    kind: 'encounter',
    title: '两短一长的口哨',
    subtitle: '突发遭遇',
    description: '废墟外沿传来哥布林斥候的口哨：两短、一长。那是在叫第二个人，不是在叫你们。',
    effectHint: '摸过去、伪装回应，或立刻列阵。',
    choices: [
      { id: 'stalk', label: '摸到哨位侧面', skill: '隐匿', odds: '隐匿 DC 12', cost: '队形拉开', payoff: '先手，势头 +1', difficulty: 'regular', successMomentum: 1, failureHp: -2 },
      { id: 'answer', label: '学一声回应', skill: '欺瞒', odds: '欺瞒 DC 15', cost: '学得不像就会暴露', payoff: '斥候自己走过来', difficulty: 'hard', successMomentum: 1 },
      { id: 'form', label: '就地列阵', skill: '察觉', odds: '察觉 DC 12', cost: '放弃偷袭', payoff: '不被打散', difficulty: 'regular', successHp: 1 }
    ]
  },
  {
    id: 'dnd_dest_watch',
    ruleset: 'dnd5e-subset',
    kind: 'interlude',
    title: '换岗的那一刻',
    subtitle: '营地插曲',
    description: '守夜的人把斗篷递给你。篝火只剩红炭，林子里的虫鸣却忽然停了半拍。',
    effectHint: '换岗时可以做一件小事。',
    choices: [
      { id: 'oil', label: '给同伴的甲片上油', skill: '医药', odds: '不需医药，用手艺 DC 12', cost: '你的油少了一点', payoff: '羁绊 +1', difficulty: 'regular', successBond: 1, successMomentum: 1 },
      { id: 'listen_wood', label: '往林子里听一会', skill: '察觉', odds: '察觉 DC 12', cost: '离火远一点', payoff: '提前知道有没有东西靠近', difficulty: 'regular', successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_traveler',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '不赶路的旅人',
    subtitle: '奇遇 · 抉择',
    description: '岔路口坐着一个披斗篷的人，火堆是干的，地图却故意摊开一角。',
    effectHint: '买消息，或帮他看伤口。',
    choices: [
      { id: 'trade', label: '用干粮换一句实话', skill: '游说', odds: '游说 DC 12', cost: '一份口粮', payoff: '得知下一扇门的陷阱', successMomentum: 1, difficulty: 'regular' },
      { id: 'tend', label: '先看他的伤', skill: '医药', odds: '医药 DC 12', cost: '耗一剂药', payoff: '他送你们一枚还能用的火把，并恢复 2 HP', difficulty: 'regular', successHp: 2, successBond: 1 }
    ]
  },
  {
    id: 'dnd_dest_mist',
    ruleset: 'dnd5e-subset',
    kind: 'hazard',
    title: '贴地的腐化雾',
    subtitle: '环境险情',
    description: '灰绿色的雾只没过脚踝，皮革却开始发涩。再往前，会钻进伤口。',
    effectHint: '憋气冲、找高处，或用火把烧开一条路。',
    choices: [
      { id: 'hold', label: '憋气快步通过', skill: '运动', odds: '运动 DC 12', cost: '失败会吸入一口', payoff: '穿过去', difficulty: 'regular', failureHp: -2 },
      { id: 'high', label: '爬上壁架', skill: '特技', odds: '特技 DC 15', cost: '慢，而且会发出声音', payoff: '从上面绕开，势头 +1', difficulty: 'hard', successMomentum: 1, failureHp: -2 },
      { id: 'burn', label: '用火把压出一条廊', skill: '奥秘', odds: '奥秘 DC 12', cost: '火把短一截', payoff: '雾退开数尺', difficulty: 'regular', successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_wind_chime',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '随风苏醒的古代星铃',
    subtitle: '奇幻奇遇 · 抉择',
    description: '高处廊檐挂着一串刻满星辰符文的青铜风铃，一阵暖风掠过，清越的铃音似乎在呼应你们的脚步。',
    effectHint: '解读星纹奥秘，或趁清音稳住队伍呼吸。',
    choices: [
      { id: 'read_chime', label: '共鸣星辰符文', skill: '奥秘', odds: '奥秘 DC 12', cost: '消耗片刻专注', payoff: '魔网顺畅，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'rest_chime', label: '伴铃声调整战备', skill: '察觉', odds: '察觉 DC 12', cost: '放慢推进半步', payoff: '全队精神一振，HP +2、羁绊 +1', difficulty: 'regular', successHp: 2, successBond: 1 }
    ]
  },
  {
    id: 'dnd_dest_sky_omen',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '掠过天际的信鸽与暗号',
    subtitle: '旅途转折 · 抉择',
    description: '一只脚系彩带的信鸽盘旋着落在石栏上，竹筒里卷着半张标注着隐藏岔路与风向的速写地图。',
    effectHint: '破译速写记号，或喂食它看看它会飞向哪方。',
    choices: [
      { id: 'decode_sketch', label: '对照地形破译速写', skill: '调查', odds: '调查 DC 12', cost: '在亮处摊开地图', payoff: '锁定捷径，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'follow_bird', label: '喂食并追踪它飞去的塔楼', skill: '察觉', odds: '察觉 DC 12', cost: '消耗一点口粮', payoff: '提前洞察前方埋伏，势头 +1', difficulty: 'regular', successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_devils_bargain',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '古老契约石碑的魔鬼交易',
    subtitle: '地城博弈 · 三重抉择',
    description: '遗迹岔口矗立着一尊微笑的黄铜秤雕像，碑文用古龙语低语：“献出一丝筹码，我便替你掀开前方的迷雾。”',
    effectHint: '按部就班破解符文、稳妥绕行，或接受高能魔鬼交易。',
    choices: [
      { id: 'decipher_scale', label: '冷静解析天平上的秘法铭文', skill: '奥秘', odds: '奥秘 DC 12', cost: '多停留一轮', payoff: '识破机关奥秘，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'bypass_statue', label: '贴墙潜行避开雕像视线', skill: '隐匿', odds: '隐匿 DC 12', cost: '放弃雕像馈赠', payoff: '安全通过，保持隐蔽', difficulty: 'regular', successMomentum: 1, failureHp: -1 },
      { id: 'seal_bargain', label: '【魔鬼交易】以鲜血轻点秤盘换取强运', skill: '洞悉', odds: '洞悉 DC 13', cost: '承受 1 点血祭擦伤', payoff: '魔网狂涌，势头 +2、羁绊 +1', difficulty: 'regular', successMomentum: 2, successBond: 1, successHp: -1, failureHp: -2, failureMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_flashback_pack',
    ruleset: 'dnd5e-subset',
    kind: 'boon',
    title: '老练冒险者的闪回背包',
    subtitle: '巧思筹备 · 闪回抉择',
    description: '面对棘手的断崖、陷阱或怪脾气守卫，你忽然拍了拍行囊——出发前在集市顺手淘来的冷门宝贝终于派上大用场！',
    effectHint: '掏出钩索、亮出集市口令，或来一场大胆的即兴表演。',
    choices: [
      { id: 'pull_rope', label: '甩出出发前备好的精工钩索', skill: '运动', odds: '运动 DC 12', cost: '消耗一根绳钉', payoff: '优雅飞跃险境，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'recall_lore', label: '背出酒馆老旅人教过的古代问候语', skill: '游说', odds: '游说 DC 12', cost: '须大方露面', payoff: '守卫卸下敌意，羁绊 +1、势头 +1', difficulty: 'regular', successBond: 1, successMomentum: 1 },
      { id: 'arcane_trick', label: '【魔鬼交易】过载一枚旧魔导火花石', skill: '奥秘', odds: '奥秘 DC 15', cost: '火花石彻底碎裂', payoff: '照亮密道并震退伏兵，势头 +2', difficulty: 'hard', successMomentum: 2, failureHp: -1 }
    ]
  },
  {
    id: 'dnd_dest_solo_hearth',
    ruleset: 'dnd5e-subset',
    kind: 'interlude',
    title: '独行旅伴的林间小憩',
    subtitle: '单人营地插曲 · 温暖补给',
    description: '短暂避开险境后，你的随行向导生起一小堆无烟星火，烤热了两块麦饼，顺便把一路上的线索重新在泥地上画了出来。',
    effectHint: '分享补给恢复体力、切磋战技，或跟搭档聊聊彼此的往事。',
    choices: [
      { id: 'warm_meal', label: '分食热麦饼并草药敷伤', skill: '医药', odds: '医药 DC 11', cost: '消耗一份口粮', payoff: '体力大增，恢复 3 HP、羁绊 +1', difficulty: 'regular', successHp: 3, successBond: 1, failureHp: 1 },
      { id: 'scout_sketch', label: '对着泥地地图推演前方弱点', skill: '调查', odds: '调查 DC 12', cost: '花片刻推演', payoff: '洞察破绽，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'hearth_song', label: '哼一段故乡小调提振斗志', skill: '游说', odds: '游说 DC 12', cost: '歌声可能传出少许', payoff: '士气沸腾，羁绊 +1、势头 +1', difficulty: 'regular', successBond: 1, successMomentum: 1 }
    ]
  },
  {
    id: 'dnd_dest_solo_merchant',
    ruleset: 'dnd5e-subset',
    kind: 'encounter',
    title: '背着灯笼的奇异行商',
    subtitle: '单人奇幻奇遇 · 秘密交易',
    description: '拐角处竟然蹲着一名背着叮当货架的神秘行商，手里晃着一只装满发光星砂的小瓶，笑眯眯地问你要不要做笔划算买卖。',
    effectHint: '讨价还价换取消息、洞察对方来历，或用冒险故事交换补给。',
    choices: [
      { id: 'trade_story', label: '用亲身冒险故事换一条密道情报', skill: '游说', odds: '游说 DC 12', cost: '分享行踪线索', payoff: '得知隐藏捷径，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'read_merchant', label: '端详货架识别行商真正来头', skill: '洞悉', odds: '洞悉 DC 12', cost: '目光锐利略显失礼', payoff: '对方肃然起敬赠送良药，HP +2、势头 +1', difficulty: 'regular', successHp: 2, successMomentum: 1 },
      { id: 'mystery_flask', label: '【魔鬼交易】一口换下神秘发光药瓶', skill: '奥秘', odds: '奥秘 DC 14', cost: '药效难以完全预料', payoff: '爆发奇效，HP +3、势头 +2', difficulty: 'hard', successHp: 3, successMomentum: 2, failureHp: -1 }
    ]
  },
  {
    id: 'dnd_dest_coop_combo',
    ruleset: 'dnd5e-subset',
    kind: 'twist',
    title: '战阵合击 · 破绽一线',
    subtitle: '多人协作高光 · 战术连携',
    description: '强敌或机关露出转瞬即逝的空档！前排稳住重心、后排蓄势待发，正是打出传奇连携合击的绝佳瞬间！',
    effectHint: '盾墙掩护、侧翼奇袭，或法术与利刃交织打出高燃一击。',
    choices: [
      { id: 'shield_wall', label: '挺身架盾为队友撑开施法空间', skill: '运动', odds: '运动 DC 12', cost: '直面正面冲击', payoff: '队友完美输出，羁绊 +1、势头 +1', difficulty: 'regular', successBond: 1, successMomentum: 1, failureHp: -1 },
      { id: 'twin_strike', label: '踩着同伴信号同步夹击弱点', skill: '察觉', odds: '察觉 DC 12', cost: '时机要求精准', payoff: '一举扭转战局，势头 +2', difficulty: 'regular', successMomentum: 2, failureHp: -1 },
      { id: 'arcane_spark', label: '以魔网微光点亮敌方死角', skill: '奥秘', odds: '奥秘 DC 13', cost: '消耗片刻专注', payoff: '全队势如破竹，势头 +1、羁绊 +1', difficulty: 'regular', successMomentum: 1, successBond: 1 }
    ]
  },
  {
    id: 'dnd_dest_coop_banner',
    ruleset: 'dnd5e-subset',
    kind: 'interlude',
    title: '出征前的星辉祝祷',
    subtitle: '多人羁绊 · 荣耀同盟',
    description: '踏入决战大厅前，你们把武器或法杖并排碰响——从今夜起，这段传奇将以你们整个小队的名字载入酒馆编年史。',
    effectHint: '重整阵型、分享药水，或高喊小队战号鼓舞士气。',
    choices: [
      { id: 'share_tonic', label: '平分最后几口草药清露', skill: '医药', odds: '医药 DC 11', cost: '留给自己的更少', payoff: '全队神采奕奕，HP +2、羁绊 +1', difficulty: 'regular', successHp: 2, successBond: 1 },
      { id: 'plan_flank', label: '快速敲定进门后的三步阵型', skill: '调查', odds: '调查 DC 12', cost: '短暂休整', payoff: '开局抢占先手，势头 +1', difficulty: 'regular', successMomentum: 1 },
      { id: 'rally_cry', label: '立下并肩凯旋的冒险者誓言', skill: '游说', odds: '游说 DC 12', cost: '声势惊动殿内', payoff: '战意冲霄，羁绊 +2、势头 +1', difficulty: 'regular', successBond: 2, successMomentum: 1 }
    ]
  }
];

export function listDestinyDeck(rulesetPackId: string, extras: DestinyCard[] = []): DestinyCard[] {
  const base = rulesetPackId === 'dnd5e-subset' ? DND_DESTINY_DECK : COC_DESTINY_DECK;
  const custom = extras.filter((card) => card.ruleset === base[0].ruleset);
  const seen = new Set<string>();
  const merged: DestinyCard[] = [];
  for (const card of [...custom, ...base]) {
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    merged.push(card);
  }
  return merged;
}

export function pickDestinyCardByIndex(rulesetPackId: string, oneBasedIndex: number, extras: DestinyCard[] = []): DestinyCard {
  const deck = listDestinyDeck(rulesetPackId, extras);
  const idx = Math.abs(Math.floor(oneBasedIndex) - 1) % deck.length;
  return deck[idx];
}

export function destinyPool(
  rulesetPackId: string,
  extras: DestinyCard[] = [],
  options?: { kind?: DestinyCard['kind']; avoidIds?: string[] }
): DestinyCard[] {
  let pool = listDestinyDeck(rulesetPackId, extras);
  if (options?.kind) pool = pool.filter((card) => card.kind === options.kind);
  const avoid = new Set(options?.avoidIds ?? []);
  const filtered = pool.filter((card) => !avoid.has(card.id));
  return filtered.length > 0 ? filtered : pool;
}

export function drawDestinyCard(
  rulesetPackId: string,
  rng: DiceSource,
  extras: DestinyCard[] = [],
  options?: { kind?: DestinyCard['kind']; avoidIds?: string[]; cardId?: string }
): DestinyCard {
  const deck = listDestinyDeck(rulesetPackId, extras);
  if (options?.cardId) {
    const found = deck.find((card) => card.id === options.cardId);
    if (found) return found;
  }
  const pool = destinyPool(rulesetPackId, extras, options);
  const rolled = rng.roll(`1d${pool.length}`).total;
  const idx = Math.abs(Math.floor(rolled) - 1) % pool.length;
  return pool[idx];
}

function actorNameOf(state: WorldState, actorId: string | null): string | null {
  if (!actorId) return null;
  return state.investigators[actorId]?.name ?? null;
}

export function openFromCard(card: DestinyCard, actorId: string | null, hidden: boolean, atmosphereLine: string, intervened = false): OpenDestiny {
  return {
    cardId: card.id,
    title: card.title,
    subtitle: card.subtitle,
    description: card.description,
    effectHint: card.effectHint,
    kind: card.kind,
    ...(card.choices ? { choices: card.choices } : {}),
    hidden,
    revealed: !hidden,
    intervened,
    atmosphereLine,
    effectsApplied: false,
    momentumDelta: card.momentumDelta ?? 0,
    luckDelta: card.luckDelta ?? 0,
    hpDelta: card.hpDelta ?? 0,
    bondDelta: card.bondDelta ?? 0,
    ...(card.triggersDarkness ? { triggersDarkness: true } : {}),
    actorId,
    spawnEnemyTemplateId: card.spawnEnemyTemplateId ?? null
  };
}

export function cardPayload(card: DestinyCard, actorId: string | null, actorName: string | null, extra: Record<string, unknown> = {}) {
  return {
    cardId: card.id,
    kind: card.kind,
    title: card.title,
    subtitle: card.subtitle,
    description: card.description,
    effectHint: card.effectHint,
    actorId,
    actorName,
    momentumDelta: card.momentumDelta ?? 0,
    luckDelta: card.luckDelta ?? 0,
    hpDelta: card.hpDelta ?? 0,
    bondDelta: card.bondDelta ?? 0,
    ...(card.triggersDarkness ? { triggersDarkness: true } : {}),
    spawnEnemyTemplateId: card.spawnEnemyTemplateId ?? null,
    ...(card.choices ? { choices: card.choices } : {}),
    ...extra
  };
}

export function buildDestinyDraw(state: WorldState, rng: DiceSource, options?: {
  cardId?: string;
  kind?: DestinyCard['kind'];
  visibility?: 'public' | 'gm_only';
  actorId?: string | null;
  avoidIds?: string[];
  intervened?: boolean;
}): { card: DestinyCard; events: EventDraft[]; atmosphereLine: string } {
  const extras = state.moduleDestinyEvents ?? [];
  const recent = [...(state.recentDestinyIds ?? []), ...(options?.avoidIds ?? [])];
  const card = drawDestinyCard(state.rulesetPackId, rng, extras, {
    cardId: options?.cardId,
    kind: options?.kind,
    avoidIds: recent
  });
  const atmosphereRoll = rng.roll(`1d${GENERIC_ATMOSPHERE.length}`).total;
  const atmosphereLine = GENERIC_ATMOSPHERE[Math.abs(Math.floor(atmosphereRoll) - 1) % GENERIC_ATMOSPHERE.length];
  const actorId = options?.actorId ?? null;
  const actorName = actorNameOf(state, actorId);
  const hidden = options?.visibility === 'gm_only';
  const hasChoices = Boolean(card.choices && card.choices.length >= 2);
  const open = openFromCard(card, actorId, hidden, atmosphereLine, Boolean(options?.intervened));
  if (card.triggersDarkness && !hidden && hasChoices) {
    open.priorLighting = { sceneDarkness: !!state.sceneDarkness, illuminated: !!state.illuminated };
  }
  const applyNow = !hidden && !hasChoices;
  const payload = cardPayload(card, actorId, actorName, {
    applyNow,
    deferred: !applyNow,
    hidden,
    rememberCardId: card.id,
    atmosphereLine,
    openDestiny: hasChoices || hidden ? open : null,
    clearOpenDestiny: applyNow,
    visibility: hidden ? 'gm_only' : 'public'
  });
  const events: EventDraft[] = [];
  if (hidden) {
    events.push({ visibility: 'gm_only', eventType: 'DESTINY_CARD_DRAWN', payload });
    events.push({
      visibility: 'public',
      eventType: 'DESTINY_ATMOSPHERE',
      payload: { line: atmosphereLine }
    });
  } else {
    events.push({ visibility: 'public', eventType: 'DESTINY_CARD_DRAWN', payload });
  }
  return { card, events, atmosphereLine };
}
