import { useEffect, useState } from 'react';
import { BookOpenCheck, Check, Copy, Download, ExternalLink, FileText, Play, Sparkles, Upload, Users, X } from 'lucide-react';
import { apiJson, copyTextSafe } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, ModulePack } from '../types/api';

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
  const [editorDraft, setEditorDraft] = useState<ModulePack>(() => ({
    id: `mod_custom_${Date.now().toString(36)}`,
    version: '1.0.0',
    title: '未命名调查剧本',
    subtitle: '原创 CoC 7e 模组',
    recommendedPlayers: '1-4人',
    estimatedDuration: '2小时',
    tags: ['原创', 'CoC 7e'],
    rulesetPackId: 'coc7e-subset',
    defaultMode: 'ai_gm',
    synopsis: '深夜发生的一桩怪异事件正在等待调查员揭开真相。',
    openingNarration: '冷雨敲打着老旧建筑的窗棂，你们踏入门厅，空气里弥漫着潮湿的纸墨气息。',
    scene: { location: '老宅门厅', time: '深夜 23:00', tension: '悬疑探索' },
    characterCard: {
      id: `char_custom_${Date.now().toString(36)}`,
      name: '守密人 · 未命名调查剧本',
      description: '原创模组守密人',
      personality: '节奏紧凑、严守秘密边界',
      scenario: '探索老宅并揭开隐藏真相。',
      firstMes: '冷雨敲打着老旧建筑的窗棂，你们踏入门厅，空气里弥漫着潮湿的纸墨气息。',
      mesExample: '',
      narrativeGuidance: '根据骰点结果推进线索与场景。'
    },
    presetInvestigators: [],
    aiNpcs: [],
    locations: [
      { id: 'loc_hall', name: '老宅门厅', aliases: ['门厅'], connectedTo: ['loc_vault'], publicDescription: '陈旧木地板与斑驳壁画。', gmNotes: '' },
      { id: 'loc_vault', name: '地下密室', aliases: ['密室'], connectedTo: ['loc_hall'], lockedByClueId: 'clue_key', publicDescription: '铁门后弥漫着寒气。', gmNotes: '藏有真相。' }
    ],
    clues: [
      {
        id: 'clue_key',
        title: '失踪钥匙与暗门图',
        summary: '抽屉暗格里记录着地下密室的开启方法。',
        triggerCondition: '搜查门厅抽屉并通过【侦查】',
        check: { keywords: ['抽屉', '暗格'], skills: ['侦查'], difficulty: 'regular', locationId: 'loc_hall' }
      }
    ],
    clocks: [{ id: 'clk_omen', title: '异变倒计时', current: 0, max: 6, visibility: 'public' }],
    npcTracks: [{ id: 'npc_keeper', name: '守门人', attitude: 'wary', locationId: 'loc_hall', publicSummary: '沉默寡言的看守者。', gmAgenda: '阻止外人进入地下密室。' }],
    loreEntries: [
      {
        title: '【GM秘密】失踪钥匙与暗门图',
        keys: ['抽屉', '暗格', '密室'],
        content: '只有拿到这把黄铜钥匙，才能安全打开地下密室铁门。',
        visibility: 'gm_secret',
        unlockClueId: 'clue_key',
        priority: 150,
        enabled: true,
        constant: false
      }
    ]
  }));
  const [validationReport, setValidationReport] = useState<{ valid: boolean; issues: Array<{ severity: string; code: string; message: string }> } | null>(null);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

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
    const mod = await exportCurrentModule();
    if (!mod) return;
    const blob = new Blob([JSON.stringify(mod, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mod.title}.module.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">跑团模组库与剧本工坊</h2>
          </div>
          <div className="flex items-center gap-2">
            {activeCampaignId && (
              <button
                type="button"
                onClick={handleExportCurrent}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                导出当前战役为副本
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-3 border-b border-[var(--border)] flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-3 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'browse' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            内置与自建模组 ({modules.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`px-3 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'import' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            导入副本 / 一键拆解 TXT·MD 剧本
          </button>
          <button
            type="button"
            onClick={() => setTab('editor')}
            className={`px-3 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'editor' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            制作 / 编辑模组
          </button>
          <button
            type="button"
            onClick={() => setTab('resources')}
            className={`px-3 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'resources' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            开源剧本资源 ({OPEN_SOURCE_SCENARIO_CATALOG.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {status && (
            <div className="rounded-lg border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-[var(--success)]">
              {status}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-[var(--danger)]">
              {error}
            </div>
          )}

          {tab === 'browse' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {modules.map((mod) => {
                const chosenMode = launchModeByMod[mod.id] ?? mod.defaultMode;
                return (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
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

                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          预设卡 {mod.presetInvestigators.length} 张
                        </span>
                        <span>秘密线索 {mod.clues.length} 条</span>
                        <span>预计 {mod.estimatedDuration}</span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
                      <select
                        value={chosenMode}
                        onChange={(e) =>
                          setLaunchModeByMod((prev) => ({ ...prev, [mod.id]: e.target.value as CampaignMode }))
                        }
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                      >
                        <option value="ai_gm">AI-GM 自动主持 (适合全员玩家)</option>
                        <option value="human_gm">我当真人 KP + AI 副手 (同学开黑首推)</option>
                      </select>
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
                  </div>
                );
              })}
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
                  <span>点击选择 `.module.json` / `.md` / `.txt` / `.docx` 文件</span>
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
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">
                  可视化编辑地点连通图、线索前置 DAG、时钟与 NPC，并支持 <code className="font-mono">.trpg.json</code> 与 Markdown 双向导出。
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <select
                    aria-label="载入现有模组"
                    defaultValue=""
                    onChange={(e) => {
                      const picked = modules.find((m) => m.id === e.target.value);
                      if (picked) {
                        setEditorDraft(structuredClone({ ...picked, id: `mod_edit_${Date.now().toString(36)}` }));
                        setValidationReport(null);
                      }
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-xs"
                  >
                    <option value="">从已有模组载入模板...</option>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const rep = await apiJson<{ valid: boolean; issues: Array<{ severity: string; code: string; message: string }> }>(
                          '/api/modules/validate',
                          { method: 'POST', body: JSON.stringify(editorDraft) }
                        );
                        setValidationReport(rep);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : '校验失败');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    静态校验 DAG
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const res = await apiJson<{ markdown: string }>('/api/modules/serialize-markdown', {
                          method: 'POST',
                          body: JSON.stringify(editorDraft)
                        });
                        const blob = new Blob([res.markdown], { type: 'text/markdown;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${editorDraft.title}.md`;
                        a.click();
                        URL.revokeObjectURL(url);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : '导出 Markdown 失败');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    导出 .md
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(editorDraft, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${editorDraft.title}.trpg.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    导出 .trpg.json
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      setStatus(null);
                      try {
                        const saved = await importModule({ kind: 'module_json', payload: editorDraft });
                        setStatus(`已保存自定义模组「${saved.title}」，现在可在模组库中开团！`);
                        setTab('browse');
                      } catch (err) {
                        setError(err instanceof Error ? err.message : '保存模组失败');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
                  >
                    保存至模组库
                  </button>
                </div>
              </div>

              {validationReport && (
                <div
                  className={`rounded-xl border p-2.5 space-y-1 ${
                    validationReport.valid
                      ? 'border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)]'
                      : 'border-[var(--danger)]/50 bg-[var(--danger)]/10 text-[var(--danger)]'
                  }`}
                >
                  <div className="font-semibold">
                    {validationReport.valid
                      ? `校验通过（${validationReport.issues.length} 条提示）`
                      : `发现 ${validationReport.issues.filter((i) => i.severity === 'error').length} 个结构错误`}
                  </div>
                  {validationReport.issues.map((issue, idx) => (
                    <div key={idx} className="text-[11px]">
                      [{issue.severity === 'error' ? '错误' : '警告'}] {issue.message}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1 block">
                  <span className="text-[11px] text-[var(--text-muted)]">模组标题</span>
                  <input
                    type="text"
                    value={editorDraft.title}
                    onChange={(e) => setEditorDraft({ ...editorDraft, title: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] text-[var(--text-muted)]">规则系统</span>
                  <select
                    value={editorDraft.rulesetPackId}
                    onChange={(e) =>
                      setEditorDraft({ ...editorDraft, rulesetPackId: e.target.value as 'coc7e-subset' | 'dnd5e-subset' })
                    }
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="coc7e-subset">CoC 7e</option>
                    <option value="dnd5e-subset">D&D 5e</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] text-[var(--text-muted)]">开场地点</span>
                  <input
                    type="text"
                    value={editorDraft.scene.location}
                    onChange={(e) =>
                      setEditorDraft({ ...editorDraft, scene: { ...editorDraft.scene, location: e.target.value } })
                    }
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[var(--text-muted)]">开场白</span>
                <textarea
                  rows={2}
                  value={editorDraft.openingNarration}
                  onChange={(e) =>
                    setEditorDraft({
                      ...editorDraft,
                      openingNarration: e.target.value,
                      characterCard: { ...editorDraft.characterCard, firstMes: e.target.value }
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                />
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">地点连通图 ({editorDraft.locations.length})</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditorDraft({
                          ...editorDraft,
                          locations: [
                            ...editorDraft.locations,
                            {
                              id: `loc_${editorDraft.locations.length + 1}`,
                              name: `新地点 ${editorDraft.locations.length + 1}`,
                              publicDescription: '地点公开描述',
                              connectedTo: [],
                              gmNotes: ''
                            }
                          ]
                        })
                      }
                      className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      + 添加地点
                    </button>
                  </div>
                  {editorDraft.locations.map((loc, idx) => (
                    <div key={loc.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={loc.id}
                          onChange={(e) => {
                            const next = [...editorDraft.locations];
                            next[idx] = { ...loc, id: e.target.value };
                            setEditorDraft({ ...editorDraft, locations: next });
                          }}
                          className="w-24 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[10px]"
                          placeholder="地点 ID"
                        />
                        <input
                          value={loc.name}
                          onChange={(e) => {
                            const next = [...editorDraft.locations];
                            next[idx] = { ...loc, name: e.target.value };
                            setEditorDraft({ ...editorDraft, locations: next });
                          }}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                          placeholder="地点名称"
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={(loc.connectedTo ?? []).join(',')}
                          onChange={(e) => {
                            const next = [...editorDraft.locations];
                            const ids = e.target.value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
                            next[idx] = { ...loc, connectedTo: ids.length ? ids : undefined };
                            setEditorDraft({ ...editorDraft, locations: next });
                          }}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[10px]"
                          placeholder="连通地点 ID（逗号分隔）"
                        />
                        <input
                          value={loc.lockedByClueId ?? ''}
                          onChange={(e) => {
                            const next = [...editorDraft.locations];
                            next[idx] = { ...loc, lockedByClueId: e.target.value.trim() || undefined };
                            setEditorDraft({ ...editorDraft, locations: next });
                          }}
                          className="w-28 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[10px]"
                          placeholder="上锁线索 ID"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">线索与前置 DAG ({editorDraft.clues.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        const cid = `clue_${editorDraft.clues.length + 1}`;
                        setEditorDraft({
                          ...editorDraft,
                          clues: [
                            ...editorDraft.clues,
                            {
                              id: cid,
                              title: `新线索 ${editorDraft.clues.length + 1}`,
                              summary: '线索摘要内容',
                              triggerCondition: '搜查目标并通过检定',
                              check: { keywords: ['目标'], skills: ['侦查'], difficulty: 'regular' }
                            }
                          ],
                          loreEntries: [
                            ...editorDraft.loreEntries,
                            {
                              title: `【GM秘密】新线索 ${editorDraft.clues.length + 1}`,
                              keys: ['目标'],
                              content: '对应 GM 秘密详情',
                              visibility: 'gm_secret',
                              unlockClueId: cid,
                              priority: 140,
                              enabled: true,
                              constant: false
                            }
                          ]
                        });
                      }}
                      className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      + 添加线索
                    </button>
                  </div>
                  {editorDraft.clues.map((clue, idx) => (
                    <div key={clue.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={clue.id}
                          onChange={(e) => {
                            const next = [...editorDraft.clues];
                            next[idx] = { ...clue, id: e.target.value };
                            setEditorDraft({ ...editorDraft, clues: next });
                          }}
                          className="w-24 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[10px]"
                          placeholder="线索 ID"
                        />
                        <input
                          value={clue.title}
                          onChange={(e) => {
                            const next = [...editorDraft.clues];
                            next[idx] = { ...clue, title: e.target.value };
                            setEditorDraft({ ...editorDraft, clues: next });
                          }}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                          placeholder="线索标题"
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={(clue.check?.requiresAll ?? (clue.check?.requires ? [clue.check.requires] : [])).join(',')}
                          onChange={(e) => {
                            const next = [...editorDraft.clues];
                            const reqs = e.target.value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
                            const prevCheck = clue.check ?? { keywords: ['目标'], skills: ['侦查'], difficulty: 'regular' as const };
                            next[idx] = {
                              ...clue,
                              check: {
                                ...prevCheck,
                                requires: undefined,
                                requiresAll: reqs.length ? reqs : undefined
                              }
                            };
                            setEditorDraft({ ...editorDraft, clues: next });
                          }}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[10px]"
                          placeholder="前置线索 ID（逗号分隔）"
                        />
                        <input
                          value={(clue.check?.skills ?? []).join(',')}
                          onChange={(e) => {
                            const next = [...editorDraft.clues];
                            const sks = e.target.value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
                            const prevCheck = clue.check ?? { keywords: ['目标'], skills: ['侦查'], difficulty: 'regular' as const };
                            next[idx] = {
                              ...clue,
                              check: { ...prevCheck, skills: sks.length ? sks : ['侦查'] }
                            };
                            setEditorDraft({ ...editorDraft, clues: next });
                          }}
                          className="w-28 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[10px]"
                          placeholder="检定技能"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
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
