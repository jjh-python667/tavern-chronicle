import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { filters, type Filter } from '../utils/reading';

export function TimelineSearch({ query, filter, count, current, change, jump, close }: {
  query: string; filter: Filter; count: number; current: number;
  change: (text: string, filter: Filter) => void;
  jump: (offset: number) => void; close: () => void;
}) {
  return <div className="reader-search" role="search" onKeyDown={e => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }}>
    <input autoFocus type="text" value={query} aria-label="检索时间线" placeholder="搜索回合…"
      onChange={e => change(e.target.value, filter)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) jump(e.shiftKey ? -1 : 1); }} />
    <select aria-label="时间线类型" value={filter} onChange={e => change(query, e.target.value as Filter)}>
      {filters.map(label => <option key={label}>{label}</option>)}
    </select>
    <output>{count ? current + 1 : 0}/{count}</output>
    <button title="上一回合匹配" disabled={!count} onClick={() => jump(-1)}><ChevronUp /></button>
    <button title="下一回合匹配" disabled={!count} onClick={() => jump(1)}><ChevronDown /></button>
    <button title="关闭检索" onClick={close}><X /></button>
  </div>;
}
