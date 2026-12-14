/**
 * Reproducible 300-session playtest. In-memory SQLite only.
 * Usage: node scripts/playtest-sim.mjs [--sessions 300] [--label before]
 */
import { performance } from 'node:perf_hooks';
import { createServerApp } from '../apps/server/dist/app.js';
import { MockLlmAdapter } from '../apps/server/dist/llm/mock.js';
import {
  BUILTIN_MODULE_PACKS,
  TUTORIAL_MODULE_PACK,
  buildSessionRecap,
  filterEventsByAudience,
  projectWorldStateForAudience,
  summarizeEventForPrompt
} from '../packages/core/dist/index.js';

const args = process.argv.slice(2);
const sessionsWanted = Number(args[args.indexOf('--sessions') + 1] || 300);
const label = args.includes('--label') ? args[args.indexOf('--label') + 1] : 'run';

const PACKS = [...BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK];
const REASONS = [
  ['调查', 'investigate'],
  ['潜行穿过阴影', 'sneak'],
  ['上前交谈', 'social'],
  ['迎战', 'combat'],
  ['稳住心神', 'san']
];

function classifyBand(ev) {
  const p = ev.payload ?? {};
  if (typeof p.band === 'string' && p.band) return p.band;
  const tier = String(p.tier ?? '');
  const roll = Number(p.roll ?? 0);
  const threshold = Number(p.requiredThreshold ?? p.dc ?? p.targetAc ?? 0);
  const total = Number(p.total ?? roll);
  const success = Boolean(p.success ?? p.hit);
  if (tier === 'critical' || p.critical === true || p.outcome === 'critical') return 'critical';
  if (tier === 'fumble' || p.fumble === true || p.outcome === 'fumble') return 'fumble';
  if (tier === 'extreme' || tier === 'hard') return 'strong';
  if (ev.eventType === 'SKILL_CHECK_RESOLVED' && p.dieType === 'd20') {
    const margin = total - threshold;
    if (success && margin <= 5) return 'narrow_win';
    if (!success && threshold - total <= 5 && threshold - total >= 0) return 'narrow_loss';
    return success ? 'success' : 'failure';
  }
  if (ev.eventType === 'SKILL_CHECK_RESOLVED' || ev.eventType === 'SAN_CHECK_RESOLVED') {
    if (success && tier === 'regular' && threshold - roll <= 5 && threshold - roll >= 0) return 'narrow_win';
    if (success) return 'success';
    if (!success && roll - threshold <= 5 && roll - threshold > 0) return 'narrow_loss';
    return 'failure';
  }
  if (ev.eventType === 'COC_COMBAT_RESOLVED') {
    if (p.attackTier === 'critical') return 'critical';
    if (p.attackTier === 'fumble') return 'fumble';
    if (p.winner === 'attacker') return 'success';
    return 'failure';
  }
  if (ev.eventType === 'DND_ATTACK_RESOLVED') {
    if (p.critical) return 'critical';
    if (p.fumble) return 'fumble';
    if (p.hit) {
      const margin = total - Number(p.targetAc ?? 0);
      return margin <= 5 ? 'narrow_win' : 'success';
    }
    const short = Number(p.targetAc ?? 0) - total;
    return short <= 5 ? 'narrow_loss' : 'failure';
  }
  if (ev.eventType === 'SAVING_THROW_RESOLVED') return success ? 'success' : 'failure';
  return success ? 'success' : 'failure';
}

function isRollEvent(ev) {
  return [
    'SKILL_CHECK_RESOLVED',
    'SAN_CHECK_RESOLVED',
    'COC_COMBAT_RESOLVED',
    'DND_ATTACK_RESOLVED',
    'SAVING_THROW_RESOLVED',
    'DICE_ROLLED',
    'DEATH_SAVE_RESOLVED'
  ].includes(ev.eventType);
}

function swingKey(state) {
  const actors = Object.values(state.investigators ?? {});
  const vitals = actors
    .map((a) => `${a.id}:${a.hp}/${a.san ?? 0}/${a.luck ?? 0}`)
    .sort()
    .join(',');
  return [
    state.scene?.location ?? '',
    String(state.momentum ?? 0),
    String(state.omenTension ?? 0),
    String(state.partyBond ?? 0),
    String((state.discoveredClues ?? []).length),
    vitals
  ].join('|');
}

