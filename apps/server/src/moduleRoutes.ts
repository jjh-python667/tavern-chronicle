import type { FastifyInstance, FastifyRequest } from 'fastify';
import mammoth from 'mammoth';
import { z } from 'zod';
import {
  CampaignModeSchema, CampaignPlayStyleSchema, DeductionDifficultySchema,
  ModulePackSchema, TUTORIAL_MODULE_PACK, parseMarkdownScenario,
  serializeModuleToMarkdown, validateModulePack, type ModulePack
} from '@tavern/core';
import { NotFoundError, type Repository, ValidationFailedError } from './db/repository.js';

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function htmlToScenarioMarkdown(html: string): string {
  const withHeadings = html
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, t) => `\n# ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, t) => `\n## ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, (_, t) => `\n### ${t.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<\/(p|div|li|tr|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(withHeadings)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function registerModuleRoutes(
  app: FastifyInstance,
  repo: Repository,
  assertHost: (req: FastifyRequest) => void,
  requireHost: (req: FastifyRequest) => Promise<void>
): void {
  app.get('/api/modules', async (req) => {
    assertHost(req);
    return { modules: repo.listModulePacks() };
  });

  app.post('/api/modules/validate', { onRequest: requireHost }, async (req, reply) => {
    const parsed = ModulePackSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue?.path.join('.');
      const error = path ? `模组字段 ${path} 无效：${issue.message}` : '模组结构校验失败';
      return reply.status(400).send({
        error,
        valid: false,
        issues: [{ severity: 'error', code: 'SCHEMA_INVALID', message: error }]
      });
    }
    return validateModulePack(parsed.data);
  });

  app.post('/api/modules/serialize-markdown', { onRequest: requireHost }, async (req) => {
    const pack = ModulePackSchema.parse(req.body);
    return { markdown: serializeModuleToMarkdown(pack) };
  });

  app.post('/api/modules/import', async (req) => {
    assertHost(req);
    const Body = z.object({
      kind: z.enum(['module_json', 'markdown', 'docx_base64']),
      payload: z.unknown(),
      titleHint: z.string().optional()
    });
    const b = Body.parse(req.body);
    let pack: ModulePack;
    if (b.kind === 'module_json') {
      if (!b.payload || typeof b.payload !== 'object' || Array.isArray(b.payload)) {
        throw new ValidationFailedError('模组 JSON 格式无效：顶层必须为合法的模组对象，已安全中止导入。');
      }
      const rawJsonSize = Buffer.byteLength(JSON.stringify(b.payload), 'utf8');
      if (rawJsonSize > 4 * 1024 * 1024) {
        throw new ValidationFailedError('模组 JSON 体积超过 4 MiB 上限，已安全中止导入。');
      }
      const parsedMod = ModulePackSchema.safeParse(b.payload);
      if (!parsedMod.success) {
        throw new ValidationFailedError('模组 JSON 格式无效或缺少必要字段，已安全中止导入，未改动现有数据。');
      }
      pack = parsedMod.data;
    } else if (b.kind === 'docx_base64') {
      if (typeof b.payload !== 'string') {
        throw new ValidationFailedError('Word (.docx) 内容格式无效，请重新选择有效文件。');
      }
      const b64 = b.payload.replace(/^data:[^;]+;base64,/, '').trim();
      if (!b64) throw new ValidationFailedError('DOCX 文件内容不能为空');
      if (b64.length > Math.ceil((8 * 1024 * 1024 * 4) / 3) + 128) {
        throw new ValidationFailedError('Word (.docx) 文件超过 8 MiB 上限，已安全中止导入。');
      }
      const buf = Buffer.from(b64, 'base64');
      if (buf.length > 8 * 1024 * 1024) {
        throw new ValidationFailedError('Word (.docx) 文件超过 8 MiB 上限，已安全中止导入。');
      }
      // Valid .docx files are ZIP containers beginning with PK\x03\x04
      if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
        throw new ValidationFailedError('Word (.docx) 文件已损坏或不是有效的 .docx 文档，已安全中止导入，未改动现有数据。');
      }
      let md = '';
      try {
        const result = await mammoth.convertToHtml({ buffer: buf });
        md = htmlToScenarioMarkdown(result.value);
      } catch {
        throw new ValidationFailedError('Word (.docx) 文件已损坏或格式不受支持，已安全中止导入，未改动现有数据。');
      }
      if (!md.trim()) throw new ValidationFailedError('未能从 DOCX 文档中提取出可读正文');
      pack = parseMarkdownScenario(md, b.titleHint);
    } else {
      if (typeof b.payload !== 'string') {
        throw new ValidationFailedError('剧本文本格式无效，请传入纯文本内容。');
      }
      const rawText = b.payload;
      if (!rawText.trim()) throw new ValidationFailedError('剧本文本不能为空');
      if (Buffer.byteLength(rawText, 'utf8') > 2 * 1024 * 1024) {
        throw new ValidationFailedError('剧本文本超过 2 MiB 上限，已安全中止导入，未改动现有数据。');
      }
      pack = parseMarkdownScenario(rawText, b.titleHint);
    }
    const saved = repo.saveCustomModulePack(pack);
    return { module: saved };
  });

  app.post('/api/modules/:moduleId/launch', async (req) => {
    assertHost(req);
    const { moduleId } = req.params as { moduleId: string };
    const Body = z.object({
      name: z.string().optional(),
      mode: CampaignModeSchema.optional(),
      playStyle: CampaignPlayStyleSchema.optional(),
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional()
    });
    const b = Body.parse(req.body ?? {});
    const mod = repo.getModulePack(moduleId);
    if (!mod) throw new NotFoundError(`找不到模组包: ${moduleId}`);
    const campaign = repo.createCampaignFromModule({
      modulePack: mod,
      name: b.name,
      mode: b.mode,
      playStyle: b.playStyle,
      directorEnabled: b.directorEnabled,
      deductionDifficulty: b.deductionDifficulty
    });
    return { campaign };
  });

  app.post('/api/tutorial/launch', async (req) => {
    assertHost(req);
    const Body = z.object({
      playStyle: CampaignPlayStyleSchema.optional(),
      directorEnabled: z.boolean().optional(),
      deductionDifficulty: DeductionDifficultySchema.optional()
    });
    const b = Body.parse(req.body ?? {});
    const campaign = repo.createCampaignFromModule({
      modulePack: TUTORIAL_MODULE_PACK,
      name: TUTORIAL_MODULE_PACK.title,
      mode: 'ai_gm',
      playStyle: b.playStyle ?? 'story',
      directorEnabled: b.directorEnabled,
      deductionDifficulty: b.deductionDifficulty
    });
    return { campaign };
  });
}
