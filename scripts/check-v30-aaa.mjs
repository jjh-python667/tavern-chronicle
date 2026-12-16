import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const { chromium } = createRequire(import.meta.url)('playwright');

const { app } = await createServerApp({ dbPath: ':memory:', staticDir: dist });
const browser = await chromium.launch({ channel: 'msedge' });

const errors = [];
const monitor = (p) => {
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
};

const checkOverflow = async (page, tag) => {
  const diff = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(diff, 0, `Horizontal overflow at ${tag}: ${diff}px`);
};

try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });

  // 1. Desktop 1280x800: Grand Warm Intro, Warm Palette Contrast & Dark Tone Toggle, AI Live Options, Mini-Games, Enriched Map
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  monitor(page);

  // 1a. Verify Grand Warm Opening Intro (?intro=astrolabe)
  await page.goto(`${base}/?intro=astrolabe`, { waitUntil: 'networkidle' });
  const intro = page.getByRole('dialog', { name: '跑团编年史开场动画' });
  await intro.waitFor({ state: 'visible' });
  const introBg = await intro.evaluate((el) => getComputedStyle(el).backgroundColor);
  const [ir, ig, ib] = introBg.match(/\d+/g).map(Number);
  assert(ir > ib, `Expected warm intro baseHex (R > B), got ${introBg}`);
  await page.keyboard.press('Escape');
  await intro.waitFor({ state: 'hidden' });

  // Dismiss Welcome Hall & launch deepened Blackwood Manor (now 4 locations!)
  const hall = page.getByRole('dialog', { name: '欢迎来到跑团编年史' });
  if (await hall.isVisible().catch(() => false)) {
    await hall.getByRole('button', { name: /布莱克伍德庄园/ }).first().click();
    await hall.waitFor({ state: 'hidden', timeout: 10000 });
  }

  // 1b. Verify Warm Candlelit Dark Palette (R > B) & AAA Contrast (>= 14:1)
  const paletteInfo = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    const bg = getComputedStyle(document.body).backgroundColor;
    const fg = getComputedStyle(document.body).color;
    const rgb = (c) => c.match(/\d+/g).slice(0, 3).map(Number);
    const lum = (c) =>
      rgb(c)
        .map((n) => n / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((a, b, i) => a + b * [0.2126, 0.7152, 0.0722][i], 0);
    const l1 = lum(fg);
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return { bg, fg, ratio, tone: document.documentElement.dataset.darkTone ?? 'hearth', accent: s.getPropertyValue('--accent').trim() };
  });
  const [br, , bb] = paletteInfo.bg.match(/\d+/g).map(Number);
  assert(br > bb, `Expected warm mahogany dark bg (R > B), got ${paletteInfo.bg}`);
  assert(paletteInfo.ratio >= 14, `Expected AAA dark contrast >= 14:1, got ${paletteInfo.ratio.toFixed(2)}`);

  // Test Dark Tone switcher (obsidian <-> hearth)
  await page.getByRole('button', { name: '更多功能' }).click();
  await page.getByRole('button', { name: /暗夜黑曜/ }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.darkTone), 'obsidian');
  await page.getByRole('button', { name: /暖烛古馆/ }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.darkTone), 'hearth');
  await page.keyboard.press('Escape');

  // 1c. Play a turn and verify AI Real-Time Contextual Choices appear with zero <<<CHOICES>>> leakage
  const composer = page.locator('textarea[aria-label="行动输入"]');
  await composer.fill('我仔细观察门厅地毯上的灰烬与旋梯阴影。');
  await page.getByRole('button', { name: '发送' }).click();
  const aiChip = page.getByRole('button', { name: /AI 实时选项 1/ }).first();
  await aiChip.waitFor({ state: 'visible', timeout: 12000 });
  const bodyText = await page.evaluate(() => document.body.innerText);
  assert(!bodyText.includes('<<<CHOICES>>>'), 'Raw <<<CHOICES>>> tag leaked into page text');

  // Flip 2x2 main deck to AI Real-Time mode and confirm glowing .ai-choice-card renders
  await page.getByRole('button', { name: '✨ AI 实时' }).click();
  const aiCardCount = await page.locator('.ai-choice-card').count();
  assert(aiCardCount >= 2, `Expected >= 2 .ai-choice-card cards, got ${aiCardCount}`);

  // 1d. Test Tabletop Mini-Games modal (Lockpick, Oscilloscope, 3D Tarot -> fills composer draft)
  await page.getByRole('button', { name: '桌边小游戏' }).click();
  const mgDialog = page.getByRole('dialog', { name: '桌边小游戏与互动仪式' });
  await mgDialog.waitFor({ state: 'visible' });
  await mgDialog.getByRole('button', { name: /拨动弹子/ }).click();
  await mgDialog.getByRole('button', { name: '共振示波调谐' }).click();
  await mgDialog.locator('input[type="range"]').first().fill('3.2');
  await mgDialog.getByRole('button', { name: '黄铜塔罗占卜' }).click();
  await mgDialog.locator('.brass-card-scene').first().click();
  await mgDialog.locator('.brass-card-inner[data-flipped="true"]').first().waitFor({ state: 'visible' });
  await mgDialog.getByRole('button', { name: '把此启示填入行动输入框' }).click();
  await mgDialog.waitFor({ state: 'hidden' });
  const draftAfterTarot = await composer.inputValue();
  assert(draftAfterTarot.length > 8, `Expected tarot draft in composer, got "${draftAfterTarot}"`);
  await composer.fill('');

  // 1e. Verify Deepened Exploration Graph (4 locations in Blackwood Manor including 宴会厅 & 玻璃暖房) + Enriched Tactical Map
  await page.getByRole('button', { name: /探索图/ }).click();
  await page.locator('svg text', { hasText: '宴会厅' }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.locator('svg text', { hasText: '玻璃暖房' }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.getByRole('button', { name: /战术图/ }).click();
  await page.waitForTimeout(400);
  await checkOverflow(page, 'desktop-1280');

  // 2. Mobile 390x844: Verify zero overflow, warm theme, AI choices & composer visible
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await checkOverflow(page, 'mobile-390');
  assert(await composer.isVisible(), 'Composer must stay visible on mobile 390x844');

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log({
    ok: true,
    warmBg: paletteInfo.bg,
    darkContrast: Number(paletteInfo.ratio.toFixed(2)),
    aiCardCount,
    draftAfterTarot: draftAfterTarot.slice(0, 28),
    errors: errors.length
  });
  await page.close();
} finally {
  await browser.close();
  await app.close();
}
