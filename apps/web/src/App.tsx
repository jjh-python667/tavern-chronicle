import { useEffect, useRef, useState } from 'react';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LeftSidebar } from './components/LeftSidebar';
import { CardImportModal, NewCampaignModal, SettingsModal } from './components/Modals';
import { ModuleLibraryModal } from './components/ModuleLibraryModal';
import { hasSeenOnboarding, OnboardingGuideModal, type GuideTab } from './components/OnboardingGuideModal';
import { RightInspector, type RightInspectorTab } from './components/RightInspector';
import { RoomModal } from './components/RoomModal';
import { TimelinePane } from './components/TimelinePane';
import { TopBar } from './components/TopBar';
import { useAppStore } from './store/useAppStore';

export function App() {
  const {
    bootstrap,
    loading,
    pendingJoinCode,
    seatSession,
    clearPendingJoinCode,
    campaignState,
    viewMode,
    setViewMode
  } = useAppStore();
  const [modal, setModal] = useState<'settings' | 'import' | 'new_campaign' | 'modules' | 'room' | 'join' | 'guide' | null>(null);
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
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!loading && !checkedFirstVisitRef.current) {
      checkedFirstVisitRef.current = true;
      if (!pendingJoinCode && !seatSession && !hasSeenOnboarding()) {
        setGuideTab('quickstart');
        setModal('guide');
      }
    }
  }, [loading, pendingJoinCode, seatSession]);

  // Reading-first default when switching into Tavern mode
  useEffect(() => {
    if (viewMode === 'tavern') {
      setDrawer('none');
    }
  }, [viewMode]);

  const isTavernMode = viewMode === 'tavern';
  const canPinLeft = winWidth >= 1280 && !isTavernMode;
  const canPinRight = winWidth >= 1024 && !isTavernMode;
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
    if (isTavernMode) {
      void setViewMode('trpg');
    }
    if (winWidth >= 1024) {
      setRightPinned(true);
    } else {
      setDrawer('right');
    }
  };

  const showJoinModal = modal === 'join' || (Boolean(pendingJoinCode) && !seatSession);
  const editingInvestigator =
    editingSheetInvId && campaignState
      ? campaignState.projectedState.investigators[editingSheetInvId] ?? null
      : null;

  return (
    <div className="h-dvh w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      <TopBar
        onOpenSettings={() => setModal('settings')}
        onOpenImport={() => setModal('import')}
        onOpenNewCampaign={() => setModal('new_campaign')}
        onOpenModules={() => setModal('modules')}
        onOpenRoom={() => setModal('room')}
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
              leftRailOpen={desktopLeftOpen || drawer === 'left'}
              rightRailOpen={desktopRightOpen || drawer === 'right'}
              onToggleLeftRail={handleToggleLeftRail}
              onToggleRightRail={handleToggleRightRail}
              onOpenRightBranchTab={handleOpenRightBranchTab}
            />
            {desktopRightOpen && (
              <RightInspector
                activeTab={rightTab}
                onTabChange={setRightTab}
                onOpenCharacterSheet={(actorId) => setEditingSheetInvId(actorId)}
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
      {modal === 'import' && <CardImportModal onClose={() => setModal(null)} />}
      {modal === 'new_campaign' && <NewCampaignModal onClose={() => setModal(null)} />}
      {modal === 'modules' && <ModuleLibraryModal onClose={() => setModal(null)} />}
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
    </div>
  );
}
