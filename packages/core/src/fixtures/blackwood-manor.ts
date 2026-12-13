import type { CharacterCard, InvestigatorState, LoreEntry } from '../types.js';

export const DEMO_COC_INVESTIGATOR: InvestigatorState = {
  id: 'inv_linmo',
  name: '林默',
  occupation: '私家侦探',
  hp: 11,
  maxHp: 11,
  san: 60,
  maxSan: 60,
  mp: 12,
  maxMp: 12,
  luck: 55,
  skills: {
    侦查: 60,
    聆听: 55,
    图书馆使用: 65,
    心理学: 50,
    潜行: 45,
    撬锁: 40,
    话术: 55,
    格斗: 45,
    闪避: 40,
    神秘学: 35
  },
  inventory: ['黄铜手电筒', '左轮手枪(.38)', '调查笔记本'],
  conditions: []
};

export const DEMO_COC_CHARACTER: CharacterCard = {
  id: 'char_blackwood_kp',
  name: '守密人 · 布莱克伍德庄园',
  avatarDataUrl: null,
  description: '一座坐落于雾霭悬崖边的十九世纪维多利亚式宅邸，最近发生多起住客离奇失踪案。',
  personality: '冷峻、克制、注重细节与悬疑张力，遵守 CoC 7e 调查逻辑。',
  scenario: '1924年深秋暴雨夜，你受布莱克伍德家族律师所托，独自踏入老宅调查遗嘱失踪案。',
  firstMes:
    '暴雨敲打着布莱克伍德庄园高耸的彩绘玻璃窗。老管家艾德华提着煤油灯在门厅欠身，目光却不经意扫过你淋湿的风衣下摆。“先生，书房自老爷失踪后便一直锁着……但刚才楼上似乎传来了翻动纸张的声响。”',
  mesExample: '',
  narrativeGuidance: '使用第二人称“你”描写调查员的感官与氛围，注重克苏鲁式的未知压迫感。',
  rawExtensions: {},
  specVersion: 'custom'
};

export const DEMO_COC_LORE: Array<Omit<LoreEntry, 'id' | 'campaignId'>> = [
  {
    title: '老宅门厅与管家艾德华',
    keys: ['管家', '艾德华', '门厅', '书房'],
    content: '管家艾德华在庄园服务三十年，举止无可挑剔，右袖口常带有微弱的福尔马林气味。二楼尽头便是老布莱克伍德的红木书房。',
    visibility: 'public',
    unlockClueId: null,
    priority: 120,
    enabled: true,
    constant: false
  },
  {
    title: '【GM秘密】书桌暗格里的邪教密信',
    keys: ['书桌', '书房', '暗格', '密信', '地毯'],
    content: 'SECRET_CULT_LETTER: 红木书桌左下角暗格藏着写给“星辰之智慧会”的献祭名单，签名者正是管家艾德华的亲弟弟。只有当调查员明确侦查书桌并触发 clue_cult_letter 后才允许向其描写。',
    visibility: 'gm_secret',
    unlockClueId: 'clue_cult_letter',
    priority: 150,
    enabled: true,
    constant: false
  },
  {
    title: '【GM秘密】地下室食尸鬼巢穴',
    keys: ['地下室', '酒窖', '异响', '食尸鬼'],
    content: 'SECRET_GHOUL_LAIR: 庄园酒窖深处连通百年掘墓隧道，一头饥饿的食尸鬼正在啃食旧棺木。未触发 clue_ghoul_lair 前禁止旁白暴露怪物存在。',
    visibility: 'gm_secret',
    unlockClueId: 'clue_ghoul_lair',
    priority: 140,
    enabled: true,
    constant: false
  }
];
