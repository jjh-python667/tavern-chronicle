import { useState } from 'react';
import type { BanquetGameState, Platform4GameState } from '@tavern/core/browser';

export function PosterButton({ state }: { state: BanquetGameState | Platform4GameState }) {
  const [error, setError] = useState(false);
  async function download() {
    try {
      const { renderPoster } = await import('./poster');
      const url = URL.createObjectURL(await renderPoster(state));
      const link = document.createElement('a');
      link.href = url;
      link.download = state.moduleId + '-chronicle.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <>
    <button className="rounded-lg border border-current px-3 py-2 text-sm font-bold" onClick={download}>
      保存结团高光海报 (PNG)
    </button>
    {error && <span role="alert">海报生成失败，请重试</span>}
  </>;
}
