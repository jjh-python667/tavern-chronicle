import { Component, Suspense, lazy, type ErrorInfo, type ReactNode } from 'react';
import { type CapturedRuntimeIssue } from './CrashFallbackPanel';

const LazyCrashFallbackPanel = lazy(() => import('./CrashFallbackPanel'));

const runtimeIssues: CapturedRuntimeIssue[] = [];
let globalListenersAttached = false;

function redactInline(raw: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/([a-z][\w+.-]*:\/\/)[^\s/"'<>]+@/gi, '$1[REDACTED_CRED]@')
    .replace(/(?:[a-z0-9-]+\.)+trycloudflare\.com\b/gi, '[REDACTED_TUNNEL].trycloudflare.com')
    .replace(/([?&#][^\s?&#="'<>]+=)[^&#\s"'<>]*/g, '$1[REDACTED]')
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{16,}|gsk_[A-Za-z0-9_-]{10,}|xai-[A-Za-z0-9_-]{10,}|tok_[a-f0-9]{32}|gm_[a-f0-9]{24})\b/gi, '[REDACTED]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');
}

function recordIssue(issue: CapturedRuntimeIssue): void {
  runtimeIssues.push({
    at: issue.at,
    source: issue.source,
    message: redactInline(issue.message).slice(0, 600),
    ...(issue.stack ? { stack: redactInline(issue.stack).slice(0, 1200) } : {})
  });
  if (runtimeIssues.length > 20) {
    runtimeIssues.splice(0, runtimeIssues.length - 20);
  }
}

export function installGlobalErrorCapture(): void {
  if (globalListenersAttached || typeof window === 'undefined') return;
  globalListenersAttached = true;

  window.addEventListener('error', (event) => {
    const raw = event.error instanceof Error ? event.error.message : event.message || '未知脚本异常';
    const stack = event.error instanceof Error ? event.error.stack : undefined;
    recordIssue({
      at: new Date().toISOString(),
      source: 'window_error',
      message: raw,
      stack
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const raw =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : '异步操作异常未捕获';
    const stack = reason instanceof Error ? reason.stack : undefined;
    recordIssue({
      at: new Date().toISOString(),
      source: 'unhandled_rejection',
      message: raw,
      stack
    });
  });
}

export function getCapturedRuntimeIssues(): CapturedRuntimeIssue[] {
  return runtimeIssues.slice();
}

interface State {
  hasError: boolean;
  errorMessage: string;
  recoveryCount: number;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
    recoveryCount: 0
  };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorMessage: redactInline(error?.message || '界面渲染出现意外错误')
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    recordIssue({
      at: new Date().toISOString(),
      source: 'react_boundary',
      message: error?.message || 'React render crash',
      stack: [error?.stack, info.componentStack].filter(Boolean).join('\n')
    });
  }

  private handleSafeRecover = () => {
    if (this.state.recoveryCount >= 2) {
      window.location.reload();
      return;
    }
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      recoveryCount: prev.recoveryCount + 1
    }));
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-[100dvh] bg-[var(--bg-app)] text-[var(--text-main)] flex items-center justify-center p-4">
            <div role="alert" className="w-full max-w-md rounded-2xl border border-[var(--danger)]/45 bg-[var(--bg-panel)] p-6 space-y-3">
              <h1 className="text-base font-bold">画面遇到了一点意外波动</h1>
              <p className="text-xs text-[var(--text-muted)]">{this.state.errorMessage || '界面组件渲染中断'}</p>
              <button
                type="button"
                onClick={this.handleSafeRecover}
                className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
              >
                安全恢复当前页面
              </button>
            </div>
          </div>
        }
      >
        <LazyCrashFallbackPanel
          errorMessage={this.state.errorMessage}
          recoveryCount={this.state.recoveryCount}
          runtimeIssues={getCapturedRuntimeIssues()}
          onRecover={this.handleSafeRecover}
        />
      </Suspense>
    );
  }
}
