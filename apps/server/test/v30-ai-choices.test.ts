import { describe, expect, it } from 'vitest';
import type { WorldState } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import type { LlmAdapter } from '../src/llm/adapter.js';
import {
  CHOICE_BLOCK_END,
  CHOICE_BLOCK_START,
  buildReactiveChoicesFallback,
  createChoiceStreamFilter,
  extractSuggestedChoices,
  guardAgainstRailroadedNarration
} from '../src/llm/quality.js';

describe('v3.0 AI real-time contextual choices pipeline', () => {
  it('extracts and strips trailing <<<CHOICES>>> JSON cleanly even with fences or truncation', () => {
    const raw = [
      '煤油灯的火苗猛地一跳，账簿折页间露出一枚带着蜡渍的铜钥匙。',
      '',
      CHOICE_BLOCK_START,
      '```json',
      JSON.stringify([
        { label: '细看钥匙齿纹', tag: '调查', actionText: '借着灯光细看铜钥匙齿纹与磨损处。', risk: 'safe' },
        { label: '追问陈伯来历', tag: '交涉', actionText: '举起钥匙轻声询问陈伯是否认得它。', risk: 'moderate' },
        { label: '立刻试开后门', tag: '果断', actionText: '握紧钥匙直奔后门锁孔试探。', risk: 'risky' }
      ]),
      '```',
      CHOICE_BLOCK_END
    ].join('\n');

    const { prose, choices } = extractSuggestedChoices(raw);
    expect(prose).toBe('煤油灯的火苗猛地一跳，账簿折页间露出一枚带着蜡渍的铜钥匙。');
    expect(prose).not.toContain('<<<');
    expect(choices).toHaveLength(3);
    expect(choices[0].label).toBe('细看钥匙齿纹');
    expect(choices[2].risk).toBe('risky');

    // Unclosed / truncated trailing choices block still gets stripped cleanly without leaking markers
    const truncated = `风声穿过门缝。\n${CHOICE_BLOCK_START}[{\"label\":\"未写完`;
    const tRes = extractSuggestedChoices(truncated);
    expect(tRes.prose).toBe('风声穿过门缝。');
    expect(tRes.choices).toEqual([]);

    const guarded = guardAgainstRailroadedNarration(raw, { sceneChangedThisTurn: false });
    expect(guarded).not.toContain(CHOICE_BLOCK_START);
  });

  it('stream filter suppresses <<<CHOICES>>> cleanly across arbitrary chunk boundaries', () => {
    const emitted: string[] = [];
    const filter = createChoiceStreamFilter((d) => emitted.push(d));
    const full = `雨滴打在玻璃窗上，阴影微微一动。\n${CHOICE_BLOCK_START}[{"label":"贴近窗边","tag":"调查","actionText":"贴近窗边观察"}]${CHOICE_BLOCK_END}`;

    // Push 3 chars at a time to deliberately split <<<CHOICES>>> across boundaries
    for (let i = 0; i < full.length; i += 3) {
      filter.push(full.slice(i, i + 3));
    }
    filter.flush();

    const joined = emitted.join('');
    expect(joined).toBe('雨滴打在玻璃窗上，阴影微微一动。\n');
    expect(joined).not.toContain('<<<');
    expect(joined).not.toContain('贴近窗边');
  });

  it('fallback reactive choices adapt to scene prose without leaking secrets', () => {
    const state = {
      round: 1,
      rulesetPackId: 'coc7e-subset',
      scene: { location: '一楼值班室', time: '23:45', tension: '诡谲' },
      investigators: {},
      discoveredClues: [],
      handouts: [],
      secretNotes: [],
      establishedFacts: [],
      clocks: [],
      npcs: [],
      sceneDarkness: true
    } as unknown as WorldState;
    const choices = buildReactiveChoicesFallback({
      projectedState: state,
      prose: '远处门缝后传来细碎的脚步声，墙角的配电钟表微微震颤。',
      rulesetPackId: 'coc7e-subset',
      lastEventTypes: ['DIALOGUE_SPOKEN']
    });
    expect(choices.length).toBe(4);
    expect(choices.some((c) => c.tag === '照明' || c.tag === '听声')).toBe(true);
  });

  it('TurnOrchestrator strips <<<CHOICES>>> from SSE deltas & DB while returning structured suggestedChoices', async () => {
    const customNarrator: LlmAdapter = {
      modelId: 'test-live-choices-model',
      async proposeIntent() {
        return { actionType: 'SPEAK', payload: {} };
      },
      async streamNarration(_input, onDelta) {
        const full = [
          '玻璃柜下方的木缝里泛出一丝微弱反光，街角同时传来沉重的脚步声。',
          `${CHOICE_BLOCK_START}[{"label":"撬开柜底木缝","tag":"调查","actionText":"蹲下用小刀拨开玻璃柜底的木缝。","risk":"moderate"},{"label":"闪到门后听动静","tag":"隐蔽","actionText":"立刻退到门框阴影里听清街角脚步声去向。","risk":"safe"},{"label":"推门冲上街拦截","tag":"果断","actionText":"猛地推开铺门朝脚步声方向追去。","risk":"risky"},{"label":"招呼陈伯一起看","tag":"交涉","actionText":"低声唤来陈伯，指着木缝反光询问原委。","risk":"safe"}]${CHOICE_BLOCK_END}`
        ].join('\n');
        for (let i = 0; i < full.length; i += 5) {
          onDelta(full.slice(i, i + 5));
        }
        return full;
      },
      async testConnection() {
        return { ok: true, detail: 'ok' };
      }
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      adapterOverride: { narrator: customNarrator, gmIntent: customNarrator }
    });
    try {
      const launched = (
        await app.inject({
          method: 'POST',
          url: '/api/modules/mod_midnight_dorm_404/launch',
          payload: { mode: 'ai_gm', playStyle: 'classic' }
        })
      ).json();
      const campaignId = launched.campaign.id as string;
      const branchId = launched.campaign.activeBranchId as string;
      const headRevisionId = repo.getBranch(branchId)!.headRevisionId;

      const deltas: string[] = [];
      let doneData: Record<string, unknown> | null = null;

      await orchestrator.executeTurn(
        {
          campaignId,
          branchId,
          expectedRevisionId: headRevisionId,
          input: '我贴近玻璃柜仔细张望四周动静',
          beginnerMode: true
        },
        (pkt) => {
          if (pkt.event === 'narration_delta') {
            deltas.push(String((pkt.data as { delta?: string }).delta ?? ''));
          } else if (pkt.event === 'done') {
            doneData = pkt.data as Record<string, unknown>;
          }
        }
      );

      expect(deltas.join('')).not.toContain('<<<');
      expect(doneData).not.toBeNull();
      const nar = (doneData as unknown as { narration: { content: string } }).narration;
      expect(nar.content).toContain('玻璃柜下方');
      expect(nar.content).not.toContain('<<<CHOICES>>>');

      const doneChoices = (doneData as unknown as { suggestedChoices: Array<{ label: string }> }).suggestedChoices;
      expect(doneChoices).toHaveLength(4);
      expect(doneChoices[0].label).toBe('撬开柜底木缝');

      const view = orchestrator.getCampaignView(campaignId, branchId, 'player');
      expect(view.suggestedChoices).toHaveLength(4);
      expect(view.suggestedChoices[1].label).toBe('闪到门后听动静');
    } finally {
      await app.close();
    }
  });
});
