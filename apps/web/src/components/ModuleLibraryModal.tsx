import { useEffect, useState } from 'react';
import type { ModuleValidationReport } from '@tavern/core';
import { BookOpenCheck, Check, Copy, Download, ExternalLink, FileText, Play, Sparkles, Upload, Users, X } from 'lucide-react';
import { apiJson, copyTextSafe, generateClientId } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, ModuleListItem, ModulePack } from '../types/api';
import { MODE_EXPLAINERS } from '../utils/beginnerGuide';
import { ModuleEditor } from './ModuleEditor';

const editorActionClass = 'rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-2.5 py-2 hover:border-[var(--accent)] disabled:opacity-50';

function createModuleDraft(): ModulePack {
  return {
    id: generateClientId('mod_custom'), version: '1.0.0', title: '未命名模组', subtitle: '',
    recommendedPlayers: '1–4 人', estimatedDuration: '2 小时', tags: [], rulesetPackId: 'coc7e-subset',
    defaultMode: 'ai_gm', synopsis: '', openingNarration: '', scene: { location: '', time: '当晚', tension: '探索中' },
    characterCard: {
      id: generateClientId('char_custom'), name: '主持人', description: '', personality: '',
      scenario: '', firstMes: '', mesExample: '', narrativeGuidance: ''
    },
    presetInvestigators: [], aiNpcs: [], locations: [], clues: [], clocks: [], npcTracks: [], loreEntries: []
  };
}

