import { BookOpen, BookOpenCheck, Download, Eye, Flame, LogOut, Moon, Plus, Settings, ShieldAlert, Sun, Upload, Users } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { UiViewMode } from '../types/api';

interface TopBarProps {
  onOpenSettings: () => void;
  onOpenImport: () => void;
  onOpenNewCampaign: () => void;
  onOpenModules: () => void;
  onOpenRoom: () => void;
}

export function TopBar({
  onOpenSettings,
  onOpenImport,
  onOpenNewCampaign,
  onOpenModules,
  onOpenRoom
}: TopBarProps) {
  const {
    campaigns,
    activeCampaignId,
    campaignState,
    viewMode,
    theme,
    seatSession,
    onlineMembers,
    selectCampaign,
    setViewMode,
    setTheme,
    leaveRoomSession,
    exportSessionLog
  } = useAppStore();

  const modes: Array<{ id: UiViewMode; label: string; icon: typeof Flame }> = seatSession
    ? [
        { id: 'tavern', label: '酒馆轻量', icon: Flame },
        { id: 'trpg', label: '跑团桌面', icon: BookOpen }
      ]
    : [
        { id: 'tavern', label: '酒馆轻量', icon: Flame },
        { id: 'trpg', label: '跑团桌面', icon: BookOpen },
        { id: 'gm_debug', label: 'GM 幕后', icon: ShieldAlert }
      ];

  return (
    <header className="h-14 shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)] px-3 sm:px-4 flex items-center justify-between gap-2">
      {/* Left: Brand + Campaign selector */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center font-bold text-sm shadow-sm">
            骰
          </div>
          <div className="hidden lg:block leading-tight">
            <div className="text-sm font-bold tracking-tight">酒馆编年史</div>
            <div className="text-[11px] text-[var(--text-muted)]">Tavern Chronicle</div>
          </div>
        </div>

        {campaignState && (
          <button
            type="button"
            onClick={() => void exportSessionLog('html')}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            title="导出 LogPainter 风格跑团 HTML 战报（自动按当前视角过滤秘密）"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">战报</span>
          </button>
        )}

        {seatSession ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold truncate max-w-[180px]">{campaignState?.campaign.name ?? '联机房间'}</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
              席位：{seatSession.playerName}
            </span>
          </div>
        ) : (
          <>
            <select
              aria-label="选择战役"
              value={activeCampaignId ?? ''}
              onChange={(e) => selectCampaign(e.target.value)}
              className="max-w-[175px] sm:max-w-[230px] truncate rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenModules}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
              title="预设副本与剧本拆解"
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">副本库</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewCampaign}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2 py-1.5 text-xs font-medium cursor-pointer shrink-0"
              title="空白新建战役"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Center: Mode Switcher */}
      <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 shrink-0">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = viewMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Room / Import / Settings / Theme */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {campaignState && (
          <div className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
            <Eye className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="max-w-[100px] truncate text-[var(--text-main)]">{campaignState.activeBranch.name}</span>
          </div>
        )}

        {campaignState && (
          <button
            type="button"
            onClick={() => void exportSessionLog('html')}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            title="导出 LogPainter 风格跑团 HTML 战报（自动按当前视角过滤秘密）"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">战报</span>
          </button>
        )}

        {seatSession ? (
          <button
            type="button"
            onClick={() => leaveRoomSession()}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--danger)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>退出房间</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenRoom}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              title="查看房间邀请码与局域网联机链接"
            >
              <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">联机</span>
              {onlineMembers.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--success)]/20 text-[var(--success)] font-mono text-[10px]">
                  {onlineMembers.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              title="导入角色卡或世界书"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">导入卡片</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              title="模型设置"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">模型</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
          aria-label="切换明暗主题"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
