import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Globe, HelpCircle, Laptop, RefreshCw, Sparkles, Users, Wifi, X } from 'lucide-react';
import { copyTextSafe, isTauriDesktop } from '../api/client';
import { useAppStore } from '../store/useAppStore';

export function RoomModal({
  onClose,
  onOpenJoin,
  onOpenGuide
}: {
  onClose: () => void;
  onOpenJoin: () => void;
  onOpenGuide?: () => void;
}) {
  const {
    campaignState,
    roomInfo,
    networkInfo,
    onlineMembers,
    selfReady,
    toggleReady,
    fetchRoomAndNetwork,
    rotateRoomCode,
    releaseSeat,
    toggleLanMode,
    exportSessionLog
  } = useAppStore();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetchRoomAndNetwork().catch((e) => {
      setErrMsg(e instanceof Error ? e.message : '加载房间信息失败');
    });
  }, [fetchRoomAndNetwork]);

  const copyText = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } else {
      setErrMsg(`当前浏览器环境无法自动写入剪贴板，请手动复制：${text}`);
    }
  };

  const handleToggleLan = async () => {
    setBusy(true);
    setErrMsg(null);
    try {
      await toggleLanMode(!networkInfo?.isLanEnabled);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '切换局域网监听失败');
    } finally {
      setBusy(false);
    }
  };

  const roomCode = roomInfo?.roomCode ?? '------';
  const allJoinUrls = [
    ...(networkInfo?.virtualLanUrls ?? []).map((u) => ({ label: '异地组网 (Tailscale / 虚拟局域网)', url: `${u}/?join=${roomCode}` })),
    ...(networkInfo?.lanUrls ?? []).map((u) => ({ label: '同 Wi-Fi / 宿舍局域网', url: `${u}/?join=${roomCode}` }))
  ];
  const allSeats = roomInfo?.seats ?? campaignState?.seats ?? [];
  const playerSeatCount = allSeats.filter((s) => s.role === 'player').length;
  const readyCount = onlineMembers.filter((m) => m.ready).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="relative shrink-0 px-5 py-3.5 border-b border-[var(--border)] flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">跑团房间与局域网联机</h2>
          </div>
          <div className="flex items-center gap-2">
            {onOpenGuide && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGuide();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />
                联机教程
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenJoin();
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer"
            >
              加入同学的房间
            </button>
            <button type="button" aria-label="关闭联机房间" onClick={onClose} className="absolute right-4 top-3.5 sm:static shrink-0 p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {errMsg && (
            <div className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 p-3 text-[var(--danger)]">
              {errMsg}
            </div>
          )}

          {/* 3-step Multiplayer Ready Guide */}
          <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-3 space-y-1">
            <div className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              3 步开启多人好友跑团（好友无需安装客户端）
            </div>
            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              ① 房主开启局域网监听（或同连 Tailscale/EasyTier 异地组网）→ ② 把下方直连链接发给好友，好友在网页里看完世界观即可认领预设角色卡（或选职业模板一键车卡）→ ③ 大家点击「准备」后就能在桌面协作发言、私聊密语与地图标点！
            </div>
          </div>

          {/* Room Code + LAN Switch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
              <div className="text-[var(--text-muted)]">当前战役邀请码（{campaignState?.campaign.name}）</div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-2xl font-bold tracking-widest text-[var(--accent)]">{roomCode}</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText('code', roomCode)}
                    className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] cursor-pointer"
                    title="复制邀请码"
                  >
                    {copiedKey === 'code' ? <Check className="w-4 h-4 text-[var(--success)]" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateRoomCode()}
                    className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] cursor-pointer"
                    title="刷新邀请码"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">网络监听状态</span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    networkInfo?.isLanEnabled
                      ? 'bg-[var(--success)]/20 text-[var(--success)]'
                      : 'bg-[var(--bg-input)] text-[var(--text-muted)]'
                  }`}
                >
                  {networkInfo?.isLanEnabled ? `已开放局域网 (:${networkInfo.port})` : '仅本机回环 (127.0.0.1)'}
                </span>
              </div>

              {isTauriDesktop() ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggleLan}
                  className={`w-full py-2 rounded-lg font-semibold cursor-pointer ${
                    networkInfo?.isLanEnabled
                      ? 'border border-[var(--danger)]/60 text-[var(--danger)] bg-[var(--bg-input)]'
                      : 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  }`}
                >
                  {busy
                    ? '正在切换网络监听...'
                    : networkInfo?.isLanEnabled
                      ? '关闭局域网联机（切回单机）'
                      : '一键开启局域网联机 (0.0.0.0)'}
                </button>
              ) : (
                <div className="space-y-1">
                  <div className="text-[11px] text-[var(--text-muted)]">当前以浏览器开发模式运行，可在项目根目录运行：</div>
                  <div className="flex items-center justify-between gap-2 rounded bg-[var(--bg-input)] border border-[var(--border)] px-2 py-1 font-mono">
                    <span>pnpm host:lan</span>
                    <button type="button" onClick={() => copyText('cmd', 'pnpm host:lan')} className="cursor-pointer">
                      {copiedKey === 'cmd' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Share Links */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
            <div className="font-semibold flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[var(--accent)]" />
              发给同学的浏览器直连链接（同学无需安装任何软件）
            </div>
            {!networkInfo?.isLanEnabled && (
              <div className="text-[11px] text-[var(--warning)]">
                提示：当前仅监听 `127.0.0.1`，开启上方「局域网联机」或运行 `pnpm host:lan` 后，下方链接即可从外部设备直接访问。
              </div>
            )}
            {allJoinUrls.length === 0 ? (
              <div className="text-[var(--text-muted)]">未检测到可用外部 IPv4 网卡地址。</div>
            ) : (
              <div className="space-y-2">
                {allJoinUrls.map((item, idx) => (
                  <div
                    key={item.url}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                      <div className="font-mono text-[var(--text-main)] truncate">{item.url}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`url_${idx}`, item.url)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border)] hover:border-[var(--accent)] shrink-0 cursor-pointer"
                    >
                      {copiedKey === `url_${idx}` ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>复制链接</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1">
              • 宿舍同 Wi-Fi 若连不通，请确认 Windows 防火墙允许 <code>node.exe</code> 在“专用网络”放行端口，或改用手机热点 / <strong>Tailscale / EasyTier / ZeroTier</strong> 虚拟局域网。<br />
              • 建议仅与信任的好友通过局域网或虚拟局域网联机，不要将未加密的本地服务直接暴露给陌生公网。
            </div>
          </div>

          {/* Seats & Online Status */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--accent)]" />
                房间席位与在线同学 ({onlineMembers.length} 在线 · {readyCount} 已准备)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleReady}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                    selfReady
                      ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)]'
                      : 'border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)]'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {selfReady ? '我已准备 ✓' : '标记我已准备'}
                </button>
                <button
                  type="button"
                  onClick={() => void exportSessionLog('html')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  导出 HTML 战报
                </button>
                <button
                  type="button"
                  onClick={() => void exportSessionLog('markdown')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  导出 MD 战报
                </button>
              </div>
            </div>
            {playerSeatCount <= 1 && (
              <div className="rounded-lg border border-[var(--info)]/35 bg-[var(--info)]/10 px-2.5 py-1.5 text-[11px] text-[var(--text-main)]">
                提示：当前战役只有 {playerSeatCount} 张预设角色卡；好友加入时可直接「新建角色」入团，你也可以在顶部「模组库」开启内置 3–4 张预设卡的多人世界观。
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allSeats.map((s) => {
                const onlineMatch = onlineMembers.find((m) => m.seatId === s.id);
                const isOnline = Boolean(onlineMatch);
                const isReady = Boolean(onlineMatch?.ready);
                const inv = s.actorId ? campaignState?.projectedState.investigators[s.actorId] : undefined;
                return (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-medium truncate flex items-center gap-1.5">
                        <Laptop className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span>{s.name}</span>
                        {inv && <span className="text-[10px] text-[var(--text-muted)] font-normal truncate">({inv.occupation})</span>}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {s.role === 'gm' ? '主持人席位' : s.role === 'ai_npc' ? 'AI 队友' : s.claimedBy ? `玩家: ${s.claimedBy}` : '待认领预设卡'}
                      </div>
                      {inv?.notes && (
                        <div className="text-[10px] text-[var(--text-muted)] line-clamp-1">{inv.notes}</div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-1">
                        {s.role === 'player' && s.claimedBy && (
                          <button
                            type="button"
                            onClick={() => void releaseSeat(s.id)}
                            className="px-2 py-0.5 rounded border border-[var(--danger)]/50 text-[var(--danger)] hover:bg-[var(--danger)]/10 text-[10px] cursor-pointer"
                            title="踢出/释放该席位并注销其旧令牌"
                          >
                            释放
                          </button>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            isOnline ? 'bg-[var(--success)]/20 text-[var(--success)]' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                          }`}
                        >
                          {isOnline ? '在线' : '离线'}
                        </span>
                      </div>
                      {isReady && (
                        <span className="px-1.5 py-0.2 rounded bg-[var(--success)]/15 text-[var(--success)] text-[10px] font-medium">
                          ✓ 已准备
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
