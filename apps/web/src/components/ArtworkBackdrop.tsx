import { Suspense, lazy, useState } from 'react';
import type { StaticArtworkAsset } from '../utils/artworkManifest';
import type { SceneArtTheme } from '../utils/sceneTheme';

const LazySceneIllustration = lazy(() =>
  import('./SceneIllustration').then((m) => ({ default: m.SceneIllustration }))
);

type BackdropAsset = Pick<StaticArtworkAsset, 'src' | 'alt' | 'width' | 'height' | 'webp' | 'objectPosition'>;

interface ArtworkBackdropProps {
  asset: BackdropAsset | null;
  fallbackTheme: SceneArtTheme;
  alt?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Progressive static artwork backdrop with:
 * 1. Immediate warm atmospheric gradient shimmer placeholder underneath (zero blank flash).
 * 2. Native WebP-first <picture> support with JPEG/PNG fallback.
 * 3. Lazy-loaded procedural <SceneIllustration /> SVG fallback only when an asset is absent or fails.
 */
export function ArtworkBackdrop({
  asset,
  fallbackTheme,
  alt,
  className = '',
  priority = false
}: ArtworkBackdropProps) {
  if (!asset) {
    return (
      <Suspense fallback={<div className="w-full h-full bg-gradient-to-br from-[#141926] to-[#1e1a1b]" />}>
        <LazySceneIllustration theme={fallbackTheme} className={className} />
      </Suspense>
    );
  }
  return <RasterBackdrop key={asset.src} {...{ asset, fallbackTheme, alt, className, priority }} />;
}

function RasterBackdrop({ asset, fallbackTheme, alt, className, priority }: ArtworkBackdropProps & { asset: BackdropAsset }) {
  const [loaded, setLoaded] = useState(false);
  const [retryJpeg, setRetryJpeg] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <Suspense fallback={<div className="w-full h-full bg-gradient-to-br from-[#141926] to-[#1e1a1b]" />}>
        <LazySceneIllustration theme={fallbackTheme} className={className} />
      </Suspense>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[var(--bg-elevated)]">
      {!loaded && (
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--bg-panel)] via-[var(--bg-elevated)] to-[var(--accent-soft)] animate-pulse" />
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
