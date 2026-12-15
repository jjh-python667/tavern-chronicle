import { describe, expect, it } from 'vitest';
import { BUILTIN_MODULE_PACKS, validateModulePack } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { loadCommunityModulePacks } from '../src/modules/community.js';

describe('Community Expansion Modules Integration (20 playable worlds)', () => {
  it('loads all 20 community modules cleanly with zero validation issues and serves them alongside official presets', async () => {
    const community = loadCommunityModulePacks();
    expect(community.length).toBe(20);
    expect(community.filter((m) => m.rulesetPackId === 'coc7e-subset').length).toBe(10);
    expect(community.filter((m) => m.rulesetPackId === 'dnd5e-subset').length).toBe(10);

    for (const pack of community) {
      const report = validateModulePack(pack);
      expect(report.valid, `${pack.id}: ${JSON.stringify(report.issues)}`).toBe(true);
      expect(report.issues, `${pack.id} warnings`).toEqual([]);
      expect((pack.destinyEvents ?? []).length).toBeGreaterThanOrEqual(2);
      expect((pack.deductions ?? []).length).toBeGreaterThanOrEqual(2);
    }

    const { app } = await createServerApp({ dbPath: ':memory:', hubOptions: { heartbeatIntervalMs: 0 } });
    try {
      const listRes = await app.inject({ method: 'GET', url: '/api/modules' });
      expect(listRes.statusCode).toBe(200);
      const modules = listRes.json().modules as Array<{ id: string; source: string; isBuiltin: boolean }>;
      expect(modules.filter((m) => m.source === 'official').length).toBe(BUILTIN_MODULE_PACKS.length);
      expect(modules.filter((m) => m.source === 'community').length).toBe(20);
    } finally {
      await app.close();
    }
  });

  it('launches CoC & D&D community modules via HTTP API and enforces Fog of War on gm_only clocks & gmAgenda', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      for (const modId of ['mod_comm_kowloon_1989', 'mod_comm_amber_heist']) {
        const launchRes = await app.inject({
          method: 'POST',
          url: `/api/modules/${modId}/launch`,
          payload: { mode: 'ai_gm', playStyle: 'classic' }
        });
        expect(launchRes.statusCode).toBe(200);
        const { campaign } = launchRes.json() as { campaign: { id: string; activeBranchId: string } };
        const view = orchestrator.getCampaignView(campaign.id, campaign.activeBranchId, 'player');
        const invs = Object.values(view.projectedState.investigators);
        expect(invs.length).toBeGreaterThanOrEqual(3);
        expect((view.projectedState.clocks ?? []).every((c) => c.visibility !== 'gm_only')).toBe(true);
        const rawPack = repo.getModulePack(modId)!;
        const playerJson = JSON.stringify(view);
        for (const npc of rawPack.npcTracks ?? []) {
          if (npc.gmAgenda) {
            expect(playerJson).not.toContain(npc.gmAgenda);
          }
        }
      }
    } finally {
      await app.close();
    }
  });
});