function downloadDraft(content: string, mimeType: string, title: string, suffix: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title.trim().replace(/[<>:"/\\|?*]/g, '-') || '模组'}${suffix}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const SCENARIO_MD_TEMPLATE = `# 雾夜钟楼异响
## 开场与背景
深夜十一点，老城区钟楼在断电多年后突然敲响了第十三声。你们受托带着手电与录音设备前来查看。
## 公开线索：一楼门卫室
门卫桌上的日志停留在三年前的今天，最后一页被红笔圈出了「地下室共鸣箱」。
## 【GM秘密】地下室的真正来源
地下室里没有机械齿轮，而是一具被铜线缠绕的古旧音叉阵列。成功通过【聆听】或【神秘学】后可对指定同学解锁此条目。`;

const OPEN_SOURCE_SCENARIO_CATALOG = [
  {
    name: 'anamaxlec/COC-TRPG-Skill',
    url: 'https://github.com/anamaxlec/COC-TRPG-Skill',
    tag: '中文 CoC 7e · 短模组',
    desc: '面向中文玩家的 CoC 7e Agent 规则技能与短模组参考（含《古城诡秘》等）。'
  },
  {
    name: 'xingfanxia/COC_Campaigns',
    url: 'https://github.com/xingfanxia/COC_Campaigns',
    tag: '中文模组索引',
    desc: '按年代与类型整理的简体中文克苏鲁跑团战役与模组索引库。'
  },
  {
    name: 'Bluebear171/coc_adv_index',
    url: 'https://github.com/Bluebear171/coc_adv_index',
    tag: 'CoC 模组列表',
    desc: '社区维护的 CoC 原创与汉化模组分类检索表。'
  },
  {
    name: 'stories-with-dice/cthulhu_eternal_srd',
    url: 'https://github.com/stories-with-dice/cthulhu_eternal_srd',
    tag: 'd100 SRD 开放规则',
    desc: '与 CoC 7e 同源的 d100 调查恐怖开放系统参考文档，适合二创商用/开源剧本。'
  },
  {
    name: 'danntesilva/tabletop-lab',
    url: 'https://github.com/danntesilva/tabletop-lab',
    tag: 'CC-BY-4.0 剧本',
    desc: 'MIT / CC-BY-4.0 开源结构化悬疑与调查剧本仓库，可直接参考或改编导入。'
  },
  {
    name: 'bombasticSlacks/Aspirant',
    url: 'https://github.com/bombasticSlacks/Aspirant',
    tag: 'CC-BY-SA-4.0 Markdown',
    desc: '全仓库采用结构化 Markdown 编写的开源奇幻跑团规则与世界设定。'
  },
  {
    name: 'Obsidian-TTRPG-Community / OSE Markdown',
    url: 'https://github.com/Obsidian-TTRPG-Community/Old-School-Essentials-Markdown',
    tag: 'Markdown 地城模板',
    desc: '标准 Markdown 格式的地下城与怪物资料集，适合参照分节拆解入库。'
  },
  {
    name: '魔都模组站 (cnmods.net)',
    url: 'https://www.cnmods.net',
    tag: '中文跑团社区',
    desc: '国内最大中文跑团模组共享站；下载剧本后粘贴进左侧「TXT·MD 拆解」即可一键加锁导入。'
  }
];

function previewMarkdownSplit(raw: string): { publicCount: number; secretCount: number } {
  const secretRe = /秘密|真相|黑幕|kp|gm|暗格|隐藏|幕后|结局/i;
  let secretBlockLevel: number | null = null;
  let publicCount = 0;
  let secretCount = 0;
  for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
    const h = line.match(/^(#{1,4})\s+(.+)$/);
    if (!h) continue;
    const level = h[1].length;
    const heading = h[2].trim();
    if (level === 1 && publicCount === 0 && secretCount === 0 && !secretRe.test(heading)) continue;
    if (secretBlockLevel !== null && level <= secretBlockLevel) secretBlockLevel = null;
    const selfSecret = secretRe.test(heading);
    if (selfSecret && secretBlockLevel === null) secretBlockLevel = level;
    if (selfSecret || secretBlockLevel !== null) secretCount += 1;
    else publicCount += 1;
  }
  return { publicCount, secretCount };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join(''));
}

export function ModuleLibraryModal({ onClose }: { onClose: () => void }) {
  const { modules, activeCampaignId, loadModules, launchModule, importModule, exportCurrentModule } = useAppStore();
  const [tab, setTab] = useState<'browse' | 'import' | 'editor' | 'resources'>('browse');
  const [launchModeByMod, setLaunchModeByMod] = useState<Record<string, CampaignMode>>({});
  const [mdText, setMdText] = useState('');
  const [mdTitle, setMdTitle] = useState('');
  const [copiedTpl, setCopiedTpl] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editorDraft, setEditorDraft] = useState(createModuleDraft);
  const [sourceModuleId, setSourceModuleId] = useState('');
  const [validationReport, setValidationReport] = useState<ModuleValidationReport | null>(null);

  useEffect(() => {
    void loadModules().catch((err) => setError(err instanceof Error ? err.message : '无法加载模组库'));
  }, [loadModules]);

  const updateDraft = (draft: ModulePack) => {
    setEditorDraft(draft);
    setValidationReport(null);
    setError(null);
  };

  const openEditor = (item: ModuleListItem) => {
    const { isBuiltin, ...module } = item;
    updateDraft(structuredClone(isBuiltin ? { ...module, id: generateClientId('mod_custom') } : module));
    setSourceModuleId(item.id);
    setStatus(null);
    setTab('editor');
  };

  const runEditorAction = async (action: 'validate' | 'markdown' | 'save') => {
    setBusy(true);
    setError(null);
    setStatus(null);
    const request = { method: 'POST', body: JSON.stringify(editorDraft) };
    try {
      if (action === 'markdown') {
        const { markdown } = await apiJson<{ markdown: string }>('/api/modules/serialize-markdown', request);
        downloadDraft(markdown, 'text/markdown;charset=utf-8', editorDraft.title, '.md');
        return;
      }
      const report = await apiJson<ModuleValidationReport>('/api/modules/validate', request);
      setValidationReport(report);
      if (action === 'save' && report.valid) {
        const saved = await importModule({ kind: 'module_json', payload: editorDraft });
        setSourceModuleId(saved.id);
        setStatus(`已保存模组「${saved.title}」，可以在模组库中开团。`);
        setTab('browse');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '模组操作失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLaunch = async (modId: string, fallbackMode: CampaignMode) => {
    setBusy(true);
    setError(null);
    try {
      await launchModule(modId, { mode: launchModeByMod[modId] ?? fallbackMode });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '开团失败');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const saved = await importModule({
          kind: 'docx_base64',
          payload: arrayBufferToBase64(buf),
          titleHint: mdTitle.trim() || file.name.replace(/\.docx$/i, '')
        });
        setStatus(`成功解析 Word 剧本「${saved.title}」：自动分离公开地点与 ${saved.clues.length} 条 GM 秘密线索！`);
        setTab('browse');
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        const saved = await importModule({ kind: 'module_json', payload: JSON.parse(text) });
        setStatus(`成功导入模组包「${saved.title}」（包含 ${saved.loreEntries.length} 条世界书与 ${saved.clues.length} 条线索）`);
        setTab('browse');
      } else {
        const text = await file.text();
        const saved = await importModule({
          kind: 'markdown',
          payload: text,
          titleHint: mdTitle.trim() || file.name.replace(/\.(md|txt)$/i, '')
        });
        setStatus(`成功拆解剧本「${saved.title}」：自动分离公开地点与 ${saved.clues.length} 条 GM 秘密线索！`);
        setTab('browse');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入失败');
    } finally {
      setBusy(false);
    }
  };

  const handleImportMarkdownPaste = async () => {
    if (!mdText.trim()) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const saved = await importModule({
        kind: 'markdown',
        payload: mdText,
        titleHint: mdTitle.trim() || undefined
      });
      setMdText('');
      setMdTitle('');
      setStatus(`成功拆解剧本「${saved.title}」：已加入预设副本库！`);
      setTab('browse');
    } catch (err) {
      setError(err instanceof Error ? err.message : '拆解失败');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCurrent = async () => {
    try {
      const mod = await exportCurrentModule();
      if (mod) downloadDraft(JSON.stringify(mod, null, 2), 'application/json', mod.title, '.trpg.json');
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出战役失败');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="module-library-title"
        className="flex max-h-[calc(100dvh-1rem)] w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl sm:max-h-[90dvh]">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <BookOpenCheck className="size-5 shrink-0 text-[var(--accent)]" />
            <h2 id="module-library-title" className="font-semibold sm:text-base">跑团模组库</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {activeCampaignId && (
              <button
                type="button"
                onClick={handleExportCurrent}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                导出当前战役
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="关闭模组库" className="rounded p-1.5 hover:bg-[var(--bg-elevated)]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-[var(--border)] px-2 pt-1 text-xs sm:px-5">
          <button
            type="button"
            onClick={() => setTab('browse')}
            aria-pressed={tab === 'browse'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'browse' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            模组库
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            aria-pressed={tab === 'import'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'import' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            导入剧本
          </button>
          <button
            type="button"
            onClick={() => setTab('editor')}
            aria-pressed={tab === 'editor'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'editor' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            制作 / 编辑模组
          </button>
          <button
            type="button"
            onClick={() => setTab('resources')}
            aria-pressed={tab === 'resources'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'resources' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            剧本资源
          </button>
        </div>

        <div className="min-h-0 min-w-0 space-y-4 overflow-y-auto p-3 text-xs sm:p-5">
          {status && (
            <div role="status" className="rounded-lg border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-[var(--success)]">
              {status}
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-[var(--danger)]">
              {error}
            </div>
          )}

          {tab === 'browse' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/70 px-3.5 py-2.5 text-[11px] text-[var(--text-muted)] leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <strong className="text-[var(--accent)]">{MODE_EXPLAINERS.ai_gm.title}：</strong>
                  {MODE_EXPLAINERS.ai_gm.consequence}
                </div>
                <div>
                  <strong className="text-[var(--warning)]">{MODE_EXPLAINERS.human_gm.title}：</strong>
                  {MODE_EXPLAINERS.human_gm.consequence}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {modules.map((mod) => {
                const chosenMode = launchModeByMod[mod.id] ?? mod.defaultMode;
                return (
                  <div
                    key={mod.id}
                    className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 sm:p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text-main)]">{mod.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{mod.subtitle}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] shrink-0">
                          {mod.recommendedPlayers}
                        </span>
                      </div>

                      <p className="text-[var(--text-muted)] leading-relaxed line-clamp-3">{mod.synopsis}</p>

                      <div className="flex flex-wrap gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] border border-[var(--info)]/30 text-[10px] font-semibold">
                          {mod.rulesetPackId === 'dnd5e-subset'
                            ? 'D&D 5e'
                            : mod.rulesetPackId === 'coc7e-subset'
                              ? 'CoC 7e'
                              : '自由规则'}
                        </span>
                        {mod.tags.map((t) => (
                          <span key={t} className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[10px]">
                            {t}
                          </span>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {mod.presetInvestigators.length ? `预设卡 ${mod.presetInvestigators.length} 张` : '开团时自动生成角色卡'}
                        </span>
                        <span>秘密线索 {mod.clues.length} 条</span>
                        <span>预计 {mod.estimatedDuration}</span>
                      </div>

                      {mod.presetInvestigators.length > 0 && (
                        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 space-y-1">
                          <div className="text-[10px] font-semibold text-[var(--text-muted)]">开团即送预设角色阵容（联机可各自认领）</div>
                          <div className="space-y-1">
                            {mod.presetInvestigators.map((p) => (
                              <div key={p.id} className="text-[10px] leading-snug text-[var(--text-muted)]">
                                <span className="font-semibold text-[var(--text-main)]">{p.name}</span>
                                <span>（{p.occupation}）</span>
                                {p.notes && <span>：{p.notes}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-[var(--border)] pt-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={chosenMode}
                          aria-label={`${mod.title}主持方式`}
                          onChange={(e) =>
                            setLaunchModeByMod((prev) => ({ ...prev, [mod.id]: e.target.value as CampaignMode }))
                          }
                          className="min-w-0 flex-1 basis-28 rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                        >
                          <option value="ai_gm">AI 主持</option>
                          <option value="human_gm">真人 KP</option>
                        </select>
                        <button type="button" disabled={busy} onClick={() => openEditor(mod)}
                          className="rounded-md border border-[var(--border)] px-2.5 py-1.5 hover:border-[var(--accent)] disabled:opacity-50">
                          {mod.isBuiltin ? '复制编辑' : '编辑'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleLaunch(mod.id, mod.defaultMode)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          <Play className="w-3.5 h-3.5" />
                          立即开团
                        </button>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] leading-snug">
                        {chosenMode === 'human_gm'
                          ? MODE_EXPLAINERS.human_gm.howItWorks
                          : MODE_EXPLAINERS.ai_gm.howItWorks}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          ) : tab === 'import' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
                <div className="font-semibold text-sm flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-[var(--accent)]" />
                  方式 A：上传 `module.json`、Markdown / TXT 或 Word (`.docx`) 剧本文件
                </div>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  解析器会自动识别标题（包含 Word 的「标题 1 / 标题 2」与 `## 【GM秘密】...`、`## 真相...`、`## KP笔记...`）及其子节，将秘密段落加锁为 `gm_secret`，其余场景设为公开世界书，绝不剧透。
                </p>
                <label className="block rounded-lg border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] p-4 text-center cursor-pointer">
                  <input
                    type="file"
                    accept=".json,.md,.txt,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportFile(f);
                    }}
                  />
                  <span>选择 .trpg.json / .md / .txt / .docx 文件</span>
                </label>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[var(--accent)]" />
                    方式 B：直接粘贴剧本大纲拆解成带防剧透锁的副本
                  </div>
                  <button
                    type="button"
                    onClick={() => setMdText(SCENARIO_MD_TEMPLATE)}
                    className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    填入示例剧本模板
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="副本标题（可选，若正文有 # 一级标题会自动提取）"
                  value={mdTitle}
                  onChange={(e) => setMdTitle(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2"
                />
                <textarea
                  rows={7}
                  placeholder={`示例：\n# 废弃灯塔之夜\n## 开场与背景\n暴雨夜，你们乘小艇登上灯塔岛...\n## 【GM秘密】灯塔守望者的日记真相\n守望者早已在地下室完成了仪式...`}
                  value={mdText}
                  onChange={(e) => setMdText(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-3 resize-none font-mono"
                />
                {mdText.trim() && (() => {
                  const stat = previewMarkdownSplit(mdText);
                  return (
                    <div className="text-[11px] text-[var(--text-muted)]">
                      实时识别预览：公开段落 <strong>{stat.publicCount}</strong> 处 · 自动加锁 GM 秘密 <strong>{stat.secretCount}</strong> 处
                    </div>
                  );
                })()}
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !mdText.trim()}
                    onClick={handleImportMarkdownPaste}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    拆解并保存到副本库
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'editor' ? (
            <div className="min-w-0 space-y-4">
              <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="grid min-w-0 flex-1 basis-44 gap-1.5 text-[var(--text-muted)]">
                    从模组库载入
                    <select value={sourceModuleId} disabled={busy} onChange={(e) => {
                      const selected = modules.find((mod) => mod.id === e.target.value);
                      if (selected) openEditor(selected);
                    }} className="w-full min-w-0 rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-2 text-[var(--text-main)]">
                      <option value="" disabled>选择模组</option>
                      {modules.map((mod) => <option key={mod.id} value={mod.id}>{mod.title}{mod.isBuiltin ? '（复制）' : ''}</option>)}
                    </select>
                  </label>
                  <button type="button" className={editorActionClass} disabled={busy} onClick={() => {
                    setSourceModuleId('');
                    updateDraft(createModuleDraft());
                    setStatus(null);
                  }}>
                    新建模组
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={editorActionClass} disabled={busy} onClick={() => void runEditorAction('validate')}>静态校验</button>
                  <button type="button" className={editorActionClass} disabled={busy} onClick={() => void runEditorAction('markdown')}>导出 .md</button>
                  <button type="button" className={editorActionClass} disabled={busy}
                    onClick={() => downloadDraft(JSON.stringify(editorDraft, null, 2), 'application/json', editorDraft.title, '.trpg.json')}>
                    导出 .trpg.json
                  </button>
                  <button type="button" disabled={busy} onClick={() => void runEditorAction('save')}
                    className="rounded-md bg-[var(--accent)] px-3 py-2 font-semibold text-[var(--accent-fg)] hover:brightness-110 disabled:opacity-50">
                    保存到模组库
                  </button>
                </div>
              </div>

              {validationReport && (
                <div role="status" className={`space-y-1 rounded-lg border p-3 ${validationReport.valid
                  ? 'border-[var(--success)]/50 text-[var(--success)]'
                  : 'border-[var(--danger)]/50 text-[var(--danger)]'}`}>
                  <div className="font-semibold">{validationReport.valid ? '校验通过' : '模组需要修正'}</div>
                  {validationReport.issues.map((issue, index) => (
                    <p key={index}>{issue.severity === 'error' ? '错误' : '提示'} · {issue.message}</p>
                  ))}
                </div>
              )}

              <fieldset className="min-w-0" disabled={busy}>
                <ModuleEditor key={editorDraft.id} draft={editorDraft} onChange={updateDraft} />
              </fieldset>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-[var(--text-main)]">开源与 CC 授权剧本导入指引</div>
                  <p className="text-[var(--text-muted)] leading-relaxed">
                    复制或下载任意社区 Markdown / TXT 剧本后，按「`## 公开地点` + `## 【GM秘密】...`」分段粘贴进「导入副本」即可全自动生成防剧透跑团房间。
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextSafe(SCENARIO_MD_TEMPLATE);
                      if (ok) {
                        setCopiedTpl(true);
                        setTimeout(() => setCopiedTpl(false), 1800);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {copiedTpl ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                    复制标准 MD 模板
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMdText(SCENARIO_MD_TEMPLATE);
                      setTab('import');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
                  >
                    试用模板开团
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {OPEN_SOURCE_SCENARIO_CATALOG.map((item) => (
                  <a
                    key={item.name}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] p-3.5 space-y-1.5 block transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--text-main)] truncate">{item.name}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    </div>
                    <span className="inline-block px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px]">
                      {item.tag}
                    </span>
                    <p className="text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
