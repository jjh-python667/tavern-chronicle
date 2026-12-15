import { buildDestinyDraw } from './destiny-deck.js';
import { ATTITUDE_LABELS_CN } from './gameplay-depth.js';
import type { DiceSource } from './dice.js';
import type { RulesetPack } from './rulesets/interface.js';
import type { Command, EventDraft, GameEvent, NpcAttitude, WorldState } from './types.js';

export type RollBand = 'critical' | 'strong' | 'narrow_win' | 'success' | 'narrow_loss' | 'failure' | 'fumble';
export type RollSituation = 'investigate' | 'sneak' | 'social' | 'combat' | 'san' | 'general';

export interface RollConsequence {
  id: string;
  label: string;
}

export interface RecoveryOffer {
  id: 'burn_luck' | 'spend_momentum' | 'push' | 'change_angle' | 'ask_ally';
  label: string;
  enabled: boolean;
  highlight?: boolean;
  shortfall?: number;
}

const STEMS: Record<RollSituation, string[]> = {
  investigate: ['灯压得很低。', '你顺着灰走。', '呼吸放轻了。', '指节抵着木纹。', '视线停在不该停的地方。', '灰尘还没落定。'],
  sneak: ['脚掌贴着地面。', '肩线压进阴影。', '衣料几乎没出声。', '你停在门轴前面。', '下一步还悬着。', '黑暗贴着后颈。'],
  social: ['话音还停在桌上。', '对方的眼神动了一下。', '你把一句重话咽回去。', '沉默比回答更响。', '笑容只维持了半秒。', '名字被你说得太准。'],
  combat: ['兵器的余震还在手里。', '距离只剩一臂。', '呼吸撞在牙关上。', '脚下的灰被踩实了。', '下一击的空档露出来。', '血比声音先到。'],
  san: ['太阳穴一跳一跳。', '耳鸣盖过了人声。', '灯光的边缘在弯。', '你咬住舌尖。', '名字忽然变得很远。', '冷汗先于判断。'],
  general: ['这一下很实。', '场面顿了一顿。', '谁都听见了。', '节奏被你带偏。', '桌边的人同时看过来。', '结果比预料更近。']
};

