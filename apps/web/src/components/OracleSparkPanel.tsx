import { useState } from 'react';
import {
  ORACLE_ODDS_OPTIONS,
  ORACLE_SPARK_CATEGORIES,
  rollOracleSpark,
  rollYesNoOracle,
  type OracleOdds,
  type OracleSparkCategory,
  type OracleSparkResult,
  type OracleYesNoResult
} from '@tavern/core/browser';
import { ChevronDown, ChevronRight, Compass, Copy, Send } from 'lucide-react';
import { copyTextSafe } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { toast } from './Feedback';

export default function OracleSparkPanel() {
  const { seatSession, isStreaming, sendTurn } = useAppStore();
  const [open, setOpen] = useState(false);
  const [spark, setSpark] = useState<OracleSparkResult | null>(null);
  const [yesNo, setYesNo] = useState<OracleYesNoResult | null>(null);

  const handleSpark = (cat: OracleSparkCategory) => {
    setSpark(rollOracleSpark(cat));
  };

  const handleYesNo = (odds: OracleOdds) => {
    setYesNo(rollYesNoOracle(odds));
  };

  const handleCopy = async (text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) toast('已复制灵感神谕到剪贴板');
  };

  return (
    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
        title="灵感源自开源 CC-BY 4.0《Ironsworn》单人/主持神谕表，冷场或即兴跑团时一键抽灵感"
      >
        <span className="inline-flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>灵感神谕表 (Oracle)</span>
        </span>
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>

      {open && (
        <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/75 p-2.5 text-[11px]">
          <div className="space-y-1.5">
            <div className="text-[10px] text-[var(--text-muted)]">即兴剧情火花（点类别一键抽签）</div>
            <div className="grid grid-cols-2 gap-1">
              {ORACLE_SPARK_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSpark(c.id)}
                  title={c.hint}
                  className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] hover:text-[var(--accent)] font-medium cursor-pointer text-left truncate"
                >
                  ✦ {c.label}
                </button>
              ))}
            </div>
            {spark && (
              <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--accent)] font-semibold">
                  <span>{spark.label}</span>
                  <span className="font-mono opacity-80">#{spark.roll}</span>
                </div>
                <div className="text-[var(--text-main)] leading-relaxed">{spark.text}</div>
                <div className="flex items-center justify-end gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(`${spark.label}：${spark.text}`)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    <Copy className="w-2.5 h-2.5" />
                    复制
                  </button>
                  {!seatSession && (
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => {
                        void sendTurn({ input: `/fact 【神谕灵感·${spark.label}】${spark.text}` });
                        toast('已作为正史灵感写入时间线');
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <Send className="w-2.5 h-2.5" />
                      写入正史
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--border)]/60">
            <div className="text-[10px] text-[var(--text-muted)]">单人是非问卜（心里默念问题，按把握点选）</div>
            <div className="flex flex-wrap gap-1">
              {ORACLE_ODDS_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleYesNo(o.id)}
                  className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[10px] cursor-pointer"
                >
                  {o.label.replace(/\s*\(.+\)/, '')}
                </button>
              ))}
            </div>
            {yesNo && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div
                    className={`font-semibold ${
                      yesNo.answer.startsWith('极度肯定') || yesNo.answer === '是'
                        ? 'text-[var(--success)]'
                        : 'text-[var(--danger)]'
                    }`}
                  >
                    {yesNo.answer}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{yesNo.oddsLabel}</div>
                </div>
                <span className="font-mono text-xs font-bold text-[var(--accent)] shrink-0">
                  d100={yesNo.roll}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
