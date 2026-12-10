import { randomUUID } from 'node:crypto';
import type { CharacterCard, LoreEntry } from '../types.js';
import { extractPngTextChunks } from './png-chunk.js';

function decodeBase64Json(b64: string): unknown {
  const bytes = Buffer.from(b64, 'base64');
  return JSON.parse(bytes.toString('utf8'));
}

export type ImportedLoreDraft = Omit<LoreEntry, 'id' | 'campaignId'>;

function normalizeBookEntries(book: unknown): ImportedLoreDraft[] {
  if (!book || typeof book !== 'object') return [];
  const rawEntries = (book as { entries?: unknown }).entries;
  const list: Array<Record<string, unknown>> = Array.isArray(rawEntries)
    ? rawEntries
    : rawEntries && typeof rawEntries === 'object'
      ? Object.values(rawEntries as Record<string, Record<string, unknown>>)
      : [];

  return list
    .filter((e) => e && typeof e === 'object' && typeof e.content === 'string')
    .map((e, idx) => ({
      title: String(e.comment || e.name || e.title || `世界书条目 #${idx + 1}`),
      keys: Array.isArray(e.keys)
        ? e.keys.map(String)
        : Array.isArray(e.key)
          ? e.key.map(String)
          : [],
      secondaryKeys: Array.isArray(e.secondary_keys) ? e.secondary_keys.map(String) : [],
      content: String(e.content ?? ''),
      visibility: e.visibility === 'gm_secret' ? 'gm_secret' : 'public',
      unlockClueId: typeof e.unlockClueId === 'string' ? e.unlockClueId : null,
      priority: (() => {
        const rawP = Number(e.insertion_order ?? e.priority ?? e.order ?? 100);
        return Number.isFinite(rawP) ? Math.trunc(rawP) : 100;
      })(),
      enabled: e.enabled !== false && e.disable !== true,
      constant: Boolean(e.constant)
    }));
}

export function importWorldInfoJson(data: unknown): ImportedLoreDraft[] {
  if (Array.isArray(data)) {
    return normalizeBookEntries({ entries: data });
  }
  return normalizeBookEntries(data);
}

export function importCharacterCard(
  input: { kind: 'png'; bytes: Uint8Array } | { kind: 'json'; data: unknown }
): {
  character: CharacterCard;
  loreEntries: ImportedLoreDraft[];
} {
  let raw: Record<string, unknown>;
  let avatarDataUrl: string | null = null;

  if (input.kind === 'png') {
    const chunks = extractPngTextChunks(input.bytes);
    const encoded = chunks.ccv3 || chunks.chara;
    if (!encoded) {
      throw new Error('PNG 中未找到 ccv3 或 chara 角色卡数据块');
    }
    const decoded = decodeBase64Json(encoded);
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
      throw new Error('PNG 中的角色卡 JSON 结构无效');
    }
    raw = decoded as Record<string, unknown>;
    avatarDataUrl = `data:image/png;base64,${Buffer.from(input.bytes).toString('base64')}`;
  } else {
    if (!input.data || typeof input.data !== 'object' || Array.isArray(input.data)) {
      throw new Error('无效的角色卡 JSON');
    }
    raw = input.data as Record<string, unknown>;
  }

  const specStr = String(raw.spec ?? '');
  const isV3 = specStr === 'chara_card_v3';
  const isV2 = specStr === 'chara_card_v2' || (!isV3 && raw.data && typeof raw.data === 'object');
  const dataObj = ((isV3 || isV2) && raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, unknown>;

  const specVersion: CharacterCard['specVersion'] = isV3 ? 'v3' : isV2 ? 'v2' : 'v1';

  const narrativeGuidance = [
    typeof dataObj.system_prompt === 'string' ? dataObj.system_prompt : '',
    typeof dataObj.post_history_instructions === 'string' ? dataObj.post_history_instructions : ''
  ]
    .filter(Boolean)
    .join('\n');

  const baseExtensions =
    dataObj.extensions && typeof dataObj.extensions === 'object'
      ? { ...(dataObj.extensions as Record<string, unknown>) }
      : {};
  const altGreetings = Array.isArray(dataObj.alternate_greetings)
    ? dataObj.alternate_greetings.map((s) => String(s ?? '').trim()).filter(Boolean)
    : [];
  if (altGreetings.length > 0 && !baseExtensions.alternate_greetings) {
    baseExtensions.alternate_greetings = altGreetings;
  }

  const character: CharacterCard = {
    id: `char_${randomUUID().slice(0, 8)}`,
    name: String(dataObj.name ?? '未命名角色'),
    avatarDataUrl,
    description: String(dataObj.description ?? ''),
    personality: String(dataObj.personality ?? ''),
    scenario: String(dataObj.scenario ?? ''),
    firstMes: String(dataObj.first_mes ?? ''),
    mesExample: String(dataObj.mes_example ?? ''),
    narrativeGuidance,
    rawExtensions: baseExtensions,
    specVersion
  };

  const loreEntries = normalizeBookEntries(dataObj.character_book);
  return { character, loreEntries };
}