const BODIES: Record<'coc' | 'dnd', Record<RollBand, string[]>> = {
  coc: {
    critical: [
      '大成功。线索自己拼上了，连对方想藏的顺序都露了出来。',
      '大成功。你早了他们一步，房间里的谎言站不住。',
      '大成功。那一点违和变成一条能走的路。',
      '大成功。名字、时间和缺口同时对上。',
      '大成功。你看见的比灯照到的更多。',
      '大成功。这一下干净得让人发冷。'
    ],
    strong: [
      '极难的那一档也被你压住了，痕迹清楚，不必再猜。',
      '困难成功。你抓住的是别人会放过的那一寸。',
      '漂亮。细节自己排成了队。',
      '这一手很稳，可疑的地方不再含糊。',
      '你看得够深，深到能决定下一步。',
      '困难的部分过去了，剩下的是怎么用它。'
    ],
    narrow_win: [
      '险。只擦着线过去，手心全是汗。',
      '险胜。再多一寸就会露馅。',
      '勉强压住了，心跳还停在嗓子眼。',
      '赢得很窄，窄到你不敢立刻庆祝。',
      '就差那么一点没翻车，你自己也知道。',
      '险。成了，可余量几乎是零。'
    ],
    success: [
      '你找到能用的东西，场面重新能往前走。',
      '成功。线索落进手里，不再只是感觉。',
      '这一下稳住了，同伴能接上你的判断。',
      '你看见了该看见的，足够决定下一步。',
      '成了。不是惊艳，但桌子不再空转。',
      '你把局面从含糊里拽出来一点。'
    ],
    narrow_loss: [
      '只差一点点。线就在手指外面。',
      '只差这一下。失败贴着成功的边。',
      '心跳漏了一拍，结果仍是没够着。',
      '擦过去了。再准一点就能翻过来。',
      '只差。你知道差在哪里。',
      '差一点就成，桌边的人同时吸了口气。'
    ],
    failure: [
      '没能成。空档被你用掉了，场面往更紧的地方走。',
      '失败。你没抓住，对方却因此多了半步。',
      '这一下落空，得换个角度，不能原样再来。',
      '没能突破。代价已经在桌上，下一步得有人接。',
      '你退了半步。这里暂时不吃这一套。',
      '失败得明白：硬撞没有用。'
    ],
    fumble: [
      '大失败。动静大得整个过道都知道你们在。',
      '丑。东西碎了，或者你自己先露了位置。',
      '大失败。本该悄悄过去的事变成了警报。',
      '手滑得不能看，局面当场变脸。',
      '大失败。同伴得马上决定是拉你还是封门。',
      '这一下丑到能引来本来不该醒的东西。'
    ]
  },
  dnd: {
    critical: [
      '大成功。招式、站位和喊声同时到位。',
      '暴击般的干净。全队都看见缺口在哪。',
      '大成功。这一下像歌谣里写的那种，刚刚好。',
      '漂亮到能当下一轮的先手。',
      '大成功。冒险的节奏被你拽了回来。',
      '全中。连灰都扬得是时候。'
    ],
    strong: [
      '极难的那一档你也站住了，动作漂亮。',
      '困难成功。余量还够再做一件事。',
      '这一手很漂亮，队友能直接接上。',
      '稳稳压过难度，不是侥幸。',
      '你打出了职业该有的那一下。',
      '困难过去了，场面重新向着你们倾斜。'
    ],
    narrow_win: [
      '险胜。盾沿或指尖只多出那么一点。',
      '险。成了，可下一击如果再偏就不够。',
      '勉强越过难度，呼吸还没匀。',
      '赢在毫厘。值得握一下同伴的肩。',
      '险胜。歌谣不会写这一下，可它算数。',
      '只高出一线。你知道自己有多悬。'
    ],
    success: [
      '成功。路还在，人还站着。',
      '你做到了该做的，队伍可以继续。',
      '这一下稳住阵脚，没有多余的漂亮。',
      '成了。下一步可以选，而不是被追着跑。',
      '你把这一轮的主动权留在自己这边。',
      '成功。火还没灭，门也还没关死。'
    ],
    narrow_loss: [
      '只差一点点，武器擦着目标过去。',
      '只差。难度就在你够得到的地方。',
      '险些成功。心跳先于判定落地。',
      '差一点就翻过去，阵型还没收住。',
      '只差这一线。还可以换打法。',
      '擦过。失败，但你看见了该打哪里。'
    ],
    failure: [
      '没能成。这一下落空，得换角度或让同伴补位。',
      '失败。硬撞的窗口关上了。',
      '你没压过难度，队伍得重新站位。',
      '落空。不是末日，但不能原样再试。',
      '这一轮让出去了。下一轮得有人接。',
      '失败得清楚：换技能、换位置，或请人帮。'
    ],
    fumble: [
      '大失败。脚滑、武器脱手，或者喊声暴露了整队。',
      '丑。这一下会变成对方的先手。',
      '大失败。阵型裂开一条缝。',
      '场面响得过分，伏击的好处没了。',
      '大失败。有人得马上拉你，或者顶上你的位置。',
      '这一下落得很难看，可人还没倒，还能救。'
    ]
  }
};

export function situationOf(skill: string, reason: string, eventType: string): RollSituation {
  const blob = `${skill} ${reason} ${eventType}`;
  if (eventType === 'SAN_CHECK_RESOLVED' || /理智|疯狂|SAN|san/.test(blob)) return 'san';
  if (/COMBAT|ATTACK|攻击|格斗|斗殴|射击|武器|闪避|拳|近战/.test(blob)) return 'combat';
  if (/潜|偷|隐匿|sneak|潜行/.test(blob)) return 'sneak';
  if (/话|说服|游说|交涉|心理|取悦|恐吓|社交|欺瞒|表演/.test(blob)) return 'social';
  if (/侦|调|聆|图书馆|察觉|调查|搜索|奥秘|宗教|医药/.test(blob)) return 'investigate';
  return 'general';
}

