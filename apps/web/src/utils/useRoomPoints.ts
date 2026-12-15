import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { SceneArtTheme } from './sceneTheme';
import type { SceneHotspot } from './sceneHotspots';

export function useRoomPoints(location: string, theme: SceneArtTheme = 'manor') {
  const { campaignState, seatSession, viewMode } = useAppStore();
  const timeline = campaignState?.timeline;
  const clues = campaignState?.projectedState.discoveredClues;
  const gm = !seatSession && viewMode === 'gm_debug';
  const [data, setData] = useState<{ key: string; id: string; points: SceneHotspot[] }>();
  const key = JSON.stringify([location, theme, gm, clues?.map(c => c.id)]);
  useEffect(() => {
    let current = true;
    void import('./sceneHotspots').then(async lib => {
      const { id, points } = await lib.roomPoints(location, theme);
      if (current) setData({ key, id, points: lib.visiblePoints(points, gm, clues?.map(c => c.id) ?? []) });
    });
    return () => { current = false; };
  }, [key]);
  const actions = useMemo(() => new Set(timeline?.flatMap(turn =>
    turn.events.flatMap(({ payload }) => [payload.text, payload.reason]))), [timeline]);
  const points = data?.key === key ? data.points : [];
  const visited = points.filter(h => actions.has(h.actionDraft)).map(h => h.id);
  return { points, visited, roomId: data?.key === key ? data.id : '' };
}
