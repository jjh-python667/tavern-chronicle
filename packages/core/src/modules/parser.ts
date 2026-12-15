import { randomUUID } from 'node:crypto';
import { ModulePackSchema, type ModulePack } from './schema.js';

const META_OPEN = '<!-- trpg-module-meta';
const META_CLOSE = '-->';

export function serializeModuleToMarkdown(pack: ModulePack): string {
  const lines: string[] = [
    `# ${pack.title}`,
    '',
    `> ${pack.subtitle || pack.synopsis || 'TRPG Chronicle 模组包'}`,
    '',
    '## 开场与背景',
    pack.openingNarration,
    ''
  ];

  if (pack.locations.length > 0) {
    for (const loc of pack.locations) {
      lines.push(`## 地点：${loc.name}`);
      lines.push(loc.publicDescription);
      if (loc.connectedTo && loc.connectedTo.length > 0) {
        lines.push(`- 连通地点：${loc.connectedTo.join('、')}`);
      }
      if (loc.lockedByClueId) {
        lines.push(`- 解锁前置线索：${loc.lockedByClueId}`);
      }
      lines.push('');
      if (loc.gmNotes?.trim()) {
        lines.push(`### 【GM秘密】${loc.name} 备注`);
        lines.push(loc.gmNotes);
        lines.push('');
      }
    }
  }

  for (const clue of pack.clues) {
    lines.push(`## 【GM秘密】线索：${clue.title}`);
    lines.push(clue.summary);
    if (clue.triggerCondition) {
      lines.push(`- 触发条件：${clue.triggerCondition}`);
    }
    lines.push('');
  }

  for (const visibility of ['public', 'gm_only'] as const) {
    const clocks = (pack.clocks ?? []).filter((clock) => clock.visibility === visibility);
    if (clocks.length === 0) continue;
    lines.push(visibility === 'gm_only' ? '## 【GM秘密】进度时钟' : '## 进度时钟');
    for (const clock of clocks) lines.push(`- ${clock.title} (${clock.current}/${clock.max})`);
    lines.push('');
  }

  if (pack.destinyEvents && pack.destinyEvents.length > 0) {
    lines.push('## 命运事件');
    for (const card of pack.destinyEvents) {
      lines.push(`- ${card.title}（${card.kind}）${card.choices?.map((c) => c.label).join(' / ') ?? ''}`);
    }
    lines.push('');
  }

  if (pack.npcTracks && pack.npcTracks.length > 0) {
    lines.push('## 关键 NPC 关系');
    for (const npc of pack.npcTracks) {
      lines.push(`- ${npc.name} [${npc.attitude}]：${npc.publicSummary}`);
    }
    lines.push('');
  }

  const encoded = JSON.stringify(pack).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  lines.push(META_OPEN);
  lines.push(encoded);
  lines.push(META_CLOSE);
  lines.push('');
  return lines.join('\n');
}

const SECRET_HEADING_RE = /秘密|真相|黑幕|kp|gm|暗格|隐藏|幕后|结局/i;

