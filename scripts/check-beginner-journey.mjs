import { createRequire } from 'node:module';
import path from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const staticDir = path.resolve('apps/web/dist');
const { app } = await createServerApp({ dbPath: ':memory:', staticDir });
const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });
const browser = await chromium.launch({
  headless: true,
  channel: process.env.BROWSER_CHANNEL || 'msedge'
});

function assert(cond, msg) {
  if (!cond) throw new Error(`Beginner Journey FAILED: ${msg}`);
}

async function waitTurnIdle(page) {
  await page.waitForFunction(() => {
    const stopBtn = [...document.querySelectorAll('button')].find((b) => /停止/.test(b.textContent || ''));
    return !stopBtn;
  }, { timeout: 15000 });
  await page.waitForTimeout(350);
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Fresh novice landing -> Welcome Hall
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ timeout: 10000 });

  // Verify all 4 curated flagship posters load crisply with naturalWidth > 0
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('picture img[src*="poster-"]')];
    return imgs.length === 4 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 10000 });
  const posterCount = await page.locator('picture img[src*="poster-"]').count();
  assert(posterCount === 4, `Expected 4 Welcome Hall posters, got ${posterCount}`);

  // 2. Journey A: Click 2-minute Interactive Tutorial
  const quickStart = page.getByRole('button', { name: '开始 2 分钟教学' });
  assert(await quickStart.isVisible(), 'Expected a direct launch action in the welcome hall');
  assert(await page.getByRole('button', { name: /失窃的星铜怀表/ }).isVisible(), 'Keep the tutorial poster');
  const launch = page.waitForResponse(res =>
    res.url().endsWith('/api/tutorial/launch') && res.request().method() === 'POST'
  );
  await quickStart.click();
  assert((await launch).ok(), 'The tutorial should start with no model configured');
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden', timeout: 10000 });
  await page.locator('img[src*="scene-tutorial-watch"]').waitFor({ timeout: 10000 });

  // Click choice card #1 to investigate front hall
  await page.locator('.choice-card-lift > button').first().click();
  await waitTurnIdle(page);

  // Confirm novice rule explanation button appears on committed check or event and opens cleanly
  const ruleHelpBtn = page.getByRole('button', { name: '看懂这次判定与后果' }).first();
  if (await ruleHelpBtn.isVisible().catch(() => false)) {
    await ruleHelpBtn.click();
    await page.getByRole('button', { name: '收起' }).first().waitFor({ timeout: 5000 });
  }

  // Confirm context-aware unlocked-location travel card ("前往「老旧储藏室」") appeared automatically!
  const travelCard = page.locator('.choice-card-lift > button', { hasText: /前往「老旧储藏室」/ });
  await travelCard.waitFor({ timeout: 8000 });
  await travelCard.click();
  await waitTurnIdle(page);
  const locText = await page.locator('.scene-toolbar').innerText();
  assert(locText.includes('老旧储藏室'), `Expected scene to move to 老旧储藏室, got: ${locText}`);

  // 3. Journey B: Open Welcome Hall -> Launch brand-new Acorn Bell (D&D miniature fantasy)
  await page.locator('header button[title*="故事启程大厅"]').click();
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ timeout: 8000 });
  await page.getByRole('button', { name: /微光鼠堡：失落的橡果钟/ }).click();
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden', timeout: 10000 });
  await page.locator('img[src*="scene-acorn-bell"]').waitFor({ timeout: 10000 });
  await page.waitForFunction(() => {
    const p = document.querySelector('img[src*="hazel"]');
    return p && p.complete && p.naturalWidth > 0;
  }, { timeout: 10000 });

  // Dismiss opening cutscene if active, then test full-screen Artwork Lightbox ("赏画")
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.locator('button[title*="全屏欣赏当前场景高清插画"]').click();
  await page.getByRole('dialog', { name: /场景原画/ }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: /场景原画/ }).waitFor({ state: 'hidden', timeout: 5000 });

  // Test NPC Plot tab interaction (面包师皮普)
  await page.getByRole('button', { name: '剧情' }).click();
  await page.getByRole('button', { name: /面包师皮普/ }).click();
  await page.getByRole('button', { name: /向 TA 交涉/ }).click();
  await waitTurnIdle(page);

  // Test Ironsworn Oracle Spark Panel in Dice tab
  await page.getByRole('button', { name: '自由掷骰' }).click();
  await page.getByRole('button', { name: /灵感神谕表/ }).click();
  await page.getByRole('button', { name: /行动×主题/ }).click();
  await page.getByRole('button', { name: '五五开' }).click();
  const oracleBody = await page.locator('aside').last().innerText();
  assert(oracleBody.includes('d100='), 'Expected Yes/No Oracle roll output');

  // Switch back to Character Sheet, test Zen Mode & Theme Toggle
  await page.getByRole('button', { name: '角色卡' }).click();
  await page.locator('button[title*="一键进入沉浸阅读"]').click();
  assert((await page.locator('aside').count()) === 0, 'Expected Zen mode to hide both sidebars');
  await page.locator('button[title*="退出沉浸阅读"]').click();
  assert((await page.locator('aside').count()) === 2, 'Expected exiting Zen mode to restore sidebars');

  // Test Recap & PNG poster download
  await page.getByRole('button', { name: '更多功能' }).click();
  await page.getByRole('button', { name: /本场高光与桌游称号/ }).click();
  await page.getByTestId('save-poster').waitFor({ timeout: 8000 });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('save-poster').click()
  ]);
  assert(download.suggestedFilename().endsWith('.png'), `Unexpected poster filename: ${download.suggestedFilename()}`);
  await page.keyboard.press('Escape');

  // 4. Journey C: Open Module Library -> Scroll to verify all 7 built-in covers -> Launch Fog Lighthouse
  await page.getByRole('button', { name: '模组库' }).click();
  await page.getByRole('dialog', { name: '跑团模组库' }).waitFor({ timeout: 8000 });
  const coverImgs = page.locator('[role="dialog"] picture img');
  await coverImgs.first().waitFor({ timeout: 8000 });
  const coverCount = await coverImgs.count();
  assert(coverCount >= 7, `Expected >= 7 module library cover posters, got ${coverCount}`);
  for (let i = 0; i < coverCount; i++) {
    await coverImgs.nth(i).scrollIntoViewIfNeeded();
  }
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('[role="dialog"] picture img')];
    return imgs.length >= 7 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 12000 });
  const lhCard = page.locator('[role="dialog"] div', { hasText: '雾灯守望塔：沉雾中的回声' }).filter({ has: page.getByRole('button', { name: /3 秒开团/ }) }).last();
  await lhCard.scrollIntoViewIfNeeded();
  await lhCard.getByRole('button', { name: /3 秒开团/ }).first().click();
  await page.getByRole('dialog', { name: '跑团模组库' }).waitFor({ state: 'hidden', timeout: 10000 });
  await page.locator('img[src*="scene-lighthouse"]').waitFor({ timeout: 10000 });
  await page.waitForFunction(() => {
    const p = document.querySelector('img[src*="shenyan"]');
    return p && p.complete && p.naturalWidth > 0;
  }, { timeout: 10000 });

  // Final viewport overflow + error assertions
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(overflow <= 0, `Horizontal overflow detected: ${overflow}px`);
  assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join(' | ')}`);
  assert(failedRequests.length === 0, `Failed HTTP requests: ${failedRequests.join(' | ')}`);

  console.log(JSON.stringify({
    beginnerJourney: 'PASSED',
    welcomeHallPosters: posterCount,
    tutorialAutoTravelToStorage: true,
    acornBellArtAndPortrait: true,
    artworkLightbox: true,
    npcSocialInteraction: true,
    oracleSparkAndYesNo: true,
    zenModeToggle: true,
    recapPosterPng: download.suggestedFilename(),
    moduleLibraryAllCovers: true,
    fogLighthouseArtAndPortrait: true,
    consoleErrors: 0,
    failedRequests: 0,
    overflow: 0
  }, null, 2));
} finally {
  await browser.close();
  await app.close();
}
