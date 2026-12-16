import { Feedback, DeskSkeleton } from './components/Feedback';
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { GuideTab } from './components/OnboardingGuideModal';
import type { RightInspectorTab } from './components/RightInspector';
import { TimelinePane } from './components/TimelinePane';
import { TopBar } from './components/TopBar';
import type { OpeningIntroStyle } from './components/OpeningIntroOverlay';
import { useAppStore } from './store/useAppStore';
import { hasSeenOnboarding } from './utils/onboardingState';
import { safeLocalGet, safeSessionGet } from './utils/safeStorage';

const LeftSidebar = lazy(() => import('./components/LeftSidebar').then((m) => ({ default: m.LeftSidebar })));
const RightInspector = lazy(() => import('./components/RightInspector').then(m => ({ default: m.RightInspector })));
const ArtGalleryModal = lazy(() => import('./components/ArtGalleryModal').then((m) => ({ default: m.ArtGalleryModal })));
const CharacterSheetModal = lazy(() => import('./components/CharacterSheetModal').then((m) => ({ default: m.CharacterSheetModal })));
const CinematicCutsceneOverlay = lazy(() => import('./components/CinematicCutsceneOverlay').then((m) => ({ default: m.CinematicCutsceneOverlay })));
const JoinRoomModal = lazy(() => import('./components/JoinRoomModal').then((m) => ({ default: m.JoinRoomModal })));
const NewCampaignModal = lazy(() => import('./components/NewCampaignModal').then((m) => ({ default: m.NewCampaignModal })));
const SettingsModal = lazy(() => import('./components/Modals').then((m) => ({ default: m.SettingsModal })));
const ModuleLibraryModal = lazy(() => import('./components/ModuleLibraryModal').then((m) => ({ default: m.ModuleLibraryModal })));
const OnboardingGuideModal = lazy(() => import('./components/OnboardingGuideModal').then((m) => ({ default: m.OnboardingGuideModal })));
const OpeningIntroOverlay = lazy(() => import('./components/OpeningIntroOverlay').then((m) => ({ default: m.OpeningIntroOverlay })));
const RoomModal = lazy(() => import('./components/RoomModal').then((m) => ({ default: m.RoomModal })));
const RosterModal = lazy(() => import('./components/RosterModal').then((m) => ({ default: m.RosterModal })));
const RulesCompendiumModal = lazy(() => import('./components/RulesCompendiumModal').then((m) => ({ default: m.RulesCompendiumModal })));
const TabletopMiniGameModal = lazy(() => import('./components/TabletopMiniGameModal').then((m) => ({ default: m.TabletopMiniGameModal })));
const SessionRecapModal = lazy(() => import('./components/SessionRecapModal').then((m) => ({ default: m.SessionRecapModal })));
const TableVfxLayer = lazy(() => import('./components/TableVfxLayer').then((m) => ({ default: m.TableVfxLayer })));
const WelcomeHallModal = lazy(() => import('./components/WelcomeHallModal').then((m) => ({ default: m.WelcomeHallModal })));
const PublicDisplayView = lazy(() => import('./components/PublicDisplayView').then((m) => ({ default: m.PublicDisplayView })));
const FlagshipTheaterHubModal = lazy(() =>
  import('./components/flagships/FlagshipTheaterHubModal').then((m) => ({ default: m.FlagshipTheaterHubModal }))
);
const ThirteenthLotTheater = lazy(() =>
  import('./components/flagships/ThirteenthLotTheater').then((m) => ({ default: m.ThirteenthLotTheater }))
);
const PlatformFourTheater = lazy(() =>
  import('./components/flagships/PlatformFourTheater').then((m) => ({ default: m.PlatformFourTheater }))
);

function isPublicDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('display') === '1';
  } catch {
    return false;
  }
}

function resolveInitialOpeningIntro(): { open: boolean; style: OpeningIntroStyle | null } {
  if (typeof window === 'undefined') return { open: false, style: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get('intro');
    if (forced === '1' || forced === 'true') return { open: true, style: null };
    if (forced === 'astrolabe' || forced === 'eldritch' || forced === 'ember') {
      return { open: true, style: forced };
    }
    if (params.get('join')) return { open: false, style: null };
    if (navigator.webdriver) return { open: false, style: null };
    if (safeSessionGet('tavern_intro_played') === '1') return { open: false, style: null };
    if (safeLocalGet('tavern_intro_disabled') === '1') return { open: false, style: null };
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return { open: false, style: null };
    }
    return { open: true, style: null };
  } catch {
    return { open: false, style: null };
  }
}

