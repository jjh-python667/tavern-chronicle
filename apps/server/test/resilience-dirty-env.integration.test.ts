import { describe, expect, it } from 'vitest';
import { MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';

describe('Dirty-environment server hardening & validation', () => {
  it('strips spaces, newlines, and Bearer prefixes when saving and testing settings', async () => {
    const { app } = await createServerApp({ dbPath: ':memory:' });
    try {
      const saveRes = await app.inject({
        method: 'PUT',
        url: '/api/settings',
        payload: {
          provider: 'mock',
          baseUrl: '  https://api.deepseek.com/v1\r\n  ',
          apiKey: '  Bearer sk-clean-me-123456 \n',
          model: '  mock-chronicle\r\n ',
          gmIntentApiKey: ' Bearer Bearer sk-judge-clean-789\n',
          savedPresets: [
            {
              id: 'preset-dirty',
              name: '  测试预设  ',
              provider: 'openai-compat',
              baseUrl: ' https://api.siliconflow.cn/v1 \n',
              apiKey: '"Bearer sk-preset-clean-000"\r\n',
              model: ' Qwen/Qwen2.5-72B-Instruct \r\n'
            }
          ]
        }
      });
      expect(saveRes.statusCode).toBe(200);
      const saved = saveRes.json().settings;
      expect(saved.baseUrl).toBe('https://api.deepseek.com/v1');
      expect(saved.apiKey).toBe('sk-clean-me-123456');
      expect(saved.model).toBe('mock-chronicle');
      expect(saved.gmIntentApiKey).toBe('sk-judge-clean-789');
      expect(saved.savedPresets[0].apiKey).toBe('sk-preset-clean-000');

      const testRes = await app.inject({
        method: 'POST',
        url: '/api/settings/test',
        payload: {
          provider: 'mock',
          baseUrl: '  https://api.deepseek.com/v1\n',
          apiKey: ' Bearer sk-test-clean-123\r\n',
          model: ' mock-chronicle\n'
        }
      });
      expect(testRes.statusCode).toBe(200);
      expect(testRes.json().ok).toBe(true);
    } finally {
      await app.close();
    }
  });

  it('rejects corrupt .docx, invalid module JSON, oversized markdown, bad archives, and invalid cards cleanly without mutating existing data', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      const seeded = repo.createCampaignFromModule({
        modulePack: MODULE_MIDNIGHT_DORM_404,
        name: '守恒基准局',
        mode: 'ai_gm'
      });
      const initialModules = (await app.inject({ method: 'GET', url: '/api/modules' })).json().modules.length;
      const initialCampaigns = (await app.inject({ method: 'GET', url: '/api/campaigns' })).json().campaigns.length;

      // 1a. Non-object module_json
      const badJsonShape = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: { kind: 'module_json', payload: ['not', 'an', 'object'] }
      });
      expect(badJsonShape.statusCode).toBe(400);
      expect(badJsonShape.json().error).toContain('模组 JSON 格式无效');

      // 1b. Missing required fields in module_json
      const missingFields = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: { kind: 'module_json', payload: { title: '缺字段模组' } }
      });
      expect(missingFields.statusCode).toBe(400);
      expect(missingFields.json().error).toContain('已安全中止导入');

      // 2a. Corrupt .docx without ZIP magic header
      const nonZipDocx = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: {
          kind: 'docx_base64',
          payload: Buffer.from('NOT_A_VALID_DOCX_CONTENT', 'utf8').toString('base64'),
          titleHint: '损坏文档'
        }
      });
      expect(nonZipDocx.statusCode).toBe(400);
      expect(nonZipDocx.json().error).toContain('Word (.docx)');

      // 2b. Corrupt .docx starting with PK\x03\x04 ZIP header but invalid container
      const brokenZipDocx = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: {
          kind: 'docx_base64',
          payload: Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('CORRUPT_ZIP_BODY')]).toString('base64'),
          titleHint: '假ZIP文档'
        }
      });
      expect(brokenZipDocx.statusCode).toBe(400);
      expect(brokenZipDocx.json().error).toContain('Word (.docx)');

      // 3. Oversized markdown (> 2 MiB)
      const hugeMarkdown = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: {
          kind: 'markdown',
          payload: '# 巨大剧本\n' + '甲'.repeat(2 * 1024 * 1024 + 512),
          titleHint: '超大剧本'
        }
      });
      expect(hugeMarkdown.statusCode).toBe(400);
      expect(hugeMarkdown.json().error).toContain('2 MiB');

      // 4. Corrupt / empty / invalid base64 .trpgarchive
      const emptyArchive = await app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        payload: { archiveBase64: '' }
      });
      expect(emptyArchive.statusCode).toBe(400);
      expect(emptyArchive.json().error).toContain('存档文件');

      const badArchive = await app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        payload: { archiveBase64: Buffer.from('corrupt-gzip-archive-bytes').toString('base64') }
      });
      expect(badArchive.statusCode).toBe(400);

      // 5. Malformed character card JSON, broken PNG card & worldinfo JSON
      const badCard = await app.inject({
        method: 'POST',
        url: '/api/cards/import',
        payload: {
          kind: 'card_json',
          payload: ['not-a-valid-card-object'],
          createCampaign: true
        }
      });
      expect(badCard.statusCode).toBe(400);
      expect(badCard.json().error).toContain('已安全中止导入');

      const badPngCard = await app.inject({
        method: 'POST',
        url: '/api/cards/import',
        payload: {
          kind: 'png_base64',
          payload: Buffer.from('not-a-real-png-card').toString('base64'),
          createCampaign: true
        }
      });
      expect(badPngCard.statusCode).toBe(400);
      expect(badPngCard.json().error).toContain('已安全中止导入');

      const badWorld = await app.inject({
        method: 'POST',
        url: '/api/cards/import',
        payload: {
          kind: 'worldinfo_json',
          payload: 'not-an-object',
          targetCampaignId: seeded.id,
          createCampaign: false
        }
      });
      expect(badWorld.statusCode).toBe(400);
      expect(badWorld.json().error).toContain('已安全中止导入');

      // Assert zero mutation to existing data
      const afterModules = (await app.inject({ method: 'GET', url: '/api/modules' })).json().modules.length;
      const afterCampaigns = (await app.inject({ method: 'GET', url: '/api/campaigns' })).json().campaigns.length;
      expect(afterModules).toBe(initialModules);
      expect(afterCampaigns).toBe(initialCampaigns);
    } finally {
      await app.close();
    }
  });

  it('keeps duplicate actionId submissions idempotent so revision advances only once', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({
        modulePack: MODULE_MIDNIGHT_DORM_404,
        mode: 'ai_gm'
      });
      const initialState = (await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/state?audience=gm` })).json();
      const initialTimelineLen = initialState.timeline.length;
      const expectedRev = initialState.activeBranch.headRevisionId;
      const sharedActionId = 'act_double_click_guard_01';

      const first = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: expectedRev,
          actionId: sharedActionId,
          input: '小心推开宿舍门查看门牌与门锁。'
        }
      });
      expect(first.statusCode).toBe(200);

      const second = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: expectedRev,
          actionId: sharedActionId,
          input: '小心推开宿舍门查看门牌与门锁。'
        }
      });
      expect(second.statusCode).toBe(200);
      expect(first.body).toContain('event:');
      expect(second.body).toContain('event:');

      const afterState = (await app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/state?audience=gm` })).json();
      expect(afterState.timeline.length).toBe(initialTimelineLen + 1);
      expect(afterState.activeBranch.headRevisionId).not.toBe(expectedRev);
    } finally {
      await app.close();
    }
  });
});
