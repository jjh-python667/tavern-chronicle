import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const dist = resolve(import.meta.dirname, '../apps/web/dist');
const groups = [['portraits', /角色立绘/, 384, 22], ['bestiary', /怪物志/, 512, 12]];
let serial = 0;
const adapter = {
  modelId: 'qwen2.5:7b',
  proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
  streamNarration: async (_, delta) => {
    const beat = '校验回合' + (++serial) + '。玻璃柜的边缘沾着一抹水汽，橱窗里倒映着门前积水，灯影在水面晃了两下。';
    const extra = '\n**（场景切换：远方）**\n越界残影。';
    delta(beat);
    delta(extra);
    await new Promise(r => setTimeout(r, 300));
    return beat + extra;
  },
  testConnection: async () => ({ ok: true, detail: 'ok' })
};
const { app, repo } = await createServerApp({
  dbPath: ':memory:', staticDir: dist, adapterOverride: { narrator: adapter, gmIntent: adapter }
});
const errors = [];
const btn = (p, name) => p.getByRole('button', { name }).first();
let browser;
async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(9000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  return page;
}
async function gallery(base, broken) {
  const page = await newPage();
  const slots = await (await page.request.get(base + '/api/artwork-slots')).json();
  const intercepted = new Set();
  if (broken) await page.route(/\/artwork\/(portraits|bestiary)\/[^/]+\.webp$/, route => {
    intercepted.add(route.request().url().split('/').slice(-2).join('/'));
    return route.fulfill({ status: 200, contentType: 'image/webp', body: 'invalid webp' });
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  await btn(page, /插画图鉴/).click();
  const modal = page.getByRole('dialog', { name: '插画与立绘图鉴' });
  for (const [family, tab, size, count] of groups) {
    const ids = readFileSync(resolve(dist, 'assets/artwork', family, 'slots.txt'), 'utf8')
      .trim().split(/\r?\n/).map(line => line.split('.')[0]);
    assert.equal(new Set(ids).size, count);
    await btn(modal, tab).click();
    for (const id of ids) {
      const stem = family + '/' + id;
      for (const ext of ['.jpg', '.webp']) assert(slots.includes(stem + ext), stem);
      const url = stem + (broken ? '.jpg' : '.webp');
      const image = modal.locator('button.cursor-zoom-in img[data-plate="' + id + '"][src$="' + url + '"]');
      await image.scrollIntoViewIfNeeded();
      assert.deepEqual(await image.evaluate(async el => {
        await el.decode();
        return [el.naturalWidth, el.naturalHeight];
      }), [size, size], url);
      if (broken) assert(intercepted.has(stem + '.webp'));
    }
    console.log(family, count, size, broken ? 'JPEG fallback' : 'WebP');
  }
  await page.close();
}

try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  browser = await chromium.launch({ channel: 'msedge' });
  await gallery(base, false);
  await gallery(base, true);
  const host = await newPage();
  await host.goto(base, { waitUntil: 'networkidle' });
  const launch = host.waitForResponse(r => r.url().endsWith('/tutorial/launch'));
  await btn(host, /失窃的星铜怀表/).click();
  const { campaign } = await (await launch).json();
  const tabs = host.locator('.stance-tabs-strip button');
  const cards = host.locator('.choice-card-lift > button');
  await tabs.first().waitFor();
  const turns = [];
  host.on('request', r => { if (r.url().endsWith('/turns')) turns.push(r.postDataJSON()); });
  for (const i of [0, 1, 2, 3]) {
    await tabs.nth(i).click();
    assert.equal(await tabs.nth(i).getAttribute('aria-pressed'), 'true');
    assert.equal(await cards.count(), 4);
    assert.equal(new Set(await cards.allInnerTexts()).size, 4);
    for (let k = 1; k <= 4; k++) assert.equal(await host.getByRole('button', { name: new RegExp('^建议行动 ' + k) }).count(), 1);
  }
  // Observe actual dispatched clicks without submitting four additional actions.
  const shortcuts = await host.evaluate(() => {
    const hit = [];
    const capture = e => {
      e.stopImmediatePropagation();
      hit.push([...document.querySelectorAll('.choice-card-lift > button')].indexOf(e.target));
    };
    document.addEventListener('click', capture, true);
    for (const key of ['1', '2', '3', '4']) {
      for (const target of [document.body, document.querySelector('textarea')]) {
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      }
    }
    document.removeEventListener('click', capture, true);
    return hit;
  });
  assert.deepEqual(shortcuts, [0,1,2,3]);
  for (const [width, height] of [[1280,800], [1024,768], [390,844], [375,430], [1280,800]]) {
    await host.setViewportSize({ width, height });
    await host.waitForTimeout(250);
    const box = await host.locator('textarea:visible').last().boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= height + 1, JSON.stringify({ width, height, box }));
    assert.equal(await host.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  }
  console.log('16 choices, viewport checks passed');
  const submit = async (button, double = false) => {
    await button.waitFor();
    console.log('submitting', await button.innerText());
    const before = turns.length;
    const pending = host.waitForResponse(r => r.url().endsWith('/turns'));
    if (double) await button.evaluate(el => { el.click(); el.click(); });
    else await button.click();
    const res = await pending;
    assert.equal(res.status(), 200);
    await res.finished();
    await cards.first().waitFor();
    const sent = turns.slice(before);
    assert(sent.length > 0);
    if (sent.length > 1) console.log('retry revisions', sent.map(t => [t.action_id, t.expectedRevisionId]));
    assert.equal(new Set(sent.map(t => t.action_id)).size, 1);
    assert(sent[0].action_id);
    assert.equal(new Set(sent.map(t => t.expectedRevisionId)).size, sent.length);
  };
  const settled = async () => {
    for (const p of [host, guest]) {
      await p.waitForFunction(n => document.body.innerText.includes('校验回合' + n + '。') &&
        !document.body.innerText.includes('越界残影'), serial);
    }
  };
  const { roomCode } = repo.getCampaignRoom(campaign.id);
  const guest = await newPage();
  const joined = await guest.request.post(base + '/api/rooms/join', { data: { roomCode, playerName: '见证人' } });
  assert.equal(joined.status(), 200);
  await guest.addInitScript(seat => sessionStorage.setItem('tavern_chronicle_seat_session_v1', JSON.stringify(seat)), await joined.json());
  const frames = [];
  guest.on('websocket', ws => ws.on('framereceived', f => frames.push(String(f.payload))));
  await guest.goto(base, { waitUntil: 'networkidle' });
  await host.reload({ waitUntil: 'networkidle' });
  await host.getByText(/新手实训任务/).first().waitFor();
  assert(await btn(host, /分支：先蹲身/).isVisible(), 'joining before the first declaration must not advance the tutorial');
  await submit(btn(host, /分支：先蹲身/), true);
  assert.equal(turns.length, 1);
  await submit(btn(host, /换一招：先掷/));
  await settled();
  await host.locator('button[title^="回合操作"]').last().click();
  const swipe = host.waitForResponse(r => r.url().endsWith('/swipe'));
  await btn(host, /重写旁白 \(Swipe\)/).click();
  await (await swipe).finished();
  await settled();
  assert(frames.some(f => f.includes('越界残影')), 'missing raw stream');
  console.log('turn and Swipe settled in both contexts');
  await submit(btn(host, /谨慎分支/));
  await submit(btn(host, /推门进入「老旧储藏室」/));
  // A manual scene change is silent. Only an explicit rewrite should narrate this revision.
  const branchId = campaign.activeBranchId;
  const rev = repo.getBranch(branchId).headRevisionId;
  assert(repo.getEventsForRevisions([rev]).some(e => e.eventType === 'SCENE_CHANGED'));
  assert.equal(repo.getNarrationsForRevision(rev).length, 0);
  const moved = await host.request.post(base + '/api/campaigns/' + campaign.id + '/revisions/' + rev + '/swipe', { data: { branchId } });
  assert.equal(moved.status(), 200);
  assert(repo.getNarrationsForRevision(rev).some(n => n.content.includes('越界残影')));
  await submit(btn(host, /堵住「偷表贼影卫/));
  await submit(btn(host, /交涉分支/));
  await submit(btn(host, /挥动橡木警棍/));
  await host.getByText(/全部实训目标达成/).first().waitFor();
  const beforeChip = turns.length;
  await submit(host.locator('.micro-branch-chip').first());
  assert.equal(turns.length, beforeChip + 1);
  assert(await host.locator('.micro-branch-chip').count() > 0);
  assert(turns.at(-1).input?.length > 5);
  console.log('HUD 4/4, double click, single micro turn passed');
  assert.deepEqual(errors, []);
  console.log('Batch 6 passed, zero page/console/HTTP errors');
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  await app.close();
}