function hashStr(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function classifyRollBand(input: {
  tier?: string;
  success?: boolean;
  roll?: number;
  total?: number;
  threshold?: number;
  critical?: boolean;
  fumble?: boolean;
  dieType?: string;
}): { band: RollBand; margin: number; label: string } {
  const tier = input.tier ?? '';
  const roll = Number(input.roll ?? input.total ?? 0);
  const total = Number(input.total ?? roll);
  const threshold = Number(input.threshold ?? 0);
  const success = Boolean(input.success);
  const d20 = input.dieType === 'd20';
  const margin = d20 ? total - threshold : threshold - roll;
  if (input.critical || tier === 'critical') return { band: 'critical', margin, label: '大成功' };
  if (input.fumble || tier === 'fumble') return { band: 'fumble', margin, label: '丑大失败' };
  if (tier === 'extreme' || tier === 'hard') return { band: 'strong', margin, label: tier === 'extreme' ? '极难成功' : '困难成功' };
  if (success && margin <= 5 && margin >= 0) return { band: 'narrow_win', margin, label: `险胜，仅胜过 ${margin}` };
  if (success) return { band: 'success', margin, label: '稳住了' };
  const short = d20 ? threshold - total : roll - threshold;
  if (short <= 5 && short >= 0) return { band: 'narrow_loss', margin: d20 ? total - threshold : threshold - roll, label: `只差 ${short}` };
  return { band: 'failure', margin: d20 ? total - threshold : threshold - roll, label: '普通的失败' };
}

export function bandDrama(band: RollBand, margin: number): string {
  if (band === 'critical') return '大成功，场面被撕开';
  if (band === 'strong') return '漂亮的成功';
  if (band === 'narrow_win') return `险胜，仅胜过 ${Math.max(0, margin)}`;
  if (band === 'success') return '稳住了';
  if (band === 'narrow_loss') return `只差 ${Math.max(1, Math.abs(margin))}`;
  if (band === 'fumble') return '丑大失败';
  return '普通的失败';
}

export function pickFlavorLine(options: {
  rulesetPackId: string;
  band: RollBand;
  situation: RollSituation;
  recentIds: string[];
  seed: string;
}): { id: string; text: string } {
  const side = options.rulesetPackId === 'dnd5e-subset' ? 'dnd' : 'coc';
  const bodies = BODIES[side][options.band];
  const stems = STEMS[options.situation];
  const pool = bodies.map((body, i) => ({
    id: `${side}:${options.band}:${options.situation}:${i}`,
    text: `${stems[i % stems.length]}${body}`
  }));
  const recent = new Set(options.recentIds);
  const open = pool.filter((line) => !recent.has(line.id));
  const use = open.length > 0 ? open : pool;
  return use[hashStr(`${options.seed}|${options.recentIds.join(',')}`) % use.length];
}

function isDangerClock(payload: Record<string, unknown>): boolean {
  const blob = `${payload.clockId ?? ''} ${payload.title ?? ''} ${payload.reason ?? ''}`;
  return /危险|危机|倒计时|警|巡|潮|火|崩|追杀|警戒|doom|danger|patrol/i.test(blob);
}

function omenDelta(
  draft: EventDraft,
  state: WorldState,
  consecutiveFailures: number
): { delta: number; nextFailures: number } {
  const p = draft.payload;
  let delta = 0;
  let nextFailures = consecutiveFailures;
  if (draft.eventType === 'SKILL_CHECK_RESOLVED' || draft.eventType === 'COC_COMBAT_RESOLVED' || draft.eventType === 'DND_ATTACK_RESOLVED') {
    const tier = String(p.tier ?? p.attackTier ?? '');
    const fumble = tier === 'fumble' || p.fumble === true;
    const success = p.success === true || p.hit === true || p.winner === 'attacker';
    if (fumble) delta += 2;
    if (p.pushed === true && !success && draft.eventType === 'SKILL_CHECK_RESOLVED') delta += 2;
    if (success) {
      nextFailures = 0;
    } else if (delta > 0) {
      nextFailures = 0;
    } else {
      nextFailures += 1;
      if (nextFailures >= 2) {
        delta += 1;
        nextFailures = 0;
      }
    }
  }
  if (draft.eventType === 'SAN_CHECK_RESOLVED') {
    if (p.success === false || Number(p.sanLoss ?? 0) > 0) delta += 1;
  }
  if (draft.eventType === 'SAVING_THROW_RESOLVED') {
    if (p.success === false) delta += 1;
  }
  if (draft.eventType === 'SCENE_CHANGED') {
    const nextLoc = String(p.location ?? '');
    if (nextLoc && nextLoc !== state.scene.location) delta += 1;
  }
  if (draft.eventType === 'CLOCK_ADVANCED' && Number(p.delta ?? 0) > 0 && isDangerClock(p)) delta += 1;
  return { delta, nextFailures };
}

function bumpBond(bond: number, momentum: number, delta: number): { bond: number; momentum: number; prompt?: string; resonance: number } {
  const next = bond + delta;
  if (next >= 3) {
    return {
      bond: 0,
      momentum: Math.min(3, momentum + 1),
      resonance: 1,
      prompt: '桌边的人同时松了口气。羁绊共鸣，团队势头 +1。'
    };
  }
  return { bond: Math.max(0, next), momentum, resonance: 0 };
}

function recoveryFor(state: WorldState, payload: Record<string, unknown>, band: RollBand): RecoveryOffer[] {
  if (band !== 'failure' && band !== 'narrow_loss' && band !== 'fumble') return [];
  const actorId = String(payload.actorId ?? '');
  const actor = state.investigators[actorId];
  const coc = state.rulesetPackId !== 'dnd5e-subset';
  const roll = Number(payload.roll ?? 0);
  const threshold = Number(payload.requiredThreshold ?? 0);
  const total = Number(payload.total ?? roll);
  const shortfall = coc ? roll - threshold : threshold - total;
  const offers: RecoveryOffer[] = [];
  if (coc && band !== 'fumble' && actor && shortfall > 0 && actor.luck >= shortfall) {
    const narrow = band === 'narrow_loss' && shortfall <= 5;
    offers.push({
      id: 'burn_luck',
      label: narrow ? `差 ${shortfall} 点，消耗幸运翻盘` : `消耗 ${shortfall} 点幸运改判`,
      enabled: true,
      highlight: narrow,
      shortfall
    });
  }
  if ((state.momentum ?? 0) >= 1) {
    offers.push({
      id: 'spend_momentum',
      label: '消耗 1 点团队势头，下一次获得奖励骰或优势',
      enabled: true
    });
  }
  if (coc && band !== 'fumble' && payload.pushed !== true) {
    offers.push({ id: 'push', label: '孤注一掷，再搏一次', enabled: true });
  }
  offers.push({ id: 'change_angle', label: '换个角度：改技能、绕路或先找掩体', enabled: true });
  offers.push({ id: 'ask_ally', label: '请同伴协助、急救，或让他们用势头替你挡一次', enabled: true });
  return offers;
}

function consequencesFor(payload: Record<string, unknown>, extras: RollConsequence[]): RollConsequence[] {
  const list = [...extras];
  if (payload.consumedBonusDie === true) list.push({ id: 'gear_bonus', label: '✨ 道具奖励骰助力' });
  if (payload.npcFavored === true) list.push({ id: 'npc_favored', label: '🎭 投其所好' });
  if (payload.darknessPenalty === true) list.push({ id: 'darkness', label: '🌑 昏暗受阻（可用照明道具驱散）' });
  const before = payload.npcAttitudeBefore as NpcAttitude | undefined;
  const after = payload.npcAttitudeAfter as NpcAttitude | undefined;
  if (before && after && before !== after) {
    const name = String(payload.npcName ?? 'NPC');
    list.push({ id: 'npc_shift', label: `💬 ${name}态度 → ${ATTITUDE_LABELS_CN[after] ?? after}` });
  }
  if (payload.npcSecretUnlocked === true) {
    list.push({ id: 'npc_secret', label: '🔓 撬开 NPC 隐秘情报！' });
  }
  const san = Number(payload.sanLoss ?? 0);
  if (san > 0) list.push({ id: 'san', label: `理智 -${san}` });
  const dmg = Number(payload.damage ?? 0);
  if (dmg > 0) list.push({ id: 'damage', label: `${dmg} 点伤害` });
  return list;
}

function dramaSentence(band: RollBand, margin: number, luckTurned: boolean): string {
  if (luckTurned) return '刚消耗幸运，把失败翻了过来';
  return bandDrama(band, margin);
}

export function finalizeRollFeel(state: WorldState, command: Command, drafts: EventDraft[], rng: DiceSource): EventDraft[] {
  let omen = state.omenTension ?? 0;
  let consecutiveFailures = state.consecutiveFailures ?? 0;
  let bond = state.partyBond ?? 0;
  let momentum = state.momentum ?? 0;
  let recent = [...(state.recentDestinyIds ?? [])];
  let recentLines = [...(state.recentFlavorLineIds ?? [])];
  const clue = drafts.find((d) => d.eventType === 'CLUE_REVEALED');
  const out: EventDraft[] = [];

  const stampBond = (payload: Record<string, unknown>, delta: number) => {
    if (!delta) return;
    const bumped = bumpBond(bond, momentum, delta);
    bond = bumped.bond;
    if (bumped.resonance) momentum = bumped.momentum;
    payload.bondDelta = delta;
    payload.bondAfter = bond;
    if (bumped.resonance) {
      payload.resonanceMomentum = bumped.resonance;
      payload.resonancePrompt = bumped.prompt;
    }
  };

  for (const draft of drafts) {
    const payload: Record<string, unknown> = { ...draft.payload };
    const next: EventDraft = { ...draft, payload };
    if (next.eventType === 'SKILL_CHECK_RESOLVED' || next.eventType === 'SAN_CHECK_RESOLVED' || next.eventType === 'SAVING_THROW_RESOLVED' || next.eventType === 'COC_COMBAT_RESOLVED' || next.eventType === 'DND_ATTACK_RESOLVED' || next.eventType === 'DEATH_SAVE_RESOLVED') {
      const d20 = payload.dieType === 'd20' || next.eventType === 'SAVING_THROW_RESOLVED' || next.eventType === 'DND_ATTACK_RESOLVED' || next.eventType === 'DEATH_SAVE_RESOLVED';
      const tier = String(payload.tier ?? payload.attackTier ?? payload.outcome ?? '');
      const success = payload.success === true || payload.hit === true || payload.winner === 'attacker' || (next.eventType === 'DEATH_SAVE_RESOLVED' && payload.outcome === 'success');
      const classified = classifyRollBand({
        tier,
        success,
        roll: Number(payload.roll ?? 0),
        total: Number(payload.total ?? payload.roll ?? 0),
        threshold: Number(payload.requiredThreshold ?? payload.currentSan ?? payload.targetAc ?? payload.dc ?? 0),
        critical: payload.critical === true || tier === 'critical',
        fumble: payload.fumble === true || tier === 'fumble',
        dieType: d20 ? 'd20' : 'd100'
      });
      const situation = situationOf(String(payload.skillName ?? payload.attackSkill ?? payload.ability ?? ''), String(payload.reason ?? ''), next.eventType);
      const line = pickFlavorLine({
        rulesetPackId: state.rulesetPackId,
        band: classified.band,
        situation,
        recentIds: recentLines,
        seed: `${payload.actorId ?? ''}:${payload.skillName ?? payload.attackName ?? ''}:${payload.roll ?? ''}:${classified.band}`
      });
      recentLines = [...recentLines, line.id].slice(-5);
      payload.band = classified.band;
      payload.margin = classified.margin;
      payload.bandLabel = classified.label;
      payload.flavorLine = line.text;
      payload.flavorLineId = line.id;
      payload.lastRollDrama = dramaSentence(classified.band, classified.margin, false);
      const chips: RollConsequence[] = [];
      if (classified.band === 'critical') {
        chips.push({ id: 'momentum', label: '团队势头 +1' });
        momentum = Math.min(3, momentum + 1);
      } else if (classified.band === 'fumble' && momentum > 0 && next.eventType === 'SKILL_CHECK_RESOLVED') {
        chips.push({ id: 'momentum', label: '团队势头 -1' });
        momentum = Math.max(0, momentum - 1);
      }
      if (clue && success) chips.push({ id: 'clue', label: `线索解锁：${String(clue.payload.title ?? '')}` });
      payload.consequences = consequencesFor(payload, chips);
      payload.recoveryOffers = recoveryFor({ ...state, momentum }, payload, classified.band);
      if (Array.isArray(payload.tensDice) && payload.chosenTens == null && payload.unitsDie != null) {
        const units = Number(payload.unitsDie);
        const face = Number(payload.roll);
        const tens = payload.tensDice as number[];
        payload.chosenTens = tens.find((t) => (t === 0 && units === 0 ? 100 : t * 10 + units) === face) ?? tens[0];
      }
    }
    if (next.eventType === 'LUCK_BURNED') {
      payload.lastRollDrama = '刚消耗幸运，把失败翻了过来';
    }
    if (next.eventType === 'ITEM_USED' && payload.allyAid === true) {
      stampBond(payload, 1);
    }
    if (next.eventType === 'DEDUCTION_SOLVED') {
      stampBond(payload, Number(payload.bondReward ?? 1));
    }
    if (next.eventType === 'HEALING_APPLIED' || next.eventType === 'MOMENTUM_SPENT') {
      stampBond(payload, 1);
      if (next.eventType === 'MOMENTUM_SPENT') momentum = Math.max(0, momentum - 1);
    }
    if (next.eventType === 'DESTINY_CARD_DRAWN' && payload.deferred !== true && payload.applyNow !== false) {
      stampBond(payload, 1);
      const gain = Number(payload.momentumDelta ?? 0);
      if (gain) momentum = Math.max(0, Math.min(3, momentum + gain));
    }
    if (next.eventType === 'DESTINY_CHOICE_RESOLVED') {
      stampBond(payload, Number(payload.bondDelta ?? 1));
    }
    if (next.eventType === 'DESTINY_REVEALED' && payload.applyNow === true) {
      stampBond(payload, 1);
    }
    const omenStep = omenDelta(next, state, consecutiveFailures);
    const delta = omenStep.delta;
    if (omenStep.nextFailures !== consecutiveFailures) {
      consecutiveFailures = omenStep.nextFailures;
      payload.consecutiveFailuresAfter = consecutiveFailures;
    }
    let auto = false;
    if (delta > 0) {
      if (Array.isArray(payload.consequences)) {
        (payload.consequences as RollConsequence[]).push({ id: 'omen', label: `🔥 预兆张力 +${delta}` });
      }
      const summed = omen + delta;
      if (summed >= 6) {
        payload.omenDelta = delta;
        payload.omenTensionAfter = 0;
        payload.consecutiveFailuresAfter = 0;
        omen = 0;
        consecutiveFailures = 0;
        auto = true;
      } else {
        omen = summed;
        payload.omenDelta = delta;
        payload.omenTensionAfter = omen;
      }
    }
    if (payload.flavorLineId) payload.recentFlavorLineIds = recentLines;
    out.push(next);
    if (auto) {
      const drawn = buildDestinyDraw({ ...state, omenTension: 0, recentDestinyIds: recent, momentum, partyBond: bond }, rng, {
        actorId: typeof payload.actorId === 'string' ? payload.actorId : null
      });
      for (const ev of drawn.events) {
        const ep = { ...ev.payload };
        if (ev.eventType === 'DESTINY_CARD_DRAWN' && ep.deferred !== true && ep.applyNow !== false) stampBond(ep, 1);
        if (typeof ep.rememberCardId === 'string') recent = [...recent, String(ep.rememberCardId)].slice(-8);
        ep.omenTensionAfter = 0;
        out.push({ ...ev, payload: ep });
      }
    }
    if (typeof payload.rememberCardId === 'string') recent = [...recent, String(payload.rememberCardId)].slice(-8);
  }

  if (command.actionType === 'TAKE_REST' && command.payload.drawInterlude === true) {
    const drawn = buildDestinyDraw({ ...state, recentDestinyIds: recent, omenTension: omen, momentum, partyBond: bond }, rng, {
      kind: 'interlude',
      actorId: typeof command.payload.actorId === 'string' ? command.payload.actorId : null
    });
    for (const ev of drawn.events) {
      const ep = { ...ev.payload };
      if (ev.eventType === 'DESTINY_CARD_DRAWN' && ep.applyNow !== false && ep.deferred !== true) stampBond(ep, 1);
      out.push({ ...ev, payload: ep });
    }
  }
  return out;
}

export function applyTableFeel(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
  const p = event.payload;
  const next = state;
  if (typeof p.omenTensionAfter === 'number' && Number.isFinite(Number(p.omenTensionAfter))) {
    next.omenTension = Math.max(0, Math.min(6, Math.floor(Number(p.omenTensionAfter))));
  }
  if (typeof p.consecutiveFailuresAfter === 'number' && Number.isFinite(Number(p.consecutiveFailuresAfter))) {
    next.consecutiveFailures = Math.max(0, Math.floor(Number(p.consecutiveFailuresAfter)));
  }
  if (typeof p.bondAfter === 'number' && Number.isFinite(Number(p.bondAfter))) {
    next.partyBond = Math.max(0, Math.min(3, Math.floor(Number(p.bondAfter))));
  }
  if (typeof p.resonanceMomentum === 'number' && Number(p.resonanceMomentum) > 0) {
    next.momentum = Math.max(0, Math.min(3, (next.momentum ?? 0) + Math.floor(Number(p.resonanceMomentum))));
  }
  if (typeof p.flavorLineId === 'string' && p.flavorLineId) {
    const list = [...(next.recentFlavorLineIds ?? [])];
    if (list[list.length - 1] !== p.flavorLineId) list.push(p.flavorLineId);
    next.recentFlavorLineIds = list.slice(-5);
  }
  if (typeof p.lastRollDrama === 'string' && p.lastRollDrama) next.lastRollDrama = p.lastRollDrama;
  if (typeof p.rememberCardId === 'string' && p.rememberCardId) {
    const ids = [...(next.recentDestinyIds ?? [])];
    if (ids[ids.length - 1] !== p.rememberCardId) ids.push(p.rememberCardId);
    next.recentDestinyIds = ids.slice(-8);
  }
  if (p.clearOpenDestiny === true) next.openDestiny = null;
  if (p.openDestiny && typeof p.openDestiny === 'object') {
    next.openDestiny = structuredClone(p.openDestiny) as WorldState['openDestiny'];
  }
  return next;
}

export function installRollFeel(pack: RulesetPack): void {
  const rawAdjudicate = pack.adjudicate.bind(pack);
  const rawReduce = pack.reduce.bind(pack);
  pack.adjudicate = (state, command, rng) => finalizeRollFeel(state, command, rawAdjudicate(state, command, rng), rng);
  pack.reduce = (state, event) => applyTableFeel(rawReduce(state, event), event);
}
