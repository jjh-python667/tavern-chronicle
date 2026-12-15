/**
 * Ironsworn / Cairn / Mausritter (CC-BY 4.0) inspired Solo & GM Oracle Spark Tables.
 * Pure browser-safe module with zero external dependencies.
 */

export type OracleSparkCategory = 'action_theme' | 'npc_quirk' | 'scene_twist' | 'rumor' | 'folk_omen' | 'wonder_loot';

export type OracleOdds = 'almost_certain' | 'likely' | 'fifty_fifty' | 'unlikely' | 'small_chance';

export interface OracleSparkResult {
  category: OracleSparkCategory;
  label: string;
  text: string;
  roll: number;
}

export interface OracleYesNoResult {
  odds: OracleOdds;
  oddsLabel: string;
  roll: number;
  threshold: number;
  answer: '极度肯定（是，且更有利）' | '是' | '否' | '极度否定（否，且节外生枝）';
  extreme: boolean;
}

const ACTIONS = [
  '隐瞒', '追查', '打破', '守护', '交易', '伪造', '唤醒', '封锁', '背叛', '修补',
  '窃取', '引诱', '召唤', '遗忘', '试探', '追踪', '揭露', '转移', '妥协', '逆转'
];

const THEMES = [
  '旧誓言', '秘密通道', '失踪者', '古老遗物', '停摆的钟', '脆弱同盟', '潮水与雾', '虚假身份', '债务与代价', '禁闭之门',
  '微弱光火', '被抹去的记录', '沉睡的守卫', '突发灾厄', '意外援手', '血脉线索', '失窃信物', '失衡的仪式', '暗流谣言', '最后的退路'
];

const NPC_QUIRKS = [
  '每次撒谎前都会下意识摩挲袖口或怀表链',
  '说话格外客气，但从不直视对方超过三秒',
  '随身带着一本字迹极密的小账本，拒绝让人翻看最后一页',
  '总爱把话题引向天气或陈年旧事，似乎在替某人拖延时间',
  '听见特定地名时手上的杯子微微一顿，却强装镇定',
  '对微不足道的小恩惠格外感激，会悄悄塞给你一条私下忠告',
  '习惯把重要物件藏在最显眼的旧铁盒或帽檐夹层里',
  '嘴上说着“别多管闲事”，脚步却一直在往关键方向挪',
  '声称自己失忆或记不清时间，但衣角沾着新鲜的泥灰或机油',
  '极度讨厌噪音，只要压低嗓音就能明显卸下防备',
  '似乎在暗中观察队伍里最安静的那个人',
  '手里握着半张撕裂的旧车票或徽章，正在等能拼上另一半的人'
];

const SCENE_TWISTS = [
  '一盏原本稳定的灯火骤然摇曳熄灭，角落里露出一道反光',
  '门外或头顶传来规律却不属于人类节奏的三下轻叩',
  '某个原本锁死的暗格因为震动松开了一条缝，滑出半页字条',
  '熟悉的气味（潮湿海藻、松脂、焦糖或旧纸灰）突然变浓',
  '原本敌对或冷漠的第三方突然现身，似乎也在找同一件东西',
  '一条看似死路的墙面后传来微弱穿堂风，说明后方另有空间',
  '现场某件物品的时间刻度或摆放角度与刚才记忆中不太一样',
  '远处的钟声、雾号或雷鸣刚好盖住了你们差点暴露的动静',
  '地面或桌面浮现出只有侧光才能看清的刻痕与指引箭头',
  '一名意想不到的熟人或信使留下了一个带暗号的小包裹',
  '原本安全的退路出现异动，逼迫小队在前进与迂回间立刻抉择',
  '某个不起眼的小道具此刻恰好能派上意料之外的大用场'
];

const RUMORS = [
  '有人说每逢大潮或暴雨夜，老建筑的地下总会传出像时钟上弦一样的声响',
  '失踪者在出事前一晚，曾向本地一位沉默的匠人借过一把特制钥匙',
  '传闻这片区域原本有两条路，官方地图只画了危险的那一条',
  '附近常有人看见微光在无人房间里移动，但走近后只剩一缕冷灰',
  '老一辈坚持认为，只要按古老口令或礼节敲门，守卫就不会发起攻击',
  '一份本该在十年前销毁的清单，最近被人重新抄录并拆成了两半',
  '真正贵重的不是失窃物本身，而是它内部夹层藏着的星图或坐标',
  '某位看起来最胆小的目击者，其实亲眼看见了幕后推手的背影',
  '本地酒馆或集市流传着一条暗号：提对名字就能换来一次免费协助',
  '最近总有小物件不翼而飞，痕迹全都指向高处的钟楼或阁楼'
];

const FOLK_OMENS = [
  '屋檐滴水骤然慢了一拍，青石板上的水纹竟逆着巷口往里倒流',
  '无人拨动的黄铜算盘珠“啪”地清脆滑落三颗，恰好拼出失踪日期',
  '雨幕深处传来半句咿呀水磨调戏腔，唱到转折处戛然而止',
  '旧灯笼的油纸内侧映出一道额外人影，掀开帘子却空无一人',
  '供桌香炉里的三炷清香一高两低，青烟笔直指着角落某口旧箱',
  '井水倒影里月亮的缺口与抬头所见完全相反，水面泛起细碎铜锈香',
  '墙根老猫弓背盯着紧闭的雕花木窗，直到远处更鼓敲响才缓缓退开',
  '一张泛黄旧当票被穿堂风卷落脚边，背面的红印日期竟是明晚子时',
  '巷尾摇橹声由远及近，探头望去河面只有一只缓缓旋转的红纸船',
  '青瓷碗沿渗出冰冷细露，指尖轻叩竟发出类似古钟余韵的低鸣'
];