export function App() {
  const displayMode = isPublicDisplayMode();
  const {
    bootstrap,
    loading,
    pendingJoinCode,
    seatSession,
    clearPendingJoinCode,
    campaignState,
    activeCutscene,
    dismissCutscene,
    setComposerDraft,
    sendTurn
  } = useAppStore();
  const [modal, setModal] = useState<'welcome' | 'settings' | 'new_campaign' | 'modules' | 'flagships' | 'room' | 'join' | 'guide' | 'recap' | 'roster' | 'gallery' | 'compendium' | 'minigames' | null>(null);
  const [activeFlagship, setActiveFlagship] = useState<{
    id: 'module_thirteenth_lot' | 'module_platform_four';
    resumeSessionId?: string;
    difficulty: 'guided' | 'standard' | 'hardcore';
  } | null>(null);
  const [guideTab, setGuideTab] = useState<GuideTab>('quickstart');
  const [leftPinned, setLeftPinned] = useState(true);
  const [rightPinned, setRightPinned] = useState(true);
  const [drawer, setDrawer] = useState<'none' | 'left' | 'right'>('none');
  const [rightTab, setRightTab] = useState<RightInspectorTab>('sheet');
  const [editingSheetInvId, setEditingSheetInvId] = useState<string | null>(null);
  const [introState, setIntroState] = useState(() => resolveInitialOpeningIntro());
  const handleFinishIntro = useCallback(() => {
    setIntroState((s) => (s.open ? { ...s, open: false } : s));
  }, []);
  const [winWidth, setWinWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const checkedFirstVisitRef = useRef(false);
  const preZenRailsRef = useRef<{ left: boolean; right: boolean }>({ left: true, right: true });

  useEffect(() => {
    if (!displayMode) {
      void bootstrap();
    }
  }, [bootstrap, displayMode]);

  useEffect(() => {
    const updateViewportHeight = () => {
      const vv = window.visualViewport;
      const h = vv ? Math.round(vv.height) : window.innerHeight;
      if (h > 200) {
        document.documentElement.style.setProperty('--app-vvh', `${h}px`);
      }
    };
    const onResize = () => {
      const width = window.innerWidth;
      setWinWidth(width);
      setDrawer((d) => (width >= 1280 || (d === 'right' && width >= 1024) ? 'none' : d));
      updateViewportHeight();
    };
    updateViewportHeight();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', updateViewportHeight);
    window.visualViewport?.addEventListener('scroll', updateViewportHeight);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', updateViewportHeight);
      window.visualViewport?.removeEventListener('scroll', updateViewportHeight);
      document.documentElement.style.removeProperty('--app-vvh');
    };
  }, []);

  useEffect(() => {
    if (!loading && !checkedFirstVisitRef.current) {
      checkedFirstVisitRef.current = true;
      if (!pendingJoinCode && !seatSession && !hasSeenOnboarding()) {
        setModal('welcome');
      }
    }
  }, [loading, pendingJoinCode, seatSession]);

  const canPinLeft = winWidth >= 1280;
  const canPinRight = winWidth >= 1024;
  const desktopLeftOpen = canPinLeft && leftPinned;
  const desktopRightOpen = canPinRight && rightPinned;
  const zenMode = canPinRight && !desktopLeftOpen && !desktopRightOpen;

  const handleToggleZenMode = () => {
    if (!canPinRight) return;
    if (zenMode) {
      setLeftPinned(preZenRailsRef.current.left);
      setRightPinned(preZenRailsRef.current.right);
    } else {
      preZenRailsRef.current = { left: leftPinned, right: rightPinned };
      setLeftPinned(false);
      setRightPinned(false);
      setDrawer('none');
    }
  };

  const openModalSafe = (
    next: 'welcome' | 'settings' | 'new_campaign' | 'modules' | 'flagships' | 'room' | 'join' | 'guide' | 'recap' | 'roster' | 'gallery' | 'compendium' | 'minigames' | null
  ) => {
    if (next !== null) {
      setDrawer('none');
      setEditingSheetInvId(null);
    }
    setModal(next);
  };

  const openCharacterSheetSafe = (actorId: string | null) => {
    if (actorId) {
      setDrawer('none');
      setModal(null);
    }
    setEditingSheetInvId(actorId);
  };

  const handleToggleLeftRail = () => {
    if (canPinLeft) {
      setLeftPinned((v) => !v);
    } else {
      setModal(null);
      setEditingSheetInvId(null);
      setDrawer((d) => (d === 'left' ? 'none' : 'left'));
    }
  };

  const handleToggleRightRail = () => {
    if (canPinRight) {
      setRightPinned((v) => !v);
    } else {
      setModal(null);
      setEditingSheetInvId(null);
      setDrawer((d) => (d === 'right' ? 'none' : 'right'));
    }
  };

  const handleOpenRightBranchTab = () => {
    setRightTab('branches');
    if (canPinRight) {
      setRightPinned(true);
    } else {
      setModal(null);
      setEditingSheetInvId(null);
      setDrawer('right');
    }
  };

  const showJoinModal = modal === 'join' || (Boolean(pendingJoinCode) && !seatSession);
  useEffect(() => {
    function closeTopLayer(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      if (introState.open) {
        setIntroState((s) => ({ ...s, open: false }));
      } else if (activeCutscene) {
        dismissCutscene();
      } else if (showJoinModal) {
        clearPendingJoinCode();
        if (modal === 'join') setModal(null);
      } else if (modal) setModal(null);
      else if (editingSheetInvId) setEditingSheetInvId(null);
      else setDrawer('none');
    }
    window.addEventListener('keydown', closeTopLayer);
    return () => window.removeEventListener('keydown', closeTopLayer);
  }, [introState.open, activeCutscene, dismissCutscene, showJoinModal, modal, editingSheetInvId, clearPendingJoinCode]);

  const editingInvestigator =
    editingSheetInvId && campaignState
      ? campaignState.projectedState.investigators[editingSheetInvId] ?? null
      : null;

  if (displayMode) {
    return (
      <Suspense fallback={null}>
        <PublicDisplayView />
      </Suspense>
    );
  }

  return (
    <div className="app-viewport-shell flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      <Feedback />
      <TopBar
        onOpenWelcome={() => openModalSafe('welcome')}
        onOpenSettings={() => openModalSafe('settings')}
        onOpenNewCampaign={() => openModalSafe('new_campaign')}
        onOpenModules={() => openModalSafe('modules')}
        onOpenFlagships={() => openModalSafe('flagships')}
        onOpenRoom={() => openModalSafe('room')}
        onOpenRoster={() => openModalSafe('roster')}
        onOpenRecap={() => openModalSafe('recap')}
        onOpenGallery={() => openModalSafe('gallery')}
        onOpenCompendium={() => openModalSafe('compendium')}
        onOpenMiniGames={() => openModalSafe('minigames')}
        onOpenPublicDisplay={
          campaignState
            ? () => window.open(`${window.location.origin}/?display=1&campaignId=${encodeURIComponent(campaignState.campaign.id)}`, '_blank', 'noopener')
            : undefined
        }
        onReplayIntro={() => setIntroState({ open: true, style: null })}
        onOpenGuide={() => {
          setGuideTab('quickstart');
          openModalSafe('guide');
        }}
      />

      {loading ? (
        <DeskSkeleton />
      ) : (
        <>
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {desktopLeftOpen && (
              <Suspense fallback={<aside className="w-[260px] shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)]" />}>
                <LeftSidebar />
              </Suspense>
            )}
            <TimelinePane
              onSheet={openCharacterSheetSafe}
              shortcutsBlocked={Boolean(introState.open || modal || showJoinModal || editingSheetInvId || activeCutscene || drawer !== 'none')}
              key={campaignState?.campaign.id}
              leftRailOpen={desktopLeftOpen || drawer === 'left'}
              rightRailOpen={desktopRightOpen || drawer === 'right'}
              zenMode={zenMode}
              onToggleLeftRail={handleToggleLeftRail}
              onToggleRightRail={handleToggleRightRail}
              onToggleZenMode={canPinRight ? handleToggleZenMode : undefined}
              onOpenRightBranchTab={handleOpenRightBranchTab}
              onOpenRecap={() => openModalSafe('recap')}
              onOpenModules={() => openModalSafe('modules')}
              onOpenSettings={() => openModalSafe('settings')}
              onOpenMiniGames={() => openModalSafe('minigames')}
            />
            {desktopRightOpen && (
              <Suspense fallback={null}>
                <RightInspector
                  activeTab={rightTab}
                  onTabChange={setRightTab}
                  onOpenCharacterSheet={(actorId) => openCharacterSheetSafe(actorId)}
                  onOpenRoster={() => openModalSafe('roster')}
                  onOpenCompendium={() => openModalSafe('compendium')}
                />
              </Suspense>
            )}
          </div>

          {drawer !== 'none' && (
            <div className="fixed inset-0 z-40 flex">
              {drawer === 'left' ? (
                <>
                  <Suspense fallback={<aside className="w-[280px] shrink-0 bg-[var(--bg-panel)]" />}>
                    <LeftSidebar isDrawer onCloseDrawer={() => setDrawer('none')} />
                  </Suspense>
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setDrawer('none')} />
                </>
              ) : (
                <>
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setDrawer('none')} />
                  <Suspense fallback={null}>
                    <RightInspector
                      isDrawer
                      activeTab={rightTab}
                      onTabChange={setRightTab}
                      onCloseDrawer={() => setDrawer('none')}
                      onOpenCharacterSheet={(actorId) => openCharacterSheetSafe(actorId)}
                      onOpenRoster={() => openModalSafe('roster')}
                      onOpenCompendium={() => openModalSafe('compendium')}
                    />
                  </Suspense>
                </>
              )}
            </div>
          )}
        </>
      )}

      <Suspense fallback={null}>
        {editingInvestigator && (
          <CharacterSheetModal
            open={true}
            onClose={() => openCharacterSheetSafe(null)}
            investigator={editingInvestigator}
            rulesetPackId={campaignState?.campaign.rulesetPackId ?? 'coc7e-subset'}
          />
        )}

        {modal === 'settings' && <SettingsModal onClose={() => openModalSafe(null)} />}
        {modal === 'new_campaign' && <NewCampaignModal onClose={() => openModalSafe(null)} />}
        {modal === 'modules' && (
          <ModuleLibraryModal
            onClose={() => openModalSafe(null)}
            onLaunchFlagship={(id, difficulty) => {
              openModalSafe(null);
              setActiveFlagship({ id, difficulty });
            }}
          />
        )}
        {modal === 'flagships' && (
          <FlagshipTheaterHubModal
            open={true}
            onClose={() => openModalSafe(null)}
            onLaunchTheater={(id, difficulty, resumeSessionId) => {
              openModalSafe(null);
              setActiveFlagship({ id, difficulty, resumeSessionId });
            }}
          />
        )}
        {activeFlagship?.id === 'module_thirteenth_lot' && (
          <ThirteenthLotTheater
            open={true}
            initialDifficulty={activeFlagship.difficulty}
            resumeSessionId={activeFlagship.resumeSessionId}
            onClose={() => setActiveFlagship(null)}
          />
        )}
        {activeFlagship?.id === 'module_platform_four' && (
          <PlatformFourTheater
            open={true}
            initialDifficulty={activeFlagship.difficulty}
            resumeSessionId={activeFlagship.resumeSessionId}
            onClose={() => setActiveFlagship(null)}
          />
        )}
        {modal === 'roster' && <RosterModal onClose={() => openModalSafe(null)} />}
        {modal === 'compendium' && <RulesCompendiumModal open={true} onClose={() => openModalSafe(null)} />}
        {modal === 'minigames' && (
          <TabletopMiniGameModal
            open={true}
            onClose={() => openModalSafe(null)}
            onUseActionDraft={(draft, sendNow) => {
              if (sendNow) {
                void sendTurn({ input: draft });
              } else if (campaignState) {
                setComposerDraft(campaignState.campaign.id, draft);
              }
            }}
          />
        )}
        {modal === 'recap' && <SessionRecapModal onClose={() => openModalSafe(null)} />}
        {modal === 'gallery' && (
          <ArtGalleryModal
            open={true}
            isGuest={Boolean(seatSession)}
            onClose={() => openModalSafe(null)}
          />
        )}
        {modal === 'room' && (
          <RoomModal
            onClose={() => openModalSafe(null)}
            onOpenJoin={() => openModalSafe('join')}
            onOpenGuide={() => {
              setGuideTab('multiplayer');
              openModalSafe('guide');
            }}
          />
        )}
        {modal === 'welcome' && (
          <WelcomeHallModal
            open={true}
            isGuest={Boolean(seatSession)}
            onClose={() => openModalSafe(null)}
            onOpenJoin={() => openModalSafe('join')}
            onOpenModules={() => openModalSafe('modules')}
            onOpenGallery={() => openModalSafe('gallery')}
            onOpenSettings={() => openModalSafe('settings')}
            onOpenManual={() => {
              setGuideTab('quickstart');
              openModalSafe('guide');
            }}
          />
        )}
        {modal === 'guide' && (
          <OnboardingGuideModal
            open={true}
            initialTab={guideTab}
            isGuest={Boolean(seatSession)}
            onClose={() => openModalSafe(null)}
            onOpenModules={() => openModalSafe('modules')}
            onOpenRoom={() => openModalSafe('room')}
            onOpenSettings={() => openModalSafe('settings')}
          />
        )}
        {showJoinModal && (
          <JoinRoomModal
            initialCode={pendingJoinCode}
            canDismiss={true}
            onClose={() => {
              clearPendingJoinCode();
              if (modal === 'join') openModalSafe(null);
            }}
          />
        )}
      </Suspense>
      {introState.open && (
        <Suspense fallback={null}>
          <OpeningIntroOverlay
            open={true}
            initialStyle={introState.style}
            onFinish={handleFinishIntro}
          />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <TableVfxLayer />
      </Suspense>
      {activeCutscene && (
        <Suspense fallback={null}>
          <CinematicCutsceneOverlay />
        </Suspense>
      )}
    </div>
  );
}
