import { useState } from 'react';
import { vectorArt } from '../../art/flagships';

export function FlagshipArt({slot, alt, layer}: {slot: string; alt: string; layer?: string}) {
  const [format, setFormat] = useState<'webp' | 'jpg' | 'svg'>('webp');
  const poster = slot.startsWith('poster-');
  const filter = layer === 'DEEP_1968' ? 'grayscale(.6) hue-rotate(152deg) brightness(.85)'
    : layer === 'OVERLAP_DUAL' ? 'sepia(.42) contrast(1.15)' : undefined;
  return <img data-art-slot={slot} data-format={format} alt={alt}
    className={poster ? 'aspect-video w-full rounded-xl object-cover' : 'size-12 shrink-0 rounded-full border border-current object-cover'}
    style={{filter}}
    src={format === 'svg' ? vectorArt(slot) : '/assets/artwork/flagships/' + slot + '.' + format}
    onError={() => setFormat(format === 'webp' ? 'jpg' : 'svg')} />;
}
