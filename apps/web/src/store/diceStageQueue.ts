import type { DiceStageRoll, GameEvent } from '../types/api';

function extractDiceStageRoll(events: GameEvent[]): DiceStageRoll | null {
  for (const ev of events) {
    const p = ev.payload;
    if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
      const isD20 = p.dieType === 'd20';
      const tier = String(p.tier ?? '');
      const ok = Boolean(p.success);
      const outcome: DiceStageRoll['outcome'] =
        tier === 'critical' ? 'critical' : tier === 'fumble' ? 'fumble' : ok ? 'success' : 'failure';
      const badgeMap: Record<string, string> = {
        critical: isD20 ? '大成功 Nat 20!' : '大成功！',
        extreme: '极难成功',
        hard: '困难成功',
        regular: '检定成功',
        failure: '检定失败',
        fumble: isD20 ? '大失败 Nat 1!' : '大失败！'
      };
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '调查员'),
        title: `${String(p.skillName ?? '')}检定`,
        dieLabel: isD20 ? '1d20' : '1d100',
        value: Number(p.roll ?? 0),
        maxFace: isD20 ? 20 : 100,
        formula: isD20
          ? `1d20(${String(p.roll)}) ${Number(p.modifier ?? 0) >= 0 ? '+' : ''}${String(p.modifier ?? 0)} = ${String(p.total ?? p.roll)} vs DC ${String(p.requiredThreshold)}`
          : `1d100 = ${String(p.roll)} / ≤${String(p.requiredThreshold)}`,
        outcome,
        badgeText: badgeMap[tier] ?? (ok ? '成功' : '失败'),
        subtitle: typeof p.reason === 'string' && p.reason.trim() ? p.reason.slice(0, 48) : undefined
      };
    }
    if (ev.eventType === 'SAN_CHECK_RESOLVED') {
      const shock = Boolean(p.temporaryInsanityTriggered) || Boolean(p.indefiniteInsanityTriggered) || Number(p.sanLoss ?? 0) >= 5;
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '调查员'),
        title: '理智检定 (SAN)',
        dieLabel: '1d100',
        value: Number(p.roll ?? 0),
        maxFace: 100,
        formula: `${String(p.roll)} / SAN ${String(p.currentSan)} · 损失 -${String(p.sanLoss)}`,
        outcome: shock ? 'san_shock' : p.success ? 'success' : 'failure',
        badgeText: shock ? '理智崩塌！' : p.success ? '守住理智' : `SAN -${String(p.sanLoss)}`,
        subtitle: typeof p.madnessSymptom === 'string' && p.madnessSymptom ? `疯狂症状：${p.madnessSymptom}` : String(p.reason ?? '')
      };
    }
    if (ev.eventType === 'COC_COMBAT_RESOLVED') {
      const won = p.winner === 'attacker';
      const counter = p.winner === 'defender' && p.defenseMode === 'fight_back';
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '攻击者'),
        title: `${String(p.attackSkill ?? '格斗')} → ${String(p.targetName ?? '目标')}`,
        dieLabel: '1d100',
        value: Number(p.attackRoll ?? 0),
        maxFace: 100,
        formula: won
          ? `命中 · 造成 ${String(p.damage ?? 0)} 伤害${p.majorWoundTriggered ? '（重伤！）' : ''}`
          : counter
            ? `遭反击 · 受 ${String(p.damage ?? 0)} 伤害`
            : '攻击未命中',
        outcome: p.attackTier === 'critical' ? 'critical' : p.attackTier === 'fumble' ? 'fumble' : won ? 'success' : 'failure',
        badgeText: won ? `命中 -${String(p.damage ?? 0)} HP` : counter ? '被反击！' : '未命中'
      };
    }
    if (ev.eventType === 'DND_ATTACK_RESOLVED') {
      const hit = Boolean(p.hit);
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: `${String(p.attackName ?? '攻击')} → ${String(p.targetName ?? '目标')}`,
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `1d20(${String(p.roll)})+${String(p.attackBonus ?? 0)}=${String(p.total ?? 0)} vs AC ${String(p.targetAc ?? 12)}`,
        outcome: p.critical ? 'critical' : Number(p.roll) === 1 ? 'fumble' : hit ? 'success' : 'failure',
        badgeText: hit ? `${p.critical ? '暴击！' : '命中'} -${String(p.damage ?? 0)} HP` : '未命中'
      };
    }
    if (ev.eventType === 'SAVING_THROW_RESOLVED') {
      const ok = Boolean(p.success);
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: `${String(p.ability ?? '')}豁免`,
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `总值 ${String(p.total ?? 0)} vs DC ${String(p.dc ?? 12)}`,
        outcome: Number(p.roll) === 20 ? 'critical' : Number(p.roll) === 1 ? 'fumble' : ok ? 'success' : 'failure',
        badgeText: ok ? '豁免成功' : '豁免失败'
      };
    }
    if (ev.eventType === 'DEATH_SAVE_RESOLVED') {
      const out = String(p.outcome ?? '');
      return {
        id: ev.id,
        actorName: String(p.actorName ?? '冒险者'),
        title: '死亡豁免',
        dieLabel: '1d20',
        value: Number(p.roll ?? 0),
        maxFace: 20,
        formula: `1d20 = ${String(p.roll ?? 0)}`,
        outcome: out === 'revive' ? 'critical' : out === 'crit_fail' ? 'fumble' : out === 'success' ? 'success' : 'failure',
        badgeText: out === 'revive' ? '奇迹苏醒！' : out === 'crit_fail' ? '双倍失败！' : out === 'success' ? '成功 +1' : '失败 +1'
      };
    }
    if (ev.eventType === 'DICE_ROLLED') {
      return {
        id: ev.id,
        actorName: String(p.label ?? '投骰'),
        title: String(p.notation ?? '1d100'),
        dieLabel: String(p.notation ?? 'd'),
        value: Number(p.total ?? 0),
        maxFace: String(p.notation ?? '').includes('100') ? 100 : 20,
        formula: `${String(p.notation)} = ${String(p.total)}`,
        outcome: 'neutral',
        badgeText: `结果 ${String(p.total)}`
      };
    }
  }
  return null;
}

