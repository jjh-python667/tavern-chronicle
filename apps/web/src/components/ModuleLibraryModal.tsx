import { Plate } from './Plate';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import type { SceneArtTheme } from './SceneIllustration';
import { resolvePosterArtwork } from '../utils/artworkManifest';

import { useEffect, useMemo, useState } from 'react';
import type { ModuleValidationReport } from '@tavern/core';
import {
  DEDUCTION_DIFFICULTY_LIST,
  FLAGSHIP_THEATER_CATALOG,
  PLAY_STYLE_LIST,
  SCENARIO_CATEGORIES,
  SCENARIO_CATEGORY_MAP,
  SCENARIO_DIFFICULTY_BANDS,
  TEMPLATE_BESTIARY_PACK_JSON,
  TEMPLATE_CHARACTER_JSON,
  TEMPLATE_MODULE_COC_JSON,
  TEMPLATE_SCENARIO_MARKDOWN,
  getPlayStyleMeta,
  normalizeDifficultyTier,
  parseImportedBestiaryPack,
  parseImportedCharacterTemplate,
  resolveScenarioTaxonomy,
  type DifficultyTierKey,
  type FlagshipDifficultyMode,
  type FlagshipTheaterId,
  type ScenarioCategoryId,
  type ScenarioDifficultyBand
} from '@tavern/core/browser';
import {
  BookOpenCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Play,
  Radar,
  Search,
  Skull,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { apiJson, copyTextSafe, generateClientId } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, CampaignPlayStyle, DeductionDifficulty, ModuleListItem, ModulePack } from '../types/api';
import { MODE_EXPLAINERS } from '../utils/beginnerGuide';
import { ModuleEditor } from './ModuleEditor';
import { ScenarioDossierModal } from './ScenarioDossierModal';
import { ScenarioRadarChart, categoryAccentCssVar, categoryBadgeStyle } from './ScenarioRadarChart';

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

