import { vectorArt } from '../../art/flagships';
import { getRealityLayer, type BanquetGameState, type Platform4GameState } from '@tavern/core/browser';

type Outcome = BanquetGameState | Platform4GameState;
export async function validatePng(blob: Blob | null) {
  const header = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!blob || blob.size <= 1000) throw new Error('海报数据不完整');
  const bytes = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  if (!header.every((v,i) => bytes[i] === v)) throw new Error('PNG 编码失败');
  return blob;
}

export async function renderPoster(state: Outcome) {
  if (!state.ending) throw new Error('尚未结团');
  const lot = state.moduleId === 'module_thirteenth_lot';
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d')!;
  const ink = lot ? '#190f0c' : '#10242a';
  const accent = lot ? '#e2bd77' : '#a8d5cf';
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 1200, 1500);
  const hero = new Image();
  hero.src = '/assets/artwork/flagships/poster-' + (lot ? 'thirteenth-lot' : 'platform-four') + '.jpg';
  try {
    await hero.decode();
    ctx.drawImage(hero,0,0,1200,675);
  } catch {
    // Offline copies may only have the vector artwork.
    hero.src = vectorArt(lot ? 'poster-thirteenth-lot' : 'poster-platform-four');
    await hero.decode();
    ctx.drawImage(hero,0,0,1200,675);
  }
  const shade = ctx.createLinearGradient(0,240,0,675);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(1, ink);
  ctx.fillStyle = shade;
  ctx.fillRect(0,240,1200,435);
  ctx.strokeStyle = accent;
  for (const i of [35,43]) ctx.strokeRect(i,i,1200-i*2,1500-i*2);
  function line(text: string, y: number, size = 32, color = accent) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px "Songti SC","SimSun",serif';
    ctx.fillText(text, 92, y, 1016);
  }
  line(lot ? 'XIII    /    THE LAST BANQUET' : '04    /    ARCHIVES    1998 — 1968', 548, 26);
  line(lot ? '第十三件拍品' : '白昼溺亡于第四站台', 645, 78, '#fff3dd');
  line(state.ending.title, 753, 46);
  ctx.fillStyle = accent;
  ctx.fillRect(92,802,1016,2);
  if (lot) {
    const evidence = state.lots.filter(l => l.ownerId === 'player').length + state.unlockedTestimonies.length;
    const masks = Object.values(state.npcs).filter(n => n.maskIntegrity === 0).length;
    const debt = state.pawnedAssets.filter(p => p.type === 'SECRET' && !p.isReclaimed).length;
    line('入藏证物    ' + evidence + '      /      碎面    ' + masks + '      /      银皿苏醒    ' + state.platterAwakening + ' / 10',905,38);
    state.ending.epilogueHighlights.slice(0,4).forEach((s,i) => line(s, 1000+i*58,30,'#eddcca'));
    if (debt) {
      ctx.save();
      ctx.translate(985,1300);
      ctx.rotate(-0.23);
      ctx.fillStyle = '#921d2e';
      for (const r of [112,95,89]) {
        ctx.beginPath();
        ctx.arc(0,0,r,0,Math.PI*2);
        if (r===112) ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe4c8';
      ctx.font = 'bold 30px SimSun';
      ctx.fillText('未赎回',-45,-7);
      ctx.fillText('秘契 × ' + debt,-55,36);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = accent;
    for (let y=65; y<1450; y+=56) ctx.fillRect(52,y,18,28);
    const layer = {SURFACE_1998:'表层',OVERLAP_DUAL:'叠影',DEEP_1968:'深层'}[getRealityLayer(state.player.exposure)];
    line('矿工真名   ' + state.player.collectedMinerNamesCount + '/47     潮位   ' + state.tideClock + '/6     显影   ' + layer,881,38);
    state.ending.butterflyDossier.slice(0,4).forEach((s,i) => line(s,965+i*53,29,'#dce7da'));
    state.player.memoryBonds.forEach((bond,i) => {
      line(bond.redacted ? '████████████' : bond.label,1200+i*43,26);
    });
  }
  line('TRPG    CHRONICLE     /     VOL. 02     ·     ' + state.turnCount + ' 回合',1410,24);
  return validatePng(await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png')));
}
