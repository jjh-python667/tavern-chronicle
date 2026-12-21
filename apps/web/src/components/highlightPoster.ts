import type { SessionRecap } from '@tavern/core/browser';
import { APP_ICON_URL } from '../utils/artworkManifest';

export function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    const next = line + ch;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = ch.trim() ? ch : '';
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

function rulesetBadge(id: string) {
  if (id.includes('dnd')) return 'D&D 5e';
  if (id.includes('coc')) return 'CoC 7e';
  return '自由规则';
}

function loadIcon(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = APP_ICON_URL;
  });
}

function starBadge(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#c4a574';
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI / 4) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? 28 : 12;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderHighlightPoster(input: { name: string; ruleset: string; recap: SessionRecap }): Promise<HTMLCanvasElement> {
  const width = 1080;
  const pad = 72;
  const inner = width - pad * 2;
  const awards = input.recap.awards.slice(0, 8);
  const highlights = input.recap.highlights.slice(0, 5);
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) throw new Error('无法绘制海报');
  const awardLines = awards.map((award) => {
    measure.font = '26px sans-serif';
    const title = wrapCanvasText(measure, `${award.badge} ${award.title} · ${award.actorName}`, inner / 2 - 36);
    measure.font = '20px sans-serif';
    const metric = wrapCanvasText(measure, award.metric, inner / 2 - 36);
    return { title, metric, height: 28 + title.length * 32 + metric.length * 26 };
  });
  const beatLines = (highlights.length > 0 ? highlights : [{ title: '这一局还没掷出高光', detail: '下次把关键检定和线索留在桌上。' }]).map((beat) => {
    measure.font = '26px sans-serif';
    const title = wrapCanvasText(measure, beat.title, inner - 80);
    measure.font = '22px sans-serif';
    const detail = wrapCanvasText(measure, beat.detail, inner - 80);
    return { title, detail, height: 24 + title.length * 34 + detail.length * 30 };
  });
  const awardRows = Math.ceil(awardLines.length / 2);
  let awardHeight = 70;
  for (let row = 0; row < awardRows; row += 1) {
    const left = awardLines[row * 2];
    const right = awardLines[row * 2 + 1];
    awardHeight += Math.max(left?.height ?? 0, right?.height ?? 0) + 16;
  }
  const beatHeight = beatLines.reduce((sum, beat) => sum + beat.height + 18, 80);
  const height = 560 + awardHeight + beatHeight + 80;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法绘制海报');
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#16324a');
  sky.addColorStop(1, '#0b1c2c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#c4a574';
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, width - 56, height - 56);
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);
  for (const [x, y] of [[64, 64], [width - 64, 64], [64, height - 64], [width - 64, height - 64]] as const) {
    starBadge(ctx, x, y);
  }
  const icon = await loadIcon();
  if (icon) ctx.drawImage(icon, width / 2 - 36, 78, 72, 72);
  else starBadge(ctx, width / 2, 114);
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 48px serif';
  ctx.textAlign = 'center';
  const nameLines = wrapCanvasText(ctx, input.name, inner - 40);
  let y = icon ? 190 : 170;
  for (const line of nameLines) {
    ctx.fillText(line, width / 2, y);
    y += 56;
  }
  ctx.fillStyle = '#c4a574';
  ctx.font = '26px sans-serif';
  const when = new Date().toLocaleString('zh-CN', { hour12: false });
  ctx.fillText(`${rulesetBadge(input.ruleset)} · 第 ${input.recap.round} 回合 · ${when}`, width / 2, y + 8);
  y += 70;
  ctx.textAlign = 'left';
  const totals = input.recap.totals;
  const rate = totals.checks > 0 ? Math.round((totals.successes / totals.checks) * 100) : 0;
  const cards = [
    ['检定成功率', `${rate}%`],
    ['大成功 / 大失败', `${totals.criticals} / ${totals.fumbles}`],
    ['伤害 / 治疗', `${totals.damageDealt} / ${totals.healingDone}`],
    ['线索 / 破案', `${totals.cluesFound} / ${totals.deductionsSolved ?? 0}`]
  ];
  cards.forEach((card, index) => {
    const col = index % 4;
    const x = pad + col * ((inner) / 4);
    ctx.fillStyle = '#123044';
    ctx.strokeStyle = '#c4a574';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, inner / 4 - 12, 92, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '18px sans-serif';
    ctx.fillText(card[0], x + 14, y + 32);
    ctx.fillStyle = '#f3e6c8';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(card[1], x + 14, y + 70);
  });
  y += 130;
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 32px serif';
  ctx.fillText('授勋', pad, y);
  y += 24;
  for (let row = 0; row < awardRows; row += 1) {
    const pair = [awardLines[row * 2], awardLines[row * 2 + 1]].filter(Boolean);
    const rowHeight = Math.max(...pair.map((item) => item.height));
    pair.forEach((item, index) => {
      const x = pad + index * (inner / 2);
      ctx.fillStyle = '#123044';
      ctx.strokeStyle = '#c4a574';
      ctx.beginPath();
      ctx.roundRect(x, y, inner / 2 - 16, rowHeight, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f3e6c8';
      ctx.font = '26px sans-serif';
      item.title.forEach((line, lineIndex) => ctx.fillText(line, x + 16, y + 36 + lineIndex * 32));
      ctx.fillStyle = '#c4a574';
      ctx.font = '20px sans-serif';
      item.metric.forEach((line, lineIndex) => ctx.fillText(line, x + 16, y + 36 + item.title.length * 32 + lineIndex * 26));
    });
    y += rowHeight + 16;
  }
  y += 20;
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 32px serif';
  ctx.fillText('高光', pad, y);
  y += 36;
  for (const beat of beatLines) {
    ctx.fillStyle = '#c4a574';
    ctx.beginPath();
    ctx.arc(pad + 10, y + 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e6c8';
    ctx.font = '26px sans-serif';
    beat.title.forEach((line, index) => ctx.fillText(line, pad + 32, y + index * 34));
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '22px sans-serif';
    beat.detail.forEach((line, index) => ctx.fillText(line, pad + 32, y + beat.title.length * 34 + 8 + index * 30));
    y += beat.height + 18;
  }
  ctx.fillStyle = '#c4a574';
  ctx.font = '22px serif';
  ctx.textAlign = 'center';
  ctx.fillText('跑团编年史 · TRPG Chronicle — 每一枚骰子都有回响', width / 2, height - 64);
  ctx.textAlign = 'left';
  return canvas;
}

export async function saveHighlightPoster(input: { name: string; ruleset: string; recap: SessionRecap }) {
  const canvas = await renderHighlightPoster(input);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob || blob.size < 32) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${input.name}-高光海报.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
