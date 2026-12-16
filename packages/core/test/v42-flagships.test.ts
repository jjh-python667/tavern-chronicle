import { describe, expect, it } from 'vitest';
import {
  FLAGSHIP_THEATER_CATALOG,
  THIRTEENTH_LOT_CATALOG,
  activateHonestHourglass,
  adjustExposure,
  buildEchoTapePrompt,
  buildMirrorBossPrompt,
  buildScopedNarratorPrompt,
  checkBlueprintAlignment,
  computeNpcBid,
  createInitialBanquetState,
  createInitialPlatform4State,
  detectRedactedQueryTerm,
  evaluatePawnSecretQuality,
  getNpcActivePersona,
  getRealityLayer,
  investigateCurrentLocation,
  movePlatform4Location,
  openSafe1968,
  pawnBlackHistorySecret,
  pawnSanityAsset,
  pawnSkillAsset,
  reclaimPawnedAsset,
  recordPlatform4Quote,
  redactPlayerMemory,
  rescueZhouWan,
  resolveAuctionLot,
  resolveBanquetEnding,
  resolveBreathTimeout,
  resolvePlatform4Ending,
  resolveWhisperToNpc,
  restoreXuMingMemory,
  slamEvidenceOnNpc,
  synthesizeEchoTapeOffline,
  synthesizeMirrorBossOfflineReply,
  synthesizePlatform4OfflineReply,
  togglePowerSwitch1998,
  updateAndCheckBlueprint
} from '../src/index.js';

