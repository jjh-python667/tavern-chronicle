import type { GameEvent, WorldState } from './types.js';

export interface SessionActorStat {
  actorId: string;
  name: string;
  occupation: string;
  checks: number;
  successes: number;
  criticals: number;
  fumbles: number;
  damageDealt: number;
  healingDone: number;
  sanLost: number;
  luckBurned: number;
}

export interface SessionAward {
  id: string;
  title: string;
  badge: string;
  actorName: string;
  metric: string;
  summary: string;
}

export interface SessionHighlight {
  id: string;
  kind: 'critical' | 'fumble' | 'madness' | 'combat' | 'clue' | 'heroic' | 'narrow' | 'deduction' | 'destiny';
  title: string;
  detail: string;
}

export interface SessionRecap {
  round: number;
  totals: {
    checks: number;
    successes: number;
    criticals: number;
    fumbles: number;
    damageDealt: number;
    healingDone: number;
    sanLost: number;
    cluesFound: number;
    luckBurned: number;
  };
  actors: SessionActorStat[];
  awards: SessionAward[];
  highlights: SessionHighlight[];
}

/**
 * Pure deterministic session recap computed strictly from already-audience-filtered events
 * and projected world state (zero GM secret leakage, Invariant I-4 compliant).
 */
export function buildSessionRecap(events: GameEvent[], state: WorldState): SessionRecap {
  const actorMap = new Map<string, SessionActorStat>();

  const ensureActor = (actorId: string, fallbackName?: string): SessionActorStat => {
    const existing = actorMap.get(actorId);
    if (existing) return existing;
    const inv = state.investigators[actorId];
    const stat: SessionActorStat = {
      actorId,
      name: inv?.name ?? fallbackName ?? actorId,
      occupation: inv?.occupation ?? '冒险者',
      checks: 0,
      successes: 0,
      criticals: 0,
      fumbles: 0,
      damageDealt: 0,
      healingDone: 0,
      sanLost: 0,
      luckBurned: 0
    };
    actorMap.set(actorId, stat);
    return stat;
  };

  for (const inv of Object.values(state.investigators)) {
    if (!inv.isEnemy) {
      ensureActor(inv.id, inv.name);
    }
  }

  const totals = {
    checks: 0,
    successes: 0,
    criticals: 0,
    fumbles: 0,
    damageDealt: 0,
    healingDone: 0,
    sanLost: 0,
    cluesFound: state.discoveredClues.length,
    luckBurned: 0
  };

  const highlights: SessionHighlight[] = [];
  const chosen = new Map<string, number>();
  const omens = new Map<string, number>();
  const rewritten = new Map<string, number>();
  const detective = new Map<string, number>();
  const partner = new Map<string, number>();
  const bump = (map: Map<string, number>, id: string, enemy: boolean, amount = 1) => {
    if (!id || enemy) return;
    map.set(id, (map.get(id) ?? 0) + amount);
  };

  for (const ev of events) {
    if (ev.visibility === 'gm_only') continue;
    const p = ev.payload;
    const actorId = typeof p.actorId === 'string' ? p.actorId : '';
    const actorName = typeof p.actorName === 'string' ? p.actorName : undefined;
    const inv = actorId ? state.investigators[actorId] : undefined;
    const isEnemyActor = Boolean(inv?.isEnemy);

    if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
      totals.checks += 1;
      const ok = Boolean(p.success);
      const tier = String(p.tier ?? '');
      if (ok) totals.successes += 1;
      if (tier === 'critical') totals.criticals += 1;
      if (tier === 'fumble') totals.fumbles += 1;

      if (actorId && !isEnemyActor) {
        const st = ensureActor(actorId, actorName);
        st.checks += 1;
        if (ok) st.successes += 1;
        if (tier === 'critical') st.criticals += 1;
        if (tier === 'fumble') st.fumbles += 1;
      }

      if (tier === 'critical' || tier === 'extreme' || tier === 'hard') bump(chosen, actorId, isEnemyActor);
      if (tier === 'fumble') bump(omens, actorId, isEnemyActor, 2);
      if (Number(p.omenDelta ?? 0) > 0) bump(omens, actorId, isEnemyActor);
      const margin = p.dieType === 'd20'
        ? Number(p.total ?? 0) - Number(p.requiredThreshold ?? 0)
        : Number(p.requiredThreshold ?? 0) - Number(p.roll ?? 0);
      if (ok && tier !== 'critical' && margin >= 0 && margin <= 3) {
        highlights.push({
          id: ev.id + ':narrow',
          kind: 'narrow',
          title: `险胜一线 · ${actorName ?? '调查员'} 的「${String(p.skillName ?? '')}」`,
          detail: `只差 ${margin} 点就翻车，这一下硬是咬住了。`
        });
      }
      if (tier === 'critical') {
        highlights.push({
          id: ev.id,
          kind: 'critical',
          title: `大成功 · ${actorName ?? '调查员'} 的「${String(p.skillName ?? '')}」`,
          detail: p.dieType === 'd20'
            ? `自然 20！总值 ${String(p.total ?? p.roll)} 惊艳过关。`
            : `1d100 掷出 ${String(p.roll)}（≤${String(p.requiredThreshold)}），神级发挥！`
        });
      } else if (tier === 'fumble') {
        highlights.push({
          id: ev.id,
          kind: 'fumble',
          title: `大失败名场面 · ${actorName ?? '调查员'} 的「${String(p.skillName ?? '')}」`,
          detail: p.dieType === 'd20'
            ? `自然 1！当场翻车。`
            : `1d100 掷出 ${String(p.roll)}，引发意外状况。`
        });
      }
    } else if (ev.eventType === 'SAN_CHECK_RESOLVED') {
      const loss = Number(p.sanLoss ?? 0);
      totals.sanLost += loss;
      if (actorId && !isEnemyActor) {
        ensureActor(actorId, actorName).sanLost += loss;
      }
      if (p.temporaryInsanityTriggered || p.indefiniteInsanityTriggered || loss >= 5) {
        highlights.push({
          id: ev.id,
          kind: 'madness',
          title: `理智崩塌 · ${actorName ?? '调查员'} 损失 ${loss} 点 SAN`,
          detail: p.madnessSymptom
            ? `触发疯狂症状：${String(p.madnessSymptom)}`
            : `面对「${String(p.reason ?? '未知恐怖')}」陷入惊恐。`
        });
      }
    } else if (ev.eventType === 'COC_COMBAT_RESOLVED') {
      const dmg = Number(p.damage ?? 0);
      if (p.winner === 'attacker' && dmg > 0) {
        totals.damageDealt += dmg;
        if (actorId && !isEnemyActor) {
          ensureActor(actorId, actorName).damageDealt += dmg;
        }
        if (p.majorWoundTriggered || dmg >= 6) {
          highlights.push({
            id: ev.id,
            kind: 'combat',
            title: `重击命中 · ${actorName ?? '攻击者'} → ${String(p.targetName ?? '目标')}`,
            detail: `使用「${String(p.attackSkill ?? '格斗')}」造成 ${dmg} 点伤害${p.majorWoundTriggered ? '并打出重伤！' : '。'}`
          });
        }
      }
    } else if (ev.eventType === 'DND_ATTACK_RESOLVED') {
      const dmg = Number(p.damage ?? 0);
      if (p.hit && dmg > 0) {
        totals.damageDealt += dmg;
        if (actorId && !isEnemyActor) {
          ensureActor(actorId, actorName).damageDealt += dmg;
        }
        if (p.critical || dmg >= 8) {
          highlights.push({
            id: ev.id,
            kind: 'combat',
            title: `${p.critical ? '暴击斩杀' : '强力命中'} · ${actorName ?? '冒险者'}`,
            detail: `「${String(p.attackName ?? '攻击')}」击中 ${String(p.targetName ?? '目标')}，造成 ${dmg} 点伤害！`
          });
        }
      }
    } else if (ev.eventType === 'HEALING_APPLIED') {
      const amt = Number(p.amount ?? 0);
      totals.healingDone += amt;
      if (actorId && !isEnemyActor) {
        ensureActor(actorId, actorName).healingDone += Math.max(amt, p.stabilizeOnly ? 1 : 0);
      }
      if (p.stabilized || p.stabilizeOnly) {
        highlights.push({
          id: ev.id,
          kind: 'heroic',
          title: `生死救援 · ${actorName ?? '队友'} 稳住了 ${String(p.targetName ?? '伤员')}`,
          detail: p.stabilizeOnly ? '在鬼门关前成功稳定伤势。' : `紧急回复 ${amt} 点生命并稳定伤势！`
        });
      }
    } else if (ev.eventType === 'ITEM_USED') {
      if (p.allyAid === true || p.effect === 'heal_hp' || p.effect === 'restore_san') {
        bump(partner, actorId, isEnemyActor, Number(p.amount ?? 1));
      }
    } else if (ev.eventType === 'DEDUCTION_SOLVED') {
      bump(detective, actorId, isEnemyActor, 2);
      highlights.push({
        id: ev.id,
        kind: 'deduction',
        title: `灵光破案 · ${actorName ?? '调查员'}`,
        detail: String(p.title ?? '')
      });
    } else if (ev.eventType === 'DESTINY_CHOICE_RESOLVED' || ev.eventType === 'DESTINY_INTERVENED') {
      bump(rewritten, actorId, isEnemyActor);
      highlights.push({
        id: ev.id,
        kind: 'destiny',
        title: `命运翻盘 · ${actorName ?? '调查员'}`,
        detail: String(p.title ?? p.choiceLabel ?? '改写了即将落下的结果')
      });
    } else if (ev.eventType === 'LUCK_BURNED') {
      const amt = Number(p.amount ?? 0);
      totals.luckBurned += amt;
      if (actorId && !isEnemyActor) {
        ensureActor(actorId, actorName).luckBurned += amt;
        bump(rewritten, actorId, false);
      }
      highlights.push({
        id: ev.id,
        kind: 'heroic',
        title: `逆天改命 · ${actorName ?? '调查员'} 烧掉 ${amt} 点幸运`,
        detail: `硬生生把「${String(p.skillName ?? '')}」从失败扳回成功！`
      });
    } else if (ev.eventType === 'DEATH_SAVE_RESOLVED' && p.outcome === 'revive') {
      highlights.push({
        id: ev.id,
        kind: 'critical',
        title: `奇迹苏醒 · ${actorName ?? '冒险者'} 死亡豁免自然 20`,
        detail: '绝境中以 1 HP 强行站起继续战斗！'
      });
    } else if (ev.eventType === 'CLUE_REVEALED') {
      bump(detective, actorId, isEnemyActor);
      highlights.push({
        id: ev.id,
        kind: 'clue',
        title: `关键线索解锁 · ${String(p.title ?? '')}`,
        detail: String(p.summary ?? '').slice(0, 90)
      });
    }
  }

  const actors = Array.from(actorMap.values()).sort(
    (a, b) =>
      b.checks + b.damageDealt + b.healingDone - (a.checks + a.damageDealt + a.healingDone)
  );

  const awards: SessionAward[] = [];

  const medal = (
    id: string,
    title: string,
    badge: string,
    scoreOf: (actorId: string) => number,
    metricOf: (best: number, winners: SessionActorStat[]) => string,
    summary: string
  ) => {
    const ranked = actors
      .map((actor) => ({ actor, score: scoreOf(actor.actorId) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.actor.name.localeCompare(b.actor.name, 'zh'));
    if (ranked.length === 0) return;
    const best = ranked[0].score;
    const winners = ranked.filter((row) => row.score === best).map((row) => row.actor);
    awards.push({
      id,
      title,
      badge,
      actorName: winners.map((row) => row.name).join('、'),
      metric: metricOf(best, winners),
      summary
    });
  };

  // Unified, zero-duplicate 7 core tabletop medals derived strictly from visible events
  medal(
    'medal_chosen',
    '天选之子',
    '👑',
    (id) => {
      const a = actors.find((x) => x.actorId === id);
      const hi = chosen.get(id) ?? 0;
      if (hi > 0) return hi * 100 + (a?.successes ?? 0);
      return a && a.successes > 0 ? a.successes : 0;
    },
    (_best, winners) => {
      const w = winners[0];
      const hi = chosen.get(w.actorId) ?? 0;
      const rate = Math.round((w.successes / Math.max(1, w.checks)) * 100);
      return hi > 0 ? `${hi} 次大成功/高难成功 · 胜率 ${rate}%` : `${w.successes}/${w.checks} 检定成功`;
    },
    '关键时刻手气拉满，是全队最可靠的定海神针。'
  );
  medal(
    'medal_omen',
    '厄运磁铁',
    '💀',
    (id) => {
      const o = omens.get(id) ?? 0;
      if (o > 0) return o * 10;
      const a = actors.find((x) => x.actorId === id);
      const misses = a ? a.checks - a.successes : 0;
      return misses >= 2 ? misses : 0;
    },
    (_best, winners) => {
      const w = winners[0];
      const o = omens.get(w.actorId) ?? 0;
      return o > 0 ? `${o} 次大失败/触发预兆` : `连续失手 ${w.checks - w.successes} 次`;
    },
    '灾星围着转却制造了全场最多的节目效果与心跳瞬间。'
  );
  medal(
    'medal_rewrite',
    '逆天改命',
    '🔥',
    (id) => rewritten.get(id) ?? 0,
    (best, winners) => {
      const burned = winners.reduce((sum, w) => sum + w.luckBurned, 0);
      return burned > 0 ? `${best} 次翻盘 · 共燃 ${burned} 幸运` : `${best} 次改写命运`;
    },
    '宁可透支命运，也要在关键一掷强行扳回局面。'
  );
  medal(
    'medal_detective',
    '名侦探',
    '🔍',
    (id) => detective.get(id) ?? 0,
    (best) => `解锁/破译 ${best} 项关键情报`,
    '把散落的记录与碎片拼成了真正能走下去的真相。'
  );
  medal(
    'medal_vanguard',
    '战场先锋',
    '⚔️',
    (id) => actors.find((x) => x.actorId === id)?.damageDealt ?? 0,
    (best) => `累计输出 ${best} 点伤害`,
    '正面接敌毫不退缩，撑起了全队的武力防线。'
  );
  medal(
    'medal_partner',
    '最佳搭档',
    '🩺',
    (id) => (partner.get(id) ?? 0) + (actors.find((x) => x.actorId === id)?.healingDone ?? 0),
    (best) => `援护与治疗贡献 ${best} 点`,
    '总在最危险的时候把队友从坑里拉出来。'
  );
  medal(
    'medal_abyss',
    '直面深渊',
    '👁️',
    (id) => actors.find((x) => x.actorId === id)?.sanLost ?? 0,
    (best) => `累计承受 ${best} 点理智冲击`,
    '凝视不可名状的真相最久，却依然坚持留在桌上。'
  );

  const weight: Record<SessionHighlight['kind'], number> = {
    critical: 5, fumble: 5, narrow: 4, destiny: 4, deduction: 4, heroic: 3, madness: 3, combat: 2, clue: 1
  };
  const spotlight = [...highlights]
    .sort((a, b) => weight[b.kind] - weight[a.kind] || a.id.localeCompare(b.id))
    .slice(0, 5);

  return {
    round: state.round,
    totals,
    actors,
    awards,
    highlights: spotlight
  };
}