export function extractDiceStageQueue(events: GameEvent[]): DiceStageRoll[] {
  const queue: DiceStageRoll[] = [];
  for (const ev of events) {
    const one = extractDiceStageRoll([ev]);
    if (!one) continue;
    const p = ev.payload;
    const band = typeof p.band === 'string' ? (p.band as DiceStageRoll['band']) : undefined;
    const tens = Array.isArray(p.tensDice) ? (p.tensDice as number[]) : undefined;
    const d20s = Array.isArray(p.rolls) ? (p.rolls as number[]) : undefined;
    queue.push({
      ...one,
      band,
      margin: typeof p.margin === 'number' ? p.margin : undefined,
      pairKey: ev.id,
      flavorLine: typeof p.flavorLine === 'string' ? p.flavorLine : undefined,
      consequences: Array.isArray(p.consequences) ? (p.consequences as { id: string; label: string }[]) : undefined,
      faces: {
        ...(tens && tens.length > 1 ? { tens, chosenTens: Number(p.chosenTens ?? tens[0]), units: Number(p.unitsDie ?? 0) } : {}),
        ...(d20s && d20s.length > 1 ? { d20s, kept: Number(p.roll ?? d20s[0]) } : {})
      }
    });
    const damage = Number(p.damage ?? p.sanLoss ?? 0);
    if ((ev.eventType === 'SAN_CHECK_RESOLVED' || ev.eventType === 'COC_COMBAT_RESOLVED' || ev.eventType === 'DND_ATTACK_RESOLVED') && damage > 0) {
      queue.push({
        id: `${ev.id}:follow`,
        pairKey: ev.id,
        actorName: one.actorName,
        title: ev.eventType === 'SAN_CHECK_RESOLVED' ? '理智损失' : '伤害',
        dieLabel: ev.eventType === 'DND_ATTACK_RESOLVED' ? String(p.damageNotation ?? 'dmg') : 'dmg',
        value: damage,
        maxFace: Math.max(4, damage),
        formula: ev.eventType === 'SAN_CHECK_RESOLVED' ? `SAN -${damage}` : `${damage} 点伤害`,
        outcome: one.outcome,
        badgeText: ev.eventType === 'SAN_CHECK_RESOLVED' ? `SAN -${damage}` : `-${damage}`,
        band
      });
    }
  }
  return queue;
}
