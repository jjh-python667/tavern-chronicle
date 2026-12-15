import { useEffect, useRef, useState } from 'react';
import {
  DEDUCTION_DIFFICULTY_LIST,
  MOTION_QUALITY_META,
  PLAY_STYLE_LIST,
  redactSensitiveText,
  classifyLlmConnectionError,
  getPlayStyleMeta,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeLlmSettingsInput,
  type LlmErrorGuidance,
  type MotionQuality
} from '@tavern/core/browser';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  Dices,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { copyTextSafe } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { downloadSanitizedDiagnostics } from '../utils/diagnosticsExport';
import { getEpicBgSettings, setMotionQuality, subscribeEpicBgSettings } from '../utils/epicBgPrefs';
import { toast } from './Feedback';
import type { CampaignMode, CampaignPlayStyle, DeductionDifficulty, InvestigatorState, LlmPreset, LlmProviderKind, LlmSettings, LocalRuntimeDiscovery } from '../types/api';

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="desk-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full min-w-0 [overflow-wrap:anywhere] max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-sm">{children}</div>
      </div>
    </div>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { settings, saveSettings, testSettings, detectLocalModels, fetchRemoteModels } = useAppStore();
  const [form, setForm] = useState<LlmSettings>(
    settings
      ? {
          ...settings,
          savedPresets: settings.savedPresets ?? [],
          customSystemPrompt: settings.customSystemPrompt ?? '',
          autoSummaryInterval: settings.autoSummaryInterval ?? 12,
          topP: settings.topP ?? 0.95,
          frequencyPenalty: settings.frequencyPenalty ?? 0,
          presencePenalty: settings.presencePenalty ?? 0,
          userPersonaName: settings.userPersonaName ?? '旅者',
          userPersonaDesc: settings.userPersonaDesc ?? '',
          narrationLength: settings.narrationLength ?? 'standard',
          narrationTone: settings.narrationTone ?? 'noir'
        }
      : {
          provider: 'mock',
          baseUrl: 'https://api.openai.com/v1',
          apiKey: '',
          model: 'gpt-4o-mini',
          savedPresets: [],
          customSystemPrompt: '',
          autoSummaryInterval: 12,
          contextWindowTokens: 32768,
          maxOutputTokens: 1024,
          temperature: 0.8,
          topP: 0.95,
          frequencyPenalty: 0,
          presencePenalty: 0,
          userPersonaName: '旅者',
          userPersonaDesc: '',
          narrationLength: 'standard',
          narrationTone: 'noir'
        }
  );
  const savedApiKeyRef = useRef(settings?.apiKey ?? '');
  const savedGmApiKeyRef = useRef(settings?.gmIntentApiKey ?? '');
  const [tab, setTab] = useState<'connection' | 'engine'>('connection');
  const [showWizard, setShowWizard] = useState(() => !settings || settings.provider === 'mock');
  const [wizardCopied, setWizardCopied] = useState(false);
  const [showLocalScan, setShowLocalScan] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [showDualModel, setShowDualModel] = useState(
    Boolean(settings?.gmIntentProvider || settings?.gmIntentModel !== undefined || settings?.gmIntentBaseUrl || settings?.gmIntentApiKey)
  );
  const [testResult, setTestResult] = useState<{ ok: boolean; detail: string; guidance?: LlmErrorGuidance } | null>(null);
  const [diagNotice, setDiagNotice] = useState<string | null>(null);
  const [diagBusy, setDiagBusy] = useState(false);
  const [motionPrefs, setMotionPrefs] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setMotionPrefs), []);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [localRuntimes, setLocalRuntimes] = useState<LocalRuntimeDiscovery[] | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [remoteBusy, setRemoteBusy] = useState(false);
  const [remoteModels, setRemoteModels] = useState<string[]>([]);
  const [remoteFilter, setRemoteFilter] = useState('');
  const [remoteStatus, setRemoteStatus] = useState<{
    ok: boolean;
    detail: string;
    suggestedBaseUrl?: string;
  } | null>(null);
  const [remoteTarget, setRemoteTarget] = useState<'primary' | 'gmIntent'>('primary');

  const handleSavePreset = () => {
    const cleanName = presetName.trim() || `${form.provider}:${form.model}`;
    const entry: LlmPreset = {
      id: `preset_${Date.now()}`,
      name: cleanName,
      provider: form.provider,
      baseUrl: form.baseUrl,
      apiKey: form.apiKey,
      model: form.model,
      ...(form.gmIntentProvider ? { gmIntentProvider: form.gmIntentProvider } : {}),
      ...(form.gmIntentBaseUrl ? { gmIntentBaseUrl: form.gmIntentBaseUrl } : {}),
      ...(form.gmIntentApiKey ? { gmIntentApiKey: form.gmIntentApiKey } : {}),
      ...(showDualModel ? { gmIntentModel: form.gmIntentModel } : {})
    };
    setForm((prev) => ({
      ...prev,
      savedPresets: [...(prev.savedPresets ?? []), entry]
    }));
    setPresetName('');
  };

  const applySavedPreset = (p: LlmPreset) => {
    savedApiKeyRef.current = p.apiKey;
    savedGmApiKeyRef.current = p.gmIntentApiKey ?? '';
    setShowDualModel(Boolean(p.gmIntentProvider || p.gmIntentModel !== undefined || p.gmIntentBaseUrl || p.gmIntentApiKey));
    setForm((prev) => ({
      ...prev,
      provider: p.provider,
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      model: p.model,
      gmIntentProvider: p.gmIntentProvider,
      gmIntentBaseUrl: p.gmIntentBaseUrl,
      gmIntentApiKey: p.gmIntentApiKey,
      gmIntentModel: p.gmIntentModel
    }));
  };

  const presets: Array<{ label: string; provider: LlmProviderKind; baseUrl: string; model: string; clearKey?: boolean }> = [
    { label: '离线演示引擎 (免 Key)', provider: 'mock', baseUrl: '', model: 'local-mock-chronicle-v1', clearKey: true },
    { label: 'DeepSeek', provider: 'openai-compat', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    {
      label: '硅基流动',
      provider: 'openai-compat',
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'deepseek-ai/DeepSeek-V3'
    },
    {
      label: '通义千问 (百炼)',
      provider: 'openai-compat',
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: 'qwen-plus'
    },
    {
      label: '智谱 GLM',
      provider: 'openai-compat',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4-plus'
    },
    {
      label: 'Kimi (Moonshot)',
      provider: 'openai-compat',
      baseUrl: 'https://api.moonshot.cn/v1',
      model: 'moonshot-v1-32k'
    },
    {
      label: 'OpenRouter / 中转站',
      provider: 'openai-compat',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'deepseek/deepseek-chat-v3-0324'
    },
    { label: 'Ollama 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b', clearKey: true },
    { label: 'LM Studio 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:1234/v1', model: 'local-model', clearKey: true },
    { label: 'Anthropic Claude', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-20250514' },
    { label: 'Google Gemini', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }
  ];

  const handleFetchRemoteModels = async () => {
    const cleanUrl = sanitizeBaseUrl(form.baseUrl);
    const cleanKey = sanitizeApiKey(form.apiKey);
    if (form.provider === 'mock' || !cleanUrl) {
      setRemoteStatus({ ok: false, detail: '请先选择在线或本机接口并填写接口地址' });
      return;
    }
    setRemoteBusy(true);
    setRemoteStatus(null);
    try {
      const res = await fetchRemoteModels({
        provider: form.provider,
        baseUrl: cleanUrl,
        apiKey: cleanKey
      });
      setRemoteModels(res.models);
      setRemoteFilter('');
      setRemoteStatus({
        ok: res.ok,
        detail: res.detail,
        suggestedBaseUrl: res.suggestedBaseUrl
      });
    } catch (err) {
      setRemoteModels([]);
      setRemoteStatus({
        ok: false,
        detail: err instanceof Error ? err.message : '拉取模型列表失败'
      });
    } finally {
      setRemoteBusy(false);
    }
  };

  const handleScanLocal = async () => {
    setScanBusy(true);
    setScanError(null);
    try {
      const list = await detectLocalModels();
      setLocalRuntimes(list);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : '本机模型扫描失败');
    } finally {
      setScanBusy(false);
    }
  };

  const handleTest = async () => {
    const cleanForm = sanitizeLlmSettingsInput(form);
    setForm(cleanForm);
    setBusy(true);
    setTestResult(null);
    try {
      const res = (await testSettings(cleanForm)) as { ok: boolean; detail: string; guidance?: LlmErrorGuidance };
      if (!res.ok && !res.guidance) {
        res.guidance = classifyLlmConnectionError({
          provider: cleanForm.provider,
          baseUrl: cleanForm.baseUrl,
          model: cleanForm.model,
          rawError: res.detail
        });
      }
      setTestResult(res);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '测试失败';
      const guidance = classifyLlmConnectionError({
        provider: cleanForm.provider,
        baseUrl: cleanForm.baseUrl,
        model: cleanForm.model,
        rawError: raw
      });
      setTestResult({ ok: false, detail: `${guidance.title}：${guidance.summary}`, guidance });
    } finally {
      setBusy(false);
    }
  };

  const handleExportDiagnostics = async (format: 'json' | 'txt') => {
    setDiagBusy(true);
    setDiagNotice(null);
    try {
      const filename = await downloadSanitizedDiagnostics(format);
      setDiagNotice(`已导出脱敏诊断包：${filename}（API Key / 令牌 / 邮箱 / 隧道域名已自动剔除）`);
    } catch (err) {
      setDiagNotice(err instanceof Error ? err.message : '导出诊断包失败');
    } finally {
      setDiagBusy(false);
    }
  };

  const handleExportSafeProfile = () => {
    const keys = [form.apiKey, form.gmIntentApiKey, savedApiKeyRef.current, ...(form.savedPresets ?? []).map(p => p.apiKey)];
    const clean = (text: string) => keys.reduce<string>((value, key) =>
      key ? value.replaceAll(key, '[已隐藏]') : value, redactSensitiveText(text));
    // Custom routes can contain opaque credentials. Only share known service endpoints.
    const endpoint = presets.find(p => p.baseUrl === form.baseUrl)?.baseUrl;

    const safeProfile = {
      schema: 'trpg-chronicle-llm-profile-v1',
      provider: form.provider,
      baseUrl: endpoint,
      model: clean(form.model),
      contextWindowTokens: form.contextWindowTokens,
      maxOutputTokens: form.maxOutputTokens,
      temperature: form.temperature,
      topP: form.topP,
      narrationLength: form.narrationLength ?? 'standard',
      narrationTone: form.narrationTone ?? 'noir',
      autoSummaryInterval: form.autoSummaryInterval ?? 12,
      customSystemPrompt: clean(form.customSystemPrompt ?? '')
    };
    const blob = new Blob([JSON.stringify(safeProfile, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trpg-ai-profile-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('已导出无密钥 AI 调参配置（不含任何 API Key）');
  };

  const handleImportSafeProfile = async (file: File) => {
    try {
      if (file.size > 64 * 1024) {
        toast('配置文件过大，请选择不超过 64 KB 的 JSON 文件', 'warning');
        return;
      }
      const raw = JSON.parse(await file.text());
      if (!raw || raw.schema !== 'trpg-chronicle-llm-profile-v1' ||
          !['mock', 'openai-compat', 'anthropic', 'gemini'].includes(raw.provider) ||
          !['concise', 'standard', 'literary'].includes(raw.narrationLength) ||
          !['noir', 'lighthearted', 'epic'].includes(raw.narrationTone) ||
          typeof raw.model !== 'string' || raw.model.length > 512 ||
          typeof raw.customSystemPrompt !== 'string' || raw.customSystemPrompt.length > 4000 ||
          ![raw.contextWindowTokens, raw.maxOutputTokens, raw.temperature, raw.topP, raw.autoSummaryInterval].every(Number.isFinite) ||
          (raw.baseUrl !== undefined && typeof raw.baseUrl !== 'string')) {
        toast('配置文件格式无效，请选择本应用导出的模型配置', 'warning');
        return;
      }
      // Never attach a retained key to an imported destination.
      const preset = presets.find(p => p.provider === raw.provider && p.baseUrl === raw.baseUrl);
      setForm(prev => ({
        ...prev,
        ...(!prev.apiKey && !prev.gmIntentApiKey && preset ? { provider: preset.provider, baseUrl: preset.baseUrl } : {}),
        model: raw.model,
        contextWindowTokens: Math.max(4096, Math.min(200000, Math.round(raw.contextWindowTokens))),
        maxOutputTokens: Math.max(128, Math.min(8192, Math.round(raw.maxOutputTokens))),
        temperature: Math.max(0, Math.min(2, raw.temperature)),
        topP: Math.max(0.05, Math.min(1, raw.topP)),
        narrationLength: raw.narrationLength,
        narrationTone: raw.narrationTone,
        autoSummaryInterval: Math.max(0, Math.min(100, Math.round(raw.autoSummaryInterval))),
        customSystemPrompt: raw.customSystemPrompt
      }));
      toast('已导入模型参数并保留本机密钥，请核对接口地址');
    } catch {
      toast('配置文件 JSON 格式无效', 'warning');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanForm = sanitizeLlmSettingsInput(form);
    setForm(cleanForm);
    setBusy(true);
    try {
      await saveSettings(cleanForm);
      onClose();
    } catch (err) {
      setTestResult({ ok: false, detail: err instanceof Error ? err.message : '设置保存失败' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="AI 主持人与模型连接设置" onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
        <div className="flex gap-1.5 border-b border-[var(--border)] pb-2.5">
          {[
            { id: 'connection' as const, label: '模型连接' },
            { id: 'engine' as const, label: '跑团引擎' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                  : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'connection' ? (
          <div className="space-y-4">
            {/* Beginner 30-Second Real AI Setup Wizard */}
            <div className="rounded-xl border border-[var(--accent)]/45 bg-gradient-to-br from-[var(--accent-soft)]/70 via-[var(--bg-elevated)] to-[var(--bg-elevated)] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowWizard((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>30 秒新手接入真实 AI 主持人向导</span>
                  {showWizard ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {form.provider === 'mock' ? '当前为免 Key 演示模式' : `已选：${form.model}`}
                </span>
              </div>

              {showWizard && (
                <div className="space-y-2.5 text-[11px]">
                  <div className="text-[var(--text-muted)] leading-relaxed">
                    步骤：<strong className="text-[var(--text-main)]">① 点选下方任意方案自动填地址</strong> →{' '}
                    <strong className="text-[var(--text-main)]">② 粘贴 API Key（或点选本机模型）</strong> →{' '}
                    <strong className="text-[var(--text-main)]">③ 点底部「测试连通性」并保存</strong>！
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2.5 space-y-1.5">
                      <div className="font-semibold text-[var(--text-main)]">🔥 最省心 · DeepSeek</div>
                      <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                        中文跑团文笔极佳，充值几元可畅玩数十小时。
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              provider: 'openai-compat',
                              baseUrl: 'https://api.deepseek.com/v1',
                              model: 'deepseek-chat'
                            }));
                            setTestResult(null);
                          }}
                          className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[10px] cursor-pointer"
                        >
                          一键填入 DeepSeek
                        </button>
                        <a
                          href="https://platform.deepseek.com/api_keys"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] text-[var(--info)] hover:underline"
                        >
                          获取 Key <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2.5 space-y-1.5">
                      <div className="font-semibold text-[var(--text-main)]">⚡ 免费额度 / 中转</div>
                      <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                        硅基流动注册送免费额度，或 OpenRouter 免费模型路线。
                      </p>
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              provider: 'openai-compat',
                              baseUrl: 'https://api.siliconflow.cn/v1',
                              model: 'deepseek-ai/DeepSeek-V3'
                            }));
                            setTestResult(null);
                          }}
                          className="px-2 py-1 rounded border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-[10px] cursor-pointer"
                        >
                          硅基流动
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              provider: 'openai-compat',
                              baseUrl: 'https://openrouter.ai/api/v1',
                              model: 'deepseek/deepseek-chat-v3-0324:free'
                            }));
                            setTestResult(null);
                          }}
                          className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[10px] cursor-pointer"
                        >
                          OpenRouter
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2.5 space-y-1.5">
                      <div className="font-semibold text-[var(--text-main)]">💻 0 费用 · 本地 Ollama</div>
                      <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                        完全离线免费，不发外网；需电脑有 8GB+ 显存或内存。
                      </p>
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocalScan(true);
                            void handleScanLocal();
                          }}
                          className="px-2 py-1 rounded border border-[var(--success)]/50 bg-[var(--success)]/12 text-[var(--success)] font-semibold text-[10px] cursor-pointer"
                        >
                          扫描本机模型
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextSafe('ollama pull qwen2.5:7b');
                            if (ok) {
                              setWizardCopied(true);
                              setTimeout(() => setWizardCopied(false), 1800);
                            }
                          }}
                          className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded border border-[var(--border)] bg-[var(--bg-elevated)] text-[10px] font-mono text-[var(--text-muted)] cursor-pointer"
                          title="复制下载 Qwen 7B 模型命令"
                        >
                          {wizardCopied ? <Check className="w-2.5 h-2.5 text-[var(--success)]" /> : <Copy className="w-2.5 h-2.5" />}
                          <span>拉取命令</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              {showDualModel && (
                <label className="flex items-center justify-between text-xs gap-2">
                  本机检测与远程列表填入
                  <select className="bg-[var(--bg-input)] border border-[var(--border)] rounded-md px-2 py-1" value={remoteTarget}
                    onChange={e => setRemoteTarget(e.target.value === 'gmIntent' ? 'gmIntent' : 'primary')}>
                    <option value="primary">主模型 · 公屏叙事</option>
                    <option value="gmIntent">轻量模型 · 意图判官</option>
                  </select>
                </label>
              )}
              <div className="text-xs text-[var(--text-muted)]">主模型预设</div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      const isLocalPreset = p.baseUrl.includes('127.0.0.1:11434') || p.baseUrl.includes('127.0.0.1:1234');
                      const nextCtx = isLocalPreset ? Math.min(form.contextWindowTokens, 8192) : form.contextWindowTokens;
                      if (p.clearKey || p.baseUrl !== form.baseUrl) savedApiKeyRef.current = '';
                      setForm({
                        ...form,
                        provider: p.provider,
                        baseUrl: p.baseUrl,
                        model: p.model,
                        contextWindowTokens: nextCtx,
                        maxOutputTokens: Math.min(form.maxOutputTokens, Math.max(256, nextCtx - 2048)),
                        ...(isLocalPreset && (form.frequencyPenalty ?? 0) > 0.3 ? { frequencyPenalty: 0 } : {}),
                        ...(p.clearKey || p.baseUrl !== form.baseUrl ? { apiKey: '' } : {})
                      });
                      setRemoteModels([]);
                      setRemoteStatus(null);
                      setRemoteFilter('');
                      setTestResult(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">服务类型</span>
                <select
                  value={form.provider}
                  onChange={(e) => {
                    savedApiKeyRef.current = '';
                    setForm({ ...form, provider: e.target.value as LlmProviderKind, apiKey: '' });
                    setRemoteModels([]);
                    setRemoteStatus(null);
                    setRemoteFilter('');
                  }}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                >
                  <option value="mock">本地演示（无需密钥）</option>
                  <option value="openai-compat">OpenAI 兼容 (DeepSeek / 中转站 / OpenRouter / Ollama)</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="gemini">Google Gemini</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">模型名称</span>
                <input
                  type="text"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </label>
            </div>

            {form.provider !== 'mock' && (() => {
              const m = form.model.trim();
              const isEmbed = /(?:^|[:/_-])(?:bge-|nomic-embed|mxbai-embed|all-minilm|snowflake-arctic-embed|text-embedding|embed|rerank)/i.test(m);
              const isVision = /(?:^|[-_/0-9])vl(?:[:/_-]|$)|llava|bakllava|minicpm-v|moondream/i.test(m);
              const highFreq = (form.frequencyPenalty ?? 0) > 0.5;
              const isLocal = /:(?:11434|1234|5001)(?:\/|$)/.test(form.baseUrl.trim());
              if (!isEmbed && !isVision && !highFreq && !(isLocal && form.contextWindowTokens > 8192)) return null;
              return (
                <div className={`rounded-xl border px-3 py-2 text-[11px] space-y-1 ${isEmbed ? 'border-[var(--danger)]/60 bg-[var(--danger)]/10 text-[var(--danger)]' : 'border-[var(--warning)]/55 bg-[var(--warning)]/10 text-[var(--text-main)]'}`}>
                  {isEmbed && <div>警告：当前所选模型疑似向量/重排模型，无法生成跑团旁白，请切换对话模型。</div>}
                  {!isEmbed && isVision && <div>提示：当前为视觉模型（{m}），中文长剧情稳定性弱于纯文本模型，推荐改用 qwen2.5:7b 或 deepseek-r1:8b。</div>}
                  {highFreq && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>提示：频率惩罚当前为 {form.frequencyPenalty}，中文跑团过高易截断（推荐 0~0.2）。</span>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, frequencyPenalty: 0, presencePenalty: 0 })}
                        className="px-2 py-0.5 rounded border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-medium cursor-pointer"
                      >
                        一键重置为 0
                      </button>
                    </div>
                  )}
                  {isLocal && form.contextWindowTokens > 8192 && (
                    <div className="text-[var(--text-muted)]">
                      本机运行提示：Ollama / LM Studio 运行时将自动收敛到安全 8K 窗口并主动扩窗，避免长团静默爆窗。
                    </div>
                  )}
                </div>
              );
            })()}

            {form.provider !== 'mock' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 block">
                    <span className="text-xs text-[var(--text-muted)]">接口地址</span>
                    <input
                      type="text"
                      value={form.baseUrl}
                      onChange={(e) => {
                        const clearSaved = Boolean(savedApiKeyRef.current && form.apiKey === savedApiKeyRef.current);
                        if (clearSaved) savedApiKeyRef.current = '';
                        setForm({ ...form, baseUrl: e.target.value, ...(clearSaved ? { apiKey: '' } : {}) });
                      }}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-xs text-[var(--text-muted)]">API Key</span>
                    <input
                      type="password"
                      value={form.apiKey}
                      onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                      placeholder="sk-..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-[var(--text-main)]">一键拉取中转站 / 远程模型列表</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        OpenAI 中转通常以 <code className="font-mono">/v1</code> 结尾；Anthropic 原生不带{' '}
                        <code className="font-mono">/v1</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={remoteBusy}
                      onClick={() => void handleFetchRemoteModels()}
                      className="px-2.5 py-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      {remoteBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      {remoteBusy ? '拉取中...' : '拉取模型列表'}
                    </button>
                  </div>

                  {remoteStatus && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className={remoteStatus.ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                        {remoteStatus.detail}
                      </span>
                      {remoteStatus.suggestedBaseUrl && remoteStatus.suggestedBaseUrl !== form.baseUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, baseUrl: remoteStatus.suggestedBaseUrl! })}
                          className="px-2 py-0.5 rounded border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 cursor-pointer font-medium"
                        >
                          自动补全 /v1
                        </button>
                      )}
                    </div>
                  )}

                  {remoteModels.length > 0 && (() => {
                    const needle = remoteFilter.trim().toLowerCase();
                    const filtered = needle
                      ? remoteModels.filter((m) => m.toLowerCase().includes(needle))
                      : remoteModels;
                    const visible = filtered.slice(0, 80);
                    return (
                      <div className="space-y-2 pt-1 border-t border-[var(--border)]/60">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={remoteFilter}
                            onChange={(e) => setRemoteFilter(e.target.value)}
                            placeholder={`筛选模型（共 ${remoteModels.length} 个），例如 deepseek / claude / gemini...`}
                            className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1 text-xs outline-none focus:border-[var(--accent)]"
                          />
                        </div>

                        {filtered.length === 0 ? (
                          <div className="text-[11px] text-[var(--text-muted)]">没有匹配“{remoteFilter}”的模型</div>
                        ) : (
                          <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                            {visible.map((m) => {
                              const isSelected =
                                showDualModel && remoteTarget === 'gmIntent' ? form.gmIntentModel === m : form.model === m;
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    if (showDualModel && remoteTarget === 'gmIntent') {
                                      setForm(prev => ({ ...prev, gmIntentModel: m, gmIntentProvider: undefined, gmIntentBaseUrl: undefined, gmIntentApiKey: undefined }));
                                    } else {
                                      setForm((prev) => ({ ...prev, model: m }));
                                    }
                                    setTestResult(null);
                                  }}
                                  className={`px-2 py-0.5 rounded-md border font-mono text-[11px] cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                                      : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                                  }`}
                                >
                                  {m}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {filtered.length > visible.length && (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            仅展示前 {visible.length} / 共 {filtered.length} 个匹配，请继续输入关键词缩小范围
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Collapsible Local Offline Model Discovery */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowLocalScan((v) => !v)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-main)] cursor-pointer"
                >
                  {showLocalScan ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>本机模型 · Ollama / LM Studio</span>
                </button>
                <button
                  type="button"
                  disabled={scanBusy}
                  onClick={() => {
                    setShowLocalScan(true);
                    void handleScanLocal();
                  }}
                  className="shrink-0 px-2.5 py-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  {scanBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {scanBusy ? '扫描中...' : '检测本机'}
                </button>
              </div>
              {showLocalScan && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    若本机安装了 Ollama 或 LM Studio，可无需 API Key 完全离线主持跑团（推荐 Qwen2.5-14B 以上）。
                  </p>
                  {scanError && <div className="text-[11px] text-[var(--danger)]">{scanError}</div>}
                  {localRuntimes && (
                    <div className="space-y-2">
                      {localRuntimes.map((rt) => (
                        <div
                          key={rt.id}
                          className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] px-2.5 py-2 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-main)]">{rt.label}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                rt.status === 'ready'
                                  ? 'bg-[var(--success)]/20 text-[var(--success)]'
                                  : rt.status === 'empty'
                                    ? 'bg-[var(--warning)]/20 text-[var(--warning)]'
                                    : 'bg-[var(--bg-input)] text-[var(--text-muted)]'
                              }`}
                            >
                              {rt.status === 'ready' ? '已就绪' : rt.status === 'empty' ? '未下载模型' : '未启动'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">{rt.hint}</div>
                          {rt.models.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {rt.models.map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setForm(prev => {
                                      if (showDualModel && remoteTarget === 'gmIntent') {
                                        return { ...prev, gmIntentProvider: 'openai-compat', gmIntentBaseUrl: rt.baseUrl, gmIntentApiKey: undefined, gmIntentModel: m };
                                      }
                                      const nextCtx = Math.min(prev.contextWindowTokens, 8192);
                                      return {
                                        ...prev,
                                        provider: 'openai-compat',
                                        baseUrl: rt.baseUrl,
                                        apiKey: '',
                                        model: m,
                                        contextWindowTokens: nextCtx,
                                        maxOutputTokens: Math.min(prev.maxOutputTokens, Math.max(256, nextCtx - 2048)),
                                        ...((prev.frequencyPenalty ?? 0) > 0.3 ? { frequencyPenalty: 0 } : {})
                                      };
                                    });
                                    setTestResult(null);
                                  }}
                                  className="px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 font-mono text-[11px] cursor-pointer"
                                >
                                  {showDualModel && remoteTarget === 'gmIntent' ? '判官' : '主模型'} · {m}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Saved API Presets */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-main)]">我的已存 API 预设 ({form.savedPresets?.length ?? 0})</span>
                <span className="text-[11px] text-[var(--text-muted)]">保存多套 Key / 模型一键切换</span>
              </div>
              {(form.savedPresets?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {form.savedPresets!.map((p) => (
                    <div
                      key={p.id}
                      className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] overflow-hidden text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => applySavedPreset(p)}
                        className="px-2.5 py-1 hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer"
                        title={`${p.provider} · ${p.model}`}
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            savedPresets: (prev.savedPresets ?? []).filter((item) => item.id !== p.id)
                          }))
                        }
                        className="px-1.5 py-1 border-l border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                        title="删除预设"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="预设别名（如：DeepSeek 跑团主用）"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  存为预设
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold">AI 主持文风与预算</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    在严格遵守服务端掷骰规则的前提下，调节叙事克制与画面张力
                  </div>
                  {form.provider === 'anthropic' && (
                    <div className="text-[11px] text-[var(--warning)] mt-0.5">
                      Claude 模型仅发送 Temperature [0–1]，自动兼容 Claude 4.1 / 4.5
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '规则严谨', temperature: 0.6, topP: 0.88, maxOutputTokens: 896, narrationLength: 'standard' as const, autoSummaryInterval: 10 },
                    { label: '均衡沉浸', temperature: 0.8, topP: 0.94, maxOutputTokens: 1024, narrationLength: 'standard' as const, autoSummaryInterval: 12 },
                    { label: '省额度快团', temperature: 0.7, topP: 0.9, maxOutputTokens: 512, narrationLength: 'concise' as const, autoSummaryInterval: 8 },
                    { label: '文学深沉浸', temperature: 0.92, topP: 0.96, maxOutputTokens: 1536, narrationLength: 'literary' as const, autoSummaryInterval: 16 }
                  ].map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => {
                        setForm({
                          ...form,
                          temperature: sp.temperature,
                          topP: sp.topP,
                          maxOutputTokens: Math.min(sp.maxOutputTokens, Math.max(256, form.contextWindowTokens - 2048)),
                          narrationLength: sp.narrationLength,
                          autoSummaryInterval: sp.autoSummaryInterval
                        });
                        toast(`已套用「${sp.label}」引擎参数`);
                      }}
                      className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">旁白篇幅节奏</div>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'concise', label: '简洁快节奏' },
                      { id: 'standard', label: '标准剧场' },
                      { id: 'literary', label: '文学沉浸' }
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, narrationLength: opt.id })}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          (form.narrationLength ?? 'standard') === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">主持叙述口吻</div>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'noir', label: '冷峻悬疑' },
                      { id: 'lighthearted', label: '轻松吐槽' },
                      { id: 'epic', label: '热血史诗' }
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, narrationTone: opt.id })}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          (form.narrationTone ?? 'noir') === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs text-[var(--text-muted)]">
                    Temperature ({(form.temperature ?? 0.8).toFixed(2)})
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={form.temperature ?? 0.8}
                    onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs text-[var(--text-muted)]">
                    上下文上限 ({Math.round(form.contextWindowTokens / 1024)}k)
                  </span>
                  <input
                    type="range"
                    min={4096}
                    max={131072}
                    step={4096}
                    value={form.contextWindowTokens}
                    onChange={(e) => setForm({ ...form, contextWindowTokens: Number(e.target.value), maxOutputTokens: Math.min(form.maxOutputTokens, Number(e.target.value) - 2048) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs text-[var(--text-muted)]">单轮输出 ({form.maxOutputTokens})</span>
                  <input
                    type="range"
                    min={256}
                    max={Math.min(4096, form.contextWindowTokens - 2048)}
                    step={256}
                    value={form.maxOutputTokens}
                    onChange={(e) => setForm({ ...form, maxOutputTokens: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">自定义 KP 叙事文风 / 系统提示词</span>
                <textarea
                  rows={2}
                  maxLength={4000}
                  placeholder="例如：采用克苏鲁阴郁写实文风，每段描写控制在 150-250 字，注重感官细节与悬念留白。"
                  value={form.customSystemPrompt ?? ''}
                  onChange={(e) => setForm({ ...form, customSystemPrompt: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs resize-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                <span className="text-[var(--text-muted)]">长团自动更新剧情纪要间隔（AI 主持每 N 轮整理公开事件，0 = 仅手动）</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.autoSummaryInterval ?? 12}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      autoSummaryInterval: Math.max(0, Math.min(100, Number(e.target.value) || 0))
                    })
                  }
                  className="w-16 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-right font-mono"
                />
              </label>
            </div>

            {/* Screen Motion Quality & Accessibility */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--text-main)]">画面动效与剧场质感</span>
                <span className="text-[11px] text-[var(--accent)]">
                  {MOTION_QUALITY_META[motionPrefs.motionQuality].label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="画面动效档位">
                {(['cinema', 'balanced', 'static'] as MotionQuality[]).map((q) => {
                  const meta = MOTION_QUALITY_META[q];
                  const active = motionPrefs.motionQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMotionQuality(q)}
                      className={`rounded-lg border p-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{meta.label}</div>
                      <div className="text-[10px] opacity-85 line-clamp-2 mt-0.5">{meta.description}</div>
                    </button>
                  );
                })}
              </div>
              {motionPrefs.reducedMotion && (
                <div className="text-[10px] text-[var(--warning)]">
                  {motionPrefs.userOverrideReduced
                    ? '已检测到系统启用「减少动态效果」，当前由您手动覆写运行中。'
                    : '已检测到系统启用「减少动态效果」，默认降级为「纯静态省电」（可点击上方档位手动覆写）。'}
                </div>
              )}
            </div>

            {/* Dual-model GM Intent Override */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="font-semibold text-[var(--text-main)]">双模型拆分：单独配置 GM 意图判官模型（可选）</span>
                <input
                  type="checkbox"
                  checked={showDualModel}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowDualModel(checked);
                    if (checked) {
                      setForm(prev => ({ ...prev, gmIntentModel: '' }));
                    } else {
                      setRemoteTarget('primary');
                      setForm((prev) => ({
                        ...prev,
                        gmIntentProvider: undefined,
                        gmIntentBaseUrl: undefined,
                        gmIntentApiKey: undefined,
                        gmIntentModel: undefined
                      }));
                    }
                  }}
                  className="accent-[var(--accent)]"
                />
              </label>
              <p className="text-[11px] text-[var(--text-muted)]">
                推荐用擅长中文叙事的主模型写公屏旁白，搭配能稳定输出 JSON 的轻量判官。判官可读 GM 秘密，建议选可信接口或本机模型。
              </p>
              {showDualModel && <p className="text-xs text-[var(--accent)]">例如用本机 Qwen2.5 7B 判定，搭配云端中文叙事模型。回到「模型连接」选择填入判官，即可从检测结果选用。若共用中转站，只填判官模型名即可。</p>}
              {showDualModel && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[var(--text-muted)]">意图模型服务</span>
                    <select
                      value={form.gmIntentProvider ?? ''}
                      onChange={(e) => {
                        savedGmApiKeyRef.current = '';
                        setForm({
                          ...form,
                          gmIntentApiKey: undefined,
                          gmIntentProvider: (e.target.value || undefined) as LlmProviderKind | undefined
                        });
                      }}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="">跟随主模型</option>
                      <option value="mock">离线演示</option>
                      <option value="openai-compat">OpenAI 兼容</option>
                      <option value="anthropic">Anthropic Claude</option>
                      <option value="gemini">Google Gemini</option>
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[var(--text-muted)]">意图模型名称</span>
                    <input
                      type="text"
                      placeholder="留空跟随主模型（如 deepseek-chat / gpt-4o-mini）"
                      value={form.gmIntentModel ?? ''}
                      onChange={(e) => setForm({ ...form, gmIntentModel: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[var(--text-muted)]">意图 接口地址</span>
                    <input
                      type="text"
                      placeholder="留空跟随主模型"
                      value={form.gmIntentBaseUrl ?? ''}
                      onChange={(e) => {
                        const clearSaved = Boolean(savedGmApiKeyRef.current && form.gmIntentApiKey === savedGmApiKeyRef.current);
                        if (clearSaved) savedGmApiKeyRef.current = '';
                        setForm({
                          ...form,
                          gmIntentBaseUrl: e.target.value || undefined,
                          ...(clearSaved ? { gmIntentApiKey: undefined } : {})
                        });
                      }}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[var(--text-muted)]">意图 API Key</span>
                    <input
                      type="password"
                      placeholder="仅同一协议和地址可共用主密钥"
                      value={form.gmIntentApiKey ?? ''}
                      onChange={(e) => setForm({ ...form, gmIntentApiKey: e.target.value || undefined })}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
            {/* One-Click Sanitized Diagnostics Export */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--success)]" />
                    <span>故障排查 · 一键导出脱敏诊断包</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    自动剥离全部 API Key、认证头与会话凭据、席位令牌、代理凭据、邮箱与完整隧道地址。
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={diagBusy}
                    onClick={() => void handleExportDiagnostics('txt')}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出 TXT</span>
                  </button>
                  <button
                    type="button"
                    disabled={diagBusy}
                    onClick={() => void handleExportDiagnostics('json')}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出 JSON</span>
                  </button>
                </div>
              </div>
              {diagNotice && (
                <div className="text-[11px] text-[var(--success)] bg-[var(--success)]/10 border border-[var(--success)]/30 rounded-lg px-2.5 py-1.5">
                  {diagNotice}
                </div>
              )}
              <div className="pt-2 border-t border-[var(--border)]/60 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-[var(--text-muted)]">
                  分享主持文风与参数。导出排除密钥和自定义地址，请先检查提示词中的隐私。
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportSafeProfile}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出配置</span>
                  </button>
                  <label className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>导入配置</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleImportSafeProfile(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {testResult && (
          <div
            className={`rounded-xl border px-3 py-2.5 text-xs space-y-1.5 ${
              testResult.ok
                ? 'border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)]'
                : 'border-[var(--danger)]/50 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            <div className="font-semibold">{testResult.detail}</div>
            {!testResult.ok && testResult.guidance && (
              <div className="space-y-1.5 pt-1 border-t border-[var(--danger)]/25 text-[11px] text-[var(--text-main)]">
                <ul className="list-disc list-inside space-y-0.5 text-[var(--text-muted)]">
                  {testResult.guidance.actions.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
                {testResult.guidance.sanitizedDetail && (
                  <details className="text-[10px] text-[var(--text-muted)]">
                    <summary className="cursor-pointer hover:text-[var(--text-main)]">
                      查看上游 HTTP 状态
                    </summary>
                    <div className="mt-1 rounded bg-[var(--bg-input)] border border-[var(--border)] p-2 font-mono break-all">
                      {testResult.guidance.sanitizedDetail}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 desk-actions border-t border-[var(--border)]">
          <button
            type="button"
            disabled={busy}
            onClick={handleTest}
            className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer inline-flex items-center gap-1.5"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            测试连通性
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
          >
            保存配置
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function NewCampaignModal({ onClose }: { onClose: () => void }) {
  const { createCampaign, generateInvestigator } = useAppStore();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<CampaignMode>('ai_gm');
  const [playStyle, setPlayStyle] = useState<CampaignPlayStyle>('classic');
  const [directorEnabled, setDirectorEnabled] = useState(true);
  const [deductionDifficulty, setDeductionDifficulty] = useState<DeductionDifficulty>('classic_mystery');
  const [rulesetPackId, setRulesetPackId] = useState<'coc7e-subset' | 'dnd5e-subset'>('coc7e-subset');
  const [investigatorName, setInvestigatorName] = useState('沈砚');
  const [investigatorOccupation, setInvestigatorOccupation] = useState('考古学者');
  const [generatedInv, setGeneratedInv] = useState<InvestigatorState | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [openingNarration, setOpeningNarration] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createCampaign({
      name: name.trim(),
      mode,
      playStyle,
      directorEnabled: deductionDifficulty === 'abyss_hardcore' ? false : directorEnabled,
      deductionDifficulty,
      rulesetPackId,
      investigatorName,
      investigatorOccupation,
      investigator: generatedInv
        ? {
            ...generatedInv,
            name: investigatorName.trim() || generatedInv.name,
            occupation: investigatorOccupation.trim() || generatedInv.occupation
          }
        : undefined,
      openingNarration: openingNarration.trim() || undefined
    });
    onClose();
  };

  return (
    <ModalShell title="新建跑团战役" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">战役名称</span>
          <input
            required
            type="text"
            placeholder="例如：阿卡姆密大图书馆之夜"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">开团主持模式</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as CampaignMode)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="ai_gm">AI-GM 全自动主持</option>
              <option value="human_gm">真人 KP / DM + AI 副手 (好友联机推荐)</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">跑团规则体系</span>
            <select
              value={rulesetPackId}
              onChange={(e) => {
                const nextRule = e.target.value as 'coc7e-subset' | 'dnd5e-subset';
                setRulesetPackId(nextRule);
                setGeneratedInv(null);
                if (nextRule === 'dnd5e-subset' && investigatorOccupation === '考古学者') {
                  setInvestigatorOccupation('人类战士');
                } else if (nextRule === 'coc7e-subset' && investigatorOccupation === '人类战士') {
                  setInvestigatorOccupation('考古学者');
                }
              }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="coc7e-subset">CoC 7e 子集 (d100 + SAN 狂气)</option>
              <option value="dnd5e-subset">D&D 5e 子集 (d20 + 调整值 + 优劣势)</option>
            </select>
          </label>
        </div>

        {/* Play Style Selector */}
        <div className="space-y-1.5">
          <div className="text-xs text-[var(--text-muted)]">游玩节奏与难度模式</div>
          <div className="grid grid-cols-2 gap-1.5">
            {PLAY_STYLE_LIST.map((style) => {
              const active = style.id === playStyle;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setPlayStyle(style.id)}
                  className={`rounded-xl border p-2 text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className={`text-xs font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}>
                    {style.badge} {style.name}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-0.5 line-clamp-1">{style.tagline}</div>
                </button>
              );
            })}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] px-1 leading-relaxed">
            <strong className="text-[var(--text-main)]">机制与后果：</strong>
            {getPlayStyleMeta(playStyle).howItWorks} {getPlayStyleMeta(playStyle).consequence}
          </div>
          <details className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]">
              更多设置（动态导演与推理档位）
            </summary>
            <div className="mt-2 space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {DEDUCTION_DIFFICULTY_LIST.map((d) => {
                  const active = d.id === deductionDifficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDeductionDifficulty(d.id);
                        if (d.directorForcedOff) setDirectorEnabled(false);
                      }}
                      className={`rounded-lg border p-1.5 text-left cursor-pointer ${
                        active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{d.badge} {d.name}</div>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center justify-between gap-2 text-[11px]">
                <span>启用动态导演（卡关轻扶助，不改骰子概率）</span>
                <input
                  type="checkbox"
                  disabled={deductionDifficulty === 'abyss_hardcore'}
                  checked={deductionDifficulty !== 'abyss_hardcore' && directorEnabled}
                  onChange={(e) => setDirectorEnabled(e.target.checked)}
                />
              </label>
              {deductionDifficulty === 'abyss_hardcore' && (
                <div className="text-[10px] text-[var(--warning)]">深渊硬核档将强制锁定动态导演关闭。</div>
              )}
            </div>
          </details>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">
                  {rulesetPackId === 'dnd5e-subset' ? '冒险者姓名' : '调查员姓名'}
                </span>
                <input
                  type="text"
                  value={investigatorName}
                  onChange={(e) => setInvestigatorName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">
                  {rulesetPackId === 'dnd5e-subset' ? '职业 / 种族' : '职业'}
                </span>
                <input
                  type="text"
                  value={investigatorOccupation}
                  onChange={(e) => setInvestigatorOccupation(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={genBusy}
                onClick={async () => {
                  setGenBusy(true);
                  try {
                    const inv = await generateInvestigator(
                      rulesetPackId,
                      investigatorName.trim() || '主角',
                      investigatorOccupation.trim() || '冒险者'
                    );
                    setGeneratedInv(inv);
                  } finally {
                    setGenBusy(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Dices className="w-3.5 h-3.5" />
                {rulesetPackId === 'dnd5e-subset' ? '4d6k3 骰子车卡预览' : '3d6×5 骰子车卡预览'}
              </button>
              {generatedInv && (
                <span className="text-[11px] font-mono text-[var(--success)]">
                  HP {generatedInv.maxHp}
                  {rulesetPackId === 'dnd5e-subset'
                    ? ` · AC ${generatedInv.ac ?? 12} · Lv.${generatedInv.level ?? 1}`
                    : ` · SAN ${generatedInv.san} · 幸运 ${generatedInv.luck}`}
                </span>
              )}
            </div>
            {generatedInv?.attributes && (
              <div className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap gap-x-2.5 gap-y-1">
                {Object.entries(generatedInv.attributes).map(([k, v]) => (
                  <span key={k}>
                    {k}:{v}
                  </span>
                ))}
              </div>
            )}
          </div>

        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">开场白（可选）</span>
          <textarea
            rows={3}
            placeholder="留空则使用默认场景开场白..."
            value={openingNarration}
            onChange={(e) => setOpeningNarration(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs resize-none"
          />
        </label>

        <div className="flex justify-end gap-2 desk-actions border-t border-[var(--border)]">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs cursor-pointer">
            取消
          </button>
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer">
            立即创建
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
