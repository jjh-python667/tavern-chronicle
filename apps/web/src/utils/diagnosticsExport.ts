import { toast } from '../components/Feedback';
import { getCapturedRuntimeIssues } from '../components/AppErrorBoundary';
import { classifyLlmConnectionError, formatDiagnosticsText, sanitizeDiagnosticsPayload } from '@tavern/core/browser';
import { apiJson, isTauriDesktop } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { getAudioPrefs } from './audioMixer';
import { isStorageDegraded } from './safeStorage';

export async function buildSanitizedDiagnosticsBundle(): Promise<Record<string, unknown>> {
  const st = useAppStore.getState();
  let serverDiagnostics: Record<string, unknown> | null = null;

  if (!st.seatSession) {
    try {
      const res = await apiJson<{ diagnostics: Record<string, unknown> }>('/api/diagnostics');
      serverDiagnostics = res.diagnostics;
    } catch {
      serverDiagnostics = {
        unavailableReason: '无法读取服务端诊断信息'
      };
    }
  }

  const audioPrefs = getAudioPrefs();
  const camp = st.campaignState;

  const rawBundle = {
    exportedAt: new Date().toISOString(),
    client: {
      runtime: isTauriDesktop() ? 'tauri-desktop' : 'web-browser',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      viewport:
        typeof window !== 'undefined'
          ? {
              innerWidth: window.innerWidth,
              innerHeight: window.innerHeight,
              devicePixelRatio: window.devicePixelRatio
            }
          : null,
      theme: st.theme,
      beginnerMode: st.beginnerMode,
      viewMode: st.viewMode,
      isGuestSeat: Boolean(st.seatSession),
      wsStatus: st.wsStatus,
      wsSyncStatus: st.wsSyncStatus,
      wsLatencyMs: st.wsLatencyMs,
      storageDegraded: isStorageDegraded(),
      audioPrefs
    },
    recentRuntimeIssues: getCapturedRuntimeIssues(),
    activeCampaign: camp
      ? {
          id: camp.campaign.id,
          rulesetPackId: camp.campaign.rulesetPackId,
          mode: camp.campaign.mode,
          playStyle: camp.campaign.playStyle ?? 'classic',
          branchCount: camp.branches.length,
          timelineLength: camp.timeline.length,
          onlineMemberCount: st.onlineMembers.length
        }
      : null,
    recentErrorCategory: st.errorBanner
      ? classifyLlmConnectionError({ provider: st.settings?.provider ?? '', rawError: st.errorBanner }).category
      : null,
    server: serverDiagnostics
  };

  return sanitizeDiagnosticsPayload(rawBundle);
}

export async function downloadSanitizedDiagnostics(format: 'json' | 'txt'): Promise<string> {
  const bundle = await buildSanitizedDiagnosticsBundle();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `trpg-chronicle-diagnostics-${stamp}.${format}`;
  const content =
    format === 'json'
      ? JSON.stringify(bundle, null, 2)
      : formatDiagnosticsText(bundle);
  const mime = format === 'json' ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8';

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('脱敏诊断包已导出');
  return filename;
}
