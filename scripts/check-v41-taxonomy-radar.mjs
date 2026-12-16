/**
 * v4.1 Edge Playwright Audit:
 * Verifies 31-world Scenario Taxonomy (6 categories + difficulty band + sorting),
 * embedded micro SVG difficulty radar charts, full interactive ScenarioDossierModal
 * (tier morphing + dual-scenario comparison + axis spotlight), Light & Dark themes,
 * Welcome Hall 4-viewport clearance, In-Campaign LeftSidebar radar, and Mobile layout.
 */

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const shotDir = process.env.V41_SHOT_DIR ? resolve(process.env.V41_SHOT_DIR) : '';
if (shotDir) mkdirSync(shotDir, { recursive: true });

const errors = [];
const { app } = await createServerApp({ dbPath: ':memory:', staticDir: dist });
const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/favicon')) {
      errors.push(`HTTP ${res.status()} ${res.url()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });

  // 1. Welcome Hall: verify 6 quick-world pills still have >= 0 clearance across all 4 viewports
  const hall = page.getByRole('dialog', { name: '欢迎来到跑团编年史' });
  await hall.waitFor({ state: 'visible', timeout: 10000 });

  for (const [w, h] of [
    [1280, 800],
    [1024, 768],
    [390, 844],
    [375, 812]
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    const quick = hall.getByText(/更多官方剧本一键直达/).locator('..');
    const clip = await quick.evaluate((el) => {
      const dialog = el.closest('[role="dialog"]');
      const scrollHost = el.parentElement;
      const pills = el.querySelectorAll('button');
      const rect = el.getBoundingClientRect();
      const hostRect = (scrollHost || dialog).getBoundingClientRect();
      return {
        count: pills.length,
        gap: Math.round(hostRect.bottom - rect.bottom),
        overflowX: document.documentElement.scrollWidth - window.innerWidth
      };
    });
    assert.equal(clip.count, 6, `Expected 6 quick-world pills at ${w}x${h}`);
    assert.ok(clip.gap >= 0, `Quick-world pills clipped at ${w}x${h}: gap=${clip.gap}`);
    assert.ok(clip.overflowX <= 0, `Horizontal overflow at ${w}x${h}: ${clip.overflowX}`);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);

  // Verify radar trigger directly from Welcome Hall opens ScenarioDossierModal & Esc closes it
  await hall.locator('[data-radar-trigger="mod_orpheus_zero_second"]').click();
  const hallDossier = page.getByRole('dialog', { name: /零秒乘客：俄耳甫斯号/ });
  await hallDossier.waitFor({ state: 'visible' });
  assert.equal(await hallDossier.locator('svg[data-radar-variant="full"]').count(), 1);
  await page.keyboard.press('Escape');
  await hallDossier.waitFor({ state: 'hidden' });

  // Open Module Library from Welcome Hall
  await hall.getByRole('button', { name: /全部 11 套官方剧本/ }).click();
  const library = page.getByRole('dialog', { name: '跑团模组库' });
  await library.waitFor({ state: 'visible' });
  await library.locator('[data-module-card]').first().waitFor({ state: 'visible' });

  // 2. Verify all 6 categories & micro radars render
  const initialCardCount = await library.locator('[data-module-card]').count();
  assert.equal(initialCardCount, 30, `Expected 30 library module cards (10 official + 20 community), got ${initialCardCount}`);

  const microRadarCount = await library.locator('svg[data-radar-variant="micro"]').count();
  // 1 tutorial micro radar + 30 module card micro radars = 31
  assert.equal(microRadarCount, 31, `Expected 31 micro radar SVGs (1 tutorial + 30 cards), got ${microRadarCount}`);

  for (const label of ['密室深海', '民俗哥特', '都市怪谈', '魔导蒸汽', '地城史诗', '童话妙趣']) {
    const btn = library.getByRole('button', { name: new RegExp(label) });
    assert.equal(await btn.count(), 1, `Missing category pill: ${label}`);
  }

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v41-01-module-library-taxonomy-dark.png') });
    await library.locator('[data-module-card]').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(180);
    await page.screenshot({ path: resolve(shotDir, 'v41-01b-module-cards-radars.png') });
  }

  // Test category filter: 民俗哥特 (6 worlds)
  await library.getByRole('button', { name: /民俗哥特/ }).click();
  assert.equal(await library.locator('[data-module-card]').count(), 6, 'Expected 6 folk_retro worlds');
  await library.getByText(/青瓷雨夜：古镇当铺的第七口箱/).first().waitFor({ state: 'visible' });

  // Test category filter: 地城史诗 (4 worlds)
  await library.getByRole('button', { name: /地城史诗/ }).click();
  assert.equal(await library.locator('[data-module-card]').count(), 4, 'Expected 4 dungeon_epic worlds');
  await library.getByText(/霜巨人锻炉：永冬山巅的熄火圣锤/).first().waitFor({ state: 'visible' });

  // Reset to all genres and test difficulty filter + sort
  await library.getByRole('button', { name: '全部题材', exact: true }).click();
  await library.getByRole('button', { name: /硬核烧脑/ }).click();
  const hardcoreCount = await library.locator('[data-module-card]').count();
  assert.ok(hardcoreCount >= 6, `Expected >= 6 hardcore worlds, got ${hardcoreCount}`);

  await library.getByLabel('剧本排序方式').selectOption('diff_desc');
  const firstHardcoreId = await library.locator('[data-module-card]').first().getAttribute('data-module-card');
  assert.ok(
    firstHardcoreId === 'mod_orpheus_zero_second' || firstHardcoreId === 'mod_comm_mariana_sub',
    `Expected top hardcore world to be Orpheus or Mariana Sub, got ${firstHardcoreId}`
  );

  // 3. Open Full ScenarioDossierModal on Orpheus & test live tier morphing + side-by-side comparison
  const orpheusCard = library.locator('[data-module-card="mod_orpheus_zero_second"]');
  await orpheusCard.getByRole('button', { name: /雷达档案/ }).click();
  const dossier = page.getByRole('dialog', { name: /零秒乘客：俄耳甫斯号/ });
  await dossier.waitFor({ state: 'visible' });

  const getMainPolygon = () =>
    dossier.locator('svg[data-radar-variant="full"] polygon').last().getAttribute('points');

  const pointsClassic = await getMainPolygon();
  await dossier.getByRole('button', { name: /剧情沉浸/ }).click();
  const pointsStory = await getMainPolygon();
  await dossier.getByRole('button', { name: /深渊硬核/ }).click();
  const pointsHardcore = await getMainPolygon();

  assert.notEqual(pointsStory, pointsClassic, 'Radar polygon must morph between Story and Classic');
  assert.notEqual(pointsHardcore, pointsStory, 'Radar polygon must morph between Story and Hardcore');

  // Reset to Classic and compare against Acorn Bell
  await dossier.getByRole('button', { name: /经典博弈/ }).click();
  await dossier.getByLabel('选择要对比的剧本').selectOption('mod_acorn_bell');
  await dossier.getByText(/对比：微光鼠堡/).first().waitFor({ state: 'visible' });

  // Click an axis bar to switch spotlight
  await dossier.getByRole('button', { name: /精神压迫/ }).click();
  await dossier.getByText(/对比 · 微光鼠堡/).first().waitFor({ state: 'visible' });

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v41-02-radar-dossier-compare-dark.png') });
  }

  // 4. Launch 《青瓷雨夜》 directly from Dossier (or close & launch) and test Light Theme + LeftSidebar Radar
  await page.keyboard.press('Escape');
  await dossier.waitFor({ state: 'hidden' });

  await library.getByRole('button', { name: '不限难度', exact: true }).click();
  await library.getByRole('button', { name: /民俗哥特/ }).click();
  const celadonCard = library.locator('[data-module-card="mod_celadon_pawnshop"]');
  await celadonCard.getByRole('button', { name: /3 秒开团/ }).click();
  await library.waitFor({ state: 'hidden', timeout: 15000 });

  // Switch LeftSidebar to Plot tab & expand in-campaign compact radar
  await page.getByRole('button', { name: '剧情', exact: true }).click();
  await page.getByText(/民俗哥特/).first().waitFor({ state: 'visible' });
  await page.locator('aside').getByRole('button', { name: /民俗哥特/ }).first().click();
  assert.equal(await page.locator('aside svg[data-radar-variant="compact"]').count(), 1);

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v41-04-in-campaign-sidebar-radar.png') });
  }

  // 5. Switch to Light Parchment Theme and verify Dossier readability & contrast
  await page.getByRole('button', { name: /更多功能/ }).click();
  await page.getByRole('button', { name: /切换至浅色护眼主题/ }).click();
  await page.locator('html[data-theme="light"]').waitFor({ state: 'attached' });

  await page.locator('aside').getByRole('button', { name: /雷达/ }).first().click();
  const lightDossier = page.getByRole('dialog', { name: /青瓷雨夜/ });
  await lightDossier.waitFor({ state: 'visible' });
  await lightDossier.getByLabel('选择要对比的剧本').selectOption('mod_greystone_ruins');
  await lightDossier.getByText(/对比：灰岩哨站/).first().waitFor({ state: 'visible' });
  // Wait briefly for poster image decode & toast fade so light-theme screenshot is crisp
  await page.waitForTimeout(250);

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v41-03-radar-dossier-light.png') });
  }

  await page.keyboard.press('Escape');
  await lightDossier.waitFor({ state: 'hidden' });

  // 6. Mobile portrait (390x844 & 375x812): open Module Library & Dossier on mobile and verify zero horizontal overflow
  await page.getByRole('button', { name: /模组库/ }).first().click();
  await library.waitFor({ state: 'visible' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const libOverflow390 = await library.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(libOverflow390 <= 1, `ModuleLibrary mobile overflow at 390x844: ${libOverflow390}`);

  await library.locator('[data-module-card]').first().getByRole('button', { name: /雷达档案/ }).click();
  const mobileDossier = page.locator('[role="dialog"][aria-labelledby="scenario-dossier-title"]');
  await mobileDossier.waitFor({ state: 'visible' });

  for (const [w, h] of [
    [390, 844],
    [375, 812]
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    const dossierOverflow = await mobileDossier.evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(dossierOverflow <= 1, `Dossier mobile overflow at ${w}x${h}: ${dossierOverflow}`);
    if (w === 390 && shotDir) {
      await page.screenshot({ path: resolve(shotDir, 'v41-05-mobile-radar-390.png') });
    }
  }

  await page.keyboard.press('Escape');
  await mobileDossier.waitFor({ state: 'hidden' });

  const libOverflow375 = await library.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(libOverflow375 <= 1, `ModuleLibrary mobile overflow at 375x812: ${libOverflow375}`);

  assert.deepEqual(errors, [], `Encountered runtime/console/HTTP errors: ${errors.join('; ')}`);
  console.log(
    JSON.stringify({
      ok: true,
      cards: initialCardCount,
      microRadars: microRadarCount,
      categories: 6,
      tierMorphVerified: true,
      compareOverlayVerified: true,
      themes: ['dark', 'light'],
      mobileVerified: ['390x844', '375x812'],
      errors: 0
    })
  );
} finally {
  await browser.close();
  await app.close();
}
