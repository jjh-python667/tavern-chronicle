import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronDown,
  Cpu,
  Download,
  Edit3,
  Film,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Tv,
  Upload,
  Users,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { UiViewMode } from '../types/api';
import { APP_ICON_URL } from '../utils/artworkManifest';
import { getEpicBgSettings, setMotionQuality, subscribeEpicBgSettings, type MotionQuality } from '../utils/epicBgPrefs';
import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';

type DarkTone = 'hearth' | 'obsidian';
const DARK_TONE_KEY = 'tavern_dark_tone';

interface TopBarProps {
  onOpenWelcome?: () => void;
  onOpenSettings: () => void;
  onOpenNewCampaign: () => void;
  onOpenModules: () => void;
  onOpenFlagships?: () => void;
  onOpenRoom: () => void;
  onOpenRoster: () => void;
  onOpenRecap: () => void;
  onOpenGallery?: () => void;
  onOpenCompendium?: () => void;
  onOpenMiniGames?: () => void;
  onOpenPublicDisplay?: () => void;
  onReplayIntro?: () => void;
  onOpenGuide: () => void;
}

export function TopBar({
  onOpenWelcome,
  onOpenSettings,
  onOpenNewCampaign,
  onOpenModules,
  onOpenFlagships,
  onOpenRoom,
  onOpenRoster,
  onOpenRecap,
  onOpenGallery,
  onOpenCompendium,
  onOpenMiniGames,
  onOpenPublicDisplay,
  onReplayIntro,
  onOpenGuide
}: TopBarProps) {
  const {
    campaigns,
    activeCampaignId,
    campaignState,
    viewMode,
    theme,
    settings,
    seatSession,
    onlineMembers,
    wsStatus,
    wsLatencyMs,
    beginnerMode,
    selectCampaign,
    setViewMode,
    setTheme,
    toggleBeginnerMode,
    leaveRoomSession,
    exportSessionLog,
    exportCampaignArchive,
    importCampaignArchiveFile,
    renameCampaign,
    deleteCampaign,
    launchTutorial
  } = useAppStore();

  const [moreOpen, setMoreOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuBusy, setMenuBusy] = useState(false);
  const [motionPrefs, setMotionPrefs] = useState(() => getEpicBgSettings());
  useEffect(() => subscribeEpicBgSettings(setMotionPrefs), []);
  const [darkTone, setDarkTone] = useState<DarkTone>(() =>
    safeLocalGet(DARK_TONE_KEY) === 'obsidian' ? 'obsidian' : 'hearth'
  );
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.darkTone = darkTone;
    }
  }, [darkTone]);
  const applyDarkTone = (tone: DarkTone) => {
    setDarkTone(tone);
    safeLocalSet(DARK_TONE_KEY, tone);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.darkTone = tone;
    }
    if (theme !== 'dark') setTheme('dark');
  };
  const moreRef = useRef<HTMLDivElement | null>(null);
  const archiveInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!moreOpen) {
      setRenaming(false);
      setConfirmDelete(false);
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const modes: Array<{ id: UiViewMode; label: string; shortLabel: string; icon: typeof BookOpen }> = [
    { id: 'trpg', label: '玩家桌面', shortLabel: '桌面', icon: BookOpen },
    { id: 'gm_debug', label: 'KP 幕后', shortLabel: 'KP', icon: ShieldAlert }
  ];

  const aiBadge =
    !settings || settings.provider === 'mock'
      ? '离线演示'
      : settings.baseUrl.includes('127.0.0.1') || settings.baseUrl.includes('localhost')
        ? '本机 AI'
        : settings.baseUrl.includes('deepseek')
          ? 'DeepSeek'
          : settings.provider === 'anthropic'
            ? 'Claude'
            : settings.provider === 'gemini'
              ? 'Gemini'
              : '真实 AI';

  return (
    <header className="safe-top min-h-12 max-sm:gap-1 max-sm:px-1.5 shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)] px-2.5 sm:px-4 py-1 flex items-center justify-between gap-2 z-30">
      {/* Left: Brand (opens Welcome Hall) + Campaign Switching & Module Library */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenWelcome}
          className="hidden sm:flex items-center gap-2 shrink-0 rounded-lg px-1 py-0.5 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer text-left"
          title="打开故事启程大厅（挑剧本 / 切新手或老手模式）"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg overflow-hidden border border-[var(--accent)]/50 bg-[#1a1008] shadow-sm shrink-0">
            <img
              src={APP_ICON_URL}
              alt="跑团编年史"
              className="w-full h-full object-cover block"
              draggable={false}
            />
          </div>
          <div className="hidden xl:block leading-tight">
            <div className="text-sm font-bold tracking-tight">跑团编年史</div>
          </div>
        </button>

        {seatSession ? (
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <span className="font-semibold truncate max-w-[120px] sm:max-w-[180px]">
              {campaignState?.campaign.name ?? '联机房间'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium max-w-[28vw] truncate inline-flex items-center gap-1">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  wsStatus === 'connected'
                    ? 'bg-[var(--success)]'
                    : wsStatus === 'reconnecting'
                      ? 'bg-[var(--warning)] animate-pulse'
                      : 'bg-[var(--text-muted)]'
                }`}
              />
              <span className="truncate">{seatSession.playerName}</span>
              {wsStatus === 'connected' && wsLatencyMs !== null && (
                <span className="hidden sm:inline font-mono text-[9px] opacity-75">{wsLatencyMs}ms</span>
              )}
            </span>
          </div>
        ) : (
          <>
            <div className="campaign-picker">
              <span className="sm:hidden">{campaignState?.campaign.name}</span>
              <ChevronDown className="sm:hidden shrink-0" size={12} />
              <select
                aria-label="选择战役"
                value={activeCampaignId ?? ''}
                onChange={(e) => selectCampaign(e.target.value)}
                title={campaignState?.campaign.name}
                className="min-w-0 sm:max-w-[190px] lg:max-w-[230px] truncate rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenModules}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)] px-2.5 py-1 text-xs font-semibold cursor-pointer shrink-0"
              title="内置模组与剧本拆解"
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span className="hidden md:inline">模组库</span>
            </button>

            {onOpenFlagships && (
              <button
                type="button"
                onClick={onOpenFlagships}
                className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/12 text-rose-300 hover:border-rose-300 px-2.5 py-1 text-xs font-semibold cursor-pointer shrink-0"
                title="AI 专属交互旗舰剧场：《第十三件拍品》与《白昼溺亡于第四站台》"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI 旗舰剧场</span>
              </button>
            )}

            {!beginnerMode && (
              <button
                type="button"
                onClick={onOpenNewCampaign}
                className="hidden sm:inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] p-1.5 text-xs font-medium cursor-pointer shrink-0"
                title="空白新建战役"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Center: Mode Switcher (Veteran mode or already in KP view, Host only) */}
      {!seatSession && (!beginnerMode || viewMode === 'gm_debug') && (
        <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 shrink-0">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 hidden sm:inline" />
                <span className="sm:hidden">{m.shortLabel}</span>
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Right: Room / AI Status / Overflow Menu */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleBeginnerMode}
          aria-pressed={beginnerMode}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium cursor-pointer transition-colors ${
            beginnerMode
              ? 'border-[var(--success)]/60 bg-[var(--success)]/15 text-[var(--success)]'
              : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
          }`}
          title={
            beginnerMode
              ? '当前为「新手模式」：界面清爽无术语，提供带胜率的故事选择卡（点击一键切换至「老手桌面」展开全部高阶工具）'
              : '当前为「老手桌面」：已展开 KP 幕后、快捷指令与完整属性（点击可切回清爽的「新手模式」）'
          }
        >
          <Sparkles className="hidden sm:inline w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">{beginnerMode ? '新手模式' : '老手桌面'}</span>
          <span className="md:hidden">{beginnerMode ? '新手' : '老手'}</span>
        </button>

        {seatSession ? (
          <>
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2 py-1 text-xs cursor-pointer"
              title="新手与跑团指南"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">指南</span>
            </button>
            {campaignState && (
              <>
                <button
                  type="button"
                  onClick={onOpenRecap}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-amber-400 px-2 py-1 text-xs cursor-pointer"
                  title="查看本场高光、桌游称号与数据统计"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">高光</span>
                </button>
                <button
                  type="button"
                  onClick={() => void exportSessionLog('html')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2 py-1 text-xs cursor-pointer"
                  title="导出个人视角 HTML 战报"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">战报</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
              aria-label="切换明暗主题"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => leaveRoomSession()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--danger)] px-2 py-1 text-xs font-medium cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">退出</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenRoom}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2 sm:px-2.5 py-1 text-xs font-medium cursor-pointer"
              title={`房间邀请码、扫码联机与局域网设置${wsStatus === 'connected' && wsLatencyMs ? `（延迟 ${wsLatencyMs}ms）` : ''}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  wsStatus === 'connected'
                    ? 'bg-[var(--success)]'
                    : wsStatus === 'reconnecting'
                      ? 'bg-[var(--warning)] animate-pulse'
                      : 'bg-[var(--text-muted)]'
                }`}
              />
              <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden md:inline">联机</span>
              {onlineMembers.length > 0 && (
                <span className="hidden sm:inline px-1.5 rounded-full bg-[var(--success)]/20 text-[var(--success)] font-mono text-[10px]">
                  {onlineMembers.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-2 sm:px-2.5 py-1 text-xs font-medium cursor-pointer"
              title="模型设置与本机离线 AI 检测"
            >
              <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">模型</span>
              <span className="hidden lg:inline px-1.5 py-0.2 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[10px] text-[var(--text-muted)] font-mono">
                {aiBadge}
              </span>
            </button>

            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
                aria-label="更多功能"
                title="战报导出、教程与主题"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {moreOpen && (
                <div className="absolute right-0 mt-1.5 w-56 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl py-1.5 text-xs z-50">
                  {onOpenWelcome && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenWelcome();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer font-medium text-[var(--accent)]"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                      打开故事启程大厅
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenModules();
                    }}
                    className="sm:hidden w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
                    模组库 / 剧本导入
                  </button>
                  {onOpenFlagships && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenFlagships();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer font-medium text-rose-400"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                      AI 专属旗舰剧场（2 部）
                    </button>
                  )}
                  {campaignState && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          onOpenRecap();
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        本场高光与桌游称号
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          void exportSessionLog('html');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                        导出跑团 HTML 战报
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          void exportSessionLog('markdown');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        导出 Markdown 战报
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          onOpenRoster();
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5 text-[var(--accent)]" />
                        跨团人物卡档案库
                      </button>
                    </>
                  )}
                  <input
                    ref={archiveInputRef}
                    type="file"
                    accept=".trpgarchive,.gz,application/octet-stream"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setMoreOpen(false);
                      await importCampaignArchiveFile(file);
                    }}
                  />
                  {!seatSession && campaignState && (
                    <details open={!beginnerMode} className="group border-t border-[var(--border)] mt-1 pt-1">
                      <summary className="list-none px-3 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-between cursor-pointer select-none">
                        <span>{beginnerMode ? '高阶战役管理（存档 / 删改）' : '战役存档与管理'}</span>
                        <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="pb-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMoreOpen(false);
                            onOpenNewCampaign();
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          新建空白战役
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoreOpen(false);
                            void exportCampaignArchive();
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                          导出完整存档 (.trpgarchive)
                        </button>
                        <button
                          type="button"
                          onClick={() => archiveInputRef.current?.click()}
                          className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          从存档恢复战役
                        </button>
                        <div className="px-2 py-1 space-y-1">
                          {renaming ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const clean = draftName.trim();
                                if (!clean || menuBusy) return;
                                setMenuBusy(true);
                                try {
                                  const ok = await renameCampaign(clean);
                                  if (ok) {
                                    setRenaming(false);
                                    setMoreOpen(false);
                                  }
                                } finally {
                                  setMenuBusy(false);
                                }
                              }}
                              className="flex items-center gap-1 px-1 py-1"
                            >
                              <input
                                value={draftName}
                                onChange={(e) => setDraftName(e.target.value)}
                                placeholder="战役名称"
                                autoFocus
                                className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
                              />
                              <button
                                type="submit"
                                disabled={menuBusy || !draftName.trim()}
                                className="p-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-50 cursor-pointer"
                                title="保存名称"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenaming(false)}
                                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
                                title="取消"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftName(campaignState.campaign.name);
                                setConfirmDelete(false);
                                setRenaming(true);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[var(--accent)]" />
                              重命名当前战役
                            </button>
                          )}

                          {confirmDelete ? (
                            <div className="flex items-center justify-between gap-1.5 rounded border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-2 py-1.5">
                              <span className="text-[11px] text-[var(--danger)] truncate">确认永久删除（不可恢复）？</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={menuBusy}
                                  onClick={async () => {
                                    setMenuBusy(true);
                                    try {
                                      const ok = await deleteCampaign(campaignState.campaign.id);
                                      if (ok) {
                                        setConfirmDelete(false);
                                        setMoreOpen(false);
                                      }
                                    } finally {
                                      setMenuBusy(false);
                                    }
                                  }}
                                  className="rounded bg-[var(--danger)] text-white px-2 py-0.5 text-[11px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                >
                                  删除
                                </button>
                                <button
                                  type="button"
                                  disabled={menuBusy}
                                  onClick={() => setConfirmDelete(false)}
                                  className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px] hover:bg-[var(--bg-elevated)] cursor-pointer"
                                >
                                  取消
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setRenaming(false);
                                setConfirmDelete(true);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded hover:bg-[var(--danger)]/10 text-[var(--danger)] flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              删除当前战役
                            </button>
                          )}
                        </div>
                      </div>
                    </details>
                  )}
                  <div className="my-1 border-t border-[var(--border)]" />
                  <button
                    type="button"
                    disabled={menuBusy}
                    onClick={async () => {
                      setMenuBusy(true);
                      setMoreOpen(false);
                      try {
                        await launchTutorial();
                      } finally {
                        setMenuBusy(false);
                      }
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer text-[var(--accent)] font-medium"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-[var(--accent)]" />
                    2 分钟交互式新手实训
                  </button>
                  {onOpenMiniGames && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenMiniGames();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer text-[var(--accent)] font-medium"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                      桌边小游戏与互动仪式
                    </button>
                  )}
                  {onOpenGallery && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenGallery();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
                      插画与立绘图鉴 (34)
                    </button>
                  )}
                  {onOpenCompendium && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenCompendium();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                      规则与法术速查词典
                    </button>
                  )}
                  {onOpenPublicDisplay && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onOpenPublicDisplay();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                    >
                      <Tv className="w-3.5 h-3.5 text-[var(--accent)]" />
                      剧场公共屏（无剧透投屏）
                    </button>
                  )}
                  {onReplayIntro && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onReplayIntro();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-[var(--accent)]" />
                      重播开场动画
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenGuide();
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
                    新手教程与联机指南
                  </button>
                  <div className="px-3 py-1.5 space-y-1 border-t border-[var(--border)] mt-1">
                    <div className="text-[10px] text-[var(--text-muted)] font-medium">深色氛围色调</div>
                    <div className="grid grid-cols-2 gap-1" role="group" aria-label="深色氛围色调切换">
                      {(
                        [
                          { id: 'hearth', label: '🕯️ 暖烛古馆' },
                          { id: 'obsidian', label: '🌑 暗夜黑曜' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={darkTone === opt.id}
                          onClick={() => applyDarkTone(opt.id)}
                          className={`py-1 rounded border text-[10px] font-medium cursor-pointer ${
                            darkTone === opt.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 space-y-1 border-t border-[var(--border)]">
                    <div className="text-[10px] text-[var(--text-muted)] font-medium">画面动效</div>
                    <div className="grid grid-cols-3 gap-1" role="group" aria-label="快捷画面动效切换">
                      {(
                        [
                          { id: 'cinema', label: '电影' },
                          { id: 'balanced', label: '均衡' },
                          { id: 'static', label: '静景' }
                        ] as Array<{ id: MotionQuality; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={motionPrefs.motionQuality === opt.id}
                          onClick={() => setMotionQuality(opt.id)}
                          className={`py-1 rounded border text-[10px] font-medium cursor-pointer ${
                            motionPrefs.motionQuality === opt.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme(theme === 'dark' ? 'light' : 'dark');
                      setMoreOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[var(--bg-elevated)] flex items-center gap-2 cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-[var(--warning)]" />
                        切换至浅色护眼主题
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-[var(--info)]" />
                        切换至深色剧场主题
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
}
