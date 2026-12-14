// Run after pnpm build, with host Playwright on NODE_PATH.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app } = await createServerApp({
  dbPath: ':memory:',
  staticDir: resolve(import.meta.dirname, '../apps/web/dist')
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  executablePath: process.env.BROWSER_PATH || undefined
});
const base = await app.listen({ host: '127.0.0.1', port: 0 });

function luminance(color) {
  const [r, g, b] = color.map(n => n / 255);
  const lin = (c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

try {
  for (const [width, height] of [[1280,800], [1024,768], [375,812], [390,844]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 800 });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url()]); });
    const press = key => page.keyboard.press(key);
    const title = text => page.locator('button[title*="' + text + '"]').first();
    const button = name => page.getByRole('button', { name, exact: true });
    const input = page.getByLabel('行动输入', { exact: true });
    const cards = page.locator('main .choice-card-lift > button');
    const layout = async h => {
      const b = await input.boundingBox();
      assert(b && b.y >= 0 && b.y + b.height <= h + 1, JSON.stringify(b));
      const overflow = await page.evaluate(() => Math.max(...['html','body','main','.scene-toolbar','.chronicle-stage-bg'].map(s => {
        const el = document.querySelector(s);
        return el.scrollWidth - el.clientWidth;
      })));
      assert.equal(overflow, 0, 'overflow at ' + width);
    };
    const send = async key => {
      const next = page.waitForResponse(r => r.url().endsWith('/turns') && r.request().method() === 'POST');
      await press(key);
      const res = await next;
      assert.equal(res.status(), 200);
      await res.finished();
      await cards.first().waitFor();
      return res.request().postDataJSON().input;
    };
    await page.goto(base);
    await page.getByRole('button', { name: /子夜四〇四/ }).first().click();
    await page.locator('img[src*="poster-midnight"]').waitFor({ state: 'hidden' });
    await page.locator('img[src*="scene-midnight"]').waitFor();
    await cards.first().waitFor();
    await press('Escape');
    await layout(height);
    await press('?');
    await page.getByRole('dialog', { name: '快捷键速查' }).waitFor();
    await press('Escape');
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    if (width >= 1024) {
      await press('z');
      await title('退出沉浸').waitFor();
      await press('z');
      await title('一键进入沉浸').waitFor();
      for (const [key, label] of [['[','左侧资料栏'], [']','右侧跑团工具箱']]) {
        const rail = title(label);
        const original = await rail.getAttribute('aria-pressed');
        await press(key);
        assert.notEqual(await rail.getAttribute('aria-pressed'), original);
        await press(original === 'false' ? 'Escape' : key);
        assert.equal(await rail.getAttribute('aria-pressed'), original);
      }
    }
    await press('/');
    assert(await input.evaluate(el => el === document.activeElement));
    await input.fill('/s');
    await page.getByRole('option', { name: /理智检定/ }).waitFor();
    await press('Escape');
    assert.equal(await page.locator('.command-menu').count(), 0);
    await input.fill('/');
    await press('ArrowDown');
    await press('Tab');
    assert.equal(await input.inputValue(), '/atk ');
    await input.fill('/rc');
    await press('Enter');
    assert.equal(await input.inputValue(), '/rc ');
    await input.fill('/rc 侦查');
    assert.equal(await send('Enter'), '/rc 侦查');
    await input.focus();
    await press('ArrowUp');
    assert.equal(await input.inputValue(), '/rc 侦查');
    await press('ArrowDown');
    assert.equal(await input.inputValue(), '');
    await input.evaluate(el => el.blur());
    if (width === 1280) {
      for (let k = 1; k <= 4; k++) {
        await press('Escape');
        const card = cards.nth(k - 1);
        await card.waitFor();
        await card.locator('..').getByTitle('填入输入框自行修改台词').click();
        const expected = await input.inputValue();
        assert(expected);
        await input.fill('');
        await input.evaluate(el => el.blur());
        assert.equal(await send(String(k)), expected);
      }
    }
    await press('Escape');
    if (width === 1280) {
      await page.locator('.chronicle-stage-bg').evaluate(el => { el.scrollTop = 0; });
      await page.getByText('回到最新', { exact: true }).waitFor();
      await send('1');
      const unread = page.getByRole('button', { name: /有新动态/ });
      await unread.waitFor();
      await unread.click();
      await unread.waitFor({state:'hidden'});
    }
    await press('Control+k');
    const search = page.getByLabel('检索时间线', { exact: true });
    await search.fill('侦查');
    await page.locator('[data-found]').waitFor();
    assert((await page.locator('[data-found]').innerText()).includes('侦查'));
    await page.getByTitle('点击跳过动画').waitFor({ state: 'hidden', timeout: 30000 });
    await search.fill('钥匙');
    await page.waitForFunction(() => document.querySelector('[data-found]')?.innerText.includes('钥匙'));
    await search.fill('守密人');
    await page.waitForFunction(() => document.querySelectorAll('[data-rev-id]').length >= 2 &&
      Number(document.querySelector('.reader-search output').textContent.split('/')[1]) >= 2);
    const first = await page.locator('[data-found]').getAttribute('data-rev-id');
    await title('下一回合匹配').click();
    assert.notEqual(await page.locator('[data-found]').getAttribute('data-rev-id'), first);
    const filter = page.getByLabel('时间线类型');
    await search.fill('');
    await filter.selectOption({ label: '仅检定与战斗' });
    assert(await page.locator('[data-rev-id]').count() > 0);
    assert.equal(await page.locator('[data-rev-id] .reader-copy').count(), 0);
    await filter.selectOption({ label: '仅线索与推理' });
    await search.fill('不存在的片段_xyz');
    await button('清除筛选').click();
    assert.equal(await filter.inputValue(), '全部');
    await filter.selectOption({ label: '仅剧情' });
    await title('关闭检索').click();
    await press('f');
    await search.waitFor();
    await press('Escape');
    await search.waitFor({state:'hidden'});
    const prose = page.locator('.reader-copy').last();
    await title('音画设置').click();
    const sizes = [];
    for (const label of ['紧凑','标准','舒适大字']) {
      await page.getByTitle(label, { exact:true }).click();
      sizes.push(await prose.evaluate(el => parseFloat(getComputedStyle(el).fontSize)));
    }
    assert(sizes[0] < sizes[1] && sizes[1] < sizes[2]);
    assert.equal(await page.evaluate(() => localStorage.getItem('chronicle.reading')), 'large');
    await title('音画设置').click();
    const contrasts = [];
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') {
        await button('更多功能').click();
        await button('切换至浅色护眼主题').click();
        await page.locator('.notice-layer span').waitFor();
      }
      await page.locator('html[data-theme=' + theme + ']').waitFor();
      const [fg, bg] = await prose.evaluate(el => {
        // Let Edge resolve OKLab and composite the translucent card over the application surface.
        const ctx = document.createElement('canvas').getContext('2d');
        const paint = color => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
        };
        paint(getComputedStyle(document.querySelector('main')).backgroundColor);
        const surface = paint(getComputedStyle(el.closest('.rounded-2xl')).backgroundColor);
        return [paint(getComputedStyle(el).color), surface];
      });
      const values = [luminance(fg), luminance(bg)];
      const ratio = (Math.max(...values) + .05) / (Math.min(...values) + .05);
      assert(ratio > 4.5, fg + ' on ' + bg);
      contrasts.push(ratio.toFixed(2));
      await layout(height);
    }
    await page.setViewportSize({ width, height: 430 });
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--app-vvh') === '430px');
    await layout(430);
    await page.locator('.notice-layer span').waitFor({state:'hidden'});
    assert.deepEqual(errors, []);
    console.log({ width, height, sizes, contrasts, errors, overflow: 0, shortComposer: true });
    await page.close();
  }
} finally {
  await browser.close();
  await app.close();
}
