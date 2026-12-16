import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Columns2,
  Dices,
  Film,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Sparkles,
  Tv,
  Wifi,
  WifiOff
} from 'lucide-react';
import { getApiBaseUrl } from '../api/client';
import type { CampaignStateResponse, GameEvent, TimelineEntry } from '../types/api';
import { resolvePosterArtwork } from '../utils/artworkManifest';
import { detectSceneArtTheme } from '../utils/sceneTheme';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { AvatarBadge } from './AvatarBadge';
import { ClockDial } from './ClockDial';
import { MapCanvas, type ExternalMapPing } from './MapCanvas';

const EpicBackdropLayer = lazy(() => import('./EpicBackdropLayer'));

type DisplayLayout = 'theater' | 'map' | 'split';

function pickLatestNarration(timeline: TimelineEntry[], fallbackSummary?: string): string {
  for (let i = timeline.length - 1; i >= 0; i--) {
    const entry = timeline[i];
    if (entry.activeNarration?.content?.trim()) {
      return entry.activeNarration.content.trim();
    }
    for (let j = entry.events.length - 1; j >= 0; j--) {
      const ev = entry.events[j];
      if (
        (ev.eventType === 'GM_NARRATION_PUBLISHED' || ev.eventType === 'NARRATION_COMMITTED') &&
        typeof ev.payload.text === 'string' &&
        ev.payload.text.trim()
      ) {
        return ev.payload.text.trim();
      }
    }
  }
  return fallbackSummary?.trim() ?? '';
}

function pickLatestRoll(timeline: TimelineEntry[]): { title: string; summary: string; tier?: string } | null {
  for (let i = timeline.length - 1; i >= 0; i--) {
    const events: GameEvent[] = timeline[i].events;
    for (let j = events.length - 1; j >= 0; j--) {
      const ev = events[j];
      if (ev.eventType === 'SKILL_CHECK_RESOLVED' || ev.eventType === 'SAN_CHECK_RESOLVED' || ev.eventType === 'DICE_ROLLED') {
        const p = ev.payload;
        const actor = typeof p.actorName === 'string' ? p.actorName : typeof p.playerName === 'string' ? p.playerName : '';
        const skill = typeof p.skill === 'string' ? p.skill : typeof p.reason === 'string' ? p.reason : '检定';
        const rolled = p.roll ?? p.total ?? '';
        const outcome = typeof p.outcomeLabel === 'string' ? p.outcomeLabel : typeof p.outcome === 'string' ? p.outcome : '';
        return {
          title: [actor, skill].filter(Boolean).join(' · ') || '命运骰点',
          summary: [rolled !== '' ? `出目 ${rolled}` : '', outcome].filter(Boolean).join(' · ') || '结果已落定',
          tier: outcome
        };
      }
    }
  }
  return null;
}

