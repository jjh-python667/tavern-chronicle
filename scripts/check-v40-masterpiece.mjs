import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const { chromium } = createRequire(import.meta.url)('playwright');
const shotDir = process.env.V40_SHOT_DIR ? resolve(process.env.V40_SHOT_DIR) : '';
if (shotDir) mkdirSync(shotDir, { recursive: true });

const { app } = await createServerApp({ dbPath: ':memory:', staticDir: dist });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

const errors = [];
const monitor = (p) => {
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  p.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) {
      errors.push(`HTTP ${r.status()} ${r.url()}`);
    }
  });
};

const checkOverflow = async (page, tag) => {
  const diff = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(diff, 0, `Horizontal overflow at ${tag}: ${diff}px`);
};

try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  monitor(page);

  // =========================================================================
  // 1. 3D Cinema Opening (?intro=astrolabe): Stage3DViewport, 4-Act, Styles, CTA
  // =========================================================================
  await page.goto(`${base}/?intro=astrolabe`, { waitUntil: 'networkidle' });
  const intro = page.getByRole('dialog', { name: '跑团编年史开场动画' });
  await intro.waitFor({ state: 'visible' });

  // Verify warm baseHex (R > B) and real 3D canvas actively rendered
  const introMetrics = await intro.evaluate((el) => {
    const bg = getComputedStyle(el).backgroundColor;
    const canvas = el.querySelector('canvas');
    return {
      bg,
      hasCanvas: Boolean(canvas),
      canvasW: canvas?.width ?? 0,
      canvasH: canvas?.height ?? 0,
      style: el.getAttribute('data-intro-style')
    };
  });
  const [ir, , ib] = introMetrics.bg.match(/\d+/g).map(Number);
  assert(ir > ib, `Expected warm intro baseHex (R > B), got ${introMetrics.bg}`);
  assert(introMetrics.hasCanvas && introMetrics.canvasW > 0 && introMetrics.canvasH > 0, 'Expected active 3D canvas in OpeningIntroOverlay');
  assert.equal(introMetrics.style, 'astrolabe');

  // Wait for Act III full title + CTA reveal (~2.5s) and exercise mouse 3D orbit before screenshot
  await page.waitForTimeout(2500);
  await page.mouse.move(760, 340);
  await page.waitForTimeout(250);
  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v40-01-cinema-opening.png') });
  }

  // Test live 1/2/3 style switcher
  await page.keyboard.press('2');
  assert.equal(await intro.getAttribute('data-intro-style'), 'eldritch');
  await page.keyboard.press('3');
  assert.equal(await intro.getAttribute('data-intro-style'), 'ember');
  await page.keyboard.press('1');
  assert.equal(await intro.getAttribute('data-intro-style'), 'astrolabe');

  // Dismiss via the new dramatic primary CTA button
  const enterCta = intro.getByRole('button', { name: /推门入座/ });
  await enterCta.waitFor({ state: 'visible' });
  await enterCta.click();
  await intro.waitFor({ state: 'hidden' });

  // =========================================================================
  // 2. 3D Theater Welcome Hall: Hero 3D canvas, Experience Path, 3D Tilt, 4-Viewport Pills
  // =========================================================================
  const hall = page.getByRole('dialog', { name: '欢迎来到跑团编年史' });
  await hall.waitFor({ state: 'visible' });

  // Verify hero 3D canvas & 1-line recommended path strip
  const hallCanvasOk = await hall.evaluate((el) => {
    const c = el.querySelector('canvas');
    return Boolean(c && c.width > 0 && c.height > 0);
  });
  assert(hallCanvasOk, 'Expected active 3D hall canvas inside WelcomeHallModal hero');
  await hall.getByText(/今晚推荐体验路径/).waitFor({ state: 'visible' });

  // Hover first featured poster card to exercise 3D tilt + golden specular glint
  const firstPoster = hall.locator('.choice-card-lift').first();
  const posterBox = await firstPoster.boundingBox();
  assert(posterBox, 'Expected featured poster bounding box');
  await page.mouse.move(posterBox.x + posterBox.width * 0.72, posterBox.y + posterBox.height * 0.3);
  await page.waitForTimeout(220);
  const posterTransform = await firstPoster.evaluate((el) => el.style.transform);
  assert(posterTransform.includes('perspective(') && posterTransform.includes('rotateY('), `Expected 3D tilt transform on poster hover, got "${posterTransform}"`);

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v40-02-welcome-hall-3d.png') });
  }

  // Verify all 6 quick-world pills have >= 0 clearance across all 4 viewports
  const hallClearances = {};
  for (const [vw, vh] of [
    [1280, 800],
    [1024, 768],
    [390, 844],
    [375, 812]
  ]) {
    await page.setViewportSize({ width: vw, height: vh });
    await page.waitForTimeout(160);
    const quick = hall.getByText(/更多官方剧本一键直达/).locator('..');
    const info = await quick.evaluate((el) => ({
      count: el.querySelectorAll('button').length,
      gap: Math.round(el.parentElement.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom)
    }));
    hallClearances[`${vw}x${vh}`] = info;
    assert.equal(info.count, 6, `Expected 6 quick-world pills at ${vw}x${vh}`);
    assert(info.gap >= 0, `Quick-world pills clipped at ${vw}x${vh}: gap=${info.gap}px`);
    await checkOverflow(page, `welcome-hall-${vw}x${vh}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // Launch Celadon Pawnshop to audit 3-plane 3D backdrop, Solo Companion, Easter Eggs & 6 Mini-Games
  await hall.getByRole('button', { name: /青瓷雨夜/ }).first().click();
  await hall.waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape'); // dismiss opening cutscene if active
  await page.waitForTimeout(350);

  // =========================================================================
  // 3. Live Stage: 3-Plane 3D Parallax Backdrop, AAA Contrast, Solo Companion, Easter Eggs & Co-Op
  // =========================================================================
  const stageCheck = await page.evaluate(() => {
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
    const mainCanvases = document.querySelectorAll('main canvas').length;
    const preset = document.querySelector('main [data-atmosphere-preset]')?.getAttribute('data-atmosphere-preset');
    return { bg, ratio, mainCanvases, preset };
  });
  assert(stageCheck.ratio >= 14, `Expected AAA contrast >= 14:1, got ${stageCheck.ratio.toFixed(2)}`);
  assert.equal(stageCheck.mainCanvases, 1, `Expected strictly 1 active backdrop canvas in <main>, got ${stageCheck.mainCanvases}`);
  assert.equal(stageCheck.preset, 'celadon_rain');

  // Verify Solo Companion Dock in LeftSidebar
  const soloDock = page.locator('section[aria-label="单人旅伴与彩蛋图鉴"]');
  await soloDock.waitFor({ state: 'visible' });
  await soloDock.getByText(/巡巷更夫·老宋/).first().waitFor({ state: 'visible' });

  // Switch inner voice channels (直觉 / 理性 / 胆识 / 旅伴)
  await soloDock.getByRole('tab', { name: /直觉/ }).click();
  await soloDock.getByText(/\[直觉/).waitFor({ state: 'visible' });
  await soloDock.getByRole('tab', { name: /理性/ }).click();
  await soloDock.getByText(/\[理性/).waitFor({ state: 'visible' });
  await soloDock.getByRole('tab', { name: /胆识/ }).click();
  await soloDock.getByText(/\[胆识/).waitFor({ state: 'visible' });
  await soloDock.getByRole('tab', { name: /旅伴/ }).click();

  // Trigger Camp Banter & Random Encounter directly from Solo Companion Dock
  const waitTurnDone = async () => {
    await page.waitForFunction(() => !document.querySelector('button[aria-label="行动输入"]') && !document.body.innerText.includes('停止生成'), { timeout: 15000 });
    await page.waitForTimeout(250);
  };

  await soloDock.getByRole('button', { name: /篝火幕间/ }).click();
  await page.waitForFunction(() => /青溪镇|灯笼|桂花糕|茶|芭蕉|评弹/.test(document.querySelector('main')?.innerText || ''), { timeout: 12000 });
  await waitTurnDone();

  await soloDock.getByRole('button', { name: /突发奇遇/ }).click();
  await page.waitForFunction(() => (document.querySelector('main')?.innerText || '').includes('【突发奇遇'), { timeout: 12000 });
  await waitTurnDone();

  // Trigger hidden Easter Eggs (Celadon 739 abacus + Universal Scroll Zero & Tavern Cat)
  const composer = page.locator('textarea[aria-label="行动输入"]');
  await composer.fill('我在永安典紫檀柜前按七三九拨响黄铜算盘，顺手摸猫并细查零号羊皮卷的秘闻！');
  await page.getByRole('button', { name: '发送' }).click();
  await page.waitForFunction(() => (document.querySelector('main')?.innerText || '').includes('【隐藏彩蛋'), { timeout: 12000 });
  await waitTurnDone();

  // Verify Solo Companion Dock detected and persisted the unlocked easter eggs
  await soloDock.getByText(/发现彩蛋/).first().waitFor({ state: 'visible', timeout: 8000 });
  const storedEggs = await page.evaluate(() => JSON.parse(localStorage.getItem('trpg_easter_eggs_v1') || '[]'));
  assert(storedEggs.length >= 2, `Expected >= 2 persisted easter eggs, got ${JSON.stringify(storedEggs)}`);

  // Trigger subtle 3D stage mouse parallax and capture full live stage screenshot
  await page.mouse.move(740, 220);
  await page.waitForTimeout(250);
  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v40-03-live-stage-solo.png') });
  }

  // Open Easter Egg Codex modal and verify unlocked + veiled entries
  await soloDock.getByRole('button', { name: '彩蛋图鉴', exact: true }).click();
  const codex = page.getByRole('dialog', { name: '隐藏彩蛋与秘闻图鉴' });
  await codex.waitFor({ state: 'visible' });
  await codex.getByText(/总收集/).waitFor({ state: 'visible' });
  await codex.getByText(/\?\?\? · 未揭晓秘闻/).first().waitFor({ state: 'visible' });
  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v40-04-easter-egg-codex.png') });
  }
  await page.keyboard.press('Escape');
  await codex.waitFor({ state: 'hidden' });

  // Verify Co-Op Synergy Panel expands & tabletop reactions work
  const coopPanel = page.locator('section[aria-label="多人协作与合击面板"]');
  await coopPanel.waitFor({ state: 'visible' });
  const coopToggle = coopPanel.locator('button').first();
  if ((await coopToggle.getAttribute('aria-expanded')) === 'false') {
    await coopToggle.click();
  }
  await coopPanel.getByRole('button', { name: /精彩扮演/ }).click();
  await coopPanel.getByText(/一拍合击 · 掩护队友/).waitFor({ state: 'visible' });
  await coopPanel.getByText(/分头行动与位置速查/).waitFor({ state: 'visible' });

  // =========================================================================
  // 4. 6-Game Tabletop Modal: Verify all 6 tabs + Rune Circuit + Liar's Dice + Cipher Wheel
  // =========================================================================
  await page.getByRole('button', { name: '桌边小游戏' }).click();
  const mg = page.getByRole('dialog', { name: '桌边小游戏与互动仪式' });
  await mg.waitFor({ state: 'visible' });

  for (const tabName of [
    '黄铜拨针开锁',
    '共振示波调谐',
    '黄铜塔罗占卜',
    '秘法符文星阵',
    '酒馆吹牛骰盅',
    '密文转轮破译'
  ]) {
    await mg.getByRole('button', { name: tabName }).waitFor({ state: 'visible' });
  }

  // Game 4: Rune Circuit rotation
  await mg.getByRole('button', { name: '秘法符文星阵' }).click();
  await mg.locator('[data-rune-tile="0"]').click();
  await mg.getByText(/旋转 1 次/).waitFor({ state: 'visible' });

  // Game 5: Tavern Liar's Dice round
  await mg.getByRole('button', { name: '酒馆吹牛骰盅' }).click();
  await mg.getByRole('button', { name: '摇动黄铜骰盅' }).click();
  await mg.getByRole('button', { name: /叫价：/ }).waitFor({ state: 'visible', timeout: 5000 });
  await mg.getByRole('button', { name: /叫价：/ }).click();
  await page.waitForTimeout(600);

  // Game 6: Concentric Brass Cipher Wheel -> rotate until aligned & solved (max 12 steps)
  await mg.getByRole('button', { name: '密文转轮破译' }).click();
  let cipherSolved = false;
  for (let i = 0; i < 12; i++) {
    await mg.getByRole('button', { name: '顺转一格' }).click();
    await page.waitForTimeout(80);
    if (await mg.getByText(/密匙咬合 · 破译成功/).isVisible().catch(() => false)) {
      cipherSolved = true;
      break;
    }
  }
  assert(cipherSolved, 'Expected Concentric Brass Cipher Wheel to solve within 12 steps');
  await page.waitForTimeout(250);
  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v40-05-minigames-6.png') });
  }
  await mg.getByRole('button', { name: '携破译秘闻填入行动框' }).click();
  await mg.waitFor({ state: 'hidden' });
  const cipherDraft = await composer.inputValue();
  assert(cipherDraft.length > 12, `Expected cipher draft in composer, got "${cipherDraft}"`);
  await composer.fill('');

  await checkOverflow(page, 'desktop-1280-after-v40');

  // =========================================================================
  // 5. Mobile 390x844 & 375x812 Zero-Overflow & Composer Accessibility Check
  // =========================================================================
  for (const [mw, mh] of [
    [390, 844],
    [375, 812]
  ]) {
    await page.setViewportSize({ width: mw, height: mh });
    await page.waitForTimeout(220);
    await checkOverflow(page, `mobile-${mw}x${mh}`);
    assert(await composer.isVisible(), `Composer must stay visible at ${mw}x${mh}`);
  }

  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join(' | ')}`);
  console.log(
    JSON.stringify(
      {
        ok: true,
        introBg: introMetrics.bg,
        introCanvas: `${introMetrics.canvasW}x${introMetrics.canvasH}`,
        hallClearances,
        darkContrast: Number(stageCheck.ratio.toFixed(2)),
        unlockedEasterEggs: storedEggs,
        sixMiniGamesVerified: true,
        cipherDraftPreview: cipherDraft.slice(0, 26),
        errors: errors.length
      },
      null,
      2
    )
  );
  await page.close();
} finally {
  await browser.close();
  await app.close();
}