const WONDER_LOOTS = [
  '一枚会指向最近密门或风眼的微型黄铜星帆指北针',
  '半瓶封存着晨露微光的萤火玻璃瓶，摇晃后可照亮整间暗室',
  '刻有古代风车纹样的银质口哨，吹响后能让发条守卫停顿一回合',
  '一本夹着干压银杏叶的旧航行手记，末页画着被划掉的捷径草图',
  '三颗浸过松脂与蜂蜜的暖身润喉糖，分给队友后立刻提振士气',
  '一串系着红绳的民国老铜钱，关键时刻或许能换来江湖人的方便',
  '一块轻如羽毛的浮空蓝晶碎片，在强风或高空坠落时微微发亮托举',
  '一支雕着猫头鹰羽纹的象牙袖珍望远镜，能看清百米外暗处记号',
  '一卷用蜡纸封好的古旧乐谱，哼出副歌能让焦躁的灵体暂时平静',
  '一只装着星砂的黄铜怀表壳，虽已停摆却在接近真相时微微发烫'
];

export const ORACLE_SPARK_CATEGORIES: Array<{ id: OracleSparkCategory; label: string; hint: string }> = [
  { id: 'action_theme', label: '行动×主题', hint: 'Ironsworn 经典双词灵感，激发即兴剧情方向' },
  { id: 'npc_quirk', label: 'NPC 怪癖', hint: '一秒赋予路人或关键人物立体记忆点' },
  { id: 'scene_twist', label: '场景突变', hint: '冷场或转场时立刻抛出一个扣人心弦的小变数' },
  { id: 'rumor', label: '酒馆传闻', hint: '随时塞给玩家的半真半假线索钩子' },
  { id: 'folk_omen', label: '民俗异象', hint: '中式志怪与悬疑氛围专用诡谲兆头' },
  { id: 'wonder_loot', label: '奇观小物', hint: '随手奖励玩家的奇幻道具、信物与探索惊喜' }
];

export const ORACLE_ODDS_OPTIONS: Array<{ id: OracleOdds; label: string; threshold: number }> = [
  { id: 'almost_certain', label: '几乎必然 (90%)', threshold: 90 },
  { id: 'likely', label: '很可能 (75%)', threshold: 75 },
  { id: 'fifty_fifty', label: '五五开 (50%)', threshold: 50 },
  { id: 'unlikely', label: '不太可能 (25%)', threshold: 25 },
  { id: 'small_chance', label: '一线生机 (10%)', threshold: 10 }
];

function randomInt(max: number, randomFn: () => number): number {
  const n = Math.floor(randomFn() * max);
  return Math.max(0, Math.min(max - 1, n));
}

export function rollOracleSpark(category: OracleSparkCategory, randomFn: () => number = Math.random): OracleSparkResult {
  if (category === 'action_theme') {
    const aIdx = randomInt(ACTIONS.length, randomFn);
    const tIdx = randomInt(THEMES.length, randomFn);
    const roll = aIdx * 5 + (tIdx % 5) + 1;
    return {
      category,
      label: '行动 × 主题',
      text: `「${ACTIONS[aIdx]}」+「${THEMES[tIdx]}」`,
      roll
    };
  }
  const table =
    category === 'npc_quirk'
      ? { label: 'NPC 怪癖', items: NPC_QUIRKS }
      : category === 'scene_twist'
        ? { label: '场景突变', items: SCENE_TWISTS }
        : category === 'folk_omen'
          ? { label: '民俗异象', items: FOLK_OMENS }
          : category === 'wonder_loot'
            ? { label: '奇观小物', items: WONDER_LOOTS }
            : { label: '酒馆传闻', items: RUMORS };
  const idx = randomInt(table.items.length, randomFn);
  return {
    category,
    label: table.label,
    text: table.items[idx],
    roll: idx + 1
  };
}

export function rollYesNoOracle(odds: OracleOdds, randomFn: () => number = Math.random): OracleYesNoResult {
  const meta = ORACLE_ODDS_OPTIONS.find((o) => o.id === odds) ?? ORACLE_ODDS_OPTIONS[2];
  const roll = randomInt(100, randomFn) + 1; // 1..100
  const yes = roll <= meta.threshold;
  const isDoubles = roll % 11 === 0 || roll === 1 || roll === 100;
  const answer = yes
    ? isDoubles || roll <= Math.max(5, Math.floor(meta.threshold * 0.2))
      ? '极度肯定（是，且更有利）'
      : '是'
    : isDoubles || roll >= Math.min(96, meta.threshold + Math.floor((100 - meta.threshold) * 0.85))
      ? '极度否定（否，且节外生枝）'
      : '否';
  return {
    odds: meta.id,
    oddsLabel: meta.label,
    roll,
    threshold: meta.threshold,
    answer,
    extreme: answer.startsWith('极度')
  };
}
