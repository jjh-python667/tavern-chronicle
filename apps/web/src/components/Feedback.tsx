import { useEffect, useState } from 'react';

type Notice = { message: string; tone: 'success' | 'info' | 'warning' };
export function toast(message: string, tone: Notice['tone'] = 'success') {
  window.dispatchEvent(new CustomEvent<Notice>('chronicle:toast', { detail: { message, tone } }));
}

export function Feedback() {
  const [notice, set] = useState<Notice | null>(null);
  useEffect(() => {
    let timer: number;
    const receive = (e: Event) => {
      set((e as CustomEvent<Notice>).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => set(null), 2200);
    };
    window.addEventListener('chronicle:toast', receive);
    return () => { clearTimeout(timer); window.removeEventListener('chronicle:toast', receive); };
  }, []);
  return <div role="status" className="notice-layer">{notice &&
    <span key={notice.message} style={{ color: 'var(--' + notice.tone + ')' }}>{notice.message}</span>}
  </div>;
}

export function DeskSkeleton() {
  return <div className="desk-loading" role="status" aria-label="正在连接本地引擎与战役时间线">
    {[0, 1, 2].map(i => <div key={i}>{[1, 2, 3, 4].map(k => <div key={k} />)}</div>)}
  </div>;
}
