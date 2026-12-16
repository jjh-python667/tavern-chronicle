import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiJson } from '../api/client';
import { useDialogFocus } from '../utils/useDialogFocus';
import { useAppStore } from '../store/useAppStore';
import { findPlate, type Plate, type Family } from './catalog';
import { matchSample } from './samples';

const renderers = {
  portraits: () => import('./portraits'), npcs: () => import('./portraits'),
  bestiary: () => import('./bestiary'), gear: () => import('./gear'),
  handouts: () => import('./handouts'), community: () => import('./community')
};
const cache = new Map<string, string>();
let slots: Promise<string[]> | undefined;

export function usePlate(plate?: Plate, standee = false) {
  const key = plate && (standee ? plate.id + '_figure' : plate.id);
  const [image, setImage] = useState<{ key: string; url: string }>();
  useEffect(() => {
    if (!plate || !key) return;
    let live = true;
    async function resolve(p: Plate) {
      const paths = await (slots ??= apiJson<string[]>('/api/artwork-slots').catch(() => []));
      for (const url of [p.webp, p.src]) {
        if (!paths.includes(url.split('/').slice(-2).join('/'))) continue;
        const test = new Image();
        test.src = url;
        try { await test.decode(); return url; } catch { /* retry the next medium */ }
      }
      const library = await renderers[p.family]();
      const svg = library.default(p.index + (p.family === 'npcs' ? 22 : 0), standee);
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    if (!cache.has(key)) void resolve(plate).then(url => {
      cache.set(key,url);
      if (live) setImage({ key, url });
    });
    else setImage({ key, url: cache.get(key)! });
    return () => { live = false; };
  }, [plate, key, standee]);
  return key && (cache.get(key) ?? (image?.key === key ? image.url : undefined));
}

export function MonsterSeal({name,r}:{ name:string; r:number }) {
  const url = usePlate(findPlate(name,'bestiary'));
  return url ? <image href={url} x={-r} y={-r} width={r*2} height={r*2} style={{clipPath:'circle(49%)'}}/> : null;
}

export default function PlateView({name, family, className, inspect, clueId, fallback, standee}:{
  standee?: boolean; name?: string; family?: Family; className?: string; inspect?: boolean; clueId?: string; fallback?: React.ReactNode
}) {
  const campaign = useAppStore(s => s.campaignState?.campaign.name);
  const clue = useAppStore(s => clueId ? s.campaignState?.projectedState.discoveredClues.find(c => c.id === clueId) : undefined);
  const plate = clueId ? (clue && findPlate(matchSample(clue), 'handouts')) : findPlate(name ?? '', family, campaign);
  const url = usePlate(plate, standee);
  const [open, setOpen] = useState(false);
  const ref = useDialogFocus(open);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); }
    };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [open]);
  if (!plate || !url) return fallback ?? null;
  const image = <picture><img data-plate={plate.id} src={url} alt={plate.title} className={className}/></picture>;
  if (!inspect && !clue) return image;
  const terminal = plate.id === 'crt';
  return <>
    <button type="button" aria-label={clue ? '🔍 端详物证' : '赏析 '+plate.title} onClick={() => setOpen(true)}
      className="shrink-0 cursor-zoom-in text-[var(--accent)] text-xs">{clue ? '🔍 端详物证' : image}</button>
    {open && createPortal(<div className="fixed inset-0 z-[150] bg-[#100b08]/90 grid place-items-center p-4" onClick={() => setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label={clue ? '桌面物证' : plate.title} ref={ref}
        onClick={e => e.stopPropagation()} className={'max-h-[90dvh] w-full max-w-lg overflow-auto rounded-xl shadow-2xl border-4 border-[#ad804a] '+(terminal?'bg-[#122622] text-[#a4f5ba] font-mono':'bg-[#f1dfb9] text-[#342316] font-serif')}>
        <button autoFocus type="button" className="float-right cursor-pointer p-3" onClick={() => setOpen(false)}>关闭 ×</button>
        <div className="p-4 text-sm">{plate.title}</div>
        <img src={url} alt={plate.title} className={clue ? 'w-36 mx-auto rounded-lg shadow-lg -rotate-3' : 'w-full max-h-[55dvh] object-contain'}/>
        <article className="p-6 text-base leading-8 whitespace-pre-wrap break-words">
          <h2 className="text-xl font-bold mb-3">{clue?.title ?? plate.title}</h2>
          {clue ? clue.summary : plate.subtitle}
        </article>
      </div>
    </div>,document.body)}
  </>;
}
