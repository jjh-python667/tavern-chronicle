import { afterEach, describe, expect, it } from 'vitest';
import { createServerApp } from '../src/app.js';

describe('v4.2 Double Flagship HTTP & SQLite Persistence Integration', () => {
  let closeApp: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (closeApp) {
      await closeApp();
      closeApp = null;
    }
  });

  it('persists and drives full 《第十三件拍品》 loop via /api/flagships/thirteenth-lot', async () => {
    const { app } = await createServerApp({ dbPath: ':memory:' });
    closeApp = () => app.close();

    const listRes = await app.inject({ method: 'GET', url: '/api/flagships' });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().theaters).toHaveLength(2);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/flagships/module_thirteenth_lot/sessions',
      payload: { difficulty: 'guided', investigatorName: '沈砚' }
    });
    expect(createRes.statusCode).toBe(200);
    const { sessionId } = createRes.json() as { sessionId: string };

    // Anti-slop rejection
    const slopRes = await app.inject({
      method: 'POST',
      url: `/api/flagships/thirteenth-lot/${sessionId}/action`,
      payload: { type: 'pawn_secret', secretText: '哈哈哈哈 12345678901234567890' }
    });
    expect(slopRes.statusCode).toBe(200);
    expect(slopRes.json().detail.accepted).toBe(false);
    expect(slopRes.json().state.playerChips).toBe(5);

    // Genuine secret + skill pawn -> platterAwakening reaches 2 -> silent mutation
    await app.inject({
      method: 'POST',
      url: `/api/flagships/thirteenth-lot/${sessionId}/action`,
      payload: {
        type: 'pawn_secret',
        secretText: '十年前我在船厂验收单上隐瞒了铁板裂缝，酿成沉船惨案并伪造了签字逃离。'
      }
    });
    const pawn2 = await app.inject({
      method: 'POST',
      url: `/api/flagships/thirteenth-lot/${sessionId}/action`,
      payload: { type: 'pawn_skill', skillKey: '侦查' }
    });
    expect(pawn2.json().state.platterAwakening).toBe(2);
    expect(pawn2.json().state.transcripts[0].displayedText).toContain('十一副银质餐具');
    expect(pawn2.json().state.transcripts[0].originalText).toContain('十二副银质餐具');

    // Bid & win lot_01 + trigger ending
    const bidRes = await app.inject({
      method: 'POST',
      url: `/api/flagships/thirteenth-lot/${sessionId}/action`,
      payload: { type: 'bid', lotId: 'lot_01', bid: 4 }
    });
    expect(bidRes.statusCode).toBe(200);
    expect(bidRes.json().detail.winnerId).toBe('player');

    const endRes = await app.inject({
      method: 'POST',
      url: `/api/flagships/thirteenth-lot/${sessionId}/action`,
      payload: { type: 'trigger_ending', route: 'true_ritual' }
    });
    expect(endRes.statusCode).toBe(200);
    expect(endRes.json().state.ending.id).toBe('true_ritual');
  });

  it('persists and drives full 《白昼溺亡于第四站台》 loop via /api/flagships/platform-four', async () => {
    const { app } = await createServerApp({ dbPath: ':memory:' });
    closeApp = () => app.close();

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/flagships/module_platform_four/sessions',
      payload: { difficulty: 'standard' }
    });
    const { sessionId } = createRes.json() as { sessionId: string };

    // Record distinctive Act 1 quote
    const act1Quote = '这鬼地方连根烟都点不着，铁轨冷得发颤';
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'chat', message: act1Quote }
    });

    // Collect 1998 surface map in waiting hall
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'move', locationId: 'waiting_hall' }
    });
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'investigate' }
    });

    // Signal tower: deep safe without power switch -> 无电力供应
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'move', locationId: 'signal_tower' }
    });
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'adjust_exposure', absoluteValue: 85 }
    });
    const noPower = await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'open_safe' }
    });
    expect(noPower.json().detail.ok).toBe(false);
    expect(noPower.json().detail.message).toContain('无电力供应');

    // Echo tape hijacker includes player's exact Act 1 quote!
    const tapeRes = await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'play_echo_tape' }
    });
    expect(tapeRes.statusCode).toBe(200);
    expect(tapeRes.json().detail.transcript).toContain(act1Quote);

    // Surface -> flip switch -> dive -> open safe -> align blueprint 90° -> unlock zero_pump_room
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'adjust_exposure', absoluteValue: 15 }
    });
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'toggle_power_switch' }
    });
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'adjust_exposure', absoluteValue: 85 }
    });
    const safeOk = await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'open_safe' }
    });
    expect(safeOk.json().detail.ok).toBe(true);

    const alignRes = await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'align_blueprint', overlayX: 420, overlayY: 310, overlayRotationDeg: 90 }
    });
    expect(alignRes.json().detail.aligned).toBe(true);
    expect(alignRes.json().state.unlockedLocations).toContain('zero_pump_room');

    // Memory redaction & calm denial
    await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'redact_memory', memoryKey: 'bond_sister_linxiaoman', benefit: 'lower_tide' }
    });
    const askRedacted = await app.inject({
      method: 'POST',
      url: `/api/flagships/platform-four/${sessionId}/action`,
      payload: { type: 'chat', message: '林小满现在在哪？' }
    });
    expect(askRedacted.json().detail.redactedDenied).toBe(true);
    expect(askRedacted.json().detail.reply).not.toContain('林小满');
  });
});
