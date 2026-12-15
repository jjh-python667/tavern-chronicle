import { createRequire } from 'node:module';
import path from 'node:path';
import assert from 'node:assert/strict';
import { BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK, PLAY_STYLE_LIST } from '../packages/core/dist/index.js';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app, repo } = await createServerApp({ dbPath: ':memory:', staticDir: path.resolve('apps/web/dist') });
const url = await app.listen({ host: '127.0.0.1', port: 0 });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(6500);
  const button = name => page.getByRole('button', { name, exact: true });
  const dialog = name => page.getByRole('dialog', { name });
  const check = (ok, message) => { if (!ok) errors.push(message); };
  const focused = locator => locator.evaluate(el => el.contains(document.activeElement));
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(String(r.status()) + ' ' + r.url()); });
  // Decode failure with HTTP 200 exercises the JPEG retry without masking real transport errors.
  await page.route('**/scene-celadon-pawnshop.webp', route => route.fulfill({ contentType: 'image/webp', body: 'bad' }));
  await page.addInitScript(() => {
    let active;
    const nativeRAF = window.requestAnimationFrame.bind(window);
    const nativeCancel = window.cancelAnimationFrame.bind(window);
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const pending = new Map();
    window.requestAnimationFrame = cb => {
      const id = nativeRAF(t => { pending.delete(id); active = cb; cb(t); active = undefined; });
      pending.set(id, cb);
      return id;
    };
    window.cancelAnimationFrame = id => { pending.delete(id); nativeCancel(id); };
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest('main') && active) {
        const loop = active;
        window.pendingWeather = () => [...pending.values()].filter(cb => cb === loop).length;
      }
      return clear.apply(this, args);
    };
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  const quick = page.getByText(/更多官方剧本一键直达/).locator('..');
  const capture = async name => {
    if (process.env.V21_SCREEN_DIR) await page.screenshot({ path: path.join(process.env.V21_SCREEN_DIR, name + '.png'), scale: 'css' });
  };
  await capture('hall');
  const clip = await quick.evaluate(el => ({
    count: el.querySelectorAll('button').length,
    gap: el.parentElement.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
  }));
  console.log('quick links', clip);
  check(clip.count === 6 && clip.gap >= 0, 'quick links clipped');
  await page.getByRole('button', { name: /插画图鉴/ }).click();
  const gallery = dialog('插画与立绘图鉴');
  const first = gallery.locator('button.cursor-zoom-in').first();
  await first.click();
  const lightbox = dialog(/赏画：/);
  const label = await lightbox.getAttribute('aria-label');
  check(await focused(lightbox), 'lightbox focus');
  await page.keyboard.press('ArrowLeft');
  check(await lightbox.getAttribute('aria-label') !== label, 'arrow left');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await lightbox.waitFor({ state: 'hidden' });
  check(await focused(first), 'gallery focus return');
  await gallery.locator('button[title*="青瓷雨夜"]').first().click();
  await page.locator('main canvas').waitFor();
  await page.keyboard.press('Escape');
  const portrait = button('放大欣赏 顾长风 角色立绘');
  await portrait.locator('img').click();
  check(await focused(dialog('顾长风 角色立绘')), 'portrait focus');
  await page.keyboard.press('Escape');
  await dialog('顾长风 角色立绘').waitFor({ state: 'hidden' });
  check(await focused(portrait), 'portrait focus return');
  const canvas = page.locator('main canvas');
  check(await canvas.evaluate(c => c.width * c.height <= 2500000), 'canvas area');
  await page.waitForFunction(() => window.pendingWeather?.() === 1);
  check(await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    const paused = window.pendingWeather() === 0;
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    return paused && window.pendingWeather() === 1;
  }), 'weather pause/resume');
  await page.waitForFunction(() => document.querySelector('main svg image')?.href.baseVal.endsWith('.jpg'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(150);
  check(await canvas.count() === 0, 'motion change');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await canvas.waitFor();
  const bg = button('动态背景');
  await bg.click();
  check(await page.evaluate(() => localStorage.getItem('tavern_epic_bg_enabled')) === '0', 'static setting');
  await bg.click();
  check(await page.evaluate(() => localStorage.getItem('tavern_epic_bg_enabled')) === '1', 'animated setting');
  await button('规则小抄').click();
  await page.locator('button[title*="骰点机制"]').first().click();
  check(!(await button('关闭规则小抄').isVisible()), 'overlapping guide panels');
  await page.keyboard.press('Escape');
  check(!(await button('关闭规则小抄').isVisible()), 'Escape');
  check(!await button('收起行动说明').isVisible(), 'guide details remained open');
  const teammate = button('沈青梧');
  if (await teammate.count()) {
    const cards = page.locator('main .choice-card-lift');
    const before = await cards.allInnerTexts();
    await teammate.click();
    await button('换一批').click();
    const request = page.waitForRequest(r => r.url().endsWith('/turns'));
    await page.locator('.choice-card-lift > button', { hasText: /启用「朱砂符纸」助阵/ }).click();
    const body = (await request).postDataJSON();
    check(body.action_id && body.directCommand.seatRole === 'gm' &&
      body.directCommand.payload.actorId === 'inv_cp_shenqingwu' &&
      body.directCommand.payload.targetActorId === 'inv_cp_shenqingwu', 'host item routing');
    await page.getByText(/已备好 1 枚道具奖励骰/).first().waitFor();
    await button('许安澜').click();
    check((await cards.first().innerText()).includes('65%'), 'selected skill odds');
    check(JSON.stringify(await cards.allInnerTexts()) !== JSON.stringify(before), 'actor selection');
  } else errors.push('missing teammate');
  await capture('desktop');
  await page.locator('[title^="模型设置"]').first().click();
  const settings = dialog('AI 主持人与模型连接设置');
  await settings.locator('select').first().selectOption('openai-compat');
  const key = settings.locator('input[type=password]').first();
  await key.fill('sample-private-key');
  await settings.locator('label').filter({ hasText: /Base URL|接口地址/ }).first().locator('input').fill('https://user:secret@example.org/v1?token=private-query');
  await button('跑团引擎').click();
  await settings.locator('textarea[placeholder*="克苏鲁"]').fill('轻声叙事 sample-private-key\nAuthorization: Basic test-auth-value');
  const dl = page.waitForEvent('download');
  await button('导出配置').click();
  const data = await (await dl).createReadStream();
  let profile = '';
  for await (const part of data) profile += part;
  check(!/secret|private-query|sample-private-key|test-auth-value|apiKey|headers/i.test(profile), 'profile leaked credentials');
  const upload = settings.locator('input[type=file]').last();
  for (const buffer of [Buffer.from('[]'), Buffer.alloc(70000, 32)]) {
    await upload.setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer });
    await page.waitForTimeout(150);
    check(await page.getByText(buffer.length > 65536 ? /配置文件过大/ : /配置文件.*无效/).count(), 'invalid profile ' + buffer.length);
  }
  await upload.setInputFiles({ name: 'valid.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...JSON.parse(profile), apiKey: 'ignored', baseUrl: 'https://api.deepseek.com/v1' })) });
  await page.getByText(/已导入模型参数/).waitFor();
  await button('模型连接').click();
  check(await key.inputValue() === 'sample-private-key', 'key changed on import');
  await page.keyboard.press('Escape');
  const campaign = repo.listCampaigns().find(c => c.name.includes('青瓷'));
  const branchId = campaign.activeBranchId;
  await app.inject({ method: 'POST', url: '/api/campaigns/' + campaign.id + '/turns',
    payload: { branchId, expectedRevisionId: repo.getBranch(branchId).headRevisionId,
      directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { visibility: 'public', cardId: 'coc_cp_lantern_out' } } } });
  await page.getByText(/穿堂冷风吹灭/).first().waitFor({ state: 'attached' });
  check(await page.getByRole('button', { name: /循暗中戏腔/ }).count(), 'public destiny choices');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.locator('main h2').first().evaluate(el => el.scrollIntoView({ block: 'center' }));
  for (const [width, height] of [[375,812], [390,844], [375,430]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const stage = page.locator('main h2').first();
    check(await stage.evaluate(el => el.getBoundingClientRect().right <= innerWidth), 'banner width');
    if (width === 375) await capture('phone' + height);
    const box = await page.locator('textarea[aria-label="行动输入"]').boundingBox();
    check(box && box.y >= 0 && box.y + box.height <= height, 'composer ' + height);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + width);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await button('模组库').click();
  const library = dialog('跑团模组库');
  for (const style of PLAY_STYLE_LIST) {
    const line = library.getByText(style.tagline, { exact: true });
    check(await line.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight), 'tagline ' + style.id);
  }
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 812 });
    await library.getByRole('button', { name: /D&D 5e 奇幻/ }).click();
    await library.getByRole('searchbox').fill('云海方舟');
    await library.getByText(/云海方舟：风蚀浮空城遗迹/).first().waitFor();
    check(await library.evaluate(el => el.scrollWidth <= el.clientWidth), 'library ' + width);
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 800 });
  const campaigns = [...BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK].map(modulePack =>
    repo.createCampaignFromModule({ modulePack, mode: 'ai_gm', name: modulePack.title }));
  await page.reload({ waitUntil: 'networkidle' });
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') {
      await button('更多功能').click();
      await button('切换至浅色护眼主题').click();
    }
    await page.locator('html[data-theme=' + theme + ']').waitFor();
    const scenes = new Set();
    for (const camp of campaigns) {
      const picker = page.locator('.campaign-picker select');
      await picker.selectOption(camp.id);
      await page.waitForFunction(name => document.querySelector('.campaign-picker select')?.title === name, camp.name);
      if (camp.name.includes('俄耳甫斯')) {
        await page.waitForFunction(() => {
          const svg = document.querySelector('main svg[data-scene-theme="orpheus"]');
          const canvas = document.querySelector('main canvas');
          return Boolean(svg && canvas?.width && canvas.height);
        });
      } else {
        await page.waitForFunction(() => {
          const img = document.querySelector('main img[src*="scene-"]');
          const canvas = document.querySelector('main canvas');
          return img?.complete && img.naturalWidth && canvas?.width && canvas.height && document.querySelector('main svg image');
        });
        const hero = page.locator('main img[src*="scene-"]').first();
        scenes.add(await hero.getAttribute('src'));
      }
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), theme + camp.name);
    }
    console.log(theme, 'distinct scenes', scenes.size);
    check(scenes.size === 10, theme + ' scene coverage');
  }
  // An isolated fixture gives the deduction reward a location gate without changing the official scenario.
  const fixture = structuredClone(BUILTIN_MODULE_PACKS.find(m => m.id === 'mod_celadon_pawnshop'));
  fixture.locations.find(l => l.id === 'loc_cp_vault').lockedByClueId = 'clue_cp_ledger';
  const testGame = repo.createCampaignFromModule({ modulePack: fixture, mode: 'human_gm' });
  const seat = repo.joinRoom({ roomCode: repo.getCampaignRoom(testGame.id).roomCode, playerName: '旁观' });
  const pathBase = '/api/campaigns/' + testGame.id;
  const guest = async () => (await app.inject({ method: 'GET', url: pathBase + '/state',
    headers: { 'x-seat-token': seat.token } })).json();
  const command = async (actionType, payload) => {
    const branch = repo.getBranch(testGame.activeBranchId);
    const result = await app.inject({ method: 'POST', url: pathBase + '/turns', payload: {
      branchId: branch.id, expectedRevisionId: branch.headRevisionId, directCommand: { actionType, seatRole: 'gm', payload }
    } });
    assert.equal(result.statusCode, 200);
    assert(!result.body.includes('event: error'));
  };
  await page.evaluate(wsUrl => new Promise((resolve, reject) => {
    const ws = window.auditSocket = new WebSocket(wsUrl);
    window.framesForGuest = [];
    ws.onmessage = e => { window.framesForGuest.push(JSON.parse(e.data)); resolve(true); };
    ws.onerror = () => reject(new Error('访客连接未成功'));
  }), url.replace('http:', 'ws:') + pathBase + '/ws?token=' + seat.token);
  const before = (await guest()).projectedState;
  await command('DRAW_DESTINY', { cardId: 'coc_cp_lantern_out', visibility: 'gm_only' });
  await page.waitForFunction(() => window.framesForGuest.some(m => m.type === 'turn_adjudicated'));
  const frames = await page.evaluate(() => window.framesForGuest);
  assert.doesNotMatch(JSON.stringify(frames), /穿堂冷风吹灭|coc_cp_lantern_out|listen_opera|triggersDarkness/);
  const after = frames.find(m => m.type === 'turn_adjudicated').state;
  for (const field of ['sceneDarkness', 'illuminated', 'momentum', 'partyBond', 'omenTension', 'investigators']) {
    assert.deepEqual(after[field], before[field]);
  }
  await command('REVEAL_DESTINY_EVENT', {});
  await page.waitForFunction(() => window.framesForGuest.some(m => m.state?.sceneDarkness));
  const clueIds = ['clue_cp_tally', 'clue_cp_opera'];
  for (const clueId of clueIds) await command('REVEAL_CLUE', { clueId, title: clueId, summary: '公开' });
  const vault = view => view.explorationLocations.find(l => l.id === 'loc_cp_vault');
  assert.equal(vault(await guest()).locked, true);
  await command('SUBMIT_DEDUCTION', { actorId: seat.seat.actorId, clueIds });
  assert.equal(vault(await guest()).locked, false);
  await page.evaluate(() => window.auditSocket.close());
  console.log('guest frames, snapshot and deduction location gate passed');
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await app.close();
}