function extractKeywords(heading: string, body: string): string[] {
  const cleaned = heading
    .replace(/【.*?】|\[.*?\]/g, ' ')
    .split(/[\s:：、，,·\-—/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 12);

  const quoted = Array.from(body.matchAll(/[「《]([^」》]{2,10})[」》]/g)).map((m) => m[1]);
  return Array.from(new Set([...cleaned, ...quoted])).slice(0, 6);
}

/**
 * Deterministic Markdown/TXT scenario splitter.
 * Separates public setting/scenes from GM-secret sections and automatically binds `unlockClueId` locks.
 */
export function parseMarkdownScenario(rawText: string, titleHint?: string): ModulePack {
  let source = rawText.replace(/\r\n/g, '\n');
  const openingMarker = Array.from(source.matchAll(/^<!-- trpg-module-meta[ \t]*$/gm)).at(-1);
  if (openingMarker) {
    const block = source.slice(openingMarker.index + openingMarker[0].length);
    const closingMarker = /^-->[ \t]*$/m.exec(block);
    if (closingMarker) {
      try {
        const parsed = ModulePackSchema.parse(JSON.parse(block.slice(0, closingMarker.index)));
        return titleHint?.trim() ? { ...parsed, title: titleHint.trim() } : parsed;
      } catch {
        // Read only the visible document if the structured data is malformed.
      }
    }
    source = source.slice(0, openingMarker.index);
  }

  const lines = source.split('\n');
  let title = titleHint?.trim() || '自定义导入副本';
  let firstH1Consumed = false;

  const sections: Array<{ heading: string; content: string; isSecret: boolean }> = [];
  let secretBlockLevel: number | null = null;
  let currentHeading = '背景与开场';
  let buffer: string[] = [];
  const flushSection = () => {
    const content = buffer.join('\n').trim();
    if (content) sections.push({ heading: currentHeading, content, isSecret: secretBlockLevel !== null });
  };

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1 && !firstH1Consumed) {
      if (!titleHint?.trim()) {
        title = h1[1].trim();
      }
      firstH1Consumed = true;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.+)$/);
    if (h) {
      flushSection();
      const level = h[1].length;
      if (secretBlockLevel !== null && level <= secretBlockLevel) secretBlockLevel = null;
      currentHeading = h[2].trim();
      if (SECRET_HEADING_RE.test(currentHeading)) secretBlockLevel ??= level;
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  flushSection();

  if (sections.length === 0) {
    sections.push({ heading: '剧本正文', content: '待补充模组描述', isSecret: false });
  }

  const publicSections = sections.filter((s) => !s.isSecret);
  const openingSec =
    publicSections.find((s) => /开场|简介|导语|背景/i.test(s.heading)) ?? publicSections[0] ?? null;

  const clues: ModulePack['clues'] = [];
  const loreEntries: ModulePack['loreEntries'] = [];
  const locations: ModulePack['locations'] = [];

  sections.forEach((sec, idx) => {
    const keys = extractKeywords(sec.heading, sec.content);
    if (sec.isSecret) {
      const clueId = `clue_mod_${idx + 1}`;
      clues.push({
        id: clueId,
        title: sec.heading.replace(/【.*?】/g, '').trim() || `线索 #${idx + 1}`,
        summary: sec.content.slice(0, 90) + (sec.content.length > 90 ? '…' : ''),
        triggerCondition: `通过调查或检定发现（关键词: ${keys.slice(0, 3).join('、') || '主动探索'}）`
      });
      loreEntries.push({
        title: `【GM秘密】${sec.heading}`,
        keys: keys.length > 0 ? keys : ['线索', '真相'],
        content: sec.content,
        visibility: 'gm_secret',
        unlockClueId: clueId,
        priority: 140,
        enabled: true,
        constant: false
      });
    } else {
      locations.push({
        id: `loc_mod_${idx + 1}`,
        name: sec.heading,
        publicDescription: sec.content.slice(0, 160),
        gmNotes: ''
      });
      loreEntries.push({
        title: sec.heading,
        keys: keys.length > 0 ? keys : [sec.heading],
        content: sec.content,
        visibility: 'public',
        unlockClueId: null,
        priority: 110,
        enabled: true,
        constant: publicSections[0]?.heading === sec.heading
      });
    }
  });

  const openingText = openingSec ? openingSec.content.slice(0, 420) : '调查即将开始，请等待守密人展开序幕。';
  const id = `mod_custom_${randomUUID().slice(0, 8)}`;

  return {
    id,
    version: '1.0.0',
    title,
    subtitle: '从剧本文本解析导入 · 支持单人/多人开黑',
    recommendedPlayers: '1-4人',
    estimatedDuration: '1.5-3小时',
    tags: ['导入剧本', 'CoC 7e'],
    rulesetPackId: 'coc7e-subset',
    defaultMode: 'ai_gm',
    synopsis: openingText.slice(0, 180),
    openingNarration: openingText,
    scene: {
      location: locations[0]?.name || '开场地点',
      time: '待定',
      tension: '悬疑探索'
    },
    characterCard: {
      id: `char_${id}`,
      name: `守密人 · ${title}`,
      description: openingText.slice(0, 180),
      personality: '紧扣导入模组设定，严谨把握秘密揭示节奏。',
      scenario: openingText,
      firstMes: openingText,
      mesExample: '',
      narrativeGuidance: '根据在场玩家行动推进剧情，未触发线索锁前严禁泄露 GM 秘密段落。'
    },
    presetInvestigators: [],
    aiNpcs: [],
    locations,
    clues,
    clocks: [],
    npcTracks: [],
    loreEntries
  };
}
