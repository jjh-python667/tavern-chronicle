import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { MODULE_ORPHEUS_ZERO_SECOND } from '../packages/core/dist/index.js';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });

async function voyage(width, height) {
  const { app, repo } = await createServerApp({ dbPath: ':memory:', staticDir: resolve('apps/web/dist') });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(8000);
  const errors = [];
  const sockets = [];
  // A pong is an ordered barrier after the frames sent on that socket.
  async function connect(url) {
    const socket = new WebSocket(url);
    sockets.push(socket);
    const frames = [];
    socket.onmessage = e => frames.push(JSON.parse(e.data));
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    const send = data => socket.send(JSON.stringify(data));
    const flush = async () => {
      const ts = frames.length;
      send({ type: 'ping', ts });
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('pong timeout')), 4000);
        const check = () => {
          if (!frames.some(m => m.type === 'pong' && m.ts === ts)) return;
          clearTimeout(timer);
          socket.removeEventListener('message', check);
          resolve();
        };
        socket.addEventListener('message', check);
        check();
      });
    };
    return { send, flush, frames };
  }
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const button = name => page.getByRole('button', { name });
  const rail = page.locator('button[title*="左侧资料栏"]');
  const open = async () => {
    if (await rail.getAttribute('aria-pressed') === 'false') await rail.click();
    await page.getByRole('navigation', { name: '战役资料' }).waitFor();
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    if (await rail.getAttribute('aria-pressed') === 'true') await rail.click();
  };
  try {
    const url = await app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url, { waitUntil: 'networkidle' });
    const checkHall = async () => {
      for (const [w, h] of [[1280,800],[1024,768],[390,844],[375,812]]) {
        await page.setViewportSize({ width: w, height: h });
        const quick = page.getByText(/更多官方剧本一键直达/).locator('..');
        await quick.waitFor();
        const result = await quick.evaluate(el => ({
          count: el.querySelectorAll('button').length,
          gap: el.parentElement.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
        }));
        console.log('hall', w, result);
        assert.equal(result.count, 6);
        assert(result.gap >= 0);
      }
      await page.setViewportSize({ width, height });
    };
    await checkHall();
    const launched = page.waitForResponse(r => r.url().endsWith('/mod_orpheus_zero_second/launch'));
    await button(/启航旗舰本/).click();
    const { campaign } = await (await launched).json();
    const branchId = campaign.activeBranchId;
    const ws = url.replace('http:', 'ws:') + '/api/campaigns/' + campaign.id + '/ws?audience=';
    const display = await connect(ws + 'public_narrator');
    const teammate = await connect(ws + 'player');
    teammate.send({ type: 'blind_zone_chat', text: 'ONLINE_BLOCKED' });
    await teammate.flush();
    assert(!JSON.stringify(teammate.frames).includes('ONLINE_BLOCKED'));
    const head = () => repo.getBranch(branchId).headRevisionId;
    const gm = async (actionType, payload) => {
      const res = await page.request.post(url + '/api/campaigns/' + campaign.id + '/turns', {
        data: { branchId, expectedRevisionId: head(), directCommand: { actionType, seatRole: 'gm', payload } }
      });
      assert.equal(res.status(), 200);
      assert.doesNotMatch(await res.text(), /event: error/);
    };
    await page.getByRole('dialog', { name: '欢迎来到跑团编年史' }).waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => {
      const canvas = document.querySelector('main [data-atmosphere-preset="orpheus_abyss"] canvas');
      const img = document.querySelector('main img[src*="scene-orpheus"]');
      return Boolean(img?.complete && img.naturalWidth > 0 && canvas?.width && canvas.height);
    });
    await open();
    await button(/请搭档送回.*焊枪/).click();
    await button('取走').click();
    await page.getByText(/已被.*取走/).first().waitFor();
    await close();
    const clue = MODULE_ORPHEUS_ZERO_SECOND.clues.find(c => c.id === 'clue_orp_autopsy_hand');
    await gm('REVEAL_CLUE', { clueId: clue.id, title: clue.title, summary: clue.summary });
    await page.getByText(/底层物理校验/).first().waitFor();
    await open();
    await button(/打孔存档/).first().click();
    await page.getByText('校验一致').first().waitFor();
    await close();
    await gm('MUTATE_CLUE_VERSION', { clueId: clue.id, version: 'beta' });
    await button(/档案校验异常/).click();
    const diff = page.getByText('打孔原始快照').locator('../..');
    await diff.waitFor();
    assert.match(await diff.innerText(), /右利手[\s\S]*左利手/);
    await close();
    await gm('CHANGE_SCENE', { location: '三楼配电箱检修间', time: '23:59:60', tension: '静默' });
    const plan = 'B07-静默对表-' + width;
    await page.getByPlaceholder(/在盲区/).fill(plan);
    await button('直连发送').click();
    await page.getByText(plan, { exact: true }).first().waitFor();
    await teammate.flush();
    await display.flush();
    assert(teammate.frames.some(m => m.type === 'blind_zone_message' && m.message.text === plan));
    assert(!JSON.stringify(display.frames).includes(plan));
    assert(!JSON.stringify(display.frames).includes('clk_orp_delphi_purge'));
    assert(!JSON.stringify(repo.reconstructStateAtRevision(campaign, head()).allEvents).includes(plan));
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') {
        await button('更多功能').click();
        await button('切换至浅色护眼主题').click();
      }
      await page.locator('html[data-theme=' + theme + ']').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-motion-quality="static"][data-atmosphere-preset]').waitFor({ state: 'attached' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await button('更多功能').click();
    for (const [label, quality] of [['电影','cinema'], ['静景','static'], ['均衡','balanced']]) {
      await page.getByRole('group', { name: '快捷画面动效切换' }).getByText(label).click();
      const layer = page.locator('[data-atmosphere-preset][data-motion-quality=' + quality + ']');
      await layer.waitFor({ state: 'attached' });
      assert.equal(await layer.locator('canvas').count(), quality === 'static' ? 0 : 1);
    }
    await button('打开故事启程大厅').click();
    await checkHall();
    await page.keyboard.press('Escape');
    if (width === 1280) {
      await page.getByRole('button', { name: '模组库', exact: true }).click();
      const library = page.getByRole('dialog', { name: '跑团模组库' });
      await library.getByRole('searchbox').fill('俄耳甫斯');
      const summary = library.locator('summary').filter({ hasText: '可认领角色' });
      await summary.click();
      await library.getByText('陆沉', { exact: true }).first().waitFor();
      await summary.click();
      assert.equal(await library.getByText('陆沉', { exact: true }).first().isVisible(), false);
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(errors, []);
    console.log(width, height, 'Orpheus radio, vault, audit, diff, blind channel, themes OK', errors);
  } catch (err) {
    console.error(errors, (await page.locator('body').innerText()).slice(-460));
    throw err;
  } finally {
    sockets.forEach(socket => socket.close());
    await page.close();
    await app.close();
  }
}
try {
  await voyage(1280, 800);
  await voyage(390, 844);
} finally {
  await browser.close();
}
