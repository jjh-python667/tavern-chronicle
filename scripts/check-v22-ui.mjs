// Run after pnpm build. Use existing Playwright via NODE_PATH.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app, repo } = await createServerApp({
  dbPath: ':memory:',
  staticDir: resolve(import.meta.dirname, '../apps/web/dist')
});
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

// Valid 1280x800 battlemap JPEG base64 for synthetic .dd2vtt fixture (matches wall coords (64,64)-(192,64))
const SYNTHETIC_MAP_JPG_B64 = readFileSync(
  resolve(import.meta.dirname, '../apps/web/public/assets/battlemaps/map_dorm_404.jpg')
).toString('base64');

const captureDir = process.env.V22_SHOT_DIR || '';

try {
  const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });

  // ================= 1. Desktop Host + Public Theater Display (1280x800) =================
  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await hostCtx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  const failedHttp = [];
  page.on('pageerror', (e) => errors.push(`host pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`host console.error: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) failedHttp.push(`host ${r.status()} ${r.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor();

  // Launch Celadon Pawnshop from Welcome Hall
  await page.getByRole('button', { name: /青瓷雨夜/ }).first().click();
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape'); // dismiss cutscene banner if present
  await page.waitForTimeout(250);

  // Switch to Veteran desktop -> KP debug mode and open 2D Tactical Map
  await page.locator('button[title*="当前为"]').first().click();
  await page.getByRole('button', { name: 'KP 幕后' }).click();
  await page.locator('button[title*="2D 战术"]').first().click();
  await page.getByRole('button', { name: /地图库/ }).click();

  // Verify all 12 battlemap thumbnails load cleanly
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('img[src*="map_"]')];
    return imgs.length === 12 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  });

  // Apply Celadon Pawnshop battlemap (pre-configured walls + lights + dynamicVision)
  await page.getByRole('button', { name: /永安典当铺合院/ }).first().click();
  await page.locator('svg[aria-label="战术画布"] image').waitFor();

  // Import investigators and verify dynamic vision <mask> + light pools render cleanly
  await page.locator('button[title="导入调查员"]').click();
  await page.waitForFunction(() => {
    const maskRect = document.querySelector('svg[aria-label="战术画布"] mask rect[fill="white"]');
    const visPolys = document.querySelectorAll('svg[aria-label="战术画布"] mask polygon');
    const tokens = document.querySelectorAll('svg[aria-label="战术画布"] g[data-token]');
    return Boolean(maskRect) && visPolys.length >= 2 && tokens.length >= 2;
  });

  // Add a hidden GM-only secret monster on board (must NOT leak to Public Display!)
  await page.locator('button[title="添加棋子"]').click();
  await page.getByLabel('名称').fill('HIDE_DISPLAY_MONSTER');
  await page.getByRole('button', { name: '放置' }).click();
  await page.waitForFunction(() => document.body.innerText.includes('HIDE_DISPLAY_MONSTER') ||
    [...document.querySelectorAll('svg[aria-label="战术画布"] title')].some((t) => t.textContent?.includes('HIDE_DISPLAY_MONSTER')));

  // Toggle Fullscreen VTT Table and verify Escape exits fullscreen cleanly
  await page.getByRole('button', { name: /全屏/ }).first().click();
  await page.getByRole('button', { name: '退出全屏' }).waitFor();
  if (captureDir) {
    await page.screenshot({ path: resolve(captureDir, 'v22-battlemap-fullscreen.png') });
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /全屏/ }).first().waitFor();

  // Verify RTS box-select selects >= 2 movable tokens and performs ONE atomic batch MOVE_MAP_TOKEN
  const campaignId = await page.getByLabel('选择战役').inputValue();
  const stateBefore = await (await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/state?audience=gm`)).json();
  const pcBefore = stateBefore.projectedState.tacticalMap.tokens.filter((t) => t.kind === 'pc');
  assert(pcBefore.length >= 2, 'Expected at least 2 PC tokens');

  await page.getByRole('button', { name: '框选' }).click();
  const svgBox = await page.locator('svg[aria-label="战术画布"]').boundingBox();
  assert(svgBox, 'Canvas bounding box required');
  await page.mouse.move(svgBox.x + 8, svgBox.y + 8);
  await page.mouse.down();
  await page.mouse.move(svgBox.x + svgBox.width - 8, svgBox.y + svgBox.height - 8, { steps: 6 });
  await page.mouse.up();
  await page.getByText(/已框选 \d+ 枚棋子/).waitFor();

  // Drag first selected token slightly down-right -> both PC tokens move atomically
  const firstToken = page.locator('svg[aria-label="战术画布"] g[data-token]').first();
  const tokBox = await firstToken.boundingBox();
  assert(tokBox, 'Token bounding box required');
  const batchMoveRes = page.waitForResponse((r) => r.url().endsWith('/turns'));
  await page.mouse.move(tokBox.x + tokBox.width / 2, tokBox.y + tokBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(tokBox.x + tokBox.width / 2 + 52, tokBox.y + tokBox.height / 2 + 52, { steps: 5 });
  await page.mouse.up();
  await (await batchMoveRes).finished();

  const stateAfter = await (await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/state?audience=gm`)).json();
  const pcAfter = stateAfter.projectedState.tacticalMap.tokens.filter((t) => t.kind === 'pc');
  const movedCount = pcAfter.filter((t, i) => Math.hypot(t.x - pcBefore[i].x, t.y - pcBefore[i].y) > 5).length;
  assert(movedCount >= 2, `Expected RTS group drag to move >=2 PC tokens atomically, moved=${movedCount}`);
  assert(
    stateAfter.projectedState.tacticalMap.tokens.some((t) => t.label === 'HIDE_DISPLAY_MONSTER' && t.hidden === true),
    'Expected HIDE_DISPLAY_MONSTER to be hidden: true in GM state before Public Display check'
  );

  // Verify Rules Compendium search + insert command into composer
  await page.getByRole('button', { name: '更多功能' }).click();
  await page.getByRole('button', { name: /规则与法术速查词典/ }).click();
  await page.getByRole('dialog', { name: '规则与法术速查词典' }).waitFor();
  await page.getByRole('searchbox', { name: '搜索规则或法术词条' }).fill('侦查');
  await page.getByText('Spot Hidden').waitFor();
  if (captureDir) {
    await page.screenshot({ path: resolve(captureDir, 'v22-compendium.png') });
  }
  await page.getByRole('button', { name: /带入桌面 \(\/r 侦查\)/ }).click();
  await page.getByRole('dialog', { name: '规则与法术速查词典' }).waitFor({ state: 'hidden' });
  const composerVal = await page.locator('textarea:visible').last().inputValue();
  assert.equal(composerVal, '/r 侦查');

  // Verify Epic Dynamic Background Mood & Intensity persistence inside 音画 popover
  await page.locator('button[title*="音画设置"]').first().click();
  await page.getByLabel('动态背景氛围').selectOption('arcane');
  await page.getByRole('button', { name: '浓郁' }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('tavern_epic_bg_mood')), 'arcane');
  assert.equal(await page.evaluate(() => localStorage.getItem('tavern_epic_bg_intensity')), 'vivid');
  await page.locator('button[title*="音画设置"]').first().click();

  // Retrieve Room Code for Public Display & Mobile Character Studio checks
  const room = repo.getCampaignRoom(campaignId);

  // Also check RoomModal shows Public Display links & QR
  await page.getByRole('button', { name: /联机/ }).first().click();
  await page.getByRole('dialog', { name: '跑团房间' }).waitFor();
  await page.getByText(/剧场公共屏/).waitFor();
  await page.getByRole('button', { name: '显示投屏码' }).click();
  await page.locator('img[alt="剧场公共屏投屏二维码"]').waitFor();
  await page.keyboard.press('Escape');

  // ================= 2. Independent Public Theater Display Context (?display=1&room=CODE) =================
  const displayCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const dispPage = await displayCtx.newPage();
  dispPage.setDefaultTimeout(10000);
  dispPage.on('pageerror', (e) => errors.push(`display pageerror: ${e.message}`));
  dispPage.on('console', (m) => {
    if (m.type() === 'error') errors.push(`display console.error: ${m.text()}`);
  });
  dispPage.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) failedHttp.push(`display ${r.status()} ${r.url()}`);
  });

  await dispPage.goto(`${baseUrl}/?display=1&room=${room.roomCode}`, { waitUntil: 'networkidle' });
  await dispPage.locator('main[aria-label="剧场公共屏"]').waitFor();
  await dispPage.getByText('实时同步中').waitFor();
  const dispText = await dispPage.locator('body').innerText();
  assert(!dispText.includes('HIDE_DISPLAY_MONSTER'), 'Public Display MUST NOT leak hidden tokens');
  assert(!dispText.includes('SECRET_CP_'), 'Public Display MUST NOT leak GM secrets');

  if (captureDir) {
    await dispPage.screenshot({ path: resolve(captureDir, 'v22-public-display-theater.png') });
  }
  // Switch to split view & map view on Public Display
  await dispPage.getByRole('button', { name: '双栏分屏' }).click();
  await dispPage.locator('svg[aria-label="战术画布"]').waitFor();
  if (captureDir) {
    await dispPage.screenshot({ path: resolve(captureDir, 'v22-public-display-split.png') });
  }
  await dispPage.getByRole('button', { name: '战术大屏' }).click();
  await dispPage.locator('svg[aria-label="战术画布"]').waitFor();
  await displayCtx.close();

  // ================= 2b. Host Synthetic .dd2vtt Universal VTT Import =================
  await page.waitForFunction(() => {
    const b = document.querySelector('button[title*="导入 Dungeon Alchemist"]');
    return Boolean(b && !b.disabled);
  });
  await page.waitForTimeout(150);
  const uvttPayload = JSON.stringify({
    format: 0.3,
    resolution: { pixels_per_grid: 64, map_size: { x: 20, y: 12.5 } },
    line_of_sight: [[{ x: 1, y: 1 }, { x: 3, y: 1 }]],
    portals: [],
    lights: [{ position: { x: 2, y: 2 }, range: 3, intensity: 1.2, color: '#ffaa44' }],
    image: SYNTHETIC_MAP_JPG_B64
  });
  page.once('dialog', (d) => void d.accept());
  const assetUpload = page.waitForResponse((r) => r.url().includes('/assets') && r.request().method() === 'POST', { timeout: 8000 });
  const uvttTurn = page.waitForResponse((r) => r.url().endsWith('/turns') && r.request().method() === 'POST', { timeout: 8000 });
  const uvttInput = page.locator('section[aria-label="战术地图"] input[accept*=".dd2vtt"]');
  assert.equal(await uvttInput.count(), 1, 'Expected exactly 1 .dd2vtt file input');
  await uvttInput.setInputFiles({
    name: 'test-dungeon.dd2vtt',
    mimeType: 'application/json',
    buffer: Buffer.from(uvttPayload, 'utf8')
  });
  try {
    const upRes = await assetUpload;
    if (!upRes.ok()) throw new Error(`POST /assets failed: ${upRes.status()} ${await upRes.text()}`);
    const tRes = await uvttTurn;
    await tRes.finished();
    if (!tRes.ok()) throw new Error(`POST /turns failed: ${tRes.status()} ${await tRes.text()}`);
  } catch (err) {
    const errText = await page.locator('text=关闭').locator('..').innerText().catch(() => '');
    console.error('[uvtt failure diag]', { err: err.message, errText, errors, failedHttp });
    throw err;
  }
  const stateUvtt = await (await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/state?audience=gm`)).json();
  const uvttMap = stateUvtt.projectedState.tacticalMap;
  assert.equal(uvttMap.walls?.length, 1, `Expected 1 wall after .dd2vtt import, got ${uvttMap.walls?.length}`);
  assert.equal(uvttMap.lights?.length, 1, `Expected 1 light after .dd2vtt import, got ${uvttMap.lights?.length}`);
  assert.equal(uvttMap.dynamicVision, true, 'Expected dynamicVision true after .dd2vtt import');
  assert(Boolean(uvttMap.assetId), 'Expected uploaded assetId after .dd2vtt import');

  // ================= 3. Mobile 375x812 Guest: 3-Step Character Studio Wizard =================
  const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const mPage = await mobileCtx.newPage();
  mPage.setDefaultTimeout(10000);
  mPage.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
  mPage.on('console', (m) => {
    if (m.type() === 'error') errors.push(`mobile console.error: ${m.text()}`);
  });
  mPage.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) failedHttp.push(`mobile ${r.status()} ${r.url()}`);
  });

  await mPage.goto(`${baseUrl}/?join=${room.roomCode}`, { waitUntil: 'networkidle' });
  await mPage.getByRole('button', { name: /加入桌面开始跑团|一键直接入桌/ }).first().waitFor();
  await mPage.getByText('+ 新建我自己的原创角色席位').click();
  await mPage.getByText(/3 步车卡工坊/).waitFor();
  await mPage.getByRole('button', { name: /急诊法医/ }).click();
  if (captureDir) {
    await mPage.screenshot({ path: resolve(captureDir, 'v22-mobile-char-studio-step1.png') });
  }
  await mPage.getByRole('button', { name: /下一步：生成属性/ }).click();
  await mPage.getByText(/点选 2 项招牌专精/).waitFor();
  await mPage.locator('input[placeholder="角色名"]').fill('苏晚同学');
  await mPage.getByRole('button', { name: /下一步：挑选立绘与确认/ }).click();
  await mPage.getByText(/挑选内置精美立绘头像/).waitFor();
  await mPage.locator('button[title*="许安澜"] img').waitFor();
  await mPage.locator('button[title*="许安澜"]').click();
  await mPage.waitForTimeout(250);
  if (captureDir) {
    await mPage.screenshot({ path: resolve(captureDir, 'v22-mobile-char-studio-step3.png') });
  }
  await mPage.getByRole('button', { name: '带卡加入桌面' }).click();
  await mPage.getByText('苏晚同学').first().waitFor();

  const mOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(mOverflow, 0, `Expected 0 horizontal overflow on mobile 375px, got ${mOverflow}`);
  await mobileCtx.close();

  const hostOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(hostOverflow, 0, `Expected 0 horizontal overflow on host desktop, got ${hostOverflow}`);
  assert.deepEqual(errors, []);
  assert.deepEqual(failedHttp, []);

  console.log(JSON.stringify({
    v22UiCheck: 'PASSED',
    battlemapsLoaded: 12,
    dynamicVisionAndLights: true,
    fullscreenVttEsc: true,
    rtsBoxSelectBatchMove: movedCount,
    uvttImportWallsAndLights: true,
    rulesCompendiumSearchInsert: true,
    epicBgMoodIntensityPersist: true,
    publicDisplayZeroSecretLeak: true,
    mobile3StepStudioWizardJoin: true,
    consoleErrors: 0,
    failedHttp: 0,
    overflow: 0
  }, null, 2));
} finally {
  await browser.close();
  await app.close();
}