function legacyHasNextMove(ev, state) {
  const offers = ev.payload?.recoveryOffers;
  if (Array.isArray(offers)) return offers.some((o) => o && o.enabled !== false);
  const band = classifyBand(ev);
  if (!['failure', 'narrow_loss', 'fumble'].includes(band)) return true;
  const p = ev.payload ?? {};
  const actor = state.investigators?.[String(p.actorId ?? '')];
  const roll = Number(p.roll ?? 0);
  const threshold = Number(p.requiredThreshold ?? 0);
  const shortfall = roll - threshold;
  const canLuck =
    state.rulesetPackId !== 'dnd5e-subset' &&
    band !== 'fumble' &&
    actor &&
    shortfall > 0 &&
    Number(actor.luck ?? 0) >= shortfall;
  const canPush = state.rulesetPackId !== 'dnd5e-subset' && band !== 'fumble' && !p.pushed;
  const canMomentum = Number(state.momentum ?? 0) >= 1;
  return Boolean(canLuck || canPush || canMomentum);
}

function lineRepeats(lines) {
  const counts = new Map();
  let maxRun = 1;
  let run = 1;
  for (let i = 0; i < lines.length; i++) {
    counts.set(lines[i], (counts.get(lines[i]) ?? 0) + 1);
    if (i > 0 && lines[i] === lines[i - 1]) {
      run += 1;
      maxRun = Math.max(maxRun, run);
    } else run = 1;
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    unique: counts.size,
    total: lines.length,
    topShare: lines.length ? top[1] / lines.length : 0,
    topPreview: top ? top[0].slice(0, 72) : '',
    maxIdenticalRun: lines.length ? maxRun : 0
  };
}

function faceMatch(band, text) {
  const t = text || '';
  if (band === 'critical') return /大成功|惊艳|先机|完美|暴击|电光石火|准得/.test(t);
  if (band === 'fumble') return /大失败|踩滑|踢翻|碎|惊动|闪避不及|失控/.test(t);
  if (band === 'narrow_win') return /险|勉强|擦|只差|惊险|咬牙/.test(t);
  if (band === 'narrow_loss') return /只差|差一点|擦过|险些|心跳|就差一点/.test(t);
  if (band === 'strong') return /极难|困难|漂亮|干净|稳稳|游刃/.test(t);
  if (band === 'failure') return /没能|未能|一无所获|落空|受阻|失败/.test(t);
  if (band === 'success') return /发现|看穿|成功|线索|端倪|稳住/.test(t);
  return false;
}

const { app, repo } = await createServerApp({ dbPath: ':memory:' });
const narrator = new MockLlmAdapter();
const t0 = performance.now();
const bandCounts = {};
const failures = { total: 0, noNext: 0 };
let rolls = 0;
let destinyDraws = 0;
let sessions = 0;
let crashes = 0;
let softLocks = 0;
let secretLeaks = 0;
let duplicateMedalSessions = 0;
let npcPromotions = 0;
let darknessClears = 0;
let flatSum = 0;
let flatMax = 0;
let combatGaps = [];
let sceneChanges = 0;
let commands = 0;
const narrationByBand = {};
const errors = new Map();
const recentNarration = [];

function bump(map, key) {
  map[key] = (map[key] ?? 0) + 1;
}

