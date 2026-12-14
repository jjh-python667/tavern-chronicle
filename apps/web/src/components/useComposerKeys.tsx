import { useMemo, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { suggestions } from '../utils/reading';

export function useComposerKeys(scope: string, input: string, setInput: (s: string) => void, isDnd: boolean, privateMode: boolean) {
  const [index, select] = useState(0);
  const [hidden, hide] = useState(false);
  const history = useMemo<string[]>(() => [], [scope]);
  const cursor = useRef(-1);
  const draft = useRef('');
  const list = !hidden && !privateMode ? suggestions(input, isDnd) : [];
  const active = index < list.length ? index : 0;
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cursor.current = -1;
    draft.current = '';
    select(0);
  }, [scope]);
  useEffect(() => { selected.current?.scrollIntoView({ block: 'nearest' }); }, [active, input]);

  function remember(text: string) {
    history.unshift(text);
    history.length = Math.min(60, history.length);
    cursor.current = -1;
  }
  function reset() { hide(false); select(0); cursor.current = -1; }
  function complete(i: number) { setInput(list[i][0] + ' '); reset(); }

  function handle(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return false;
    const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (list.length) {
      if (delta) select((active + delta + list.length) % list.length);
      else if (e.key === 'Escape') hide(true);
      else if (e.key === 'Enter' || e.key === 'Tab') complete(active);
      else return false;
    } else {
      const el = e.currentTarget;
      if (!delta || privateMode || !history.length || el.selectionStart !== el.selectionEnd ||
          input.slice(0, el.selectionStart).includes('\n') || (cursor.current < 0 && delta > 0)) return false;
      if (cursor.current < 0) draft.current = input;
      cursor.current = Math.min(history.length - 1, Math.max(-1, cursor.current - delta));
      setInput(history[cursor.current] ?? draft.current);
      hide(true);
      requestAnimationFrame(() => el.setSelectionRange(0, 0));
    }
    e.preventDefault();
    return true;
  }
  const menu = list.length > 0 && <div className="command-menu" role="listbox" aria-label="指令补全">
    {list.map(([cmd, desc], i) => <button key={cmd} type="button" role="option" aria-selected={i === active}
      ref={i === active ? selected : null} onMouseDown={e => e.preventDefault()} onClick={() => complete(i)}>
      <strong>{cmd}</strong>{desc}
    </button>)}
  </div>;
  return { handle, menu, reset, remember };
}
