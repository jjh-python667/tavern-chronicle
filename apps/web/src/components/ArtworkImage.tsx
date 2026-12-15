import { useState, type ImgHTMLAttributes } from 'react';

// <picture> alone cannot retry a supported WebP that failed to decode.
export function ArtworkImage({ webp, ...props }: ImgHTMLAttributes<HTMLImageElement> & { webp: string }) {
  const [failed, setFailed] = useState('');
  return (
    <picture>
      {failed !== webp && <source srcSet={webp} type="image/webp" />}
      <img {...props} onError={() => setFailed(webp)} />
    </picture>
  );
}
