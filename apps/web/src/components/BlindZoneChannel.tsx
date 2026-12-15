import { useState } from 'react';
import { isCurrentLocationSensorOffline } from '@tavern/core/browser';
import { Radio, Send } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export default function BlindZoneChannel() {
  const { campaignState, blindZoneMessages, sendBlindZoneMessage } = useAppStore();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  if (!campaignState || !campaignState.projectedState.meta?.blindZone?.enabled) return null;
  const offline = isCurrentLocationSensorOffline(campaignState.projectedState, campaignState.explorationLocations);
  if (!offline) return null;

  const channelLabel = campaignState.projectedState.meta.blindZone.channelLabel || '物理盲区频道';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const ok = await sendBlindZoneMessage(clean);
      if (ok) setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--success)]/55 bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono font-semibold text-[var(--success)] inline-flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          📡 {channelLabel} · 传感器已离线
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--success)]/15 text-[var(--success)]">
          队友直连 · 不写入 AI 记忆
        </span>
      </div>
      {blindZoneMessages.length > 0 && (
        <div className="max-h-24 overflow-y-auto space-y-1 font-mono text-[11px] bg-[var(--bg-input)] border border-[var(--border)] rounded-lg p-2">
          {blindZoneMessages.map((m) => (
            <div key={m.id} className="leading-snug">
              <span className="font-semibold text-[var(--success)]">[{m.playerName}] </span>
              <span className="text-[var(--text-main)]">{m.text}</span>
            </div>
          ))}
        </div>
      )}
      <form onSubmit={handleSend} className="flex gap-1.5">
        <input
          type="text"
          maxLength={320}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="在监控盲区与队友秘密对表（仅同步队友，AI 无法读取）..."
          className="flex-1 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-mono"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--success)] text-black font-semibold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          直连发送
        </button>
      </form>
    </div>
  );
}
