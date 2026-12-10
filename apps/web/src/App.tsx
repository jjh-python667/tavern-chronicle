import { useEffect, useState } from 'react';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LeftSidebar } from './components/LeftSidebar';
import { CardImportModal, NewCampaignModal, SettingsModal } from './components/Modals';
import { ModuleLibraryModal } from './components/ModuleLibraryModal';
import { RightInspector } from './components/RightInspector';
import { RoomModal } from './components/RoomModal';
import { TimelinePane } from './components/TimelinePane';
import { TopBar } from './components/TopBar';
import { useAppStore } from './store/useAppStore';

export function App() {
  const { bootstrap, loading, pendingJoinCode, seatSession, clearPendingJoinCode } = useAppStore();
  const [modal, setModal] = useState<'settings' | 'import' | 'new_campaign' | 'modules' | 'room' | 'join' | null>(null);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const showJoinModal = modal === 'join' || (Boolean(pendingJoinCode) && !seatSession);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      <TopBar
        onOpenSettings={() => setModal('settings')}
        onOpenImport={() => setModal('import')}
        onOpenNewCampaign={() => setModal('new_campaign')}
        onOpenModules={() => setModal('modules')}
        onOpenRoom={() => setModal('room')}
      />

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">
          正在连接本地引擎与战役时间线...
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <LeftSidebar />
          <TimelinePane />
          <RightInspector />
        </div>
      )}

      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
      {modal === 'import' && <CardImportModal onClose={() => setModal(null)} />}
      {modal === 'new_campaign' && <NewCampaignModal onClose={() => setModal(null)} />}
      {modal === 'modules' && <ModuleLibraryModal onClose={() => setModal(null)} />}
      {modal === 'room' && (
        <RoomModal
          onClose={() => setModal(null)}
          onOpenJoin={() => setModal('join')}
        />
      )}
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
