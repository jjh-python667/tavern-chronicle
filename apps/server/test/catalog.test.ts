import { expect, it } from 'vitest';
import { ALL_BESTIARY_TEMPLATES, GEAR_CATALOG, BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK } from '@tavern/core';
import { findPlate, plates } from '../../web/src/art/catalog.js';
import { matchSample } from '../../web/src/art/samples.js';
import monsters from '../../web/src/art/bestiary.js';
import gear from '../../web/src/art/gear.js';
import portraits from '../../web/src/art/portraits.js';
import sample from '../../web/src/art/handouts.js';
import community from '../../web/src/art/community.js';
import { area } from '../../web/src/utils/range.js';

it('matches the bestiary, inventory, full cast and both Shen Yan roles', () => {
  for (const t of ALL_BESTIARY_TEMPLATES) {
    expect(findPlate(t.name + ' #1','bestiary')?.id).toBe(t.id);
    expect(findPlate('enemy_' + t.id + '_1')?.title).toBe(t.name);
  }
  for (const name of Object.keys(GEAR_CATALOG)) expect(findPlate(name,'gear')?.title).toBe(name);
  expect(findPlate('沈砚','portraits','雾灯守望塔')).toBeUndefined();
  expect(findPlate('沈砚','portraits','俄耳甫斯号')?.id).toBe('shenyan_orpheus');
  expect(plates.filter(p => p.family === 'portraits' && p.title !== '沈砚')).toHaveLength(21);
  for (const mod of [TUTORIAL_MODULE_PACK,...BUILTIN_MODULE_PACKS]) {
    for (const npc of mod.npcTracks ?? []) expect(findPlate(npc.name,'npcs')?.id).toBe(npc.id);
  }
});
it('provides unique engraved fallbacks and paired slots for the entire collection', () => {
  const render = { bestiary: monsters, gear, portraits, npcs: portraits, handouts: sample, community };
  const art = new Set();
  for (const p of plates) {
    expect(p.webp.replace('.webp','.jpg')).toBe(p.src);
    const svg = render[p.family](p.index + (p.family === 'npcs' ? 22 : 0));
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toMatch(/undefined|NaN/);
    if (p.family === 'bestiary') {
      const standee = monsters(p.index, true);
      expect(standee).not.toMatch(/undefined|NaN/);
      expect(standee === svg).toBe(false);
    }
    art.add(svg);
  }
  expect(art.size).toBe(106);
});
it('selects a blank paper type without reflecting private data into the illustration', () => {
  const clue = { title:'秘密航海图', summary:'PRIVATE_SECRET' };
  expect(matchSample(clue)).toBe('chart');
  expect(matchSample({ ...clue, handoutTemplate:'crt' })).toBe('crt');
  expect(matchSample({ ...clue, handoutTemplate:'../../private' })).toBe('chart');
  for (let i=0;i<9;i++) expect(sample(i)).not.toMatch(/PRIVATE_SECRET|秘密航海图/);
});
it('measures a sixty degree cone using token centers', () => {
  const tokens = [0,1,2].map(y => ({ x: 2, y, id:String(y), label:'T', kind:'pc' as const, size:1, color:'#ffffff', hidden:false, locked:false }));
  expect(area('锥形扇区',{x:0,y:0},{x:3,y:0},tokens,1).count).toBe(2);
  expect(area('圆形半径',{x:0,y:0},{x:3,y:0},tokens,1).count).toBe(3);
});
