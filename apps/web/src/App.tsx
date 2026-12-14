import { useEffect, useRef, useState } from 'react';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { CinematicCutsceneOverlay } from './components/CinematicCutsceneOverlay';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LeftSidebar } from './components/LeftSidebar';
import { NewCampaignModal, SettingsModal } from './components/Modals';
import { ModuleLibraryModal } from './components/ModuleLibraryModal';
import { hasSeenOnboarding, OnboardingGuideModal, type GuideTab } from './components/OnboardingGuideModal';
import { RightInspector, type RightInspectorTab } from './components/RightInspector';
import { RoomModal } from './components/RoomModal';
import { RosterModal } from './components/RosterModal';
import { SessionRecapModal } from './components/SessionRecapModal';
import { TableVfxLayer } from './components/TableVfxLayer';
import { TimelinePane } from './components/TimelinePane';
import { TopBar } from './components/TopBar';
import { WelcomeHallModal } from './components/WelcomeHallModal';
import { useAppStore } from './store/useAppStore';

export function App() {
  const {
    bootstrap,
    loading,
    pendingJoinCode,
    seatSession,
    clearPendingJoinCode,
    campaignState,
    activeCutscene,
    dismissCutscene
  } = useAppStore();
  const [modal, setModal] = useState<'welcome' | 'settings' | 'new_campaign' | 'modules' | 'room' | 'join' | 'guide' | 'recap' | 'roster' | null>(null);
  const [guideTab, setGuideTab] = useState<GuideTab>('quickstart');
  const [leftPinned, setLeftPinned] = useState(true);
  const [rightPinned, setRightPinned] = useState(true);
  const [drawer, setDrawer] = useState<'none' | 'left' | 'right'>('none');
  const [rightTab, setRightTab] = useState<RightInspectorTab>('sheet');
  const [editingSheetInvId, setEditingSheetInvId] = useState<string | null>(null);
  const [winWidth, setWinWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const checkedFirstVisitRef = useRef(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      setWinWidth(width);
      setDrawer(d => width >= 1280 || (d === 'right' && width >= 1024) ? 'none' : d);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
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

  const handleToggleLeftRail = () => {
    if (canPinLeft) {
      setLeftPinned((v) => !v);
    } else {
      setDrawer((d) => (d === 'left' ? 'none' : 'left'));
    }
  };

  const handleToggleRightRail = () => {
    if (canPinRight) {
      setRightPinned((v) => !v);
    } else {
      setDrawer((d) => (d === 'right' ? 'none' : 'right'));
    }
  };

  const handleOpenRightBranchTab = () => {
    setRightTab('branches');
    if (canPinRight) {
      setRightPinned(true);
    } else {
      setDrawer('right');
    }
  };

  const showJoinModal = modal === 'join' || (Boolean(pendingJoinCode) && !seatSession);
  useEffect(() => {
    function closeTopLayer(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      if (activeCutscene) {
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
  }, [activeCutscene, dismissCutscene, showJoinModal, modal, editingSheetInvId, clearPendingJoinCode]);

  const editingInvestigator =
    editingSheetInvId && campaignState
      ? campaignState.projectedState.investigators[editingSheetInvId] ?? null
      : null;

  return (
    <div className="h-dvh w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      <TopBar
        onOpenWelcome={() => setModal('welcome')}
        onOpenSettings={() => setModal('settings')}
        onOpenNewCampaign={() => setModal('new_campaign')}
        onOpenModules={() => setModal('modules')}
        onOpenRoom={() => setModal('room')}
        onOpenRoster={() => setModal('roster')}
        onOpenRecap={() => setModal('recap')}
        onOpenGuide={() => {
          setGuideTab('quickstart');
          setModal('guide');
        }}
      />

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">
          正在连接本地引擎与战役时间线...
        </div>
      ) : (
        <>
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {desktopLeftOpen && <LeftSidebar />}
            <TimelinePane
              key={campaignState?.campaign.id}
              leftRailOpen={desktopLeftOpen || drawer === 'left'}
              rightRailOpen={desktopRightOpen || drawer === 'right'}
              onToggleLeftRail={handleToggleLeftRail}
              onToggleRightRail={handleToggleRightRail}
              onOpenRightBranchTab={handleOpenRightBranchTab}
              onOpenRecap={() => setModal('recap')}
              onOpenModules={() => setModal('modules')}
              onOpenSettings={() => setModal('settings')}
            />
            {desktopRightOpen && (
              <RightInspector
                activeTab={rightTab}
                onTabChange={setRightTab}
                onOpenCharacterSheet={(actorId) => setEditingSheetInvId(actorId)}
                onOpenRoster={() => setModal('roster')}
              />
            )}
          </div>

          {drawer !== 'none' && (
            <div className="fixed inset-0 z-40 flex">
              {drawer === 'left' ? (
                <>
                  <LeftSidebar isDrawer onCloseDrawer={() => setDrawer('none')} />
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setDrawer('none')} />
                </>
              ) : (
                <>
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setDrawer('none')} />
                  <RightInspector
                    isDrawer
                    activeTab={rightTab}
                    onTabChange={setRightTab}
                    onCloseDrawer={() => setDrawer('none')}
                    onOpenCharacterSheet={(actorId) => {
                      setDrawer('none');
                      setEditingSheetInvId(actorId);
                    }}
                    onOpenRoster={() => {
                      setDrawer('none');
                      setModal('roster');
                    }}
                  />
                </>
              )}
            </div>
          )}
        </>
      )}

      <CharacterSheetModal
        open={Boolean(editingInvestigator)}
        onClose={() => setEditingSheetInvId(null)}
        investigator={editingInvestigator}
        rulesetPackId={campaignState?.campaign.rulesetPackId ?? 'coc7e-subset'}
      />

      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
      {modal === 'new_campaign' && <NewCampaignModal onClose={() => setModal(null)} />}
      {modal === 'modules' && <ModuleLibraryModal onClose={() => setModal(null)} />}
      {modal === 'roster' && <RosterModal onClose={() => setModal(null)} />}
      {modal === 'recap' && <SessionRecapModal onClose={() => setModal(null)} />}
      {modal === 'room' && (
        <RoomModal
          onClose={() => setModal(null)}
          onOpenJoin={() => setModal('join')}
          onOpenGuide={() => {
            setGuideTab('multiplayer');
            setModal('guide');
          }}
        />
      )}
      <WelcomeHallModal
        open={modal === 'welcome'}
        isGuest={Boolean(seatSession)}
        onClose={() => setModal(null)}
        onOpenJoin={() => setModal('join')}
        onOpenModules={() => setModal('modules')}
        onOpenSettings={() => setModal('settings')}
        onOpenManual={() => {
          setGuideTab('quickstart');
          setModal('guide');
        }}
      />
      <OnboardingGuideModal
        open={modal === 'guide'}
        initialTab={guideTab}
        isGuest={Boolean(seatSession)}
        onClose={() => setModal(null)}
        onOpenModules={() => setModal('modules')}
        onOpenRoom={() => setModal('room')}
        onOpenSettings={() => setModal('settings')}
      />
      {showJoinModal && (
        <JoinRoomModal
          initialCode={pendingJoinCode}
          canDismiss={true}
          onClose={() => {
            clearPendingJoinCode();
            if (modal === 'join') setModal(null);
          }}
        />
      )}
      <TableVfxLayer />
      <CinematicCutsceneOverlay />
    </div>
  );
}
