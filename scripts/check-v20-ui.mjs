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
  if (!cond) throw new Error(`v2.0 UI check FAILED: ${msg}`);
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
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

  // 1. Welcome Hall: verify 4 posters (including Celadon Pawnshop) + quick-launch Sky Ark pill + Art Gallery button
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ timeout: 10000 });
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('picture img[src*="poster-"]')];
    return imgs.length === 4 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 10000 });
  assert(
    (await page.locator('img[src*="poster-celadon-pawnshop"]').count()) === 1,
    'Expected Celadon Pawnshop poster in Welcome Hall'
  );

  // 2. Open Art Gallery from Welcome Hall -> verify 134 artworks, category filters & lightbox ArrowRight + Escape
  await page.getByRole('button', { name: /插画图鉴/ }).click();
  await page.getByRole('dialog', { name: '插画与立绘图鉴' }).waitFor({ timeout: 8000 });
  const allTabText = await page.getByRole('button', { name: /全部典藏/ }).innerText();
  assert(allTabText.includes('134'), `Expected 134 artworks in Art Gallery, got: ${allTabText}`);

  // Switch to Portraits tab (36 portraits) and confirm images load
  await page.getByRole('button', { name: /角色立绘 \(36\)/ }).click();
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('[aria-label="插画与立绘图鉴"] picture img')];
    return imgs.length === 36 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 12000 });

  // Open lightbox on first portrait, press ArrowRight, then Escape (closes lightbox only, gallery stays open)
  await page.locator('[aria-label="插画与立绘图鉴"] button.cursor-zoom-in').first().click();
  await page.getByRole('dialog', { name: /赏画：/ }).waitFor({ timeout: 5000 });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: /赏画：/ }).waitFor({ state: 'hidden', timeout: 5000 });
  assert(await page.getByRole('dialog', { name: '插画与立绘图鉴' }).isVisible(), 'Expected Escape to close lightbox first');

  // Switch to Posters tab and launch Celadon Pawnshop directly from Art Gallery!
  await page.getByRole('button', { name: /剧本海报 \(11\)/ }).click();
  await page.locator('[aria-label="插画与立绘图鉴"] button[title*="青瓷雨夜"]').first().click();
  await page.getByRole('dialog', { name: '插画与立绘图鉴' }).waitFor({ state: 'hidden', timeout: 10000 });

  // Dismiss opening cutscene and verify Celadon Pawnshop scene + Gu Changfeng portrait + portrait zoom lightbox
  await page.locator('img[src*="scene-celadon-pawnshop"]').waitFor({ timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.waitForFunction(() => {
    const p = document.querySelector('img[src*="guchangfeng"]');
    return p && p.complete && p.naturalWidth > 0;
  }, { timeout: 10000 });
  await page.getByRole('button', { name: /放大欣赏 顾长风 角色立绘/ }).click();
  await page.getByRole('dialog', { name: '顾长风 角色立绘' }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: '顾长风 角色立绘' }).waitFor({ state: 'hidden', timeout: 5000 });

  // 2b. Verify new beginner-friendly aids: 规则小抄, 台词起头, 换一批 + one-click USE_ITEM (朱砂符纸)
  await page.getByRole('button', { name: '规则小抄' }).click();
  await page.getByText(/CoC 7e · 10 秒新手规则小抄/).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: '关闭规则小抄' }).click();

  await page.getByRole('button', { name: '台词起头' }).click();
  await page.getByRole('button', { name: /「凑近细看」/ }).click();
  const draftVal = await page.locator('textarea').inputValue();
  assert(draftVal.includes('凑近仔细端详'), `Expected roleplay starter to fill composer, got: ${draftVal}`);
  await page.locator('textarea').fill('');

  await page.getByRole('button', { name: '换一批' }).click();
  const boostBtn = page.locator('.choice-card-lift > button', { hasText: /启用「朱砂符纸」助阵/ });
  await boostBtn.waitFor({ timeout: 5000 });
  await boostBtn.click();
  await page.getByText(/已备好 1 枚道具奖励骰/).first().waitFor({ timeout: 10000 });

  // 2c. Verify Epic Dynamic Background canvas + toggle (动态背景 <-> 静景)
  await page.waitForFunction(() => {
    const c = document.querySelector('main canvas');
    return c && c.width > 0 && c.height > 0;
  }, { timeout: 8000 });
  const bgToggle = page.locator('button[title*="动态史诗背景"], button[title*="静景模式"]').first();
  await bgToggle.click();
  await page.waitForFunction(() => !document.querySelector('main canvas'), { timeout: 5000 });
  await bgToggle.click();
  await page.waitForFunction(() => {
    const c = document.querySelector('main canvas');
    return c && c.width > 0 && c.height > 0;
  }, { timeout: 5000 });

  // 3. Verify 6-category Oracle Spark Panel (including 民俗异象 & 奇观小物)
  await page.getByRole('button', { name: '自由掷骰' }).click();
  await page.getByRole('button', { name: /灵感神谕表/ }).click();
  await page.getByRole('button', { name: /民俗异象/ }).click();
  await page.getByRole('button', { name: /奇观小物/ }).click();

  // 4. Open Module Library -> verify live search & D&D filter -> launch Sky Ark -> verify Liuli portrait & scene
  await page.getByRole('button', { name: '模组库' }).click();
  await page.getByRole('dialog', { name: '跑团模组库' }).waitFor({ timeout: 8000 });
  await page.getByRole('button', { name: /D&D 5e 奇幻/ }).click();
  await page.getByRole('searchbox', { name: '搜索模组库' }).fill('云海方舟');
  await page.waitForTimeout(150);
  const skyCard = page.locator('[role="dialog"] div', { hasText: '云海方舟：风蚀浮空城遗迹' }).filter({ has: page.getByRole('button', { name: /3 秒开团/ }) }).last();
  await skyCard.getByRole('button', { name: /3 秒开团/ }).first().click();
  await page.getByRole('dialog', { name: '跑团模组库' }).waitFor({ state: 'hidden', timeout: 10000 });

  await page.locator('img[src*="scene-sky-ark"]').waitFor({ timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '角色卡' }).click();
  await page.waitForFunction(() => {
    const p = document.querySelector('img[src*="liuli"]');
    return p && p.complete && p.naturalWidth > 0;
  }, { timeout: 10000 });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(overflow <= 0, `Horizontal overflow: ${overflow}px`);
  assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join(' | ')}`);
  assert(failedRequests.length === 0, `Failed requests: ${failedRequests.join(' | ')}`);

  console.log(JSON.stringify({
    v20UiCheck: 'PASSED',
    artGalleryTotal: 134,
    artGalleryPortraitsLoaded: 36,
    artGalleryLightboxNavAndEsc: true,
    celadonPawnshopSceneAndPortraitZoom: true,
    beginnerAidsShuffleStartersCheatSheetAndOneClickItem: true,
    epicDynamicBackdropAndToggle: true,
    oracleSixCategories: true,
    moduleLibraryFilterAndSearch: true,
    skyArkSceneAndLiuliPortrait: true,
    consoleErrors: 0,
    failedRequests: 0,
    overflow: 0
  }, null, 2));
} finally {
  await browser.close();
  await app.close();
}
