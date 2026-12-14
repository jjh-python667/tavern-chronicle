import { useState } from 'react';
import type { StaticArtworkAsset } from '../utils/artworkManifest';
import { SceneIllustration, type SceneArtTheme } from './SceneIllustration';

interface ArtworkBackdropProps {
  asset: StaticArtworkAsset | null;
  fallbackTheme: SceneArtTheme;
  alt?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Progressive static artwork backdrop with:
 * 1. Immediate procedural SVG / warm gradient placeholder underneath (zero blank flash).
 * 2. Native WebP-first <picture key={retryJpeg ? 'fallback' : 'primary'}> support with JPEG/PNG fallback.
 * 3. Smooth fade-in on load and seamless automatic fallback to <SceneIllustration /> on error or missing Batch 2 slot.
 */
export function ArtworkBackdrop({
  asset,
  fallbackTheme,
  alt,
  className = '',
  priority = false
}: ArtworkBackdropProps) {
  if (!asset) return <SceneIllustration theme={fallbackTheme} className={className} />;
  return <RasterBackdrop key={asset.src} {...{ asset, fallbackTheme, alt, className, priority }} />;
}

function RasterBackdrop({ asset, fallbackTheme, alt, className, priority }: ArtworkBackdropProps & { asset: StaticArtworkAsset }) {
  const [loaded, setLoaded] = useState(false);
  const [retryJpeg, setRetryJpeg] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return <SceneIllustration theme={fallbackTheme} className={className} />;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[var(--bg-elevated)]">
      {/* Procedural SVG placeholder remains visible while static raster asset loads, then stays as safety net */}
      {!loaded && (
        <div className="absolute inset-0">
          <SceneIllustration theme={fallbackTheme} className="w-full h-full opacity-85" />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/6 to-transparent animate-pulse" />
        </div>
      )}

      <picture>
        {asset.webp && !retryJpeg && <source srcSet={asset.webp} type="image/webp" />}
        <img
          src={asset.src}
          alt={alt || asset.alt}
          width={asset.width}
          height={asset.height}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={(event) => {
            if (!retryJpeg && asset.webp && event.currentTarget.currentSrc.endsWith('.webp')) setRetryJpeg(true);
            else setFailed(true);
          }}
          style={{ objectPosition: asset.objectPosition ?? 'center' }}
          className={`w-full h-full object-cover block transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      </picture>
    </div>
  );
}
