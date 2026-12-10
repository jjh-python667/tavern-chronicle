import { useState } from 'react';
import { CheckCircle2, Cpu, Dices, FileJson, Image as ImageIcon, Loader2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, InvestigatorState, LlmPreset, LlmProviderKind, LlmSettings, LocalRuntimeDiscovery } from '../types/api';

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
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
          userPersonaDesc: settings.userPersonaDesc ?? ''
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
          userPersonaDesc: ''
        }
  );
  const [presetName, setPresetName] = useState('');
  const [showDualModel, setShowDualModel] = useState(
    Boolean(settings?.gmIntentProvider || settings?.gmIntentModel || settings?.gmIntentBaseUrl)
  );
  const [testResult, setTestResult] = useState<{ ok: boolean; detail: string } | null>(null);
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
      ...(form.gmIntentModel ? { gmIntentModel: form.gmIntentModel } : {})
    };
    setForm((prev) => ({
      ...prev,
      savedPresets: [...(prev.savedPresets ?? []), entry]
    }));
    setPresetName('');
  };

  const applySavedPreset = (p: LlmPreset) => {
    setShowDualModel(Boolean(p.gmIntentProvider || p.gmIntentModel || p.gmIntentBaseUrl));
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
    { label: '本地演示 Mock (免 Key)', provider: 'mock', baseUrl: '', model: 'local-mock-chronicle-v1', clearKey: true },
    { label: 'OpenAI / DeepSeek', provider: 'openai-compat', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    {
      label: 'OpenRouter / 中转站',
      provider: 'openai-compat',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'deepseek/deepseek-chat-v3-0324'
    },
    { label: 'Ollama 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b', clearKey: true },
    { label: 'LM Studio 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:1234/v1', model: 'local-model', clearKey: true },
    { label: 'KoboldCPP 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:5001/v1', model: 'koboldcpp', clearKey: true },
    { label: 'Anthropic Claude', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-20250514' },
    { label: 'Google Gemini', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }
  ];

  const handleFetchRemoteModels = async () => {
    if (form.provider === 'mock' || !form.baseUrl.trim()) {
      setRemoteStatus({ ok: false, detail: '请先选择非 Mock 接口并填写 Base URL' });
      return;
    }
    setRemoteBusy(true);
    setRemoteStatus(null);
    try {
      const res = await fetchRemoteModels({
        provider: form.provider,
        baseUrl: form.baseUrl.trim(),
        apiKey: form.apiKey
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
    setBusy(true);
    setTestResult(null);
    try {
      const res = await testSettings(form);
      setTestResult(res);
    } catch (err) {
      setTestResult({ ok: false, detail: err instanceof Error ? err.message : '测试失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await saveSettings(form);
    setBusy(false);
    onClose();
  };

  return (
    <ModalShell title="模型引擎与上下文预算设置" onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
        <div className="space-y-1.5">
          <div className="text-xs text-[var(--text-muted)]">快速预设</div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setForm({
                    ...form,
                    provider: p.provider,
                    baseUrl: p.baseUrl,
                    model: p.model,
                    ...(p.clearKey ? { apiKey: '' } : {})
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

        {/* Local Offline Model Auto-Discovery */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
              检测本机免费离线模型（免 API Key）
            </span>
            <button
              type="button"
              disabled={scanBusy}
              onClick={handleScanLocal}
              className="px-2.5 py-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              {scanBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {scanBusy ? '扫描中...' : '扫描 Ollama / LM Studio'}
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            如果电脑安装了 Ollama 或 LM Studio 等本地推理引擎，无需联网和付费 API 即可完全免费离线运行 AI。
          </p>
          {scanError && <div className="text-[11px] text-[var(--danger)]">{scanError}</div>}
          {localRuntimes && (
            <div className="space-y-2 pt-1">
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
                            setForm((prev) => ({
                              ...prev,
                              provider: 'openai-compat',
                              baseUrl: rt.baseUrl,
                              apiKey: '',
                              model: m
                            }));
                            setTestResult(null);
                          }}
                          className="px-2 py-0.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 font-mono text-[11px] cursor-pointer"
                        >
                          选择 {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">Provider 类型</span>
            <select
              value={form.provider}
              onChange={(e) => {
                setForm({ ...form, provider: e.target.value as LlmProviderKind });
                setRemoteModels([]);
                setRemoteStatus(null);
                setRemoteFilter('');
              }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="mock">本地演示 Mock（无需 Key）</option>
              <option value="openai-compat">OpenAI 兼容 (DeepSeek / 中转站 / OpenRouter / Ollama)</option>
              <option value="anthropic">Anthropic Claude</option>
              <option value="gemini">Google Gemini</option>
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">模型名称 (Model ID)</span>
            <input
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            />
          </label>
        </div>

        {form.provider !== 'mock' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-[var(--text-muted)]">Base URL</span>
                <input
                  type="text"
                  value={form.baseUrl}
                  onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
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
                      {showDualModel && (
                        <div className="inline-flex rounded-lg border border-[var(--border)] overflow-hidden text-[11px] shrink-0">
                          <button
                            type="button"
                            onClick={() => setRemoteTarget('primary')}
                            className={`px-2 py-1 cursor-pointer ${
                              remoteTarget === 'primary'
                                ? 'bg-[var(--accent)] text-[var(--bg-main)] font-semibold'
                                : 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                            }`}
                          >
                            填入主模型
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoteTarget('gmIntent')}
                            className={`px-2 py-1 cursor-pointer ${
                              remoteTarget === 'gmIntent'
                                ? 'bg-[var(--accent)] text-[var(--bg-main)] font-semibold'
                                : 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                            }`}
                          >
                            填入意图模型
                          </button>
                        </div>
                      )}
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
                                  setForm((prev) => ({ ...prev, gmIntentModel: m }));
                                } else {
                                  setForm((prev) => ({ ...prev, model: m }));
                                }
                                setTestResult(null);
                              }}
                              className={`px-2 py-0.5 rounded-md border font-mono text-[11px] cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg-main)] font-semibold'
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
                if (!checked) {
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
            开启后，可用更快的轻量模型解析意图与骰点触发（可读 GM 秘密），主模型专注于公屏叙事文笔。
          </p>
          {showDualModel && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="space-y-1 block">
                <span className="text-[11px] text-[var(--text-muted)]">意图模型 Provider</span>
                <select
                  value={form.gmIntentProvider ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gmIntentProvider: (e.target.value || undefined) as LlmProviderKind | undefined
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                >
                  <option value="">跟随主模型</option>
                  <option value="mock">Mock</option>
                  <option value="openai-compat">OpenAI 兼容</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="gemini">Google Gemini</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] text-[var(--text-muted)]">意图模型名称</span>
                <input
                  type="text"
                  placeholder="留空跟随主模型（如 gpt-4o-mini）"
                  value={form.gmIntentModel ?? ''}
                  onChange={(e) => setForm({ ...form, gmIntentModel: e.target.value || undefined })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] text-[var(--text-muted)]">意图 Base URL</span>
                <input
                  type="text"
                  placeholder="留空跟随主模型"
                  value={form.gmIntentBaseUrl ?? ''}
                  onChange={(e) => setForm({ ...form, gmIntentBaseUrl: e.target.value || undefined })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] text-[var(--text-muted)]">意图 API Key</span>
                <input
                  type="password"
                  placeholder="留空跟随主模型"
                  value={form.gmIntentApiKey ?? ''}
                  onChange={(e) => setForm({ ...form, gmIntentApiKey: e.target.value || undefined })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>
          )}
        </div>

        {/* Custom System Prompt & Auto Summary */}
        <div className="space-y-2.5">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">自定义叙事文风 / 系统提示词（追加至旁白 System Prompt）</span>
            <textarea
              rows={2}
              maxLength={4000}
              placeholder="例如：请采用克苏鲁阴郁写实文风，每段描写控制在 150-250 字，注重感官细节与悬念留白。"
              value={form.customSystemPrompt ?? ''}
              onChange={(e) => setForm({ ...form, customSystemPrompt: e.target.value })}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs resize-none"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
            <span className="text-[var(--text-muted)]">长团自动更新剧情纪要间隔（每 N 回合自动总结，0 = 仅手动）</span>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">上下文窗口上限 ({form.contextWindowTokens} tokens)</span>
            <input
              type="range"
              min={8192}
              max={131072}
              step={4096}
              value={form.contextWindowTokens}
              onChange={(e) => setForm({ ...form, contextWindowTokens: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">单轮最大输出 ({form.maxOutputTokens} tokens)</span>
            <input
              type="range"
              min={256}
              max={4096}
              step={256}
              value={form.maxOutputTokens}
              onChange={(e) => setForm({ ...form, maxOutputTokens: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold">生成采样参数精调</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                调节温度、核采样与防复读惩罚（支持一键切换风格预设）
              </div>
              {form.provider === 'anthropic' && (
                <div className="text-[11px] text-[var(--warning)] mt-0.5">
                  Claude 模型仅发送 Temperature [0–1]，自动忽略 Top-P 与 Penalty 以兼容 Claude 4.1/4.5
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '跑团严谨', temperature: 0.65, topP: 0.9, frequencyPenalty: 0.1, presencePenalty: 0.05 },
                { label: '均衡沉浸', temperature: 0.85, topP: 0.95, frequencyPenalty: 0.15, presencePenalty: 0.15 },
                { label: '创意小说', temperature: 1.05, topP: 0.98, frequencyPenalty: 0.25, presencePenalty: 0.2 }
              ].map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      temperature: sp.temperature,
                      topP: sp.topP,
                      frequencyPenalty: sp.frequencyPenalty,
                      presencePenalty: sp.presencePenalty
                    })
                  }
                  className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">
                Temperature 创意温度 ({(form.temperature ?? 0.8).toFixed(2)})
              </span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={form.temperature ?? 0.8}
                onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">
                Top-P 核采样 ({(form.topP ?? 0.95).toFixed(2)})
              </span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={form.topP ?? 0.95}
                onChange={(e) => setForm({ ...form, topP: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">
                防复读 Frequency Penalty ({(form.frequencyPenalty ?? 0).toFixed(2)})
              </span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={form.frequencyPenalty ?? 0}
                onChange={(e) => setForm({ ...form, frequencyPenalty: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">
                话题延展 Presence Penalty ({(form.presencePenalty ?? 0).toFixed(2)})
              </span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={form.presencePenalty ?? 0}
                onChange={(e) => setForm({ ...form, presencePenalty: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">玩家人设卡（我的酒馆身份）</span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              {'自动替换角色卡与世界书中的 {{user}} 宏'}
            </span>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-[var(--text-muted)]">称呼 / 名字</span>
            <input
              value={form.userPersonaName ?? '旅者'}
              onChange={(e) => setForm({ ...form, userPersonaName: e.target.value })}
              placeholder="旅者"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[var(--text-muted)]">外貌 / 身份 / 性格描述（可选）</span>
            <textarea
              rows={2}
              value={form.userPersonaDesc ?? ''}
              onChange={(e) => setForm({ ...form, userPersonaDesc: e.target.value })}
              placeholder="例如：身穿深灰风衣的调查员，随身带着铜壳怀表与左轮手枪，说话冷静但重视同伴。"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        {testResult && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              testResult.ok
                ? 'border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)]'
                : 'border-[var(--danger)]/50 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            {testResult.detail}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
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

export function CardImportModal({ onClose }: { onClose: () => void }) {
  const { activeCampaignId, importCardOrWorldInfo } = useAppStore();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'new_campaign' | 'worldinfo'>('new_campaign');

  const handleFile = async (file: File) => {
    setError(null);
    setStatus(null);
    try {
      if (file.name.toLowerCase().endsWith('.png')) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64 = btoa(binary);
        const res = await importCardOrWorldInfo({
          kind: 'png_base64',
          payload: base64,
          createCampaign: true
        });
        setStatus(`成功导入 PNG 角色卡！同时解析了 ${res.importedLoreCount} 条内嵌世界书，并创建了新酒馆剧场。`);
      } else {
        const text = await file.text();
        const json = JSON.parse(text);
        if (mode === 'worldinfo') {
          if (!activeCampaignId) throw new Error('请先选择一个目标战役');
          const res = await importCardOrWorldInfo({
            kind: 'worldinfo_json',
            payload: json,
            createCampaign: false,
            targetCampaignId: activeCampaignId
          });
          setStatus(`成功导入 ${res.importedLoreCount} 条世界书设定到当前战役！`);
        } else {
          const res = await importCardOrWorldInfo({
            kind: 'card_json',
            payload: json,
            createCampaign: true
          });
          setStatus(`成功导入 JSON 角色卡并解析 ${res.importedLoreCount} 条世界书！`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入失败');
    }
  };

  return (
    <ModalShell title="导入 SillyTavern / RisuAI 角色卡与世界书" onClose={onClose}>
      <div className="space-y-4 text-xs sm:text-sm">
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          兼容社区 CCv2 / CCv3 PNG 角色卡、JSON 角色卡及独立 WorldInfo 世界书。导入的角色卡系统提示词会自动放入受限叙事槽，绝不越权修改骰点或规则状态。
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('new_campaign')}
            className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'new_campaign'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg-elevated)]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            导入角色卡 (PNG / JSON)
          </button>
          <button
            type="button"
            onClick={() => setMode('worldinfo')}
            className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'worldinfo'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg-elevated)]'
            }`}
          >
            <FileJson className="w-4 h-4" />
            追加世界书到当前战役
          </button>
        </div>

        <label className="block rounded-xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--bg-elevated)] p-6 text-center cursor-pointer space-y-1.5">
          <input
            type="file"
            accept=".png,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          <div className="font-medium">点击选择文件（支持 .png / .json）</div>
          <div className="text-xs text-[var(--text-muted)]">自动提取 PNG 内嵌 ccv3 / chara 元数据与 character_book</div>
        </label>

        {status && (
          <div className="rounded-lg border border-[var(--success)]/50 bg-[var(--success)]/10 p-3 text-xs text-[var(--success)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{status}</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function NewCampaignModal({ onClose }: { onClose: () => void }) {
  const { createCampaign, generateInvestigator } = useAppStore();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<CampaignMode>('ai_gm');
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
      rulesetPackId: mode === 'tavern' ? 'freeform-tavern' : rulesetPackId,
      investigatorName,
      investigatorOccupation,
      investigator:
        mode !== 'tavern' && generatedInv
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
    <ModalShell title="创建新战役 / 酒馆剧场" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">名称</span>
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
              <option value="tavern">自由酒馆模式 (沉浸角色扮演)</option>
            </select>
          </label>

          {mode !== 'tavern' && (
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
          )}
        </div>

        {mode !== 'tavern' && (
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
        )}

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

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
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
