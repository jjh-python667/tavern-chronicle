import type { CampaignPlayStyle } from './types.js';

export interface PlayStyleMeta {
  id: CampaignPlayStyle;
  name: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  howItWorks: string;
  consequence: string;
  promptDirective: string;
}

export const PLAY_STYLE_LIST: PlayStyleMeta[] = [
  {
    id: 'story',
    name: '剧情沉浸模式',
    shortLabel: '剧情沉浸',
    badge: '📖',
    tagline: '新手与剧场党首推 · 低致死、电影感拉满',
    howItWorks: '检定失败优先转化为剧情波折而非直接暴毙，开局与过场演出更注重氛围、人物弧光与对话张力。',
    consequence: '几乎不会因为一次坏骰子团灭，适合第一次接触跑团或想和朋友轻松体验完整故事的队伍。',
    promptDirective: '【模式：剧情沉浸】请以电影感镜头语言细腻刻画场景光影、人物神态与情感冲突；检定失败时优先制造戏剧性波折、新线索或进退两难的抉择，避免机械惩罚。'
  },
  {
    id: 'classic',
    name: '经典规则模式',
    shortLabel: '经典规则',
    badge: '⚔️',
    tagline: '原汁原味 CoC 7e / D&D 5e 严谨桌游体验',
    howItWorks: '完全按照标准规则执行难度、重伤、疯狂、死亡豁免、法术位与资源消耗，每一颗骰子都举足轻重。',
    consequence: '战术选择与技能分配直接决定生死成败，最有传统跑团的策略博弈与紧张感。',
    promptDirective: '【模式：经典规则】严格尊重检定结果、伤势、理智与资源消耗，保持悬疑严谨与公平的因果反馈。'
  },
  {
    id: 'roguelike',
    name: '肉鸽高压挑战',
    shortLabel: '肉鸽挑战',
    badge: '🔥',
    tagline: '高风险高回报 · 命运抽卡 + 势头爆发',
    howItWorks: '节奏紧凑且危机四伏；大成功会额外累积团队势头与运气回馈，配合「命运事件抽卡」与「怪物遭遇」每局都独一无二。',
    consequence: '更刺激、反转更多、容易翻车也更容易打出逆天翻盘，适合追求游戏性与重玩价值的玩家。',
    promptDirective: '【模式：肉鸽高压挑战】提高冲突密度与危机压迫感，积极呼应进度时钟、伤势、敌对威胁与命运事件卡的突变，并在玩家大成功或逆转时给予酣畅淋漓的高燃描写！'
  },
  {
    id: 'oneshot',
    name: '15 分钟速团派对',
    shortLabel: '派对速团',
    badge: '⚡',
    tagline: '好友聚会快节奏 · 直奔高潮与搞笑名场面',
    howItWorks: '精简铺垫，每轮旁白控制在干脆利落的节奏内并快速把舞台推向关键线索、对峙或岔路投票。',
    consequence: '一顿饭或课间休息就能完整跑完一个小故事，适合 2–4 位同学快速开黑。',
    promptDirective: '【模式：15分钟派对速团】保持叙述精炼明快（控制在 120–220 字左右），迅速推进场景切换与线索揭露，每轮结尾抛出一两个极具戏剧张力的行动诱饵，尽快把故事推向高潮。'
  }
];

export const PLAY_STYLE_MAP: Record<CampaignPlayStyle, PlayStyleMeta> = {
  story: PLAY_STYLE_LIST[0],
  classic: PLAY_STYLE_LIST[1],
  roguelike: PLAY_STYLE_LIST[2],
  oneshot: PLAY_STYLE_LIST[3]
};

export function getPlayStyleMeta(style?: CampaignPlayStyle | null): PlayStyleMeta {
  if (style && style in PLAY_STYLE_MAP) {
    return PLAY_STYLE_MAP[style];
  }
  return PLAY_STYLE_MAP.classic;
}
