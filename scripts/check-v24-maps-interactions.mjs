// Run after pnpm build. Use existing Playwright via NODE_PATH.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createEnemyFromTemplate } from '../packages/core/dist/bestiary.js';
import { PRESET_DOORS } from '../apps/server/dist/engine/preset-doors.js';
import { createServerApp } from '../apps/server/dist/app.js';

// Public static chunks must not ship the GM's preset door catalog.
const assets = resolve(import.meta.dirname, '../apps/web/dist/assets');
const privateDetails = Object.values(PRESET_DOORS).flat().filter(door => door.secret).flatMap(door => [door.id, door.label]);
assert(privateDetails.length >= 12);
for (const file of readdirSync(assets).filter(name => name.endsWith('.js'))) {
  const source = readFileSync(resolve(assets, file), 'utf8');
  for (const value of privateDetails) assert(!source.includes(value), file + ' exposes ' + value);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const { app, repo } = await createServerApp({
  dbPath: ':memory:',
  staticDir: resolve(import.meta.dirname, '../apps/web/dist')
});
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

try {
  const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });
  const errors = [];
  const failedHttp = [];

  // ================= 1. Desktop (1280x800): Gallery(134), Orpheus Scene & Hotspots, Exploration Bridge & 12 Battlemaps =================
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(`desktop pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`desktop console.error: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) {
      failedHttp.push(`desktop ${r.status()} ${r.url()}`);
    }
  });

  let brokenPosters = 0;
  await page.route('**/poster-orpheus.webp', route => {
    brokenPosters++;
    return route.fulfill({ contentType: 'image/webp', body: 'broken' });
  });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor();

  // Check 4 <picture> posters invariant + Orpheus raster spotlight + Gallery (134)
  await page.waitForFunction(() => {
    const picPosters = document.querySelectorAll('picture img[src*="poster-"]');
    const orpheusThumb = document.querySelector('img[src*="poster-orpheus"]');
    return (
      picPosters.length === 4 &&
      [...picPosters].every((i) => i.complete && i.naturalWidth > 0) &&
      Boolean(orpheusThumb?.complete && orpheusThumb.naturalWidth > 0)
    );
  });

  assert(brokenPosters > 0);
  await page.locator('img[src*="poster-orpheus.jpg"][data-fallback-applied="1"]').waitFor();
  const requestsBefore = brokenPosters;
  await page.waitForTimeout(200);
  assert.equal(brokenPosters, requestsBefore);
  await page.unroute('**/poster-orpheus.webp');
  await page.evaluate(async () => {
    for (const name of ['artwork/poster-orpheus', 'artwork/scene-orpheus',
      'battlemaps/map_orpheus_liner', 'battlemaps/map_blackwood_manor',
      'battlemaps/map_starfall_academy', 'battlemaps/map_watchmaker_shop']) {
      for (const ext of ['webp', 'jpg']) {
        const img = new Image();
        img.src = '/assets/' + name + '.' + ext;
        await img.decode();
        const [w, h] = name.startsWith('artwork') ? [1200, 675] : [1280, 800];
        if (img.naturalWidth !== w || img.naturalHeight !== h) throw Error(img.src + ' unexpected dimensions');
      }
    }
  });

  await page.getByRole('button', { name: /插画图鉴 \(134\)/ }).click();
  await page.getByRole('dialog', { name: '插画与立绘图鉴' }).waitFor();
  const galleryAllText = await page.getByRole('button', { name: /全部典藏/ }).innerText();
  assert(galleryAllText.includes('134'), `Expected 134 artworks in gallery, got: ${galleryAllText}`);
  await page.locator('[aria-label="插画与立绘图鉴"] img[src*="poster-orpheus"]').waitFor();

  for (const name of ['剧本海报 (11)', '主场景原画 (11)', '角色立绘 (36)']) {
    await page.getByRole('button', { name, exact: true }).waitFor();
  }
  const artwork = page.locator('[aria-label="插画与立绘图鉴"] button.cursor-zoom-in').first();
  await artwork.click();
  const lightbox = page.getByRole('dialog', { name: /^赏画：/ });
  await lightbox.waitFor();
  const firstTitle = await lightbox.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(title => document.querySelector('[aria-label^="赏画："]')?.getAttribute('aria-label') !== title, firstTitle);
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('dialog', { name: firstTitle }).waitFor();
  await page.keyboard.press('Escape');
  await lightbox.waitFor({ state: 'hidden' });
  assert(await artwork.evaluate(node => node === document.activeElement));

  // Launch 《零秒乘客：俄耳甫斯号》 directly from Art Gallery!
  const launchWait = page.waitForResponse((r) => r.url().endsWith('/mod_orpheus_zero_second/launch'));
  await page.locator('[aria-label="插画与立绘图鉴"] button[title*="俄耳甫斯号"]').first().click();
  await (await launchWait).finished();
  await page.getByRole('dialog', { name: '插画与立绘图鉴' }).waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  // Verify SceneStageBanner Orpheus raster + interactive scene hotspots
  await page.waitForFunction(() => {
    const img = document.querySelector('main img[src*="scene-orpheus"]');
    return Boolean(img?.complete && img.naturalWidth > 0);
  });

  const gaps = [];
  for (const [width, height] of [[1280, 800], [1024, 768], [390, 844], [375, 812], [375, 430]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    const clearance = await page.locator('[data-scene-hotspot]').evaluateAll(pins => Math.min(...pins.map(pin => {
      const overlay = pin.parentElement.nextElementSibling;
      const box = pin.getBoundingClientRect();
      return Math.min(box.top - overlay.firstElementChild.getBoundingClientRect().bottom,
        overlay.lastElementChild.getBoundingClientRect().top - box.bottom);
    })));
    gaps.push(clearance);
  }
  console.log('banner clearance', gaps);
  assert(gaps.every(g => Number.isFinite(g) && g >= 0));
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.locator('[data-scene-hotspot="sh_orp_clock"]').click();
  await page.getByRole('region', { name: /场景探索点：凝固的航海黄铜时计/ }).waitFor();
  await page.locator('button[title="全屏欣赏当前场景高清插画"]').click();
  const sceneArt = page.getByRole('dialog', { name: /^场景原画：/ });
  await sceneArt.waitFor();
  await page.keyboard.press('Escape');
  await sceneArt.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '✍ 填入行动框' }).click();
  const draftAfterScene = await page.locator('textarea:visible').last().inputValue();
  assert(draftAfterScene.includes('航海时计'), `Expected scene hotspot draft in composer, got: ${draftAfterScene}`);

  await page.locator('[data-scene-hotspot="sh_orp_tube"]').click();
  const investigateTurn = page.waitForResponse((r) => r.url().endsWith('/turns') && r.request().method() === 'POST');
  let investigations = 0;
  page.on('request', req => {
    if (req.url().endsWith('/turns') && req.method() === 'POST') investigations++;
  });
  await page.getByRole('button', { name: '🔍 立即调查' }).dblclick();
  assert.equal((await investigateTurn).status(), 200);
  await page.waitForTimeout(300);

  assert.equal(investigations, 1);

  const { campaign } = await (await launchWait).json();
  const branchId = campaign.activeBranchId;
  const enemy = createEnemyFromTemplate('coc_cultist');
  const gm = async (actionType, payload) => {
    const res = await page.request.post(baseUrl + '/api/campaigns/' + campaign.id + '/turns', {
      data: { branchId, expectedRevisionId: repo.getBranch(branchId).headRevisionId,
        directCommand: { actionType, seatRole: 'gm', payload } }
    });
    assert.equal(res.status(), 200);
    assert.doesNotMatch(await res.text(), /event: error/);
  };
  await gm('ADD_INVESTIGATOR', { investigator: enemy });
  await gm('CHANGE_SCENE', { location: '三楼配电箱检修间', time: '23:59:60', tension: '静默' });
  const breaker = page.locator('[data-scene-hotspot="sh_orp_breaker_ctx"]');
  await breaker.waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(350);
  const pinDistance = await breaker.evaluate(pin => {
    const a = pin.getBoundingClientRect();
    const b = pin.nextElementSibling.getBoundingClientRect();
    return Math.hypot(b.x - a.x, b.y - a.y);
  });
  await page.setViewportSize({ width: 1280, height: 800 });

  await gm('CHANGE_SCENE', { location: '主甲板沙龙 · 迎新晚宴厅', time: '23:59:60', tension: '静默' });
  await breaker.waitFor({ state: 'hidden' });
  // Switch to Veteran desktop -> KP 幕后, open ExplorationMap, verify bridge -> jump to 2D Tactical Table -> 1-Click Auto-Setup
  await page.locator('button[title*="当前为"]').first().click();
  await page.getByRole('button', { name: 'KP 幕后' }).click();
  await page.locator('button[title*="探索地点"]').first().waitFor();
  await page.locator('button[title*="探索地点"]').first().click();
  await page.getByRole('button', { name: /勘察此处/ }).waitFor();
  await page.getByRole('button', { name: /展开 2D 战图/ }).click();

  const autoSetupBtn = page.getByRole('button', { name: /一键部署本场战图/ });
  await autoSetupBtn.waitFor();
  await autoSetupBtn.click();

  // Wait for map_orpheus_liner artwork, spawned PC tokens, and doors
  await page.waitForFunction(() => {
    const img = document.querySelector('svg[aria-label="战术画布"] image');
    const tokens = document.querySelectorAll('svg[aria-label="战术画布"] g[data-token]');
    const doors = document.querySelectorAll('svg[aria-label="战术画布"] g[data-door]');
    return Boolean(img?.href?.baseVal?.includes('map_orpheus_liner') && tokens.length >= 2 && doors.length >= 4);
  });

  const enemyTokens = await page.locator('g[data-token] title').filter({ hasText: enemy.name }).count();
  console.log('enemy PC tokens', enemyTokens, 'breaker pin distance', pinDistance);
  assert.equal(enemyTokens, 0);
  assert(pinDistance >= 28);
  await page.locator('g[data-door="orp_d_conduit_sec"]').waitFor();
  // Toggle closed bulkhead door directly on SVG canvas -> turns dynamic vision raycast live
  const targetDoor = page.locator('svg[aria-label="战术画布"] g[data-door="orp_d_salon_inf"]');
  assert.equal(await targetDoor.getAttribute('data-door-open'), '0');
  // A touch starting on an interactive marker must still participate in a pinch.
  const touch = await ctx.newCDPSession(page);
  const mapImage = page.locator('svg[aria-label="战术画布"] image').first();
  for (const marker of [targetDoor, page.locator('[data-hotspot="orp_hs_breaker"]')]) {
    const box = await marker.boundingBox();
    const anchor = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    const dir = anchor.x < 640 ? 1 : -1;
    const before = (await mapImage.boundingBox()).width;
    const gesture = (type, dx) => touch.send('Input.dispatchTouchEvent', {
      type, touchPoints: dx ? [anchor, { ...anchor, x: anchor.x + dir * dx, id: 2 }] : []
    });
    await gesture('touchStart', 65);
    await gesture('touchMove', 110);
    await gesture('touchEnd', 0);
    await page.waitForTimeout(150);
    const after = (await mapImage.boundingBox()).width;
    assert(after > before * 1.2, 'pinch on ' + await marker.getAttribute('data-door') + ': ' + before + ' -> ' + after);
    assert.equal(await targetDoor.getAttribute('data-door-open'), '0');
    assert.equal(await page.getByRole('dialog', { name: /探索点：/ }).count(), 0);
    await page.locator('button[title="适应窗口"]').click();
  }
  await touch.detach();
  const doorTurn = page.waitForResponse((r) => r.url().endsWith('/turns') && r.request().method() === 'POST');
  await targetDoor.click();
  assert.equal((await doorTurn).status(), 200);
  await page.waitForFunction(
    () => document.querySelector('svg[aria-label="战术画布"] g[data-door="orp_d_salon_inf"]')?.getAttribute('data-door-open') === '1'
  );

  // Click interactive map hotspot on tactical board & verify fill-draft action
  await page.locator('svg[aria-label="战术画布"] g[data-hotspot="orp_hs_breaker"]').click();
  await page.getByRole('dialog', { name: /探索点：德尔菲传感器总闸箱/ }).waitFor();
  await page.locator('[aria-label="探索点：德尔菲传感器总闸箱"] button', { hasText: '✍ 填入行动框' }).click();
  const draftAfterMapHs = await page.locator('textarea:visible').last().inputValue();
  assert(draftAfterMapHs.includes('配电箱'), `Expected map hotspot draft in composer, got: ${draftAfterMapHs}`);

  // Open 12-battlemap library and verify all 12 WebP/JPG thumbnails load cleanly
  await page.locator('button[title*="内置战棋地图 (12 套)"]').click();
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('img[src*="map_"]')];
    return imgs.length === 12 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  });

  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(desktopOverflow, 0, `Expected 0 horizontal overflow on desktop, got ${desktopOverflow}`);
  await ctx.close();

  // ================= 2. Mobile (390x844): Scene Hotspots + Tactical Door Strip =================
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mPage = await mCtx.newPage();
  mPage.setDefaultTimeout(12000);
  mPage.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
  mPage.on('console', (m) => {
    if (m.type() === 'error') errors.push(`mobile console.error: ${m.text()}`);
  });
  mPage.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) {
      failedHttp.push(`mobile ${r.status()} ${r.url()}`);
    }
  });

  await mPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await mPage.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor();
  await mPage.getByRole('button', { name: /启航旗舰本/ }).click();
  await mPage.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden' });
  await mPage.keyboard.press('Escape');
  await mPage.waitForTimeout(250);

  await mPage.locator('[data-scene-hotspot]').first().click();
  await mPage.locator('[role="region"][aria-label*="场景探索点"]').waitFor();
  const mOverflowScene = await mPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(mOverflowScene, 0, `Expected 0 mobile overflow with scene hotspot card, got ${mOverflowScene}`);
  await mPage.getByRole('button', { name: '收起探索点详情' }).click();

  // Switch to Veteran & KP mode (mobile uses shortLabel "KP"), deploy board, open 门扇 strip in list view and toggle a door
  await mPage.locator('button[title*="当前为"]').first().click();
  await mPage.getByRole('button', { name: /^KP( 幕后)?$/ }).click();
  await mPage.locator('button[title*="2D 战术"]').first().waitFor();
  await mPage.locator('button[title*="2D 战术"]').first().click();
  await mPage.getByRole('button', { name: /一键部署本场战图/ }).click();
  await mPage.getByRole('button', { name: /门扇 \(/ }).waitFor();
  await mPage.getByRole('button', { name: /门扇 \(/ }).click();
  const doorStripTurn = mPage.waitForResponse((r) => r.url().endsWith('/turns') && r.request().method() === 'POST');
  await mPage.getByRole('button', { name: '关门' }).first().click();
  assert.equal((await doorStripTurn).status(), 200);

  const mOverflowMap = await mPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(mOverflowMap, 0, `Expected 0 mobile overflow with doors panel, got ${mOverflowMap}`);
  await mCtx.close();

  // Delay or reject a deployment step without changing the actual turn endpoint.
  for (const fault of ['switch-view', 'reject-board', 'reject-tokens']) {
    const probe = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    probe.setDefaultTimeout(12000);
    probe.on('pageerror', err => errors.push(err.message));
    await probe.goto(baseUrl, { waitUntil: 'networkidle' });
    await probe.getByRole('button', { name: /启航旗舰本/ }).click();
    await probe.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden' });
    await probe.keyboard.press('Escape');
    await probe.locator('button[title*="当前为"]').first().click();
    await probe.getByRole('button', { name: 'KP 幕后' }).click();
    await probe.locator('button[title*="2D 战术"]').first().click();
    const setup = probe.getByRole('button', { name: /一键部署本场战图/ });
    const commands = [];
    await probe.route('**/turns', async route => {
      const action = route.request().postDataJSON().directCommand.actionType;
      commands.push(action);
      if (fault === 'reject-board' || action === 'UPSERT_MAP_TOKEN') {
        await route.fulfill({ contentType: 'text/event-stream', body: 'event: error\ndata: {"error":"模拟入场失败"}\n\n' });
        return;
      }
      const response = await route.fetch();
      if (fault === 'switch-view') {
        await probe.getByRole('button', { name: '玩家桌面' }).click();
        await probe.locator('button[title*="2D 战术"]').first().waitFor();
      }
      await route.fulfill({ response });
    });
    const first = probe.waitForResponse('**/turns');
    await setup.evaluate(btn => { btn.click(); btn.click(); });
    await (await first).finished();
    if (fault !== 'switch-view') await probe.getByText(/模拟入场失败/).first().waitFor();
    await probe.waitForTimeout(300);
    console.log(fault, commands, 'success toast', await probe.getByText(/已一键部署/).count());
    assert.deepEqual(commands, fault !== 'reject-tokens' ? ['SET_TACTICAL_MAP'] : ['SET_TACTICAL_MAP', 'UPSERT_MAP_TOKEN']);
    assert.equal(await probe.getByText(/已一键部署/).count(), 0);
    await probe.close();
  }

  assert.deepEqual(errors, []);
  assert.deepEqual(failedHttp, []);

  console.log(JSON.stringify({
    v24MapsAndInteractions: 'PASSED',
    galleryArtworks: 134,
    welcomeHallPicturePosters: 4,
    battlemapsLoaded: 12,
    sceneHotspots: 'verified',
    explorationBridge: 'verified',
    autoSetupAndDoorToggle: 'verified',
    mobileOverflow: 0,
    desktopOverflow: 0,
    consoleErrors: 0,
    failedHttp: 0
  }, null, 2));
} finally {
  await browser.close();
  await app.close();
}
