import { toast } from '../components/Feedback';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { getDeductionDifficultyMeta, getPlayStyleMeta } from '@tavern/core/browser';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Globe,
  HelpCircle,
  Laptop,
  Loader2,
  Lock,
  Megaphone,
  QrCode,
  RefreshCw,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Tv,
  Unlock,
  Users,
  Wifi,
  X
} from 'lucide-react';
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
    wsStatus,
    wsLatencyMs,
    selfReady,
    turnSpotlight,
    toggleReady,
    resetAllReady,
    setTurnSpotlight,
    fetchRoomAndNetwork,
    rotateRoomCode,
    toggleRoomAllowJoin,
    installQuickTunnel,
    startQuickTunnel,
    stopQuickTunnel,
    releaseSeat,
    toggleLanMode,
    exportSessionLog
  } = useAppStore();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockBusy, setLockBusy] = useState(false);
  const [tunnelBusy, setTunnelBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [selectedUrlIdx, setSelectedUrlIdx] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [displayQrDataUrl, setDisplayQrDataUrl] = useState<string>('');
  const [showDisplayQr, setShowDisplayQr] = useState(false);

  useEffect(() => {
    void fetchRoomAndNetwork().catch((e) => {
      setErrMsg(e instanceof Error ? e.message : '加载房间信息失败');
    });
  }, [fetchRoomAndNetwork]);

  const copyText = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      toast(key === 'code' ? '邀请码已复制' : '已复制到剪贴板');
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } else {
      toast('请手动复制', 'warning');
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
  const allowJoin = roomInfo?.allowJoin ?? true;
  const tunnel = networkInfo?.tunnel;
  const allJoinUrls = [
    ...(tunnel?.state === 'running' && tunnel.publicUrl
      ? [{ label: '🌐 异地免装直连 (Cloudflare 临时加密 HTTPS)', url: `${tunnel.publicUrl}/?join=${roomCode}` }]
      : []),
    ...(networkInfo?.virtualLanUrls ?? []).map((u) => ({ label: '异地组网 (Tailscale / 虚拟局域网)', url: `${u}/?join=${roomCode}` })),
    ...(networkInfo?.lanUrls ?? []).map((u) => ({ label: '同 Wi-Fi / 宿舍局域网', url: `${u}/?join=${roomCode}` }))
  ];

  const handleStartOrInstallTunnel = async () => {
    setTunnelBusy(true);
    setErrMsg(null);
    try {
      let cur = tunnel;
      if (!cur?.binaryAvailable) {
        cur = await installQuickTunnel();
        if (!cur.binaryAvailable) {
          if (cur.error) setErrMsg(cur.error);
          return;
        }
      }
      const started = await startQuickTunnel();
      if (started.state === 'running') {
        setSelectedUrlIdx(0);
      } else if (started.error) {
        setErrMsg(started.error);
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '开启公网穿透失败');
    } finally {
      setTunnelBusy(false);
    }
  };

  const handleStopTunnel = async () => {
    setTunnelBusy(true);
    setErrMsg(null);
    try {
      await stopQuickTunnel();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '停止公网穿透失败');
    } finally {
      setTunnelBusy(false);
    }
  };
  const fallbackJoinUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?join=${roomCode}` : `http://127.0.0.1:3456/?join=${roomCode}`;
  const activeShareUrl = allJoinUrls[selectedUrlIdx]?.url ?? allJoinUrls[0]?.url ?? fallbackJoinUrl;
  const activeShareOrigin = activeShareUrl.replace(/\/\?join=.*$/, '');
  const remoteDisplayUrl = `${activeShareOrigin}/?display=1&room=${roomCode}`;
  const localDisplayUrl =
    typeof window !== 'undefined' && campaignState
      ? `${window.location.origin}/?display=1&campaignId=${encodeURIComponent(campaignState.campaign.id)}`
      : remoteDisplayUrl;

  useEffect(() => {
    if (!roomCode || roomCode === '------') return;
    let alive = true;
    QRCode.toDataURL(activeShareUrl, {
      width: 144,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#ffffff' }
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [activeShareUrl, roomCode]);

  useEffect(() => {
    if (!showDisplayQr || !roomCode || roomCode === '------') return;
    let alive = true;
    QRCode.toDataURL(remoteDisplayUrl, {
      width: 136,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#ffffff' }
    })
      .then((url) => {
        if (alive) setDisplayQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setDisplayQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [showDisplayQr, remoteDisplayUrl, roomCode]);

  const handleToggleAllowJoin = async () => {
    setLockBusy(true);
    setErrMsg(null);
    try {
      await toggleRoomAllowJoin(!allowJoin);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '更新房间加入权限失败');
    } finally {
      setLockBusy(false);
    }
  };

  const buildInviteText = () => {
    const camp = campaignState?.campaign;
    const style = getPlayStyleMeta(camp?.playStyle);
    const rulesetLabel = camp?.rulesetPackId === 'dnd5e-subset' ? 'D&D 5e' : 'CoC 7e';
    const hostMode = camp?.mode === 'human_gm' ? '真人 KP 主持' : 'AI-GM 主持';
    return [
      `🎲 快来一起跑团！《${camp?.name ?? '跑团编年史'}》`,
      `规则与模式：${rulesetLabel} · ${hostMode} · ${style.badge} ${style.name}`,
      `房间邀请码：${roomCode}`,
      `手机 / 电脑浏览器直连（免安装）：${activeShareUrl}`
    ].join('\n');
  };

  const allSeats = roomInfo?.seats ?? campaignState?.seats ?? [];
  const playerSeatCount = allSeats.filter((s) => s.role === 'player').length;
  const readyCount = onlineMembers.filter((m) => m.ready).length;

  return (
    <div className="desk-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label="跑团房间" className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="relative shrink-0 px-5 py-3.5 border-b border-[var(--border)] flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">跑团房间与局域网联机</h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                wsStatus === 'connected'
                  ? 'border-[var(--success)]/45 bg-[var(--success)]/12 text-[var(--success)]'
                  : 'border-[var(--warning)]/45 bg-[var(--warning)]/12 text-[var(--warning)]'
              }`}
            >
              {wsStatus === 'connected' ? `已连${wsLatencyMs ? ` · ${wsLatencyMs}ms` : ''}` : '重连中'}
            </span>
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] truncate">当前战役邀请码（{campaignState?.campaign.name}）</span>
                <button
                  type="button"
                  disabled={lockBusy}
                  onClick={() => void handleToggleAllowJoin()}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold cursor-pointer shrink-0 disabled:opacity-50 ${
                    allowJoin
                      ? 'border-[var(--success)]/50 bg-[var(--success)]/12 text-[var(--success)]'
                      : 'border-[var(--danger)]/50 bg-[var(--danger)]/12 text-[var(--danger)]'
                  }`}
                  title={allowJoin ? '当前允许新好友通过邀请码加入（点击锁定房间）' : '房间已锁定，禁止新访客加入（点击重新开放）'}
                >
                  {allowJoin ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {allowJoin ? '开放加入' : '已锁定'}
                </button>
              </div>
              {(() => {
                const diffMeta = getDeductionDifficultyMeta(campaignState?.campaign.deductionDifficulty);
                const dirOn =
                  campaignState?.campaign.deductionDifficulty !== 'abyss_hardcore' &&
                  campaignState?.campaign.directorEnabled !== false;
                return (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[var(--text-main)]">
                      {diffMeta.badge} {diffMeta.name}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[var(--text-muted)]">
                      动态导演：{dirOn ? '开启' : '关闭'}
                    </span>
                  </div>
                );
              })()}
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
                    onClick={() => {
                      if (window.confirm('重置邀请码将使旧二维码和旧链接立即失效，确认继续吗？')) {
                        rotateRoomCode();
                      }
                    }}
                    className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] cursor-pointer"
                    title="刷新邀请码"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText('invite_card', buildInviteText())}
                className="w-full py-1.5 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'invite_card' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                    已复制开黑邀请文案（可直接发微信 / QQ）
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    一键复制微信 / QQ 开黑邀请文案
                  </>
                )}
              </button>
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

          {/* Optional One-Click Remote Internet Tunnel (Cloudflare Quick Tunnel) */}
          <div className="rounded-xl border border-[var(--info)]/40 bg-[var(--info)]/6 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-[var(--info)] inline-flex items-center gap-1.5">
                <Cloud className="w-4 h-4 shrink-0" />
                <span>异地好友免装软件直连（Cloudflare 临时加密通道）</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  tunnel?.state === 'running'
                    ? 'bg-[var(--success)]/20 text-[var(--success)]'
                    : 'bg-[var(--bg-input)] text-[var(--text-muted)]'
                }`}
              >
                {tunnel?.state === 'running'
                  ? '公网加密运行中'
                  : tunnelBusy || tunnel?.state === 'starting' || tunnel?.state === 'installing'
                    ? '正在启动...'
                    : tunnel?.binaryAvailable
                      ? '就绪 · 未开启'
                      : '需自动下载组件'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              异地朋友没装 Tailscale？一键拉起 Cloudflare 临时随机 HTTPS 隧道，朋友点开链接或扫码即可直接进房！关闭通道或退出软件后链接立即销毁，且远程访客严格只能凭邀请码认领玩家席位。
            </p>
            {tunnel?.error && (
              <div className="text-[11px] text-[var(--warning)]">{tunnel.error}</div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {tunnel?.state === 'running' ? (
                <button
                  type="button"
                  disabled={tunnelBusy}
                  onClick={() => void handleStopTunnel()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--danger)]/60 bg-[var(--danger)]/12 text-[var(--danger)] hover:bg-[var(--danger)]/20 font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  <Square className="w-3 h-3 fill-current" />
                  停止公网加密通道
                </button>
              ) : (
                <button
                  type="button"
                  disabled={tunnelBusy}
                  onClick={() => void handleStartOrInstallTunnel()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--info)] text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  {tunnelBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                  {tunnelBusy
                    ? '正在安装/分配随机域名...'
                    : tunnel?.binaryAvailable
                      ? '一键开启异地加密直连'
                      : '自动下载组件并开启异地直连'}
                </button>
              )}
              {!tunnel?.binaryAvailable && tunnel?.installHint && (
                <button
                  type="button"
                  onClick={() => void copyText('cf_hint', tunnel.installHint)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] text-[11px] font-mono text-[var(--text-muted)] hover:border-[var(--accent)] cursor-pointer"
                  title="若自动下载因网络受限，可复制此命令在终端安装"
                >
                  {copiedKey === 'cf_hint' ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
                  <span>{tunnel.installHint}</span>
                </button>
              )}
            </div>
          </div>

          {/* Share Links + Offline QR Code */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
            <div className="font-semibold flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[var(--accent)]" />
                发给同学的浏览器直连链接 & 手机扫码直连
              </span>
              <span className="text-[10px] font-normal text-[var(--text-muted)] inline-flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5 text-[var(--accent)]" />
                离线生成 · 扫码即进房
              </span>
            </div>
            {!networkInfo?.isLanEnabled && (
              <div className="text-[11px] text-[var(--warning)]">
                提示：当前仅监听 `127.0.0.1`，开启上方「局域网联机」或运行 `pnpm host:lan` 后，下方链接与二维码即可从外部手机/电脑直接访问。
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <div className="flex-1 min-w-0 w-full space-y-2">
                {allJoinUrls.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-[var(--text-muted)] space-y-1">
                    <div>未检测到可用外部 IPv4 网卡地址，当前二维码指向本机演示链接：</div>
                    <div className="font-mono text-[11px] text-[var(--text-main)] truncate">{fallbackJoinUrl}</div>
                  </div>
                ) : (
                  allJoinUrls.map((item, idx) => {
                    const active = idx === selectedUrlIdx;
                    return (
                      <div
                        key={item.url}
                        onClick={() => setSelectedUrlIdx(idx)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                            : 'border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                            <span>{item.label}</span>
                            {active && <span className="text-[10px] text-[var(--accent)] font-semibold">· 二维码当前地址</span>}
                          </div>
                          <div className="font-mono text-[var(--text-main)] truncate">{item.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyText(`url_${idx}`, item.url);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border)] hover:border-[var(--accent)] shrink-0 cursor-pointer"
                        >
                          {copiedKey === `url_${idx}` ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>复制</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {qrDataUrl && (
                <div className="shrink-0 self-center sm:self-start flex flex-col items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] p-2">
                  <img
                    src={qrDataUrl}
                    alt="手机扫码直连跑团房间二维码"
                    className="w-28 h-28 rounded-md bg-white p-1"
                  />
                  <span className="text-[10px] text-[var(--text-muted)]">手机扫码免输地址</span>
                </div>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1">
              • 宿舍同 Wi-Fi 若连不通，请确认 Windows 防火墙允许 <code>node.exe</code> 在“专用网络”放行端口，或改用手机热点 / <strong>Tailscale / EasyTier / ZeroTier</strong> 虚拟局域网。<br />
              • 全部好友入座后，可点击上方「开放加入 → 已锁定」防止无关访客误入。
            </div>
          </div>

          {/* Public Theater Display Screen Card (Zero GM Spoilers) */}
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/8 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
                <Tv className="w-4 h-4 shrink-0" />
                <span>剧场公共屏（宿舍投屏 / iPad 观战 · 零 KP 剧透）</span>
              </div>
              <button
                type="button"
                onClick={() => setShowDisplayQr((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] text-[11px] hover:border-[var(--accent)] cursor-pointer"
              >
                <QrCode className="w-3 h-3 text-[var(--accent)]" />
                {showDisplayQr ? '收起投屏码' : '显示投屏码'}
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              适合把电视 / 副屏 / 平板当作线下桌面公共屏幕，只同步公开旁白、公开掷骰、队友状态与战争迷雾后的战术地图；暗骰、隐藏怪物和私聊绝不泄密。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.open(localDisplayUrl, '_blank', 'noopener')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                本机弹出公共屏
              </button>
              <button
                type="button"
                onClick={() => void copyText('display_url', remoteDisplayUrl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-xs cursor-pointer"
              >
                {copiedKey === 'display_url' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                复制电视 / iPad 投屏链接
              </button>
            </div>
            {showDisplayQr && displayQrDataUrl && (
              <div className="pt-2 flex items-center gap-3">
                <img src={displayQrDataUrl} alt="剧场公共屏投屏二维码" className="w-24 h-24 rounded-lg bg-white p-1 border border-[var(--border)]" />
                <div className="min-w-0 space-y-1 text-[11px]">
                  <div className="font-medium text-[var(--text-main)]">iPad / 电视扫码即刻进入无剧透公共屏</div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)] truncate">{remoteDisplayUrl}</div>
                </div>
              </div>
            )}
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
                  onClick={() => resetAllReady()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--warning)] text-[11px] cursor-pointer"
                  title="清空全桌准备状态，发起新一轮集合确认"
                >
                  <RotateCcw className="w-3 h-3" />
                  重置准备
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
                        {s.role === 'player' && (
                          <button
                            type="button"
                            onClick={() => {
                              const isSpot = turnSpotlight?.targetSeatId === s.id;
                              setTurnSpotlight(isSpot ? null : s.id, s.claimedBy || s.name);
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[10px] inline-flex items-center gap-0.5 cursor-pointer ${
                              turnSpotlight?.targetSeatId === s.id
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                                : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                            }`}
                            title={turnSpotlight?.targetSeatId === s.id ? '取消当前行动点名' : '全桌高亮提醒：轮到该玩家行动'}
                          >
                            <Megaphone className="w-2.5 h-2.5" />
                            {turnSpotlight?.targetSeatId === s.id ? '行动中' : '点名'}
                          </button>
                        )}
                        {s.role === 'player' && s.claimedBy && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`确认释放该席位并移出「${s.claimedBy || s.name}」吗？对方将立即断开连接。`)) {
                                void releaseSeat(s.id);
                              }
                            }}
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
