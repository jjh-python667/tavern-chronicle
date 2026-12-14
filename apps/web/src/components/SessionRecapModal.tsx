import { useEffect, useMemo, useState } from 'react';
import { buildSessionRecap, type SessionRecap } from '@tavern/core/browser';
import { Award, Download, Eye, EyeOff, Sparkles, Trophy, X } from 'lucide-react';
import { AvatarBadge } from './AvatarBadge';
import { useAppStore } from '../store/useAppStore';
import { APP_ICON_URL } from '../utils/artworkManifest';

function rulesetBadge(id: string) {
  if (id.includes('dnd')) return 'D&D 5e 奇幻冒险';
  if (id.includes('coc')) return 'CoC 7e 调查团';
  return '自由叙事规则';
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let line = '';
  for (const ch of clean) {
    const candidate = line + ch;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = candidate;
    }
  }
  const consumed = lines.join('').length + line.length;
  if (consumed < clean.length && lines.length === maxLines - 1) {
    let tail = line;
    while (tail.length > 1 && ctx.measureText(`${tail}…`).width > maxWidth) {
      tail = tail.slice(0, -1);
    }
    lines.push(`${tail}…`);
  } else if (line) {
    lines.push(line);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
  ctx.fill();
}

function loadBrandIcon(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 900);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = APP_ICON_URL;
  });
}