try {
  for (let i = 0; i < sessionsWanted; i++) {
    const pack = PACKS[i % PACKS.length];
    let camp;
    try {
      camp = repo.createCampaignFromModule({ modulePack: pack, mode: 'ai_gm', name: `playtest-${label}-${i}` });
    } catch (err) {
      crashes += 1;
      errors.set(String(err?.message ?? err), (errors.get(String(err?.message ?? err)) ?? 0) + 1);
      continue;
    }
    sessions += 1;
    const branch = repo.getBranch(camp.activeBranchId);
    const seats = repo.getSeats(camp.id);
    const gm = seats.find((s) => s.role === 'gm');
    const players = seats.filter((s) => s.role === 'player' && s.actorId);
    const seat = players[i % players.length] ?? players[0];
    let head = branch.headRevisionId;
    let state = repo.reconstructStateAtRevision(camp, head).state;
    const actor = state.investigators[seat.actorId];
    const isDnd = camp.rulesetPackId === 'dnd5e-subset';
    const skills = Object.keys(actor?.skills ?? {});
    const skill = (prefs) => prefs.find((s) => skills.includes(s)) ?? skills[0] ?? (isDnd ? '察觉' : '侦查');
    let seq = 0;
    let flat = 0;
    let sinceCombat = 0;
    let failedStreak = 0;
    const commit = (seatId, actionType, payload) => {
      const res = repo.commitCommandAtomic({
        commandId: `pt_${camp.id}_${seq++}`,
        campaignId: camp.id,
        branchId: branch.id,
        expectedRevisionId: head,
        seatId,
        actionType,
        payload
      });
      head = res.revision.id;
      state = res.state;
      commands += 1;
      return res;
    };
    const safe = (seatId, actionType, payload) => {
      try {
        return commit(seatId, actionType, payload);
      } catch (err) {
        const msg = `${actionType}: ${err?.message ?? err}`;
        errors.set(msg, (errors.get(msg) ?? 0) + 1);
        return null;
      }
    };

    const plans = [];
    const investigate = skill(isDnd ? ['察觉', '调查', '洞悉'] : ['侦查', '图书馆使用', '聆听']);
    const sneak = skill(isDnd ? ['隐匿', '察觉'] : ['潜行', '闪避', '侦查']);
    const social = skill(isDnd ? ['游说', '洞悉', '察觉'] : ['话术', '心理学', '说服', '取悦', '侦查']);
    plans.push(['check', investigate, '调查现场的异样', 0, 0]);
    plans.push(['check', sneak, '潜行穿过阴影', 0, 0]);
    plans.push(['check', social, '上前与对方交谈', 0, 0]);
    if (!isDnd) plans.push(['check-mod', investigate, '带奖惩骰的细查', 1, 0]);
    else plans.push(['check-adv', investigate, '优势搜查']);
    plans.push(['push-or-check', sneak, '孤注一掷地再摸一次']);
    if (!isDnd) plans.push(['san', '直面走廊尽头的异响']);
    else plans.push(['save', '敏捷']);
    plans.push([isDnd ? 'attack' : 'opposed', '迎战眼前的威胁']);
    if (isDnd) plans.push(['spell', '光导术']);
    plans.push(['scene', i % 2 === 0 ? '更深处的回廊' : '雨夜中的侧门']);
    plans.push(['clock', '危机倒计时']);
    plans.push(['scene', '返回同伴身边']);
    plans.push(['check', investigate, '把线索串起来', 0, 0]);
    if (i % 6 === 0) plans.push(['secret-roll']);
    if (i % 5 === 0 && isDnd) plans.push(['rest']);
    const firstNpc = (state.npcTracks ?? [])[0];
    if (firstNpc) {
      const npcSkill = (firstNpc.favoredSkills ?? []).find((s) => skills.includes(s)) ?? social;
      plans.push(['npc-social', npcSkill, `向${firstNpc.name}交涉`, firstNpc.id]);
    }
    if (!isDnd && i % 4 === 0) {
      plans.push(['powercut-and-light']);
    }

    const usable = (actor?.gear ?? []).find((item) => item.uses > 0);
    if (usable) {
      safe(seat.id, 'USE_ITEM', { actorId: seat.actorId, itemId: usable.id, targetActorId: seat.actorId });
    }
    const deduction = (state.deductions ?? [])[0];
    if (deduction && gm) {
      for (const clueId of deduction.requiredClueIds) {
        const clue = (pack.clues ?? []).find((row) => row.id === clueId);
        safe(gm.id, 'REVEAL_CLUE', {
          clueId,
          title: clue?.title ?? '已公开的记录',
          summary: clue?.summary ?? '桌上已经能看见的调查记录'
        });
      }
      safe(seat.id, 'SUBMIT_DEDUCTION', {
        actorId: seat.actorId,
        clueIds: deduction.requiredClueIds,
        guess: '这些线索指向同一件事'
      });
      try {
        commit(seat.id, 'SUBMIT_DEDUCTION', { actorId: seat.actorId, clueIds: deduction.requiredClueIds, guess: '再验证一次' });
        crashes += 1;
      } catch {
        // 同一条推理不能再刷势头。
      }
    }
    try {
      commit(seat.id, 'SUBMIT_DEDUCTION', { actorId: seat.actorId, clueIds: ['not_visible_a', 'not_visible_b'], guess: '还没看到的线索' });
      crashes += 1;
    } catch {
      // 未解锁线索必须被拒绝。
    }

    for (const plan of plans) {
      const before = swingKey(state);
      let res = null;
      const kind = plan[0];
      if (kind === 'check' || kind === 'check-mod') {
        res = safe(seat.id, 'ATTEMPT_CHECK', {
          actorId: seat.actorId,
          skillName: plan[1],
          difficulty: 'regular',
          bonusDice: plan[3] ?? 0,
          penaltyDice: plan[4] ?? 0,
          pushed: false,
          reason: plan[2]
        });
      } else if (kind === 'check-adv') {
        res = safe(seat.id, 'ATTEMPT_CHECK', {
          actorId: seat.actorId,
          skillName: plan[1],
          difficulty: 'regular',
          bonusDice: 1,
          penaltyDice: 0,
          pushed: false,
          reason: plan[2]
        });
      } else if (kind === 'push-or-check') {
        res = safe(seat.id, 'ATTEMPT_CHECK', {
          actorId: seat.actorId,
          skillName: plan[1],
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: !isDnd,
          reason: plan[2]
        });
      } else if (kind === 'san') {
        res = safe(seat.id, 'SAN_CHECK', { actorId: seat.actorId, successLoss: '0', failureLoss: '1d4', reason: plan[1] });
      } else if (kind === 'save') {
        res = safe(seat.id, 'SAVING_THROW', { actorId: seat.actorId, ability: plan[1], dc: 13 });
      } else if (kind === 'opposed') {
        const atk = skill(['格斗', '斗殴', '射击', '闪避', '拳击']);
        res = safe(seat.id, 'RESOLVE_COC_COMBAT', {
          actorId: seat.actorId,
          targetName: '阴影中的袭击者',
          attackSkill: atk,
          defenseMode: 'dodge',
          defenseSkillValue: 40,
          damageNotation: '1d3',
          reason: plan[1]
        });
      } else if (kind === 'attack') {
        res = safe(seat.id, 'RESOLVE_DND_ATTACK', {
          actorId: seat.actorId,
          targetName: '哥布林斥候',
          attackName: '长剑',
          attackBonus: Number(actor.skills?.['近战攻击'] ?? 5),
          targetAc: 13,
          damageNotation: '1d8+3',
          advantage: i % 2 === 0,
          reason: plan[1]
        });
      } else if (kind === 'spell') {
        res = safe(seat.id, 'CAST_SPELL', { actorId: seat.actorId, spellName: plan[1], slotLevel: 1, concentration: false });
      } else if (kind === 'scene') {
        res = safe(gm.id, 'CHANGE_SCENE', { location: plan[1], time: state.scene.time, tension: '紧绷' });
      } else if (kind === 'clock') {
        res = safe(gm.id, 'ADVANCE_CLOCK', { clockId: 'clk_playtest_danger', delta: 1, title: plan[1], max: 6, reason: '危险逼近' });
      } else if (kind === 'secret-roll') {
        res = safe(gm.id, 'ROLL_DICE', { notation: '1d100', label: '暗处的低语', secret: true });
      } else if (kind === 'rest') {
        res = safe(seat.id, 'TAKE_REST', { actorId: seat.actorId, kind: i % 2 === 0 ? 'short' : 'long', hitDiceToSpend: 1 });
      } else if (kind === 'npc-social') {
        res = safe(seat.id, 'ATTEMPT_CHECK', {
          actorId: seat.actorId,
          skillName: plan[1],
          npcId: plan[3],
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: plan[2]
        });
      } else if (kind === 'powercut-and-light') {
        safe(gm.id, 'DRAW_DESTINY', { actorId: seat.actorId, cardId: 'coc_dest_powercut' });
        const light = (state.investigators[seat.actorId]?.gear ?? []).find((g) => g.effect.type === 'clear_darkness' && g.uses > 0);
        if (light) {
          res = safe(seat.id, 'USE_ITEM', { actorId: seat.actorId, itemId: light.id });
        } else {
          res = safe(seat.id, 'APPLY_HEALING', { actorId: seat.actorId, targetActorId: seat.actorId, mode: 'first_aid' });
        }
      } else if (kind === 'heal') {
        res = safe(seat.id, 'APPLY_HEALING', { actorId: seat.actorId, targetActorId: seat.actorId, mode: 'first_aid' });
      }
      if (!res) {
        failedStreak += 1;
        if (failedStreak >= 3) softLocks += 1;
        continue;
      }
      failedStreak = 0;
      const after = swingKey(state);
      if (after === before) {
        flat += 1;
        flatMax = Math.max(flatMax, flat);
      } else flat = 0;
      sinceCombat += 1;
      for (const ev of res.events) {
        if (ev.eventType === 'DESTINY_CARD_DRAWN') destinyDraws += 1;
        if (ev.eventType === 'ITEM_USED' && ev.payload?.clearedDarkness === true) darknessClears += 1;
        if (ev.eventType === 'SKILL_CHECK_RESOLVED' && ev.payload?.npcPromoted === true) npcPromotions += 1;
        if (ev.eventType === 'COC_COMBAT_RESOLVED' || ev.eventType === 'DND_ATTACK_RESOLVED') {
          combatGaps.push(sinceCombat);
          sinceCombat = 0;
        }
        if (ev.eventType === 'SCENE_CHANGED') sceneChanges += 1;
        if (!isRollEvent(ev) || ev.visibility === 'gm_only') {
          if (ev.visibility === 'gm_only') {
            const leaked = filterEventsByAudience([ev], 'player', seat.id).visible.length;
            if (leaked > 0) secretLeaks += 1;
          }
          continue;
        }
        rolls += 1;
        const band = classifyBand(ev);
        bump(bandCounts, band);
        if (['failure', 'narrow_loss', 'fumble'].includes(band)) {
          failures.total += 1;
          if (!legacyHasNextMove(ev, state)) failures.noNext += 1;
          if (!isDnd && band === 'narrow_loss' && ev.eventType === 'SKILL_CHECK_RESOLVED') {
            const shortfall = Number(ev.payload.roll) - Number(ev.payload.requiredThreshold);
            const luck = Number(state.investigators[seat.actorId]?.luck ?? 0);
            if (shortfall > 0 && luck >= shortfall) {
              safe(seat.id, 'BURN_LUCK', {
                actorId: seat.actorId,
                amount: shortfall,
                skillName: String(ev.payload.skillName ?? '侦查'),
                previousRoll: Number(ev.payload.roll),
                requiredThreshold: Number(ev.payload.requiredThreshold)
              });
            }
          }
        }
        if (Number(state.momentum ?? 0) >= 1 && i % 7 === 0 && ev.eventType === 'SKILL_CHECK_RESOLVED') {
          safe(seat.id, 'SPEND_MOMENTUM', { actorId: seat.actorId, purpose: '请同伴帮一把，下一次检定更稳' });
        }
        if (['SKILL_CHECK_RESOLVED', 'SAN_CHECK_RESOLVED', 'COC_COMBAT_RESOLVED', 'DND_ATTACK_RESOLVED'].includes(ev.eventType)) {
          const prompt = summarizeEventForPrompt(ev);
          narrationByBand[band] = narrationByBand[band] ?? [];
          narrationByBand[band].push({ prompt, ruleset: camp.rulesetPackId, themeHint: pack.title });
        }
      }
    }
    const playerView = projectWorldStateForAudience(state, 'player', seat.id);
    const packed = JSON.stringify(playerView);
    for (const row of state.deductions ?? []) {
      const solved = (playerView.solvedDeductionIds ?? []).includes(row.id);
      if (!solved && row.summary && packed.includes(row.summary)) secretLeaks += 1;
      if (!solved && row.unlockClueSummary && packed.includes(row.unlockClueSummary)) secretLeaks += 1;
    }
    for (const npc of state.npcTracks ?? []) {
      const open = npc.attitude === 'friendly' || npc.attitude === 'trusted';
      if (!open && npc.secretHint && packed.includes(npc.secretHint)) secretLeaks += 1;
      if (npc.gmAgenda && packed.includes(npc.gmAgenda)) secretLeaks += 1;
    }
    const ancestry = repo.getRevisionAncestry(camp.id, head);
    const allEvs = repo.getEventsForRevisions(ancestry.map((r) => r.id));
    const visibleEvs = filterEventsByAudience(allEvs, 'player', seat.id).visible;
    const recap = buildSessionRecap(visibleEvs, playerView);
    const awardTitles = recap.awards.map((a) => a.title);
    if (new Set(awardTitles).size !== awardTitles.length) duplicateMedalSessions += 1;
    flatSum += flat;
    if (failedStreak >= 3) softLocks += 1;
  }

  const narrated = [];
  const jobs = [];
  for (const [band, rows] of Object.entries(narrationByBand)) {
    for (const row of rows) jobs.push({ band, ...row });
  }
  const limit = 8;
  let cursor = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      const themeWord =
        job.ruleset === 'dnd5e-subset' ? '龙与地下城 地下城主' : `克苏鲁 ${job.themeHint}`;
      const text = await narrator.streamNarration(
        {
          messages: [
            { role: 'system', content: themeWord },
            { role: 'user', content: job.prompt }
          ],
          swipeIndex: 0
        },
        () => {}
      );
      narrated.push({ band: job.band, text });
      recentNarration.push(text);
    }
  }
  await Promise.all(Array.from({ length: limit }, () => worker()));

  const byBandNarr = {};
  let matchHits = 0;
  for (const row of narrated) {
    byBandNarr[row.band] = byBandNarr[row.band] ?? [];
    byBandNarr[row.band].push(row.text);
    if (faceMatch(row.band, row.text)) matchHits += 1;
  }
  const narrationStats = {};
  for (const [band, lines] of Object.entries(byBandNarr)) narrationStats[band] = lineRepeats(lines);
  const allNarr = lineRepeats(narrated.map((n) => n.text));
  const elapsedMs = Math.round(performance.now() - t0);
  const summary = {
    label,
    sessions,
    sessionsWanted,
    commands,
    rolls,
    crashes,
    softLocks,
    secretLeaks,
    duplicateMedalSessions,
    npcPromotions,
    darknessClears,
    destinyDraws,
    destinyRate: sessions ? destinyDraws / sessions : 0,
    bandCounts,
    bandShares: Object.fromEntries(
      Object.entries(bandCounts).map(([k, v]) => [k, rolls ? Number((v / rolls).toFixed(4)) : 0])
    ),
    failures,
    failureNoNextShare: failures.total ? Number((failures.noNext / failures.total).toFixed(4)) : 0,
    flat: { averageTail: sessions ? Number((flatSum / sessions).toFixed(2)) : 0, maxRun: flatMax },
    pacing: {
      sceneChanges,
      sceneChangesPerSession: sessions ? Number((sceneChanges / sessions).toFixed(2)) : 0,
      combats: combatGaps.length,
      meanTurnsBetweenCombats: combatGaps.length
        ? Number((combatGaps.reduce((a, b) => a + b, 0) / combatGaps.length).toFixed(2))
        : null
    },
    narration: {
      samples: narrated.length,
      faceMatchShare: narrated.length ? Number((matchHits / narrated.length).toFixed(4)) : 0,
      overall: allNarr,
      byBand: narrationStats
    },
    errorTop: [...errors.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    elapsedMs
  };
  console.log(JSON.stringify(summary, null, 2));
  if (rolls < 1500) {
    console.error(`ROLL_SHORTFALL ${rolls}`);
    process.exitCode = 2;
  }
  if (crashes > 0) process.exitCode = 1;
} finally {
  await app.close();
}