const OPEN_SOURCE_ENGINE_REFS = [
  {
    name: 'owlbear-rodeo/dice',
    url: 'https://github.com/owlbear-rodeo/dice',
    tag: '全桌骰盘视觉',
    desc: '借鉴其全桌同步骰盘反馈、戏剧化高亮停帧与即时可读结果设计。'
  },
  {
    name: 'liana-p/narrat-engine',
    url: 'https://github.com/liana-p/narrat-engine',
    tag: '剧情过场 & 任务 HUD',
    desc: '借鉴其交互式章节转场演出与实时步骤追踪式新手任务栏。'
  },
  {
    name: 'yanncharbon/DiceCombats',
    url: 'https://github.com/yanncharbon/DiceCombats',
    tag: '遭遇包 JSON 兼容',
    desc: '兼容其 5e 怪物数据块字段（armorClass / hitPoints / actions），可直接导入到怪物图鉴。'
  },
  {
    name: 'Obsidian-TTRPG-Community/initiative-tracker',
    url: 'https://github.com/Obsidian-TTRPG-Community/initiative-tracker',
    tag: '先攻与遭遇追踪',
    desc: '借鉴其轻量先攻条与多敌方血条/反击一体化交互模式。'
  }
];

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
    name: 'yochaigal/cairn',
    url: 'https://github.com/yochaigal/cairn',
    tag: 'CC-BY-SA 4.0 轻规则奇幻',
    desc: '经典开源轻规则地下城与荒野探索系统（CC-BY-SA 4.0），拥有海量社区免费单页冒险。'
  },
  {
    name: 'Mausritter Library (CC-BY 4.0)',
    url: 'https://library.mausritter.com',
    tag: '微缩奇幻 · 500+ 开源模组',
    desc: '全球创作者共享的微缩鼠族奇幻冒险库，《微光鼠堡：失落的橡果钟》的创作灵感来源之一。'
  },
  {
    name: 'rsek/dataforged (Ironsworn)',
    url: 'https://github.com/rsek/dataforged',
    tag: 'CC-BY 4.0 单人神谕灵感表',
    desc: '单人/协作跑团神作 Ironsworn 的结构化开源神谕表与行动灵感库，已融入右侧骰盘「灵感神谕」。'
  },
  {
    name: 'Trilemma Adventures',
    url: 'https://trilemma.com',
    tag: '系统无关免费双页地城',
    desc: '极高完成度的系统无关短篇奇幻地点与地城设定集，适合改编为 D&D 5e 或 CoC 一晚短团。'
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

const covers: Record<string, SceneArtTheme> = {
  mod_orpheus_zero_second: 'orpheus',
  mod_midnight_dorm_404: 'campus',
  mod_celadon_pawnshop: 'celadon_town',
  mod_sky_ark: 'sky_ark',
  mod_mist_harbor_express: 'train',
  mod_starfall_academy: 'dnd_academy',
  mod_fog_lighthouse: 'lighthouse',
  mod_acorn_bell: 'acorn_bell',
  mod_blackwood_manor: 'manor',
  mod_greystone_ruins: 'dnd_ruins',
  mod_tutorial_watch: 'tutorial'
};

const NEW_V2_MODULE_IDS = new Set(['mod_celadon_pawnshop', 'mod_sky_ark']);
const FLAGSHIP_MODULE_IDS = new Set(['mod_orpheus_zero_second']);

export function ModuleLibraryModal({
  onClose,
  onLaunchFlagship
}: {
  onClose: () => void;
  onLaunchFlagship?: (id: FlagshipTheaterId, difficulty: FlagshipDifficultyMode) => void;
}) {
  const {
    modules,
    activeCampaignId,
    campaignState,
    customBestiary,
    loadModules,
    launchModule,
    launchTutorial,
    importModule,
    exportCurrentModule,
    importCustomBestiary,
    clearCustomBestiary,
    sendTurn
  } = useAppStore();
  const [tab, setTab] = useState<'browse' | 'flagships' | 'import' | 'editor' | 'resources'>('browse');
  const [moduleFilter, setModuleFilter] = useState<'all' | 'official' | 'community' | 'coc' | 'dnd' | 'custom'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ScenarioCategoryId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | ScenarioDifficultyBand>('all');
  const [sortBy, setSortBy] = useState<'default' | 'diff_asc' | 'diff_desc' | 'deduction' | 'combat'>('default');
  const [dossierTarget, setDossierTarget] = useState<ModuleListItem | 'tutorial' | null>(null);
  const [moduleSearch, setModuleSearch] = useState('');
  const [launchModeByMod, setLaunchModeByMod] = useState<Record<string, CampaignMode>>({});
  const [launchPlayStyle, setLaunchPlayStyle] = useState<CampaignPlayStyle>('classic');
  const [launchDirectorEnabled, setLaunchDirectorEnabled] = useState(true);
  const [launchDeductionDiff, setLaunchDeductionDiff] = useState<DeductionDifficulty>('classic_mystery');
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
    const { isBuiltin, source: _source, ...module } = item;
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

  const activePreviewTier: DifficultyTierKey = useMemo(() => {
    if (launchDeductionDiff === 'abyss_hardcore') return 'hardcore';
    if (launchDeductionDiff === 'story_immersion') return 'story';
    return normalizeDifficultyTier(launchPlayStyle);
  }, [launchDeductionDiff, launchPlayStyle]);

  const tutorialTaxonomy = useMemo(
    () => resolveScenarioTaxonomy('mod_tutorial_watch', activePreviewTier),
    [activePreviewTier]
  );

  const moduleTaxonomyById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveScenarioTaxonomy>>();
    for (const mod of modules) {
      map.set(
        mod.id,
        resolveScenarioTaxonomy(
          {
            id: mod.id,
            title: mod.title,
            subtitle: mod.subtitle,
            rulesetPackId: mod.rulesetPackId,
            tags: mod.tags,
            estimatedDuration: mod.estimatedDuration,
            cluesCount: mod.clues.length,
            locationsCount: mod.locations.length,
            clocksCount: mod.clocks.length
          },
          activePreviewTier
        )
      );
    }
    return map;
  }, [modules, activePreviewTier]);

  const categoryCounts = useMemo(() => {
    const counts: Record<ScenarioCategoryId, number> = {
      locked_room_meta: 0,
      folk_retro: 0,
      urban_campus: 0,
      arcane_steampunk: 0,
      dungeon_epic: 0,
      cozy_heist: 0
    };
    for (const mod of modules) {
      const profile = moduleTaxonomyById.get(mod.id);
      if (profile) counts[profile.category.id] += 1;
    }
    return counts;
  }, [modules, moduleTaxonomyById]);

  const handleLaunch = async (
    modId: string,
    fallbackMode: CampaignMode,
    overrideTier?: DifficultyTierKey
  ) => {
    setBusy(true);
    setError(null);
    try {
      const playStyle: CampaignPlayStyle = overrideTier
        ? overrideTier === 'story'
          ? 'story'
          : overrideTier === 'hardcore'
            ? 'roguelike'
            : 'classic'
        : launchPlayStyle;
      const deductionDifficulty: DeductionDifficulty = overrideTier
        ? overrideTier === 'story'
          ? 'story_immersion'
          : overrideTier === 'hardcore'
            ? 'abyss_hardcore'
            : 'classic_mystery'
        : launchDeductionDiff;
      await launchModule(modId, {
        mode: launchModeByMod[modId] ?? fallbackMode,
        playStyle,
        directorEnabled: deductionDifficulty === 'abyss_hardcore' ? false : launchDirectorEnabled,
        deductionDifficulty
      });
      setDossierTarget(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '开团失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchTutorial = async () => {
    setBusy(true);
    setError(null);
    try {
      await launchTutorial();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '启动新手实训失败');
    } finally {
      setBusy(false);
    }
  };

  const handleImportCharacterTemplateFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      if (!activeCampaignId || !campaignState) {
        throw new Error('请先进入一个战役，再导入角色卡模版');
      }
      if (file.size === 0) {
        throw new Error('角色卡文件为空，已安全中止导入，现有角色未受影响。');
      }
      if (file.size > 1024 * 1024) {
        throw new Error('角色卡文件超过 1 MiB 体积上限，已安全中止导入。');
      }
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text()) as unknown;
      } catch {
        throw new Error('角色卡文件不是有效的 JSON 格式，已安全中止导入，现有角色未受影响。');
      }
      const parsed = parseImportedCharacterTemplate(raw, campaignState.campaign.rulesetPackId);
      if (!parsed.character) {
        throw new Error(parsed.error || '角色卡 JSON 格式无效：至少需要包含非空 name 字段');
      }
      const uniqueInv = { ...parsed.character, id: `inv_tpl_${Date.now().toString(36).slice(-5)}` };
      const ok = await sendTurn({
        directCommand: {
          actionType: 'ADD_INVESTIGATOR',
          seatRole: 'gm',
          payload: { investigator: uniqueInv }
        }
      });
      if (ok) {
        setStatus(`成功导入角色卡「${uniqueInv.name}（${uniqueInv.occupation}）」到当前战役右侧角色栏！`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入角色卡模版失败');
    } finally {
      setBusy(false);
    }
  };

  const handleImportBestiaryPackFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      if (file.size === 0) {
        throw new Error('怪物包文件为空，已安全中止导入，现有图鉴未受影响。');
      }
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('怪物包文件超过 2 MiB 体积上限，已安全中止导入。');
      }
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text()) as unknown;
      } catch {
        throw new Error('怪物包不是有效的 JSON 格式，已安全中止导入，现有图鉴未受影响。');
      }
      const fallbackRule = campaignState?.campaign.rulesetPackId === 'dnd5e-subset' ? 'dnd5e-subset' : 'coc7e-subset';
      const parsed = parseImportedBestiaryPack(raw, fallbackRule);
      if (parsed.templates.length === 0) {
        throw new Error(parsed.errors[0] || '未识别到有效怪物条目（支持标准 Bestiary JSON 数组或 GitHub 5e/DiceCombats 数据块）');
      }
      const count = importCustomBestiary(parsed.templates);
      setStatus(`成功导入 ${count} 个自定义怪物模版！已同步到右侧「遭遇敌对单位 → + 怪物图鉴」。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入怪物包模版失败');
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
      if (file.size === 0) {
        throw new Error('所选文件为空，已安全中止导入，现有模组库未受影响。');
      }
      if (lower.endsWith('.docx')) {
        if (file.size > 8 * 1024 * 1024) {
          throw new Error('Word (.docx) 文件超过 8 MiB 上限，已安全中止导入。');
        }
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
          throw new Error('该 .docx 文件已损坏或不是有效的 Word 文档，已安全中止导入，未覆盖原有数据。');
        }
        const saved = await importModule({
          kind: 'docx_base64',
          payload: arrayBufferToBase64(buf),
          titleHint: mdTitle.trim() || file.name.replace(/\.docx$/i, '')
        });
        setStatus(`成功解析 Word 剧本「${saved.title}」：自动分离公开地点与 ${saved.clues.length} 条 GM 秘密线索！`);
        setTab('browse');
      } else if (lower.endsWith('.json')) {
        if (file.size > 4 * 1024 * 1024) {
          throw new Error('模组 JSON 文件超过 4 MiB 上限，已安全中止导入。');
        }
        const text = await file.text();
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(text);
        } catch {
          throw new Error('模组 JSON 文件格式损坏或语法无效，已安全中止导入，现有模组库未受影响。');
        }
        if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
          throw new Error('模组 JSON 结构无效，缺少关键模组字段，已安全中止导入。');
        }
        const saved = await importModule({ kind: 'module_json', payload: parsedJson });
        setStatus(`成功导入模组包「${saved.title}」（包含 ${saved.loreEntries.length} 条世界书与 ${saved.clues.length} 条线索）`);
        setTab('browse');
      } else {
        if (file.size > 2 * 1024 * 1024) {
          throw new Error('剧本文本超过 2 MiB 上限，已安全中止导入。');
        }
        const text = await file.text();
        if (!text.trim()) {
          throw new Error('剧本文本内容为空，已安全中止导入。');
        }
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
    <div className="desk-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4">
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

        <div className="grid shrink-0 grid-cols-5 gap-1 border-b border-[var(--border)] px-2 pt-1 text-[11px] sm:text-xs sm:px-5">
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
            onClick={() => setTab('flagships')}
            aria-pressed={tab === 'flagships'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'flagships' ? 'border-rose-400 text-rose-400' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            AI 旗舰剧场
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            aria-pressed={tab === 'import'}
            className={`px-1 py-2 border-b-2 font-medium cursor-pointer ${
              tab === 'import' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            模版中心 / 导入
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
            <div className="space-y-3.5">
              {/* Featured 2-Minute Playable Tutorial Quest */}
              <div className="rounded-xl border border-[var(--accent)]/55 bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-elevated)] to-[var(--bg-elevated)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                      style={categoryBadgeStyle(tutorialTaxonomy.category.id)}
                    >
                      {tutorialTaxonomy.category.badge} {tutorialTaxonomy.category.shortLabel}
                    </span>
                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                      🌱 新手 1★ · 综合 {tutorialTaxonomy.compositeChallenge.toFixed(1)}/5
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--accent)] flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <span>新手必玩 · 2 分钟可交互实战实训：《失窃的星铜怀表》</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    零门槛带任务导航：亲手完成「行动宣言 → 1d100 侦查检定 → 切换场景探索 → 实战对抗窃贼」，通关解锁「🎓 新手毕业调查员」演出！
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-radar-trigger="mod_tutorial_watch"
                    onClick={() => setDossierTarget('tutorial')}
                    aria-label="打开实训剧本六维难度雷达"
                    title="点击查看分类与六维难度雷达"
                    className="group/rad flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)]/90 px-1.5 py-1 hover:border-[var(--accent)] cursor-pointer transition-colors"
                  >
                    <ScenarioRadarChart
                      scores={tutorialTaxonomy.adjustedRadar}
                      baselineScores={activePreviewTier !== 'classic' ? tutorialTaxonomy.baseRadar : undefined}
                      accentColor={categoryAccentCssVar(tutorialTaxonomy.category.id)}
                      variant="micro"
                      title="《失窃的星铜怀表》难度雷达"
                      className="!w-[52px] !h-[52px]"
                    />
                    <span className="hidden sm:inline pr-1 text-[10px] font-semibold text-[var(--text-muted)] group-hover/rad:text-[var(--accent)]">
                      雷达
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleLaunchTutorial()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-xs cursor-pointer shrink-0 disabled:opacity-50 shadow-sm"
                  >
                    <GraduationCap className="w-4 h-4" />
                    一键开始实训
                  </button>
                </div>
              </div>

              {/* 4 Play Style Selector for Launching Any World */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-main)]">
                    游玩模式
                  </span>
                  <span className="text-[10px] text-[var(--accent)] font-medium">
                    当前：{getPlayStyleMeta(launchPlayStyle).badge} {getPlayStyleMeta(launchPlayStyle).name}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PLAY_STYLE_LIST.map((style) => {
                    const active = style.id === launchPlayStyle;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setLaunchPlayStyle(style.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className={`text-[11px] font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}>
                          {style.badge} {style.name}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] leading-snug whitespace-normal">{style.tagline}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                  <strong className="text-[var(--text-main)]">模式说明：</strong>
                  {getPlayStyleMeta(launchPlayStyle).howItWorks} {getPlayStyleMeta(launchPlayStyle).consequence}
                </div>
                <details className="pt-1 border-t border-[var(--border)]/60 text-[11px]">
                  <summary className="cursor-pointer font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]">
                    更多设置（动态导演与推理档位）
                  </summary>
                  <div className="mt-2 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {DEDUCTION_DIFFICULTY_LIST.map((d) => {
                        const active = d.id === launchDeductionDiff;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              setLaunchDeductionDiff(d.id);
                              if (d.directorForcedOff) setLaunchDirectorEnabled(false);
                            }}
                            className={`rounded-lg border p-2 text-left cursor-pointer ${
                              active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg-panel)]'
                            }`}
                          >
                            <div className="text-[11px] font-semibold">{d.badge} {d.name}</div>
                            <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">{d.tagline}</div>
                          </button>
                        );
                      })}
                    </div>
                    <label className="flex items-center justify-between gap-2 text-[11px]">
                      <span>动态导演（卡关时分级线索/代价推进，严禁暗改骰子）</span>
                      <input
                        type="checkbox"
                        disabled={launchDeductionDiff === 'abyss_hardcore'}
                        checked={launchDeductionDiff !== 'abyss_hardcore' && launchDirectorEnabled}
                        onChange={(e) => setLaunchDirectorEnabled(e.target.checked)}
                      />
                    </label>
                  </div>
                </details>
              </div>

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

              {/* Filter Pills + Live Search */}
              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/50 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { id: 'all', label: `全部 (${modules.length})` },
                      ...(modules.some((m) => m.source === 'community')
                        ? [
                            { id: 'official' as const, label: `官方原画 (${modules.filter((m) => m.isBuiltin && m.source !== 'community').length})` },
                            { id: 'community' as const, label: `扩展剧本 (${modules.filter((m) => m.source === 'community').length})` }
                          ]
                        : []),
                      { id: 'coc', label: `CoC 7e 悬疑 (${modules.filter((m) => m.rulesetPackId === 'coc7e-subset').length})` },
                      { id: 'dnd', label: `D&D 5e 奇幻 (${modules.filter((m) => m.rulesetPackId === 'dnd5e-subset').length})` },
                      ...(modules.some((m) => !m.isBuiltin)
                        ? [{ id: 'custom' as const, label: `自制模组 (${modules.filter((m) => !m.isBuiltin).length})` }]
                        : [])
                    ] as Array<{ id: 'all' | 'official' | 'community' | 'coc' | 'dnd' | 'custom'; label: string }>).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setModuleFilter(f.id)}
                        aria-pressed={moduleFilter === f.id}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          moduleFilter === f.id
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--accent)]/50'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative min-w-[180px] flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="搜索剧本、题材分类或关键词..."
                      aria-label="搜索模组库"
                      className="w-full rounded-full border border-[var(--border)] bg-[var(--bg-input)] pl-8 pr-3 py-1 text-[11px] text-[var(--text-main)] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {/* 6-Genre Taxonomy Category Filter Strip */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)]/60 pt-2">
                  <span className="text-[10.5px] font-semibold text-[var(--text-muted)] mr-0.5 shrink-0">
                    剧本分类：
                  </span>
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    aria-pressed={categoryFilter === 'all'}
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium cursor-pointer transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                        : 'border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    全部题材
                  </button>
                  {SCENARIO_CATEGORIES.map((cat) => {
                    const active = categoryFilter === cat.id;
                    const count = categoryCounts[cat.id];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(active ? 'all' : cat.id)}
                        aria-pressed={active}
                        title={cat.tagline}
                        style={active ? categoryBadgeStyle(cat.id) : undefined}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] cursor-pointer transition-colors ${
                          active
                            ? 'font-bold shadow-xs'
                            : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <span>{cat.badge}</span>
                        <span>{cat.shortLabel}</span>
                        <span className="opacity-75 font-mono text-[10px]">({count})</span>
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Band Filter + Sort Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] font-semibold text-[var(--text-muted)] mr-0.5 shrink-0">
                      难度筛选：
                    </span>
                    <button
                      type="button"
                      onClick={() => setDifficultyFilter('all')}
                      aria-pressed={difficultyFilter === 'all'}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] cursor-pointer transition-colors ${
                        difficultyFilter === 'all'
                          ? 'bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] font-semibold'
                          : 'border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      不限难度
                    </button>
                    {SCENARIO_DIFFICULTY_BANDS.map((band) => {
                      const active = difficultyFilter === band.id;
                      return (
                        <button
                          key={band.id}
                          type="button"
                          onClick={() => setDifficultyFilter(active ? 'all' : band.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <span>{band.badge}</span>
                          <span>{band.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)] shrink-0">
                    <span>排序</span>
                    <select
                      aria-label="剧本排序方式"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] text-[var(--text-main)]"
                    >
                      <option value="default">默认推荐</option>
                      <option value="diff_asc">难度由低到高</option>
                      <option value="diff_desc">难度由高到低</option>
                      <option value="deduction">推理解谜优先</option>
                      <option value="combat">战术博弈优先</option>
                    </select>
                  </label>
                </div>
              </div>

              {(() => {
                const q = moduleSearch.trim().toLowerCase();
                const filteredModules = modules.filter((mod) => {
                  if (moduleFilter === 'official' && (!mod.isBuiltin || mod.source === 'community')) return false;
                  if (moduleFilter === 'community' && mod.source !== 'community') return false;
                  if (moduleFilter === 'coc' && mod.rulesetPackId !== 'coc7e-subset') return false;
                  if (moduleFilter === 'dnd' && mod.rulesetPackId !== 'dnd5e-subset') return false;
                  if (moduleFilter === 'custom' && mod.isBuiltin) return false;
                  const tax = moduleTaxonomyById.get(mod.id);
                  if (categoryFilter !== 'all' && tax && tax.category.id !== categoryFilter) return false;
                  if (difficultyFilter !== 'all' && tax && tax.difficultyBand !== difficultyFilter) return false;
                  if (!q) return true;
                  const hay = [
                    mod.title,
                    mod.subtitle,
                    mod.synopsis,
                    mod.tags.join(' '),
                    tax?.category.label ?? '',
                    tax?.category.shortLabel ?? '',
                    tax?.tone.label ?? '',
                    tax?.archetypeLabel ?? '',
                    tax?.vibeKeywords.join(' ') ?? ''
                  ]
                    .join(' ')
                    .toLowerCase();
                  return hay.includes(q);
                });

                const visibleModules = [...filteredModules];
                if (sortBy !== 'default') {
                  visibleModules.sort((a, b) => {
                    const ta = moduleTaxonomyById.get(a.id);
                    const tb = moduleTaxonomyById.get(b.id);
                    if (!ta || !tb) return 0;
                    if (sortBy === 'diff_asc') return ta.compositeChallenge - tb.compositeChallenge;
                    if (sortBy === 'diff_desc') return tb.compositeChallenge - ta.compositeChallenge;
                    if (sortBy === 'deduction') return tb.adjustedRadar.deduction - ta.adjustedRadar.deduction;
                    return tb.adjustedRadar.combat - ta.adjustedRadar.combat;
                  });
                }

                if (visibleModules.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)]/40 p-6 text-center space-y-2">
                      <div className="text-xs text-[var(--text-muted)]">没有找到符合当前筛选条件的剧本</div>
                      <button
                        type="button"
                        onClick={() => {
                          setModuleFilter('all');
                          setCategoryFilter('all');
                          setDifficultyFilter('all');
                          setSortBy('default');
                          setModuleSearch('');
                        }}
                        className="px-3 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-xs cursor-pointer"
                      >
                        重置筛选并显示全部剧本
                      </button>
                    </div>
                  );
                }
                return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleModules.map((mod) => {
                const chosenMode = launchModeByMod[mod.id] ?? mod.defaultMode;
                const tax = moduleTaxonomyById.get(mod.id) ?? resolveScenarioTaxonomy({ id: mod.id, title: mod.title }, activePreviewTier);
                const catTone = categoryAccentCssVar(tax.category.id);
                const catBadge = categoryBadgeStyle(tax.category.id);
                const stars = '★'.repeat(tax.effectiveStarRating) + '☆'.repeat(5 - tax.effectiveStarRating);
                return (
                  <div
                    key={mod.id}
                    data-module-card={mod.id}
                    data-module-category={tax.category.id}
                    className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 sm:p-4 hover:border-[var(--accent)]/60 transition-colors"
                  >
                    <div className="space-y-2">
                      {mod.id.startsWith('mod_comm_') && (
                        <div className="relative overflow-hidden rounded-xl border border-[var(--border)]/80">
                          <Plate name={mod.id} family="community" className="w-full h-32 object-cover" />
                          <span
                            className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold backdrop-blur-xs bg-[var(--bg-panel)]/88"
                            style={{ borderColor: catBadge.borderColor, color: catTone }}
                          >
                            {tax.category.badge} {tax.category.shortLabel}
                          </span>
                          <span
                            className="absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-amber-300 backdrop-blur-xs"
                            title={`当前档位难度 ${tax.effectiveStarRating} 星`}
                          >
                            {stars}
                          </span>
                        </div>
                      )}
                      {covers[mod.id] && (
                        <div className="group/art relative overflow-hidden h-32 rounded-xl border border-[var(--border)]/80 ring-1 ring-inset ring-white/10 shadow-sm">
                          <ArtworkBackdrop
                            asset={resolvePosterArtwork(covers[mod.id])}
                            fallbackTheme={covers[mod.id]}
                            alt={mod.title}
                            className="transition-transform duration-500 ease-out group-hover/art:scale-[1.04]"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                          {FLAGSHIP_MODULE_IDS.has(mod.id) && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-sky-400/95 text-slate-950 text-[10px] font-bold shadow-sm">
                              ✦ 旗舰长篇 · 高难元叙事 · 建议剧情沉浸档
                            </span>
                          )}
                          {NEW_V2_MODULE_IDS.has(mod.id) && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-400/95 text-slate-950 text-[10px] font-bold shadow-sm">
                              ✦ 新剧本
                            </span>
                          )}
                          <span
                            className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold backdrop-blur-xs bg-[var(--bg-panel)]/88"
                            style={{ borderColor: catBadge.borderColor, color: catTone }}
                          >
                            {tax.category.badge} {tax.category.shortLabel}
                          </span>
                          <span
                            className="absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-amber-300 backdrop-blur-xs"
                            title={`当前档位难度 ${tax.effectiveStarRating} 星`}
                          >
                            {stars}
                          </span>
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text-main)]">{mod.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{mod.subtitle}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] shrink-0">
                          {mod.recommendedPlayers}
                        </span>
                      </div>

                      <p className="text-[var(--text-muted)] leading-relaxed line-clamp-2">{mod.synopsis}</p>

                      {/* Embedded 6-Axis Mini Difficulty Radar & Signature Bars */}
                      <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)]/85 bg-[var(--bg-panel)]/85 p-2">
                        <button
                          type="button"
                          data-radar-trigger={mod.id}
                          onClick={() => setDossierTarget(mod)}
                          aria-label="打开六维难度雷达"
                          title="点击展开完整六维难度雷达与双剧本对比"
                          className="shrink-0 rounded-lg p-0.5 hover:bg-[var(--bg-elevated)] cursor-pointer transition-transform motion-safe:hover:scale-105"
                        >
                          <ScenarioRadarChart
                            scores={tax.adjustedRadar}
                            baselineScores={activePreviewTier !== 'classic' ? tax.baseRadar : undefined}
                            accentColor={catTone}
                            variant="micro"
                            title={`${mod.title}难度雷达`}
                          />
                        </button>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.2 text-[10px] font-bold"
                              style={catBadge}
                            >
                              {tax.tone.badge} {tax.archetypeLabel}
                            </span>
                            <span className="font-mono text-[10.5px] font-semibold text-[var(--text-main)]">
                              挑战 {tax.compositeChallenge.toFixed(1)}/5
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                            {tax.topAxes.map(({ axis, score }) => (
                              <div key={axis.key} className="space-y-0.5">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="text-[var(--text-muted)] truncate">
                                    {axis.icon} {axis.shortLabel}
                                  </span>
                                  <span className="font-mono font-semibold text-[var(--text-main)]">
                                    {score.toFixed(1)}
                                  </span>
                                </div>
                                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--border)]/55">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${Math.round((score / 5) * 100)}%`, backgroundColor: catTone }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <span className="truncate text-[10px] text-[var(--text-muted)]">
                              {tax.difficultyBandMeta.badge} {tax.difficultyBandMeta.shortLabel} · 单人 {tax.soloFriendly}/5
                            </span>
                            <button
                              type="button"
                              onClick={() => setDossierTarget(mod)}
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                            >
                              <Radar className="w-3 h-3" />
                              雷达档案
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold"
                          style={catBadge}
                        >
                          {tax.category.badge} {tax.category.label}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[var(--info)]/15 text-[var(--info)] border border-[var(--info)]/30 text-[10px] font-semibold">
                          {mod.rulesetPackId === 'dnd5e-subset'
                            ? 'D&D 5e'
                            : mod.rulesetPackId === 'coc7e-subset'
                              ? 'CoC 7e'
                              : '自由规则'}
                        </span>
                        {mod.source === 'community' && (
                          <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/35 text-[10px] font-semibold">
                            ✦ 扩展剧本
                          </span>
                        )}
                        {mod.tags.filter((t) => !/^(CoC 7e|D&D 5e)$/i.test(t)).slice(0, 4).map((t) => (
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
                        <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 space-y-1">
                          <summary className="cursor-pointer text-xs font-semibold text-[var(--text-main)]">
                            可认领角色 · {mod.presetInvestigators.length} 人
                          </summary>
                          <div className="space-y-1">
                            {mod.presetInvestigators.map((p) => (
                              <div key={p.id} className="text-[10px] leading-snug text-[var(--text-muted)]">
                                <span className="font-semibold text-[var(--text-main)]">{p.name}</span>
                                <span>（{p.occupation}）</span>
                                {p.notes && <span>：{p.notes}</span>}
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                      {mod.id === 'mod_orpheus_zero_second' && (
                        <p className="text-xs text-[var(--accent)]">首开推荐「剧情沉浸」· 自动展开打孔卡差异，方便双轨对表。</p>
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
                          3 秒开团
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
                );
              })()}
            </div>
          ) : tab === 'flagships' ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {FLAGSHIP_THEATER_CATALOG.map((item) => {
                const cat = SCENARIO_CATEGORY_MAP[item.categoryId];
                const defaultDiff: FlagshipDifficultyMode =
                  activePreviewTier === 'story' ? 'guided' : activePreviewTier === 'hardcore' ? 'hardcore' : 'standard';
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                          style={categoryBadgeStyle(item.categoryId)}
                        >
                          {cat.badge} {cat.label}
                        </span>
                        <span className="rounded-full border border-rose-400/50 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                          {item.kpBadgeLabel}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[var(--text-main)]">《{item.title}》</div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">{item.pitch}</p>
                      <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] p-2">
                        <ScenarioRadarChart
                          scores={item.radar}
                          accentColor={categoryAccentCssVar(item.categoryId)}
                          variant="compact"
                          title={`《${item.title}》六维难度雷达`}
                          className="!w-[132px] !h-[132px] shrink-0"
                        />
                        <ul className="min-w-0 flex-1 space-y-1 text-[10px] text-[var(--text-muted)]">
                          {item.signatureMechanics.map((m, i) => (
                            <li key={i}>✦ {m}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!onLaunchFlagship}
                      onClick={() => onLaunchFlagship?.(item.id, defaultDiff)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-fg)] cursor-pointer disabled:opacity-40"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>启动独立交互旗舰剧场</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : tab === 'import' ? (
            <div className="space-y-4">
              {/* Template Center: 4 Downloadable & Importable Formats */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm flex items-center gap-1.5 text-[var(--text-main)]">
                    <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                    标准模版中心（一键下载范本 · 改完即可直接导入）
                  </div>
                  {customBestiary.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm('确认清空全部已导入的自定义怪物图鉴吗？此操作不可撤销，清空后需重新导入文件。')) {
                          return;
                        }
                        clearCustomBestiary();
                        setStatus('已清空自定义怪物图鉴包。');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--danger)] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      清空已导入怪物 ({customBestiary.length})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* 1. World Module JSON */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div className="font-semibold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                      <BookOpenCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
                      ① 世界观模组包 (`.trpg.json`)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      包含完整地点连线、预设角色、进度时钟、NPC 态度与防剧透秘密世界书。
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDraft(
                            JSON.stringify(TEMPLATE_MODULE_COC_JSON, null, 2),
                            'application/json',
                            '世界观模组范本',
                            '.trpg.json'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        下载 JSON 模版
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer">
                        <Upload className="w-3 h-3" />
                        导入模组 JSON
                        <input
                          type="file"
                          accept=".json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleImportFile(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 2. Anti-Spoiler Markdown / DOCX */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div className="font-semibold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--info)]" />
                      ② 防剧透剧本 (`.md` / `.txt` / `.docx`)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      自动按标题拆解公开地点与 `【GM秘密】` 条目，零门槛把笔记变成可玩副本。
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDraft(TEMPLATE_SCENARIO_MARKDOWN, 'text/markdown;charset=utf-8', '防剧透剧本范本', '.md')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        下载 MD 模版
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer">
                        <Upload className="w-3 h-3" />
                        导入 MD / DOCX
                        <input
                          type="file"
                          accept=".md,.txt,.docx"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleImportFile(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 3. Character Card JSON */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div className="font-semibold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[var(--success)]" />
                      ③ 自定义角色卡模版 (`.json`)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      导入后立即将新调查员/冒险者加入当前战役右侧角色栏，含技能、装备与定位说明。
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDraft(
                            JSON.stringify(TEMPLATE_CHARACTER_JSON, null, 2),
                            'application/json',
                            '角色卡模版',
                            '.json'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        下载角色卡模版
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--success)] text-slate-950 font-semibold text-[11px] cursor-pointer">
                        <Upload className="w-3 h-3" />
                        导入角色卡
                        <input
                          type="file"
                          accept=".json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleImportCharacterTemplateFile(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 4. Bestiary / Encounter Pack JSON */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                    <div className="font-semibold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                      <Skull className="w-3.5 h-3.5 text-[var(--danger)]" />
                      ④ 怪物 / 遭遇包模版 (`.json`)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      兼容原生图鉴与 GitHub 5e/DiceCombats 怪物数据块，导入后直接进入「+ 怪物图鉴」刷怪。
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDraft(
                            JSON.stringify(TEMPLATE_BESTIARY_PACK_JSON, null, 2),
                            'application/json',
                            '怪物遭遇包模版',
                            '.json'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        下载怪物包模版
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--danger)] text-white font-semibold text-[11px] cursor-pointer">
                        <Upload className="w-3 h-3" />
                        导入怪物包
                        <input
                          type="file"
                          accept=".json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleImportBestiaryPackFile(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[var(--accent)]" />
                    快速粘贴剧本大纲拆解成带防剧透锁的副本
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

              {/* GitHub Open-Source TRPG/VTT Design References */}
              <div className="space-y-2">
                <div className="font-semibold text-xs text-[var(--accent)]">
                  GitHub 开源桌面 TRPG / 叙事引擎设计借鉴与格式兼容
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {OPEN_SOURCE_ENGINE_REFS.map((item) => (
                    <a
                      key={item.name}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-elevated)] hover:border-[var(--accent)] p-3 space-y-1 block transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-[var(--text-main)] truncate">{item.name}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      </div>
                      <span className="inline-block px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px]">
                        {item.tag}
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
                    </a>
                  ))}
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

      {dossierTarget && (
        <ScenarioDossierModal
          open
          scenario={
            dossierTarget === 'tutorial'
              ? {
                  id: 'mod_tutorial_watch',
                  title: '新手实训：失窃的星铜怀表',
                  rulesetPackId: 'coc7e-subset',
                  estimatedDuration: '5–10 分钟',
                  recommendedPlayers: '1 人实训 / 1–2 人',
                  synopsis:
                    '老城区钟表铺煤油灯下，祖传星铜怀表刚在打烊前不翼而飞。2 分钟亲手走完行动宣言、1d100 侦查、推门追踪与关键对峙！'
                }
              : {
                  id: dossierTarget.id,
                  title: dossierTarget.title,
                  subtitle: dossierTarget.subtitle,
                  rulesetPackId: dossierTarget.rulesetPackId,
                  tags: dossierTarget.tags,
                  estimatedDuration: dossierTarget.estimatedDuration,
                  cluesCount: dossierTarget.clues.length,
                  locationsCount: dossierTarget.locations.length,
                  clocksCount: dossierTarget.clocks.length,
                  synopsis: dossierTarget.synopsis,
                  recommendedPlayers: dossierTarget.recommendedPlayers,
                  defaultMode: dossierTarget.defaultMode
                }
          }
          initialTier={activePreviewTier}
          launchBusy={busy}
          onClose={() => setDossierTarget(null)}
          onLaunch={async (tier) => {
            if (dossierTarget === 'tutorial') {
              await handleLaunchTutorial();
              setDossierTarget(null);
            } else {
              await handleLaunch(dossierTarget.id, dossierTarget.defaultMode, tier);
            }
          }}
        />
      )}
    </div>
  );
}