export function PublicDisplayView() {
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const initialRoom = (params.get('room') ?? '').trim().toUpperCase();
  const initialCampaignId = (params.get('campaignId') ?? '').trim();

  const [roomInput, setRoomInput] = useState(initialRoom);
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [campaignId, setCampaignId] = useState(initialCampaignId);
  const [state, setState] = useState<CampaignStateResponse | null>(null);
  const [layout, setLayout] = useState<DisplayLayout>(() => {
    const raw = params.get('layout');
    return raw === 'map' || raw === 'split' ? raw : 'theater';
  });
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [ping, setPing] = useState<ExternalMapPing | null>(null);
  const [streamText, setStreamText] = useState('');
  const wsRef = useRef<WebSocket | null>(null);

  const loadDisplayState = useCallback(async (targetCampId: string, code?: string) => {
    const base = await getApiBaseUrl();
    const qs = new URLSearchParams({ audience: 'public_narrator' });
    if (code) qs.set('displayCode', code);
    const res = await fetch(`${base}/api/campaigns/${encodeURIComponent(targetCampId)}/state?${qs.toString()}`);
    if (!res.ok) {
      let msg = `无法加载公共屏视图 (HTTP ${res.status})`;
      try {
        const j = (await res.json()) as { error?: string };
        if (j.error) msg = j.error;
      } catch {
        // ignore parse failure
      }
      throw new Error(msg);
    }
    const next = (await res.json()) as CampaignStateResponse;
    setState(next);
    setStreamText('');
    setError(null);
    return next;
  }, []);

  const connectTarget = useCallback(
    async (opts: { code?: string; cid?: string }) => {
      try {
        const base = await getApiBaseUrl();
        let targetCid = opts.cid ?? '';
        const cleanCode = (opts.code ?? '').trim().toUpperCase();
        if (cleanCode) {
          const lookup = await fetch(`${base}/api/rooms/display?code=${encodeURIComponent(cleanCode)}`);
          if (!lookup.ok) {
            throw new Error('找不到对应的房间邀请码，可能已被房主刷新或战役已关闭');
          }
          const info = (await lookup.json()) as { campaignId: string };
          targetCid = info.campaignId;
          setRoomCode(cleanCode);
        }
        if (!targetCid) {
          setError('请输入房主提供的 6 位房间邀请码，或由房主从房间弹窗开启公共屏');
          return;
        }
        setCampaignId(targetCid);
        await loadDisplayState(targetCid, cleanCode || undefined);
      } catch (e) {
        setError(e instanceof Error ? e.message : '公共屏连接失败');
      }
    },
    [loadDisplayState]
  );

  useEffect(() => {
    void connectTarget({ code: initialRoom || undefined, cid: initialCampaignId || undefined });
  }, [connectTarget, initialCampaignId, initialRoom]);

  // Live auto-reconnecting Public Display WebSocket
  useEffect(() => {
    if (!campaignId) return;
    let cancelled = false;
    let retryTimer: number | null = null;
    let attempt = 0;

    const openWs = async () => {
      if (cancelled) return;
      try {
        const base = await getApiBaseUrl();
        const resolvedBase = base || window.location.origin;
        const wsBase = resolvedBase.replace(/^http/i, 'ws');
        const qs = new URLSearchParams({ audience: 'public_narrator' });
        if (roomCode) qs.set('displayCode', roomCode);
        const ws = new WebSocket(`${wsBase}/api/campaigns/${encodeURIComponent(campaignId)}/ws?${qs.toString()}`);
        wsRef.current = ws;

        ws.addEventListener('open', () => {
          attempt = 0;
          if (!cancelled) setConnected(true);
        });

        ws.addEventListener('message', (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
            if (msg.type === 'ping') {
              ws.send(JSON.stringify({ type: 'pong', ts: msg.ts }));
              return;
            }
            if (msg.type === 'map_ping' && typeof msg.x === 'number' && typeof msg.y === 'number') {
              setPing({
                branchId: String(msg.branchId ?? ''),
                playerName: String(msg.playerName ?? '标点'),
                x: msg.x,
                y: msg.y,
                color: String(msg.color ?? '#fbbf24'),
                time: Date.now()
              });
              return;
            }
            if (msg.type === 'narration_delta' && typeof msg.delta === 'string') {
              setStreamText((prev) => prev + msg.delta);
              return;
            }
            if (msg.type === 'turn_adjudicated' && msg.state) {
              setState((prev) => {
                if (!prev || String(msg.branchId ?? '') !== prev.activeBranch.id) return prev;
                const incomingEvents = Array.isArray(msg.events) ? (msg.events as GameEvent[]) : [];
                const nextTimeline =
                  incomingEvents.length > 0 && msg.revision
                    ? [
                        ...prev.timeline,
                        {
                          revision: msg.revision as TimelineEntry['revision'],
                          events: incomingEvents,
                          activeNarration: null,
                          narrations: []
                        }
                      ]
                    : prev.timeline;
                return {
                  ...prev,
                  projectedState: msg.state as CampaignStateResponse['projectedState'],
                  timeline: nextTimeline
                };
              });
              if (!msg.mapOnly) {
                setStreamText('');
                void loadDisplayState(campaignId, roomCode || undefined).catch(() => {});
              }
              return;
            }
            if (msg.type === 'state_sync' || msg.type === 'head_updated') {
              void loadDisplayState(campaignId, roomCode || undefined).catch(() => {});
            }
          } catch {
            // ignore non-json frames
          }
        });

        ws.addEventListener('close', () => {
          if (wsRef.current === ws) wsRef.current = null;
          if (cancelled) return;
          setConnected(false);
          attempt += 1;
          const delay = Math.min(8000, 900 * Math.pow(1.5, Math.min(attempt, 5)));
          retryTimer = window.setTimeout(() => void openWs(), delay);
        });
      } catch {
        if (!cancelled) {
          setConnected(false);
          attempt += 1;
          retryTimer = window.setTimeout(() => void openWs(), 2500);
        }
      }
    };

    void openWs();
    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      try {
        wsRef.current?.close();
      } catch {
        // ignore close error
      }
      wsRef.current = null;
    };
  }, [campaignId, roomCode, loadDisplayState]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleBrowserFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  if (!state) {
    return (
      <main className="min-h-[100dvh] bg-[#080a10] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-amber-300/25 bg-[#10141f] p-6 space-y-4 shadow-2xl">
          <div className="flex items-center gap-2.5 text-amber-300">
            <Tv className="w-6 h-6 shrink-0" />
            <div>
              <h1 className="font-chronicle text-xl font-bold">剧场公共屏 · 无剧透观战端</h1>
              <p className="text-xs text-slate-400">适合宿舍大屏 / 客厅电视 / 副屏，仅显示公开剧情与战术地图</p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void connectTarget({ code: roomInput });
            }}
          >
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder="输入 6 位房间邀请码（如 A7K9P2）"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm font-mono uppercase tracking-wider text-white outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              disabled={!roomInput.trim()}
              className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-40"
            >
              连接大屏
            </button>
          </form>
        </div>
      </main>
    );
  }

  const { campaign, projectedState, activeBranch, timeline } = state;
  const artTheme = detectSceneArtTheme(campaign.name, projectedState.scene.location, campaign.rulesetPackId);
  const sceneAsset = resolvePosterArtwork(artTheme);
  const heroes = Object.values(projectedState.investigators).filter((i) => !i.isEnemy);
  const publicClocks = (projectedState.clocks ?? []).filter((c) => c.visibility === 'public');
  const latestNarration = streamText.trim() || pickLatestNarration(timeline, projectedState.rollingSummary);
  const latestRoll = pickLatestRoll(timeline);
  const openDestiny = projectedState.openDestiny;
  const board = projectedState.tacticalMap ?? null;
  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';

  return (
    <main
      aria-label="剧场公共屏"
      className="relative h-[100dvh] w-full overflow-hidden bg-[#07090f] text-slate-100 flex flex-col select-none"
    >
      <Suspense fallback={null}>
        <EpicBackdropLayer
          artTheme={artTheme}
          backdropDataUrl={projectedState.scene.backdropDataUrl}
          themeMode="dark"
          isDarkScene={Boolean(projectedState.sceneDarkness && !projectedState.illuminated)}
          inCombat={Object.values(projectedState.investigators).some((i) => i.isEnemy && i.hp > 0)}
          omenTension={projectedState.omenTension ?? 0}
          enabled={true}
        />
      </Suspense>

      {/* Top Atmospheric Theater Header */}
      <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-black/45 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0">
            <Tv className="w-3.5 h-3.5" />
            <span>公共屏</span>
          </div>
          <div className="min-w-0">
            <h1 className="font-chronicle text-base sm:text-xl font-bold text-white truncate">
              {campaign.name}
            </h1>
            <div className="text-xs text-slate-300/85 flex flex-wrap items-center gap-2 truncate">
              <span className="inline-flex items-center gap-1 text-amber-200">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {projectedState.scene.location}
              </span>
              <span>· {projectedState.scene.time}</span>
              <span>· {projectedState.scene.tension}</span>
              <span>· 第 {projectedState.round} 轮</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {publicClocks.map((clk) => (
            <div
              key={clk.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 pl-1.5 pr-2.5 py-1 text-xs"
            >
              <ClockDial current={clk.current} max={clk.max} size={20} title={clk.title} />
              <span className="text-slate-200">{clk.title}</span>
              <span className="font-mono text-amber-300 font-semibold">
                {clk.current}/{clk.max}
              </span>
            </div>
          ))}
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border ${
              connected
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3 animate-pulse" />}
            {connected ? '实时同步中' : '重连中…'}
          </span>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden p-3 sm:p-5 flex flex-col gap-3">
        {layout === 'map' && board ? (
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-white/15 overflow-hidden bg-[#0c1018] shadow-2xl">
            <MapCanvas
              key={`disp_${board.assetId ?? board.presetId ?? 'grid'}`}
              campaignId={campaign.id}
              branchId={activeBranch.id}
              board={board}
              actors={projectedState.investigators}
              gm={false}
              tool="move"
              select={() => {}}
              snap={true}
              polygon={false}
              addFog={() => {}}
              readOnly={true}
              displayCode={roomCode || undefined}
              externalPing={ping}
            />
            {latestNarration && (
              <div className="shrink-0 border-t border-white/10 bg-black/75 backdrop-blur-md px-5 py-3 text-sm sm:text-base text-slate-100 leading-relaxed line-clamp-3">
                <BookOpen className="w-4 h-4 text-amber-300 inline mr-2 -mt-0.5" />
                {latestNarration}
              </div>
            )}
          </div>
        ) : layout === 'split' ? (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
            <div className="min-h-[260px] rounded-2xl border border-amber-300/20 overflow-hidden bg-[#140d08] shadow-2xl relative flex flex-col">
              {board ? (
                <MapCanvas
                  key={`split_${board.assetId ?? board.presetId ?? 'grid'}`}
                  campaignId={campaign.id}
                  branchId={activeBranch.id}
                  board={board}
                  actors={projectedState.investigators}
                  gm={false}
                  tool="move"
                  select={() => {}}
                  snap={true}
                  polygon={false}
                  addFog={() => {}}
                  readOnly={true}
                  displayCode={roomCode || undefined}
                  externalPing={ping}
                />
              ) : (
                <div className="relative flex-1 min-h-0">
                  <ArtworkBackdrop
                    asset={
                      projectedState.scene.backdropDataUrl
                        ? { src: projectedState.scene.backdropDataUrl, width: 1280, height: 720, alt: projectedState.scene.location }
                        : sceneAsset
                    }
                    fallbackTheme={artTheme}
                    alt={projectedState.scene.location}
                    priority
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-6 flex items-end">
                    <div className="text-slate-200 text-sm">主持人尚未开启战术棋盘 · 当前展示场景原画</div>
                  </div>
                </div>
              )}
            </div>

            <div className="min-h-0 flex flex-col gap-3 overflow-y-auto pr-1">
              {latestRoll && (
                <div className="rounded-2xl border border-amber-300/35 bg-black/55 backdrop-blur-md p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Dices className="w-5 h-5 text-amber-300 shrink-0" />
                    <div>
                      <div className="text-xs text-amber-200/80">{latestRoll.title}</div>
                      <div className="text-base font-bold text-white">{latestRoll.summary}</div>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex-1 rounded-2xl border border-white/15 bg-black/55 backdrop-blur-md p-5 overflow-y-auto">
                <div className="text-xs uppercase tracking-[0.2em] text-amber-300/85 mb-2.5 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  最新战况旁白
                </div>
                <p className="font-chronicle text-base sm:text-lg leading-loose text-slate-100 whitespace-pre-wrap">
                  {latestNarration || '各位玩家正在准备就绪，等待主持人推进下一幕……'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Theater Mode (Widescreen Storytelling Showcase) */
          <div className="flex-1 min-h-0 max-w-5xl w-full mx-auto flex flex-col justify-center gap-4 overflow-y-auto py-2">
            {openDestiny && (
              <div className="rounded-2xl border border-violet-400/50 bg-violet-950/60 backdrop-blur-md p-4 flex items-start gap-3 shadow-xl">
                <Sparkles className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-violet-200 uppercase tracking-widest">
                    命运事件 · {openDestiny.title}
                  </div>
                  <p className="text-sm text-slate-100 mt-1 leading-relaxed">{openDestiny.description}</p>
                </div>
              </div>
            )}

            {latestRoll && (
              <div className="self-center rounded-full border border-amber-300/45 bg-black/60 backdrop-blur-md px-5 py-2 inline-flex items-center gap-2.5 shadow-lg">
                <Dices className="w-4 h-4 text-amber-300" />
                <span className="text-xs text-amber-200 font-medium">{latestRoll.title}</span>
                <span className="text-sm font-bold text-white">{latestRoll.summary}</span>
              </div>
            )}

            <div className="rounded-3xl border border-amber-300/30 bg-[#160e08]/72 backdrop-blur-lg p-6 sm:p-8 shadow-2xl">
              <div className="text-[11px] uppercase tracking-[0.24em] text-amber-300/85 mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                当前剧场实况
              </div>
              <div className="font-chronicle text-lg sm:text-2xl leading-relaxed sm:leading-loose text-slate-50 whitespace-pre-wrap">
                {latestNarration || '帷幕已启，调查员与冒险者齐聚一堂。等待主持人推开故事之门……'}
              </div>
            </div>
          </div>
        )}

        {/* Party Roster Status Strip */}
        {heroes.length > 0 && (
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pb-10 sm:pb-1">
            {heroes.slice(0, 6).map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-white/15 bg-black/55 backdrop-blur-md px-3 py-2 flex items-center gap-2.5 min-w-0"
              >
                <AvatarBadge name={h.name} avatarDataUrl={h.avatarDataUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs text-white truncate">{h.name}</span>
                    {h.conditions.length > 0 && (
                      <span className="px-1.5 rounded bg-rose-500/25 text-rose-200 text-[10px] truncate max-w-[64px]">
                        {h.conditions[0]}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5 flex flex-wrap gap-x-2">
                    <span className={h.hp <= Math.ceil(h.maxHp * 0.35) ? 'text-rose-300 font-bold' : 'text-emerald-300'}>
                      HP {h.hp}/{h.maxHp}
                    </span>
                    {isDnd ? (
                      <span>AC {h.ac ?? 12}</span>
                    ) : (
                      <span className="text-sky-300">SAN {h.san}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom-Right Floating Controls Dock */}
      <div className="fixed bottom-3 right-3 z-30 flex items-center gap-1 rounded-full border border-white/20 bg-black/75 backdrop-blur-md p-1 text-xs shadow-2xl">
        <button
          type="button"
          onClick={() => setLayout('theater')}
          aria-pressed={layout === 'theater'}
          className={`px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            layout === 'theater' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">剧场模式</span>
        </button>
        <button
          type="button"
          disabled={!board}
          onClick={() => setLayout('map')}
          aria-pressed={layout === 'map'}
          title={board ? '切换全屏实时战术地图' : '主持人开启战术地图后可用'}
          className={`px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 ${
            layout === 'map' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">战术大屏</span>
        </button>
        <button
          type="button"
          onClick={() => setLayout('split')}
          aria-pressed={layout === 'split'}
          className={`px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            layout === 'split' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">双栏分屏</span>
        </button>
        <button
          type="button"
          onClick={toggleBrowserFullscreen}
          className="p-1.5 rounded-full text-slate-200 hover:bg-white/10 cursor-pointer"
          title={isFullscreen ? '退出浏览器全屏' : '全屏投影'}
          aria-label="全屏投影"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </main>
  );
}
