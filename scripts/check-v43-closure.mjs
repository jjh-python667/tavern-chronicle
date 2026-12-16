import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app } = await createServerApp({ dbPath: ':memory:', staticDir: resolve('apps/web/dist') });
const base = await app.listen({ host: '127.0.0.1', port: 0 });
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    window.posterLines = [];
    CanvasRenderingContext2D.prototype.fillText = function(...args) {
      if (this.canvas.width === 1200) window.posterLines.push(args[0]);
      return draw.apply(this,args);
    };
    const intervals = new Set();
    const start = window.setInterval, clear = window.clearInterval;
    window.setInterval = (fn,ms,...args) => {
      const id = start(fn,ms,...args);
      if ([280,1000,1650].includes(ms)) intervals.add(id);
      return id;
    };
    window.clearInterval = id => { intervals.delete(id); clear(id); };
    const contexts = new Set();
    const createOsc = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() {
      contexts.add(this);
      return createOsc.call(this);
    };
    window.meter = () => [intervals.size,[...contexts].filter(c => c.state !== 'closed').length];
    window.background = value => {
      Object.defineProperty(document,'hidden',{configurable:true,value});
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await page.goto(base,{waitUntil:'networkidle'});
  const button = (scope,name) => scope.getByRole('button',{name}).first();
  const click = (name,scope=page) => button(scope,name).click();
  const hall = page.getByRole('dialog',{name:'欢迎来到跑团编年史'});
  if (await hall.isVisible()) {
    const trigger = hall.locator('[data-radar-trigger="mod_orpheus_zero_second"]');
    await trigger.click();
    await button(page,'关闭剧本难度雷达档案').waitFor();
    await page.keyboard.press('Escape');
    await button(page,'关闭剧本难度雷达档案').waitFor({state:'hidden'});
    assert.equal(await trigger.evaluate(el => document.activeElement === el),true);
    await click('关闭启程大厅',hall);
  }
  const enterHub = async () => {
    await click(/AI 旗舰剧场/);
    await page.locator('[data-flagship-hub-card]').first().waitFor();
  };
  const card = id => page.locator('[data-flagship-hub-card="module_'+id+'"]');
  const theater = page.locator('[data-flagship-theater]');
  const meter = () => page.evaluate(() => window.meter());
  const baseline = await meter();
  const enterDeep = async () => {
    await click('展开显影调试面板');
    await click(/设为 85/);
    await page.locator('[data-testid="breath-countdown-hud"]').waitFor();
    await click('切换站台环境音轨');
    await page.waitForTimeout(400);
    assert.ok((await meter())[0] > baseline[0]);
    assert.ok((await meter())[1] > baseline[1]);
    await page.evaluate(() => window.background(true));
    await page.waitForTimeout(250);
    assert.deepEqual(await meter(),baseline,'background nodes/timers');
    await page.evaluate(() => window.background(false));
    await page.waitForTimeout(200);
    await click('切换站台环境音轨');
    await page.waitForTimeout(250);
    assert.deepEqual(await meter(),baseline,'mute nodes/timers');
  };
  const root = '/api/flagships';
  const get = async path => (await app.inject(root + path)).json();
  const act = async (slug,id,payload,expected=200) => {
    const r = await app.inject({method:'POST',url:root+'/'+slug+'/'+id+'/action',payload});
    assert.equal(r.statusCode,expected,r.body.slice(0,120));
    return r.json();
  };
  const sizes = [];
  async function checkViewport() {
    for (const [width,height] of [[390,844],[1280,800]]) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(180);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth),0);
    }
  }
  const seen = new Set();
  async function art(count) {
    await page.waitForFunction(n => document.querySelectorAll('[data-art-slot]').length===n,count);
    const slots = await page.locator('[data-art-slot]').evaluateAll(async images => {
      const rows = [];
      for (const img of images) {
        await img.decode();
        rows.push([img.dataset.artSlot,img.currentSrc,img.naturalWidth,img.naturalHeight]);
      }
      return rows;
    });
    for (const [slot,src,w,h] of slots) {
      assert.ok(src.endsWith('/'+slot+'.webp'));
      assert.deepEqual([w,h],slot.startsWith('poster')?[1200,675]:[384,384]);
      seen.add(slot);
    }
    await checkViewport();
  }
  async function poster(redacted) {
    await page.evaluate(() => {window.posterLines=[];});
    const pending = page.waitForEvent('download');
    await click(/保存结团高光海报/);
    const download = await pending;
    const data = await readFile(await download.path());
    assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.ok(data.length>1000);
    sizes.push(data.length);
    if (redacted) {
      const lines = await page.evaluate(() => window.posterLines);
      assert.ok(lines.includes('████████████'));
      assert.doesNotMatch(lines.join(''),/妹妹|林小满/);
    }
    await download.delete();
    await checkViewport();
    await click('返回跑团编年史');
    await enterHub();
  }
  async function remove(module,id) {
    page.once('dialog',d => d.dismiss());
    await click('删除存档',card(module));
    assert.equal((await get('/sessions/'+id)).sessionId,id);
    page.once('dialog',d => d.accept());
    await click('删除存档',card(module));
    await button(card(module),'删除存档').waitFor({state:'hidden'});
    assert.equal((await app.inject(root+'/sessions/'+id)).statusCode,404);
  }

  await enterHub();
  await art(2);
  await click('进入旗舰剧场',card('thirteenth_lot'));
  await art(5);
  await click('离开第十三件拍品剧场');
  const lot = (await get('')).sessions[0].sessionId;
  await act('platform-four',lot,{type:'chat',message:'hi'},404);
  const bid = payload => act('thirteenth-lot',lot,payload);
  await bid({type:'pawn_skill',skillKey:'侦查'});
  await bid({type:'pawn_sanity'});
  await bid({type:'pawn_secret',secretText:'十年前我在船厂验收单上隐瞒了铁板裂缝，酿成沉船惨案并伪造了签字逃离。'});
  await bid({type:'bid',lotId:'lot_03',bid:5});
  await bid({type:'slam_evidence',evidenceId:'lot_03',npcId:'clara'});
  const unlocked = await bid({type:'bid',lotId:'lot_07',bid:6});
  assert.ok(unlocked.state.diffInspectorUnlocked);
  await enterHub();
  await click('继续上次剧场',card('thirteenth_lot'));
  await page.locator('[data-npc-card="clara"][data-mask-integrity="2"]').waitFor();
  await page.locator('[data-transcript-id="tr_opening_phonograph"][data-mutated="true"]').waitFor();
  await click(/第三幕镜像对峙/);
  await click(/坐视反派拍得脱身/);
  await poster(false);
  await remove('thirteenth_lot',lot);

  await click('进入旗舰剧场',card('platform_four'));
  await art(3);
  await enterDeep();
  await click('切换站台环境音轨');
  await click('离开第四站台剧场');
  await page.waitForTimeout(200);
  assert.deepEqual(await meter(),baseline);
  const station = (await get('')).sessions[0].sessionId;
  await act('thirteenth-lot',station,{type:'pawn_sanity'},404);
  const dive = payload => act('platform-four',station,payload);
  for (const payload of [
    {type:'adjust_exposure',absoluteValue:15},{type:'move',locationId:'waiting_hall'},{type:'investigate'},
    {type:'move',locationId:'signal_tower'},{type:'toggle_power_switch'},{type:'adjust_exposure',absoluteValue:85},
    {type:'open_safe'},{type:'align_blueprint',overlayX:420,overlayY:310,overlayRotationDeg:90},
    {type:'redact_memory',memoryKey:'bond_sister_linxiaoman',benefit:'lower_tide'},
    {type:'chat',message:'妹妹林小满现在在哪？'},{type:'move',locationId:'zero_pump_room'}
  ]) await dive(payload);
  assert.doesNotMatch(JSON.stringify(await get('/sessions/'+station)),/妹妹|林小满/);
  await enterHub();
  await click('继续上次剧场',card('platform_four'));
  await page.locator('[data-bond-key="bond_sister_linxiaoman"][data-redacted="true"]').waitFor();
  assert.equal(await theater.getAttribute('data-layer'),'DEEP_1968');
  assert.equal(await page.locator('[data-location-btn="zero_pump_room"]').isDisabled(),false);
  await click(/重启遗忘封印/);
  await poster(true);
  await remove('platform_four',station);
  await click('关闭 AI 旗舰剧场');
  await page.route('**/flagships/poster-*', route => {
    const url = route.request().url();
    return url.endsWith('.webp') || url.endsWith('platform-four.jpg')
      ? route.fulfill({status:200,contentType:'image/jpeg',body:'broken'}) : route.continue();
  });
  await enterHub();
  for (const format of ['jpg','svg']) {
    const img = page.locator('[data-format="'+format+'"]');
    await img.waitFor();
    await img.evaluate(el => el.decode());
  }
  assert.equal(seen.size,10);
  console.log(JSON.stringify({slots:seen.size,pngBytes:sizes,errors,overflow:0,closed:await meter()}));
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await app.close();
}