export async function renderHighlightPosterCanvas(input: {
  name: string;
  ruleset: string;
  recap: SessionRecap;
  branchName?: string;
}): Promise<HTMLCanvasElement | null> {
  const width = 1080;
  const padX = 76;
  const contentW = width - padX * 2;
  const awards = input.recap.awards.slice(0, 7);
  const highlights = input.recap.highlights.slice(0, 5);
  const beats =
    highlights.length > 0
      ? highlights
      : [{ id: 'empty', title: '冒险序幕刚刚拉开', detail: '完成关键检定、战斗交锋或线索破译后，本场名场面将自动铭刻于此。' }];

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return null;

  mctx.font = 'bold 48px "Songti SC", "Noto Serif SC", Georgia, serif';
  const titleLines = wrapCanvasText(mctx, input.name, contentW - 120, 2);

  // Compute 2-column award card heights
  const awardColGap = 20;
  const awardColW = (contentW - awardColGap) / 2;
  const awardLayouts = awards.map((award) => {
    mctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    const headerLines = wrapCanvasText(mctx, `${award.badge} ${award.title}`, awardColW - 44, 2);
    mctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
    const metricLines = wrapCanvasText(mctx, award.metric, awardColW - 44, 2);
    const summaryLines = wrapCanvasText(mctx, award.summary, awardColW - 44, 2);
    const h = 58 + headerLines.length * 32 + metricLines.length * 26 + summaryLines.length * 26 + 24;
    return { award, headerLines, metricLines, summaryLines, h };
  });

  const awardRowHeights: number[] = [];
  for (let i = 0; i < awardLayouts.length; i += 2) {
    const leftH = awardLayouts[i].h;
    const rightH = awardLayouts[i + 1]?.h ?? 0;
    awardRowHeights.push(Math.max(leftH, rightH));
  }
  const awardsSectionH =
    awardLayouts.length > 0
      ? 62 + awardRowHeights.reduce((sum, h) => sum + h, 0) + Math.max(0, awardRowHeights.length - 1) * 18 + 30
      : 0;

  const beatLayouts = beats.map((beat) => {
    mctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    const headLines = wrapCanvasText(mctx, beat.title, contentW - 64, 2);
    mctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
    const detailLines = wrapCanvasText(mctx, beat.detail, contentW - 64, 3);
    const h = 24 + headLines.length * 30 + detailLines.length * 28 + 22;
    return { beat, headLines, detailLines, h };
  });
  const beatsSectionH =
    62 + beatLayouts.reduce((sum, item) => sum + item.h, 0) + Math.max(0, beatLayouts.length - 1) * 14 + 28;

  const headerH = 128 + titleLines.length * 58 + 36;
  const statsH = 136;
  const footerH = 112;
  const height = Math.max(820, headerH + statsH + awardsSectionH + beatsSectionH + footerH);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep midnight gradient backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#071320');
  bgGrad.addColorStop(0.5, '#0e1e30');
  bgGrad.addColorStop(1, '#08111c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient vignette glow at top
  const topGlow = ctx.createRadialGradient(width * 0.5, 110, 40, width * 0.5, 140, 560);
  topGlow.addColorStop(0, 'rgba(201, 166, 107, 0.14)');
  topGlow.addColorStop(1, 'rgba(201, 166, 107, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, 620);

  // Double antique brass frame
  ctx.strokeStyle = '#c9a66b';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, width - 56, height - 56);
  ctx.strokeStyle = 'rgba(201, 166, 107, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Corner brass diamonds
  ctx.fillStyle = '#d8b77c';
  for (const [cx, cy] of [
    [42, 42],
    [width - 42, 42],
    [42, height - 42],
    [width - 42, height - 42]
  ]) {
    drawDiamond(ctx, cx, cy, 7);
  }

  // Brand emblem (top right)
  const brandIcon = await loadBrandIcon();
  const iconX = width - padX - 88;
  const iconY = 78;
  if (brandIcon) {
    ctx.save();
    drawRoundedRect(ctx, iconX, iconY, 88, 88, 18);
    ctx.clip();
    ctx.drawImage(brandIcon, iconX, iconY, 88, 88);
    ctx.restore();
    ctx.strokeStyle = 'rgba(216, 183, 124, 0.7)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, iconX, iconY, 88, 88, 18);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#c9a66b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(iconX + 44, iconY + 44, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c9a66b';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('D20', iconX + 44, iconY + 52);
    ctx.textAlign = 'left';
  }

  // Header metadata + wrapped title
  ctx.fillStyle = '#c9a66b';
  ctx.font = '600 20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`TRPG CHRONICLE · ${rulesetBadge(input.ruleset)}`, padX, 102);

  let y = 160;
  ctx.fillStyle = '#f6ebd2';
  ctx.font = 'bold 48px "Songti SC", "Noto Serif SC", Georgia, serif';
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 58;
  }

  ctx.fillStyle = '#9bb0c7';
  ctx.font = '21px "PingFang SC", "Microsoft YaHei", sans-serif';
  const metaText = `${input.branchName ? `分支：${input.branchName} · ` : ''}共推进 ${input.recap.round} 回合 · ${new Date().toLocaleDateString('zh-CN')}`;
  ctx.fillText(metaText, padX, y + 6);
  y += 38;

  // 4-card stats row
  const totals = input.recap.totals;
  const successRate = totals.checks > 0 ? Math.round((totals.successes / totals.checks) * 100) : 0;
  const statCards = [
    { label: '规则检定', val: `${totals.checks} 次`, sub: `成功率 ${successRate}%` },
    { label: '大成 / 大败', val: `${totals.criticals} / ${totals.fumbles}`, sub: '命运时刻' },
    { label: '伤害 / 治疗', val: `${totals.damageDealt} / ${totals.healingDone}`, sub: '攻防贡献' },
    { label: '公开线索', val: `${totals.cluesFound} 条`, sub: `理智损失 ${totals.sanLost}` }
  ];
  const statGap = 16;
  const statW = (contentW - statGap * 3) / 4;
  statCards.forEach((sc, idx) => {
    const sx = padX + idx * (statW + statGap);
    drawRoundedRect(ctx, sx, y, statW, 106, 14);
    ctx.fillStyle = 'rgba(255, 248, 232, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 166, 107, 0.32)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = '#9bb0c7';
    ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(sc.label, sx + 18, y + 30);

    ctx.fillStyle = '#f2d395';
    ctx.font = 'bold 30px ui-monospace, Consolas, monospace';
    ctx.fillText(sc.val, sx + 18, y + 68);

    ctx.fillStyle = '#7f95ad';
    ctx.font = '16px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(sc.sub, sx + 18, y + 94);
  });
  y += statsH;

  // Section 1: Tabletop Medals (2-column grid)
  if (awardLayouts.length > 0) {
    ctx.fillStyle = '#f2d395';
    ctx.font = 'bold 30px "Songti SC", "Noto Serif SC", Georgia, serif';
    ctx.fillText('✦ 本场荣誉授勋', padX, y + 32);
    ctx.strokeStyle = 'rgba(201, 166, 107, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX + 228, y + 22);
    ctx.lineTo(width - padX, y + 22);
    ctx.stroke();
    y += 58;

    let rowIdx = 0;
    for (let i = 0; i < awardLayouts.length; i += 2) {
      const rowH = awardRowHeights[rowIdx++];
      for (let col = 0; col < 2; col++) {
        const item = awardLayouts[i + col];
        if (!item) continue;
        const cx = padX + col * (awardColW + awardColGap);
        drawRoundedRect(ctx, cx, y, awardColW, rowH, 14);
        ctx.fillStyle = 'rgba(201, 166, 107, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(201, 166, 107, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Winner pill
        const winnerText = item.award.actorName;
        ctx.font = '600 18px "PingFang SC", "Microsoft YaHei", sans-serif';
        const pillW = Math.min(180, ctx.measureText(winnerText).width + 26);
        drawRoundedRect(ctx, cx + awardColW - pillW - 18, y + 16, pillW, 30, 15);
        ctx.fillStyle = 'rgba(242, 211, 149, 0.16)';
        ctx.fill();
        ctx.fillStyle = '#f6ebd2';
        ctx.fillText(winnerText, cx + awardColW - pillW - 5, y + 37);

        let cy = y + 40;
        ctx.fillStyle = '#f6ebd2';
        ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
        for (const hl of item.headerLines) {
          ctx.fillText(hl, cx + 22, cy);
          cy += 32;
        }
        cy += 4;
        ctx.fillStyle = '#e5be76';
        ctx.font = '600 20px "PingFang SC", "Microsoft YaHei", sans-serif';
        for (const ml of item.metricLines) {
          ctx.fillText(ml, cx + 22, cy);
          cy += 26;
        }
        ctx.fillStyle = '#a7bad0';
        ctx.font = '19px "PingFang SC", "Microsoft YaHei", sans-serif';
        for (const sl of item.summaryLines) {
          ctx.fillText(sl, cx + 22, cy);
          cy += 26;
        }
      }
      y += rowH + 18;
    }
    y += 12;
  }

  // Section 2: Highlights timeline
  ctx.fillStyle = '#f2d395';
  ctx.font = 'bold 30px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillText('✦ 跑团名场面回放', padX, y + 32);
  ctx.strokeStyle = 'rgba(201, 166, 107, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 258, y + 22);
  ctx.lineTo(width - padX, y + 22);
  ctx.stroke();
  y += 58;

  for (const item of beatLayouts) {
    drawRoundedRect(ctx, padX, y, contentW, item.h, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 176, 199, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Left antique brass spine
    drawRoundedRect(ctx, padX, y, 6, item.h, 3);
    ctx.fillStyle = '#c9a66b';
    ctx.fill();

    let by = y + 34;
    ctx.fillStyle = '#f6ebd2';
    ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    for (const hl of item.headLines) {
      ctx.fillText(hl, padX + 26, by);
      by += 30;
    }
    ctx.fillStyle = '#a9bcd1';
    ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
    for (const dl of item.detailLines) {
      ctx.fillText(dl, padX + 26, by);
      by += 28;
    }
    y += item.h + 14;
  }

  // Footer signature
  const footY = height - 66;
  ctx.strokeStyle = 'rgba(201, 166, 107, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, footY - 26);
  ctx.lineTo(width - padX, footY - 26);
  ctx.stroke();

  ctx.fillStyle = '#c9a66b';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('跑团编年史 · TRPG Chronicle', padX, footY + 2);
  ctx.fillStyle = '#7f95ad';
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('所有高光均来自本场公开时间线 · 无剧透安全留念', width - padX, footY + 2);
  ctx.textAlign = 'left';

  return canvas;
}

export async function saveHighlightPoster(input: {
  name: string;
  ruleset: string;
  recap: SessionRecap;
  branchName?: string;
}) {
  const canvas = await renderHighlightPosterCanvas(input);
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (!blob || blob.size < 32) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${input.name}-高光海报.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

export function SessionRecapModal({ onClose }: { onClose: () => void }) {
  const { campaignState, exportSessionLog } = useAppStore();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const recap = useMemo(() => {
    if (!campaignState) return null;
    const allVisibleEvents = campaignState.timeline.flatMap((t) => t.events);
    return buildSessionRecap(allVisibleEvents, campaignState.projectedState);
  }, [campaignState]);

  if (!campaignState || !recap) return null;

  const successRate =
    recap.totals.checks > 0 ? Math.round((recap.totals.successes / recap.totals.checks) * 100) : 0;

  const handleTogglePreview = async () => {
    if (previewUrl) {
      setPreviewUrl(null);
      return;
    }
    setPreviewBusy(true);
    try {
      const canvas = await renderHighlightPosterCanvas({
        name: campaignState.campaign.name,
        ruleset: campaignState.campaign.rulesetPackId,
        branchName: campaignState.activeBranch.name,
        recap
      });
      if (canvas) setPreviewUrl(canvas.toDataURL('image/png'));
    } finally {
      setPreviewBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-recap-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-5 h-5 shrink-0" style={{ color: 'var(--warning)' }} />
            <div className="min-w-0">
              <h2 id="session-recap-title" className="text-base font-bold truncate">
                本场高光与桌游称号 · {campaignState.campaign.name}
              </h2>
              <div className="text-[11px] text-[var(--text-muted)]">
                分支：{campaignState.activeBranch.name} · 共推进 {recap.round} 回合
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭高光战报"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {/* Totals Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: '规则检定', val: `${recap.totals.checks} 次`, sub: `成功率 ${successRate}%` },
              { label: '大成功 / 大失败', val: `${recap.totals.criticals} / ${recap.totals.fumbles}`, sub: '戏剧时刻' },
              { label: '累计伤害 / 治疗', val: `${recap.totals.damageDealt} / ${recap.totals.healingDone}`, sub: '攻防贡献' },
              { label: '公开线索 / 掉SAN', val: `${recap.totals.cluesFound} / ${recap.totals.sanLost}`, sub: '探索与代价' }
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-center space-y-0.5"
              >
                <div className="text-[10px] text-[var(--text-muted)]">{card.label}</div>
                <div className="text-base font-mono font-bold text-[var(--accent)]">{card.val}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{card.sub}</div>
              </div>
            ))}
          </div>

          {previewUrl && (
            <div className="rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--accent)]">结团典藏海报预览（1080px 高清原图）</span>
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
                >
                  收起预览
                </button>
              </div>
              <img
                src={previewUrl}
                alt={`${campaignState.campaign.name} 结团高光海报预览`}
                className="w-full max-h-[380px] object-contain rounded-lg border border-[var(--border)] bg-[#071320]"
              />
            </div>
          )}

          {/* Tabletop Awards */}
          <div className="space-y-2">
            <div className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" style={{ color: 'var(--warning)' }} />
              本场荣誉称号
            </div>
            {recap.awards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--text-muted)]">
                本场刚刚开局，完成几次技能检定、推理或治疗后，这里会自动颁发「天选之子」「厄运磁铁」「名侦探」「最佳搭档」等专属称号！
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recap.awards.map((award) => (
                  <div
                    key={award.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[var(--text-main)]">
                        {award.badge} {award.title}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-panel)] border border-[var(--border)] text-[11px] font-semibold">
                        <AvatarBadge name={award.actorName} size="xs" />
                        {award.actorName}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[var(--accent)]">{award.metric}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{award.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dramatic Highlights */}
          {recap.highlights.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                跑团名场面回放 ({recap.highlights.length})
              </div>
              <div className="space-y-1.5">
                {recap.highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 space-y-0.5"
                  >
                    <div className="font-semibold text-[var(--text-main)]">{hl.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{hl.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Actor Scoreboard */}
          {recap.actors.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-main)]">全队数据统计</div>
              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2">角色</th>
                      <th className="px-2 py-2 font-mono">检定(成/总)</th>
                      <th className="px-2 py-2 font-mono">大成/大败</th>
                      <th className="px-2 py-2 font-mono">伤害/治疗</th>
                      <th className="px-2 py-2 font-mono">SAN损/烧运</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {recap.actors.map((a) => (
                      <tr key={a.actorId} className="bg-[var(--bg-panel)]">
                        <td className="px-3 py-2 font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <AvatarBadge name={a.name} size="xs" />
                            <span>{a.name}</span>
                          </span>
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.successes}/{a.checks}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.criticals}/{a.fumbles}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.damageDealt}/{a.healingDone}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.sanLost}/{a.luckBurned}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-[11px] text-[var(--text-muted)]">
            海报与 HTML 战报均只包含公开记录，发群留念零剧透
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={previewBusy}
              onClick={() => void handleTogglePreview()}
              className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-main)] hover:border-[var(--accent)] font-medium cursor-pointer disabled:opacity-45"
            >
              {previewUrl ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {previewBusy ? '渲染中…' : previewUrl ? '隐藏预览' : '预览海报'}
            </button>
            <button
              type="button"
              data-testid="save-poster"
              onClick={() =>
                void saveHighlightPoster({
                  name: campaignState.campaign.name,
                  ruleset: campaignState.campaign.rulesetPackId,
                  branchName: campaignState.activeBranch.name,
                  recap
                })
              }
              className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold cursor-pointer hover:brightness-110"
            >
              <Download className="w-3.5 h-3.5" />
              保存高光海报 (PNG)
            </button>
            <button
              type="button"
              onClick={() => void exportSessionLog('html')}
              className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              导出 HTML 战报
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