describe('v4.2 Flagship 1: 《第十三件拍品：未寄出的晚宴》 DoD', () => {
  it('enforces chip conservation across all 3 rounds / 13 lots and Heinrich >=5 reserve in rounds 1-2', () => {
    const state = createInitialBanquetState('standard', '测试侦探');
    expect(THIRTEENTH_LOT_CATALOG).toHaveLength(13);

    for (const lot of THIRTEENTH_LOT_CATALOG) {
      const bid = state.playerChips >= lot.startingPrice ? lot.startingPrice : 0;
      resolveAuctionLot(state, lot.id, bid);

      // Zero negative chips for player and every single NPC at every moment
      expect(state.playerChips).toBeGreaterThanOrEqual(0);
      for (const npc of Object.values(state.npcs)) {
        expect(npc.hiddenChips, `${npc.id} chips after ${lot.id}`).toBeGreaterThanOrEqual(0);
      }

      // Heinrich strictly preserves >= 5 chips after Rounds 1 and 2
      if (lot.round < 3) {
        expect(state.npcs.heinrich.hiddenChips, `Heinrich reserve after ${lot.id}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('fractures Clara maskIntegrity by 1 when slamming lot_03 and immediately transitions persona to phase 1', () => {
    const state = createInitialBanquetState('standard');
    const lot3 = state.lots.find((l) => l.id === 'lot_03')!;
    lot3.ownerId = 'player';
    expect(state.npcs.clara.maskIntegrity).toBe(3);

    const res = slamEvidenceOnNpc(state, 'lot_03', 'clara');
    expect(res.hit).toBe(true);
    expect(res.previousMask).toBe(3);
    expect(res.newMask).toBe(2);
    expect(res.newPhaseKey).toBe('1');
    expect(getNpcActivePersona(state.npcs.clara)).toBe(state.npcs.clara.personaPhases['1']);
  });

  it('silently mutates opening phonograph transcript at platterAwakening >= 2 while preserving originalText for Diff', () => {
    const state = createInitialBanquetState('standard');
    const opening = state.transcripts[0];
    expect(opening.displayedText).toContain('十二副银质餐具');

    const p1 = pawnSkillAsset(state, '侦查');
    const p2 = pawnSanityAsset(state, () => 0.5);
    expect(p1.accepted).toBe(true);
    expect(p2.accepted).toBe(true);
    expect(state.platterAwakening).toBe(2);

    expect(opening.isMutated).toBe(true);
    expect(opening.originalText).toContain('十二副银质餐具');
    expect(opening.displayedText).toContain('十一副银质餐具');
    expect(opening.displayedText).not.toContain('十二副银质餐具');

    // Winning lot_07 unlocks Diff Inspector
    state.playerChips = 10;
    for (const lot of state.lots) {
      if (lot.lotNumber < 7) lot.ownerId = 'victor';
    }
    resolveAuctionLot(state, 'lot_07', 10);
    expect(state.diffInspectorUnlocked).toBe(true);
  });

  it('rejects slop black-history pawn ("哈哈哈哈 12345678901234567890") and accepts real >=20-char secret (+3 chips)', () => {
    const state = createInitialBanquetState('standard');
    const startChips = state.playerChips;
    const startAwakening = state.platterAwakening;

    const slop = pawnBlackHistorySecret(state, '哈哈哈哈 12345678901234567890');
    expect(slop.accepted).toBe(false);
    expect(slop.chipsGained).toBe(0);
    expect(state.playerChips).toBe(startChips);
    expect(state.platterAwakening).toBe(startAwakening);

    expect(evaluatePawnSecretQuality('我昨天没吃饭').accepted).toBe(false);

    const real = pawnBlackHistorySecret(
      state,
      '三年前在伦敦港为了还清赌债，我亲手烧毁了失踪水手寄给女儿的遗嘱并冒名顶替了他的身份。'
    );
    expect(real.accepted).toBe(true);
    expect(real.chipsGained).toBe(3);
    expect(state.playerChips).toBe(startChips + 3);
    expect(state.platterAwakening).toBe(startAwakening + 1);

    // Mirror Boss prompt clones player speech & embeds pawned secret
    const prompt = buildMirrorBossPrompt(state);
    expect(prompt).toContain('[SYSTEM: MIRROR_PLATTER_BOSS]');
    expect(prompt).toContain('伦敦港');
    expect(synthesizeMirrorBossOfflineReply(state, false)).toContain('伦敦港');

    // Reclaiming via lot_12 lowers platterAwakening by 2 & neutralizes secret
    state.lots.find((l) => l.id === 'lot_12')!.ownerId = 'player';
    const reclaimed = reclaimPawnedAsset(state, real.asset!.id);
    expect(reclaimed.ok).toBe(true);
    expect(state.platterAwakening).toBe(0);
  });

  it('supports Whisper panic spike, Honest Hourglass, and all 3 deterministic endings', () => {
    const s1 = createInitialBanquetState('guided');
    const beforePanic = s1.npcs.clara.panicLevel;
    const w = resolveWhisperToNpc(s1, 'clara', '海因里希博士准备高价拍下1915年头等舱船票！');
    expect(s1.npcs.clara.panicLevel).toBeGreaterThanOrEqual(beforePanic + 35);
    expect(w.panicDelta).toBeGreaterThanOrEqual(35);

    s1.lots.find((l) => l.id === 'lot_08')!.ownerId = 'player';
    expect(activateHonestHourglass(s1, 'heinrich').ok).toBe(true);
    const w2 = resolveWhisperToNpc(s1, 'heinrich', '你留着筹码打算干什么？');
    expect(w2.honestForced).toBe(true);

    expect(computeNpcBid(s1.npcs.heinrich, s1.lots[0], 0)).toBeGreaterThanOrEqual(0);

    for (const route of ['true_ritual', 'grey_escape', 'combat_shatter'] as const) {
      const s = createInitialBanquetState('standard');
      const { outcome } = resolveBanquetEnding(s, route, () => 0.15);
      expect(outcome.id).toBe(route);
      expect(s.act).toBe('ENDED');
      expect(s.ending?.title.length).toBeGreaterThan(4);
    }
  });
});

describe('v4.2 Flagship 2: 《白昼溺亡于第四站台》 DoD', () => {
  it('switches 3 reality layers cleanly (15 / 55 / 85) and penalizes HP + tideClock on DEEP_1968 breath timeout', () => {
    const state = createInitialPlatform4State('standard');
    expect(getRealityLayer(15)).toBe('SURFACE_1998');
    expect(getRealityLayer(55)).toBe('OVERLAP_DUAL');
    expect(getRealityLayer(85)).toBe('DEEP_1968');

    const res = adjustExposure(state, 0, 85);
    expect(res.newLayer).toBe('DEEP_1968');
    const hpBefore = state.player.hp;
    const timeout = resolveBreathTimeout(state, () => 0.9);
    expect(timeout.hpLost).toBeGreaterThan(0);
    expect(state.player.hp).toBeLessThan(hpBefore);
    expect(state.tideClock).toBe(1);
  });

  it('enforces dual-layer blueprint 90° rotation alignment and unlocks zero_pump_room', () => {
    const state = createInitialPlatform4State('standard');
    state.blueprint.hasSurfaceMap1998 = true;
    state.blueprint.hasDeepMap1968 = true;

    // 0° at exact (420, 310) MUST fail
    expect(
      checkBlueprintAlignment(
        { ...state.blueprint, overlayX: 420, overlayY: 310, overlayRotationDeg: 0 },
        'standard'
      )
    ).toBe(false);
    const failRes = updateAndCheckBlueprint(state, { overlayX: 420, overlayY: 310, overlayRotationDeg: 0 });
    expect(failRes.aligned).toBe(false);
    expect(state.unlockedLocations).not.toContain('zero_pump_room');

    // 90° within tolerance (426, 315) MUST succeed and unlock zero_pump_room
    const okRes = updateAndCheckBlueprint(state, { overlayX: 426, overlayY: 315, overlayRotationDeg: 90 });
    expect(okRes.aligned).toBe(true);
    expect(okRes.newlyUnlocked).toBe(true);
    expect(state.blueprint.isAlignedUnlocked).toBe(true);
    expect(state.unlockedLocations).toContain('zero_pump_room');
  });

  it('enforces cross-layer power switch: deep safe rejects with "无电力供应" until SURFACE_1998 switch is flipped', () => {
    const state = createInitialPlatform4State('standard');
    movePlatform4Location(state, 'signal_tower');
    adjustExposure(state, 0, 80); // DEEP_1968

    const noPower = openSafe1968(state);
    expect(noPower.ok).toBe(false);
    expect(noPower.message).toContain('无电力供应');
    expect(state.blueprint.hasDeepMap1968).toBe(false);

    // Surface -> flip switch -> dive -> open safe
    adjustExposure(state, 0, 15);
    expect(togglePowerSwitch1998(state).ok).toBe(true);
    expect(state.worldFlags.powerSwitch1998On).toBe(true);

    adjustExposure(state, 0, 80);
    const opened = openSafe1968(state, () => 0.2);
    expect(opened.ok).toBe(true);
    expect(state.worldFlags.safe1968Opened).toBe(true);
    expect(state.blueprint.hasDeepMap1968).toBe(true);
    expect(state.player.collectedMinerNamesCount).toBe(24);
  });

  it('scrubs Rolling Summary and calmly denies redacted memory ("妹妹林小满") without leaking original bond', () => {
    const state = createInitialPlatform4State('standard');
    expect(state.rollingSummary).toContain('林小满');

    const red = redactPlayerMemory(state, 'bond_sister_linxiaoman', 'lower_tide');
    expect(red.ok).toBe(true);
    expect(state.rollingSummary).not.toContain('林小满');
    expect(state.rollingSummary).not.toContain('妹妹');
    expect(state.rollingSummary).toContain('[空白缺失]');

    const hit = detectRedactedQueryTerm(state, '林小满现在在哪？');
    expect(hit).toBe('林小满');

    const prompt = buildScopedNarratorPrompt(state, { allowed_facts_for_narrator: ['站台一片死寂'] });
    expect(prompt).not.toContain('林小满');
    expect(prompt).toContain('真·记忆抹除协议');

    const reply = synthesizePlatform4OfflineReply(state, '林小满现在在哪？');
    expect(reply).toContain('根本没有');
    expect(reply).not.toContain('林小满');
    expect(reply).not.toContain('妹妹');
  });

  it('hijacks player Act 1 quote into 1968 mine flood echo tape and supports all 3 deterministic endings', () => {
    const state = createInitialPlatform4State('standard');
    const quote = '这鬼地方连根烟都点不着，冷得像冰窖一样';
    recordPlatform4Quote(state, quote);
    expect(state.player.playerAct1Quotes).toContain(quote);

    const tapePrompt = buildEchoTapePrompt(state.player.playerAct1Quotes);
    expect(tapePrompt).toContain(quote);
    const tapeOut = synthesizeEchoTapeOffline(state.player.playerAct1Quotes);
    expect(tapeOut).toContain(quote);
    expect(tapeOut).toContain('[滋——]');
    expect(tapeOut).toContain('为什么你们的声音在三十年前的铁门外面');

    // Fulfill all True Ending prerequisites deterministically
    movePlatform4Location(state, 'waiting_hall');
    investigateCurrentLocation(state, () => 0.1);
    movePlatform4Location(state, 'signal_tower');
    togglePowerSwitch1998(state);
    adjustExposure(state, 0, 80);
    openSafe1968(state, () => 0.1);
    movePlatform4Location(state, 'morgue_temp');
    investigateCurrentLocation(state, () => 0.1);
    expect(state.player.collectedMinerNamesCount).toBe(47);
    expect(rescueZhouWan(state).ok).toBe(true);
    expect(restoreXuMingMemory(state, () => 0.1).ok).toBe(true);
    expect(updateAndCheckBlueprint(state, { overlayX: 420, overlayY: 310, overlayRotationDeg: 90 }).aligned).toBe(true);

    const trueRes = resolvePlatform4Ending(state, 'dawn_exposure', () => 0.05);
    expect(trueRes.outcome.id).toBe('dawn_exposure');
    expect(trueRes.outcome.butterflyDossier.length).toBeGreaterThanOrEqual(3);

    const sBitter = createInitialPlatform4State('standard');
    expect(resolvePlatform4Ending(sBitter, 'new_blank_page').outcome.id).toBe('new_blank_page');

    const sBad = createInitialPlatform4State('standard');
    const badRes = resolvePlatform4Ending(sBad, 'eternal_tide');
    expect(badRes.outcome.id).toBe('eternal_tide');
    expect(badRes.outcome.frozenClock).toBe('14:07');

    expect(FLAGSHIP_THEATER_CATALOG).toHaveLength(2);
  });
});
