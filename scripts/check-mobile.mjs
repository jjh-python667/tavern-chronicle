// After pnpm build. Use an existing Playwright installation via NODE_PATH.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app } = await createServerApp({
  dbPath: ':memory:',
  staticDir: resolve(import.meta.dirname, '../apps/web/dist')
});
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  for (const [width, height] of [[375, 812], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', res => { if (res.status() >= 400) errors.push(res.status()); });
    const clickTitle = text => page.locator('button[title*="' + text + '"]').first().click();
    const click = name => page.getByRole('button', { name }).first().click();
    await page.goto(base);
    await page.waitForFunction(() => {
      const posters = [...document.querySelectorAll('picture img[src*="poster-"]')];
      return posters.length === 4 && posters.every(img => img.naturalWidth > 0);
    });
    await click(/子夜四〇四/);
    await page.locator('img[src*="poster-midnight"]').waitFor({ state: 'hidden' });
    await page.locator('img[src*="scene-midnight"]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.choice-card-lift').first().waitFor();
    const cards = await page.locator('.choice-card-lift').evaluateAll(els => els.map(e => e.getBoundingClientRect().top));
    assert.equal(cards.length, 4);
    assert(cards[0] === cards[1] && cards[1] < cards[2] && cards[2] === cards[3]);
    const draft = page.locator('textarea:visible').last();
    await draft.fill('保留草稿');
    await page.setViewportSize({ width, height: 430 });
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--app-vvh') === '430px');
    const box = await draft.boundingBox();
    assert(box.y >= 0 && box.y + box.height <= 430);
    await page.setViewportSize({ width, height });
    await clickTitle('当前为');
    assert.equal(await draft.inputValue(), '保留草稿');
    await clickTitle('音画设置');
    for (const label of ['氛围音音量', '桌内音效音量']) {
      const slider = page.getByLabel(label, { exact: true });
      await slider.press('Home');
      assert.equal(await slider.inputValue(), '0');
      await slider.press('End');
      assert.equal(await slider.inputValue(), '100');
    }
    await click(/^总静音$/);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.tavern_audio_prefs_v1)),
      { masterMuted: true, ambientVolume: 1, sfxVolume: 1 });
    await clickTitle('音画设置');
    await click(/^KP$/);
    await clickTitle('2D 战术');
    await click('启用网格底板');
    await page.getByText(/精简站位/).waitFor();
    await clickTitle('导入调查员');
    await page.getByRole('button', { name: /向右移动一格/ }).first().waitFor();
    await clickTitle('网格设置');
    await page.locator('input[type=number]:visible').first().fill('4');
    await click(/^应用$/);
    const readMap = async () => {
      const id = await page.getByLabel('选择战役').inputValue();
      const res = await page.request.get(base + '/api/campaigns/' + id + '/state?audience=gm');
      return (await res.json()).projectedState.tacticalMap;
    };
    const before = await readMap();
    const turn = page.waitForResponse(r => r.url().endsWith('/turns'));
    await click(/向右移动一格/);
    await (await turn).finished();
    assert.equal((await readMap()).tokens[0].x, before.tokens[0].x + 4);
    await click('展开 2D 画布');
    await page.locator('canvas:visible').first().waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Mobile smoke passed', width, height);
  }
} finally {
  await browser.close();
  await app.close();
}
