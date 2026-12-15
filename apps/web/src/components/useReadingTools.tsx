import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Search } from 'lucide-react';
import { TimelineSearch } from './TimelineSearch';
import type { Filter } from '../utils/reading';
import type { TimelineEntry } from '../types/api';

const keyGuide = [
  ['1 – 4', '选择建议行动'], ['Z', '沉浸阅读'], ['[  /  ]', '左右侧栏'],
  ['/', '聚焦行动框 · 再输入 / 补全'], ['F  /  Ctrl K', '检索时间线'],
  ['↑ ↓', '回溯行动 / 选择指令'], ['Tab  /  Enter', '补全指令'], ['Esc', '关闭浮层']
];

export function useReadingTools(timeline: TimelineEntry[] | undefined, blocked: boolean,
  toggleLeft?: () => void, toggleRight?: () => void, toggleZen?: () => void) {
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  const settledDice = useAppStore(s => s.settledDiceIds);
  const [filter, setFilter] = useState<Filter>('全部');
  const [query, setQuery] = useState('');
  const [index, select] = useState(0);
  const [matches, setMatches] = useState<HTMLElement[]>([]);
  const count = matches.length;
  const reset = () => { setQuery(''); setFilter('全部'); select(0); };
  const close = () => { reset(); show(false); };
  const jump = (delta: number) => {
    const n = count;
    if (!n) return;
    const next = (index + delta + n) % n;
    select(next);
    if (next === index || (!query && filter === '全部')) matches[next].scrollIntoView({ block: 'center' });
  };

  useLayoutEffect(() => {
    // Only search rendered text, never event payloads, inactive swipes or collapsed thoughts.
    if (!open || !stage.current) {
      setMatches(prev => prev.length ? [] : prev);
      return;
    }
    const needle = query.trim().toLocaleLowerCase();
    const results = Array.from(stage.current.querySelectorAll<HTMLElement>('[data-rev-id]'))
      .filter(el => !needle || el.innerText.toLocaleLowerCase().includes(needle));
    setMatches(prev => prev.length === results.length && results.every((el, i) => el === prev[i]) ? prev : results);
    select(i => Math.min(i, Math.max(0, results.length - 1)));
  }, [timeline, settledDice, query, filter, open]);

  useLayoutEffect(() => {
    const target = matches[index];
    if (!target || !open || (!query && filter === '全部')) return;
    target.scrollIntoView({ block: 'center' });
    target.dataset.found = 'true';
    return () => { delete target.dataset.found; };
  }, [matches[index], query, filter, open]);

  const measure = () => {
    const el = stage.current;
    if (!el || !progress.current) return;
    const extent = el.scrollHeight - el.clientHeight;
    progress.current.style.transform = 'scaleX(' + (extent > 0 ? Math.min(1, Math.max(0, el.scrollTop / extent)) : 1) + ')';
  };
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    measure();
    return () => observer.disconnect();
  }, [timeline, filter]);

  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (blocked || e.defaultPrevented || e.isComposing || e.repeat || e.altKey ||
          document.querySelector('dialog[open], [aria-modal=true], .fixed.inset-0.z-50') ||
          (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select')))) return;
      const key = e.key.toLowerCase();
      const modifier = e.ctrlKey || e.metaKey;
      if ((modifier && key !== 'k') || (e.shiftKey && key !== '?')) return;
      if (key === 'f' || (modifier && key === 'k')) {
        show(true);
        document.querySelector<HTMLInputElement>('.reader-search input')?.focus();
      } else if (key === 'escape' && open) close();
      else if (key === 'z') toggleZen?.();
      else if (key === '[') toggleLeft?.();
      else if (key === ']') toggleRight?.();
      else if (key === '/') input.current?.focus();
      else if (key === '?') help.current?.showModal();
      else if (/^[1-4]$/.test(key)) {
        const card = document.querySelectorAll<HTMLButtonElement>('.choice-card-lift > button')[Number(key) - 1];
        if (!card?.getClientRects().length) return;
        card.click();
      } else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', hotkey);
    return () => window.removeEventListener('keydown', hotkey);
  });

  return {
    stage, input, filter, open, measure, close,
    progress: <div className="h-0 relative z-10 pointer-events-none"><div ref={progress} className="origin-left h-[2px] bg-[var(--accent)]" /></div>,
    button: <button title="检索时间线 (F)" aria-expanded={open} className="px-1.5 text-[var(--text-muted)] hover:text-[var(--accent)]"
      onClick={() => open ? close() : show(true)}><Search size={15} /></button>,
    panel: <>
      <dialog ref={help} className="reader-help" aria-label="快捷键速查">
        <div className="flex justify-between mb-3 font-semibold">快捷键速查<button onClick={() => help.current?.close()}>关闭</button></div>
        {keyGuide.map(([key, label]) => <div key={key} className="flex justify-between gap-5 py-1.5"><kbd>{key}</kbd>{label}</div>)}
      </dialog>
      {open && <TimelineSearch query={query} filter={filter} count={count} current={index} jump={jump}
        change={(text, type) => { setQuery(text); setFilter(type); select(0); }} close={close} />}
    </>,
    empty: open && !count && <div className="text-center text-sm py-3">没有匹配的回合　
      <button className="text-[var(--accent)] underline" onClick={reset}>清除筛选</button></div>
  };
}
