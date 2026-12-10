import { useEffect, useRef, useState } from 'react';
import { BookOpen, Dices } from 'lucide-react';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LeftSidebar } from './components/LeftSidebar';
import { CardImportModal, NewCampaignModal, SettingsModal } from './components/Modals';
import { ModuleLibraryModal } from './components/ModuleLibraryModal';
import { hasSeenOnboarding, OnboardingGuideModal, type GuideTab } from './components/OnboardingGuideModal';
import { RightInspector } from './components/RightInspector';
import { RoomModal } from './components/RoomModal';
import { TimelinePane } from './components/TimelinePane';
import { TopBar } from './components/TopBar';
import { useAppStore } from './store/useAppStore';

export function App() {
  const { bootstrap, loading, pendingJoinCode, seatSession, clearPendingJoinCode, campaignState, viewMode } = useAppStore();
  const [modal, setModal] = useState<'settings' | 'import' | 'new_campaign' | 'modules' | 'room' | 'join' | 'guide' | null>(null);
  const [guideTab, setGuideTab] = useState<GuideTab>('quickstart');
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'left' | 'right'>('none');
  const [editingSheetInvId, setEditingSheetInvId] = useState<string | null>(null);
  const checkedFirstVisitRef = useRef(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!loading && !checkedFirstVisitRef.current) {
      checkedFirstVisitRef.current = true;
      if (!pendingJoinCode && !seatSession && !hasSeenOnboarding()) {
        setGuideTab('quickstart');
        setModal('guide');
      }
    }
  }, [loading, pendingJoinCode, seatSession]);

  const showJoinModal = modal === 'join' || (Boolean(pendingJoinCode) && !seatSession);
  const editingInvestigator =
    editingSheetInvId && campaignState
      ? campaignState.projectedState.investigators[editingSheetInvId] ?? null
      : null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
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
          {campaignState && (
            <div className="md:hidden shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setMobileDrawer('left')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                线索 / 纪要 / 世界书
              </button>
              {viewMode !== 'tavern' && (
                <button
                  type="button"
                  onClick={() => setMobileDrawer('right')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
                  角色卡 / 骰盘 / 先攻
                </button>
              )}
            </div>
          )}

          <div className="flex-1 flex min-h-0 overflow-hidden">
            <LeftSidebar />
            <TimelinePane />
            <RightInspector onOpenCharacterSheet={(actorId) => setEditingSheetInvId(actorId)} />
          </div>

          {mobileDrawer !== 'none' && (
            <div className="fixed inset-0 z-40 md:hidden flex">
              {mobileDrawer === 'left' ? (
                <>
                  <LeftSidebar isDrawer onCloseDrawer={() => setMobileDrawer('none')} />
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setMobileDrawer('none')} />
                </>
              ) : (
                <>
                  <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setMobileDrawer('none')} />
                  <RightInspector
                    isDrawer
                    onCloseDrawer={() => setMobileDrawer('none')}
                    onOpenCharacterSheet={(actorId) => {
                      setMobileDrawer('none');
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

export default App;
