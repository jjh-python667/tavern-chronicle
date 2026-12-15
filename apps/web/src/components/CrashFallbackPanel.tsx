import { useState } from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { isStorageDegraded } from '../utils/safeStorage';

export interface CapturedRuntimeIssue {
  at: string;
  source: 'react_boundary' | 'window_error' | 'unhandled_rejection';
  message: string;
  stack?: string;
}

export function redactInlineCrashText(raw: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/([a-z][\w+.-]*:\/\/)[^\s/"'<>]+@/gi, '$1[REDACTED_CRED]@')
    .replace(/(?:[a-z0-9-]+\.)+trycloudflare\.com\b/gi, '[REDACTED_TUNNEL].trycloudflare.com')
    .replace(/([?&#][^\s?&#="'<>]+=)[^&#\s"'<>]*/g, '$1[REDACTED]')
    .replace(/\b(?:tok_[a-f0-9]{32}|gm_[a-f0-9]{24})\b/gi, '[REDACTED_TOKEN]')
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(?:sk-ant-[A-Za-z0-9_-]{8,}|sk-or-v1-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{10,}|AIza[0-9A-Za-z_-]{16,}|gsk_[A-Za-z0-9_-]{10,}|xai-[A-Za-z0-9_-]{10,})\b/g, '[REDACTED_API_KEY]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');
}

interface CrashFallbackPanelProps {
  errorMessage: string;
  recoveryCount: number;
  runtimeIssues: CapturedRuntimeIssue[];
  onRecover: () => void;
}

export default function CrashFallbackPanel({
  errorMessage,
  recoveryCount,
  runtimeIssues,
  onRecover
}: CrashFallbackPanelProps) {
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExportDiagnostics = async () => {
    try {
      const rawBundle = {
        exportedAt: new Date().toISOString(),
        crashRecovery: {
          boundaryMessage: errorMessage,
          storageDegraded: isStorageDegraded(),
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
          viewport:
            typeof window !== 'undefined'
              ? { innerWidth: window.innerWidth, innerHeight: window.innerHeight }
              : null
        },
        recentRuntimeIssues: runtimeIssues
      };
      let text: string;
      try {
        const { formatDiagnosticsText, sanitizeDiagnosticsPayload } = await import('@tavern/core/browser');
        text = formatDiagnosticsText(sanitizeDiagnosticsPayload(rawBundle));
      } catch {
        text = redactInlineCrashText(JSON.stringify(rawBundle, null, 2));
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `trpg-crash-diagnostics-${stamp}.txt`;
      const blob = new Blob([text], { type: 'text/plain; charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice(`已导出脱敏诊断日志：${filename}`);
    } catch {
      setExportNotice('导出失败，请直接刷新页面恢复');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-app)] text-[var(--text-main)] flex items-center justify-center p-4">
      <div
        role="alert"
        className="w-full max-w-md rounded-2xl border border-[var(--danger)]/45 bg-[var(--bg-panel)] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--danger)]/15 text-[var(--danger)] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h1 className="text-base font-bold text-[var(--text-main)]">画面遇到了一点意外波动</h1>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              你的战役存档与输入内容均已受保护，没有丢档。可以尝试安全恢复页面或导出脱敏日志反馈问题。
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-[11px] text-[var(--text-muted)] break-words">
          异常摘要：{errorMessage || '界面组件渲染中断'}
        </div>

        {exportNotice && (
          <div className="rounded-lg border border-[var(--success)]/45 bg-[var(--success)]/10 px-3 py-2 text-xs text-[var(--success)]">
            {exportNotice}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onRecover}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{recoveryCount >= 2 ? '刷新重新载入' : '安全恢复当前页面'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportDiagnostics()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>导出脱敏诊断日志</span>
          </button>
        </div>
      </div>
    </div>
  );
}
