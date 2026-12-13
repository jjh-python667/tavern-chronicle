import { useState, type ReactNode } from 'react';
import { Brain, ChevronDown, ChevronRight } from 'lucide-react';

type Segment =
  | { kind: 'think'; text: string; closed: boolean }
  | { kind: 'prose'; text: string };

function splitThinkSegments(raw: string): Segment[] {
  const segments: Segment[] = [];
  const openRe = /<think>/gi;
  const closeRe = /<\/think>/gi;
  let cursor = 0;

  while (cursor < raw.length) {
    openRe.lastIndex = cursor;
    const openMatch = openRe.exec(raw);
    if (!openMatch) {
      const rest = raw.slice(cursor);
      if (rest) segments.push({ kind: 'prose', text: rest });
      break;
    }
    const openIdx = openMatch.index;
    if (openIdx > cursor) {
      segments.push({ kind: 'prose', text: raw.slice(cursor, openIdx) });
    }
    const contentStart = openIdx + openMatch[0].length;
    closeRe.lastIndex = contentStart;
    const closeMatch = closeRe.exec(raw);
    if (!closeMatch) {
      segments.push({ kind: 'think', text: raw.slice(contentStart), closed: false });
      break;
    }
    segments.push({ kind: 'think', text: raw.slice(contentStart, closeMatch.index), closed: true });
    cursor = closeMatch.index + closeMatch[0].length;
  }

  return segments;
}

const INLINE_PATTERN = /(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|“[^”\n]{2,}”)/;

function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let key = 0;

  while (rest.length > 0) {
    const m = INLINE_PATTERN.exec(rest);
    if (!m || m.index === undefined) {
      out.push(rest);
      break;
    }
    if (m.index > 0) {
      out.push(rest.slice(0, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('`') && tok.endsWith('`')) {
      out.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border)] font-mono text-[0.86em] text-[var(--accent)]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      out.push(
        <strong key={key++} className="font-semibold text-[var(--text-main)]">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('~~') && tok.endsWith('~~')) {
      out.push(
        <del key={key++} className="opacity-65">
          {tok.slice(2, -2)}
        </del>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      out.push(
        <em key={key++} className="italic text-[var(--text-muted)]">
          {tok.slice(1, -1)}
        </em>
      );
    } else if (tok.startsWith('“') && tok.endsWith('”')) {
      out.push(
        <span key={key++} className="prose-quote">
          {tok}
        </span>
      );
    } else {
      out.push(tok);
    }
    rest = rest.slice(m.index + tok.length);
  }
  return out;
}

function ThinkBlock({ text, closed, isStreaming }: { text: string; closed: boolean; isStreaming?: boolean }) {
  const [open, setOpen] = useState(false);
  const thinkingNow = !closed && Boolean(isStreaming);
  const clean = text.trim();

  return (
    <div className="my-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/65 px-3 py-1.5 text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Brain className={`w-3.5 h-3.5 text-[var(--accent)] ${thinkingNow ? 'animate-pulse' : ''}`} />
          {thinkingNow ? '模型正在深度推演思考...' : '模型思考过程（点击展开）'}
        </span>
        {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
      </button>
      {open && (
        <div className="mt-1.5 pt-1.5 border-t border-[var(--border)]/60 text-[11px] leading-relaxed text-[var(--text-muted)] whitespace-pre-wrap font-mono">
          {clean || '（思考中...）'}
        </div>
      )}
    </div>
  );
}

function ProseBlock({ text }: { text: string }) {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const blocks = trimmed.split(/\r?\n{2,}/);
  return (
    <div className="space-y-3">
      {blocks.map((block, bIdx) => {
        const lines = block.split(/\r?\n/);
        if (lines.length === 1 && /^(-{3,}|_{3,}|\*{3,})$/.test(lines[0].trim())) {
          return <hr key={bIdx} className="my-2 border-[var(--border)]/70" />;
        }
        const allQuote = lines.every((l) => l.trim().startsWith('>'));
        if (allQuote) {
          const quoteBody = lines.map((l) => l.replace(/^\s*>\s?/, '')).join('\n');
          return (
            <blockquote
              key={bIdx}
              className="border-l-2 border-[var(--accent)]/60 pl-3 py-0.5 text-[var(--text-muted)] italic whitespace-pre-wrap"
            >
              {renderInline(quoteBody)}
            </blockquote>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-wrap">
            {renderInline(block)}
          </p>
        );
      })}
    </div>
  );
}

export function ChronicleProse({
  content,
  isStreaming = false,
  className = ''
}: {
  content: string;
  isStreaming?: boolean;
  className?: string;
}) {
  const segments = splitThinkSegments(content);
  return (
    <div className={`font-chronicle text-[15.5px] sm:text-[16px] leading-[1.8] text-[var(--text-main)] ${className}`}>
      {segments.map((seg, idx) =>
        seg.kind === 'think' ? (
          <ThinkBlock key={`think-${idx}`} text={seg.text} closed={seg.closed} isStreaming={isStreaming} />
        ) : (
          <ProseBlock key={`prose-${idx}`} text={seg.text} />
        )
      )}
      {isStreaming && (
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-4 ml-1 align-middle rounded-xs bg-[var(--accent)] animate-pulse"
        />
      )}
    </div>
  );
}
