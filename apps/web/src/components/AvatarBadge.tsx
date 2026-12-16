import { useAppStore } from '../store/useAppStore';
import { Plate } from './Plate';
import { useEffect, useState } from 'react';
import { resolvePortraitArtwork } from '../utils/artworkManifest';

const PALETTE = [
  ['#3b2a1a', '#e6b86e', '#9c6e2f'],
  ['#1b2e36', '#67d5e8', '#2b7085'],
  ['#2a1f38', '#c49bf7', '#6c499c'],
  ['#1d3228', '#6ee0a5', '#2f7a55'],
  ['#382127', '#f094a8', '#8f3f53'],
  ['#2e2b1d', '#dfd275', '#877a2e']
];

function hashName(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function AvatarBadge({
  name,
  avatarDataUrl,
  isEnemy = false,
  size = 'md'
}: {
  name: string;
  avatarDataUrl?: string | null;
  isEnemy?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const clean = name.trim() || '?';
  const initials = clean.slice(0, 1).toUpperCase();
  const [bg, fg, border] = isEnemy
    ? ['#3d1818', '#f87171', '#991b1b']
    : PALETTE[hashName(clean) % PALETTE.length];
  const ship = useAppStore(s => clean === '沈砚' && /俄耳甫斯/.test(s.campaignState?.campaign.name ?? ''));
  const staticPortrait = !isEnemy && !ship ? resolvePortraitArtwork(clean) : null;
  const [portraitStage, setPortraitStage] = useState<'webp' | 'jpg' | 'failed'>('webp');

  useEffect(() => {
    setPortraitStage('webp');
  }, [staticPortrait?.id]);

  const dims =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'sm'
        ? 'w-6 h-6 text-[11px]'
        : size === 'lg'
          ? 'w-12 h-12 text-base'
          : 'w-8 h-8 text-xs';

  if (avatarDataUrl && avatarDataUrl.startsWith('data:image/')) {
    return (
      <img
        src={avatarDataUrl}
        alt={clean}
        title={clean}
        className={`${dims} rounded-full object-cover shrink-0 select-none shadow-xs bg-[var(--bg-elevated)]`}
        style={{ border: `1.5px solid ${border}` }}
      />
    );
  }

  if (staticPortrait && portraitStage !== 'failed') {
    const imgSrc = portraitStage === 'webp' ? staticPortrait.webp : staticPortrait.src;
    return (
      <img
        src={imgSrc}
        alt={staticPortrait.alt}
        title={clean}
        loading="lazy"
        decoding="async"
        onError={() => setPortraitStage((prev) => (prev === 'webp' ? 'jpg' : 'failed'))}
        className={`${dims} rounded-full object-cover object-top shrink-0 select-none shadow-sm ring-1 ring-inset ring-white/15 bg-[var(--bg-elevated)] transition-transform duration-300 hover:scale-105`}
        style={{ border: `1.5px solid ${border}` }}
      />
    );
  }

  const fallback = (
    <span
      aria-hidden="true"
      className={`${dims} rounded-full inline-flex items-center justify-center font-bold shrink-0 select-none shadow-xs ring-1 ring-inset ring-white/15`}
      style={{
        background: `radial-gradient(circle at 32% 28%, ${border}, ${bg} 78%)`,
        color: fg,
        border: `1.5px solid ${border}`
      }}
      title={clean}
    >
      {initials}
    </span>
  );
  return <Plate name={clean} family={isEnemy ? 'bestiary' : undefined} fallback={fallback}
    className={dims + ' rounded-full object-cover ring-1 ring-amber-600/50'}/>;
}
