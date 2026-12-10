import { useState } from 'react';
import { CheckCircle2, FileJson, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CampaignMode, LlmProviderKind, LlmSettings } from '../types/api';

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
  const { settings, saveSettings, testSettings } = useAppStore();
  const [form, setForm] = useState<LlmSettings>(
    settings ?? {
      provider: 'mock',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      contextWindowTokens: 32768,
      maxOutputTokens: 1024,
      temperature: 0.8
    }
  );
  const [testResult, setTestResult] = useState<{ ok: boolean; detail: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const presets: Array<{ label: string; provider: LlmProviderKind; baseUrl: string; model: string }> = [
    { label: '本地演示 Mock (免 Key)', provider: 'mock', baseUrl: '', model: 'local-mock-chronicle-v1' },
    { label: 'OpenAI / DeepSeek', provider: 'openai-compat', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { label: 'Ollama 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' },
    { label: 'KoboldCPP 本地', provider: 'openai-compat', baseUrl: 'http://127.0.0.1:5001/v1', model: 'koboldcpp' },
    { label: 'Anthropic Claude', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-20250514' },
    { label: 'Google Gemini', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }
  ];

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
                onClick={() => setForm({ ...form, provider: p.provider, baseUrl: p.baseUrl, model: p.model })}
                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[var(--text-muted)]">Provider 类型</span>
            <select
              value={form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value as LlmProviderKind })}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
            >
              <option value="mock">本地演示 Mock（无需 Key）</option>
              <option value="openai-compat">OpenAI 兼容 (DeepSeek / Ollama / KoboldCPP)</option>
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
        )}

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
  const { createCampaign } = useAppStore();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<CampaignMode>('ai_gm');
  const [investigatorName, setInvestigatorName] = useState('沈砚');
  const [investigatorOccupation, setInvestigatorOccupation] = useState('考古学者');
  const [openingNarration, setOpeningNarration] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createCampaign({
      name: name.trim(),
      mode,
      rulesetPackId: mode === 'tavern' ? 'freeform-tavern' : 'coc7e-subset',
      investigatorName,
      investigatorOccupation,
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

        <label className="space-y-1 block">
          <span className="text-xs text-[var(--text-muted)]">开团主持模式</span>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as CampaignMode)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          >
            <option value="ai_gm">CoC 7e · AI-GM 全自动主持</option>
            <option value="human_gm">CoC 7e · 真人 KP + AI 副手辅助 (适合好友网团)</option>
            <option value="tavern">自由酒馆模式 (沉浸角色扮演 + 可选事实记录)</option>
          </select>
        </label>

        {mode !== 'tavern' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">调查员姓名</span>
              <input
                type="text"
                value={investigatorName}
                onChange={(e) => setInvestigatorName(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-[var(--text-muted)]">职业</span>
              <input
                type="text"
                value={investigatorOccupation}
                onChange={(e) => setInvestigatorOccupation(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs"
              />
            </label>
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
