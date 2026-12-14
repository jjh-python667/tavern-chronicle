import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  FixedDiceSource,
  ModulePackSchema,
  filterEventsByAudience,
  parseMarkdownScenario,
  parseSlashCommand,
  projectWorldStateForAudience,
  validateModulePack
} from '../src/index.js';
import type { GameEvent, Seat } from '../src/index.js';

describe('Module Packs & Seat-Scoped Fog-of-War', () => {
  it('validates all 5 built-in pure-TRPG Module Packs with full multiplayer casts cleanly', () => {
    expect(BUILTIN_MODULE_PACKS).toHaveLength(7);
    for (const mod of BUILTIN_MODULE_PACKS) {
      expect(() => ModulePackSchema.parse(mod)).not.toThrow();
      expect(mod.rulesetPackId).not.toBe('freeform-tavern');
      expect(validateModulePack(mod).valid).toBe(true);
      expect(mod.presetInvestigators.length).toBeGreaterThanOrEqual(3);
      expect(mod.presetInvestigators.every((inv) => Boolean(inv.notes?.trim()))).toBe(true);
    }
  });

  it('splits Markdown scenario into public scenes and locked gm_secret entries', () => {
    const md = `# 钟楼失踪案
## 故事背景与开场
大雨夜里，老钟楼的钟声在午夜两点突然自己敲响了十三下。
## 钟楼大厅
大厅中央垂着粗麻绳，地面上有泥泞脚印。
## 【GM秘密】地下齿轮室真相
地下齿轮室里藏着守夜人被替换后的日记本，未破解密码锁前禁止向玩家透露。`;

    const pack = parseMarkdownScenario(md);
    expect(pack.title).toBe('钟楼失踪案');
    expect(pack.clues).toHaveLength(1);
    expect(pack.loreEntries.some((l) => l.visibility === 'public')).toBe(true);
    const secret = pack.loreEntries.find((l) => l.visibility === 'gm_secret');
    expect(secret).toBeTruthy();
    expect(secret?.unlockClueId).toBe(pack.clues[0].id);
  });

  it('isolates seat_scoped clues and whispers across Seat A, Seat B, and public_narrator', () => {
    const gmSeat: Seat = { id: 'seat_gm', campaignId: 'c1', name: 'KP', role: 'gm', controllerType: 'human' };
    const init = Coc7eSubsetRuleset.createInitialState();
    const rng = new FixedDiceSource();

    const clueDrafts = Coc7eSubsetRuleset.adjudicate(
      init,
      {
        commandId: 'c_1',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: gmSeat.id,
        actionType: 'REVEAL_CLUE',
        payload: {
          clueId: 'clue_private',
          title: '私密纸条',
          summary: '只有林夏看到的真相',
          targetSeatId: 'seat_a'
        }
      },
      rng
    );

    const whisperDrafts = Coc7eSubsetRuleset.adjudicate(
      init,
      {
        commandId: 'c_2',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r1',
        seatId: 'seat_a',
        actionType: 'WHISPER',
        payload: {
          senderSeatId: 'seat_a',
          senderName: '林夏',
          targetSeatId: 'seat_gm',
          targetName: 'KP',
          text: '我想悄悄偷走这把钥匙不让赵阳看见'
        }
      },
      rng
    );

    const events: GameEvent[] = [
      {
        id: 'e1',
        campaignId: 'c1',
        revisionId: 'r1',
        seqInRev: 0,
        visibility: clueDrafts[0].visibility,
        visibleSeatId: clueDrafts[0].visibleSeatId,
        eventType: clueDrafts[0].eventType,
        payload: clueDrafts[0].payload,
        createdAt: '2026-12-10T00:00:00Z'
      },
      {
        id: 'e2',
        campaignId: 'c1',
        revisionId: 'r2',
        seqInRev: 0,
        visibility: whisperDrafts[0].visibility,
        visibleSeatId: whisperDrafts[0].visibleSeatId,
        eventType: whisperDrafts[0].eventType,
        payload: whisperDrafts[0].payload,
        createdAt: '2026-12-10T00:01:00Z'
      }
    ];

    const state = Coc7eSubsetRuleset.reduce(init, events[0]);

    // Seat A sees clue_private + their own sent whisper
    expect(filterEventsByAudience(events, 'player', 'seat_a').visible).toHaveLength(2);
    expect(projectWorldStateForAudience(state, 'player', 'seat_a').discoveredClues).toHaveLength(1);

    // Seat B sees NEITHER Seat A's scoped clue NOR Seat A's whisper to GM!
    expect(filterEventsByAudience(events, 'player', 'seat_b').visible).toHaveLength(0);
    expect(projectWorldStateForAudience(state, 'player', 'seat_b').discoveredClues).toHaveLength(0);

    // public_narrator sees NEITHER scoped clue NOR whisper!
    expect(filterEventsByAudience(events, 'public_narrator').visible).toHaveLength(0);
    expect(projectWorldStateForAudience(state, 'public_narrator').discoveredClues).toHaveLength(0);

    // GM sees everything
    expect(filterEventsByAudience(events, 'gm').visible).toHaveLength(2);
  });

  it('keeps all-secret Markdown openings neutral and propagates secrecy to nested headings', () => {
    const md = `# 绝密档案
## 【GM秘密】实验真相
SECRET_LAB_TEXT 不应出现在公开开场白中
### 补充细节：表面伪装
NESTED_UNDER_SECRET 同样必须保持私密`;

    const pack = parseMarkdownScenario(md);
    expect(pack.openingNarration).not.toContain('SECRET_LAB_TEXT');
    expect(pack.synopsis).not.toContain('SECRET_LAB_TEXT');
    expect(pack.characterCard.firstMes).not.toContain('SECRET_LAB_TEXT');
    expect(pack.openingNarration).not.toContain('NESTED_UNDER_SECRET');
    expect(pack.loreEntries.every((l) => l.visibility === 'gm_secret')).toBe(true);
    expect(pack.clues).toHaveLength(2);
  });

  it('overwrites earlier private clue wording when upgrading a clue to public', () => {
    const gmSeat: Seat = { id: 'seat_gm', campaignId: 'c1', name: 'KP', role: 'gm', controllerType: 'human' };
    const init = Coc7eSubsetRuleset.createInitialState();
    const rng = new FixedDiceSource();

    const privDraft = Coc7eSubsetRuleset.adjudicate(
      init,
      {
        commandId: 'c_p',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: gmSeat.id,
        actionType: 'REVEAL_CLUE',
        payload: {
          clueId: 'clue_x',
          title: '私密版本',
          summary: 'PRIVATE_CLUE_ONLY',
          targetSeatId: 'seat_a'
        }
      },
      rng
    )[0];

    const pubDraft = Coc7eSubsetRuleset.adjudicate(
      init,
      {
        commandId: 'c_pub',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r1',
        seatId: gmSeat.id,
        actionType: 'REVEAL_CLUE',
        payload: {
          clueId: 'clue_x',
          title: '公开版本',
          summary: 'PUBLIC_CLUE_TEXT',
          targetSeatId: null
        }
      },
      rng
    )[0];

    let state = Coc7eSubsetRuleset.reduce(init, { eventType: privDraft.eventType, payload: privDraft.payload });
    state = Coc7eSubsetRuleset.reduce(state, { eventType: pubDraft.eventType, payload: pubDraft.payload });
    expect(state.discoveredClues).toHaveLength(1);
    expect(state.discoveredClues[0].visibleSeatId).toBeNull();
    expect(state.discoveredClues[0].title).toBe('公开版本');
    expect(state.discoveredClues[0].summary).toBe('PUBLIC_CLUE_TEXT');
  });

  it('parses SealDice-style bonus/penalty dice modifiers in /rc and .rc commands', () => {
    const b1 = parseSlashCommand('/rc 侦查 b1', 'inv_1');
    expect(b1.kind).toBe('direct');
    if (b1.kind === 'direct') {
      expect(b1.payload.skillName).toBe('侦查');
      expect(b1.payload.bonusDice).toBe(1);
    }

    const p1 = parseSlashCommand('.rc 潜行 p2', 'inv_1');
    expect(p1.kind).toBe('direct');
    if (p1.kind === 'direct') {
      expect(p1.payload.skillName).toBe('潜行');
      expect(p1.payload.penaltyDice).toBe(2);
    }

    const cnBonus = parseSlashCommand('.rc 聆听 困难 奖励', 'inv_1');
    expect(cnBonus.kind).toBe('direct');
    if (cnBonus.kind === 'direct') {
      expect(cnBonus.payload.difficulty).toBe('hard');
      expect(cnBonus.payload.bonusDice).toBe(1);
    }
  });
});
