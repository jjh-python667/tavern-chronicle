import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { createServerApp } from '../apps/server/dist/app.js';
import { PRESET_DOORS, PRIVATE_LIGHTS } from '../apps/server/dist/engine/preset-doors.js';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const secret = [...Object.values(PRESET_DOORS).flat(), ...Object.values(PRIVATE_LIGHTS).flat()]
  .filter(p => p.secret).flatMap(p => [p.id, p.label]);
function check(data) {
  for (const key of secret) assert(!data.includes(key), 'Private marker leaked ' + key);
}
const chunks = readdirSync(resolve(dist,'assets')).filter(f => f.endsWith('.js'));
for (const f of chunks) {
  const js = readFileSync(resolve(dist,'assets',f),'utf8');
  check(js);
  assert(!/ZodError|_zod/.test(js), f);
  if (/^index-/.test(f)) assert(Buffer.byteLength(js)<345000);
  if (/^vendor-misc-/.test(f)) assert(Buffer.byteLength(js)<=30000);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const { app, repo } = await createServerApp({dbPath:':memory:', staticDir:dist});
const browser = await chromium.launch({channel:'msedge'});
const sizes = [[1280,800],[1024,768],[390,844],[375,812],[375,430]];
const errors = [], gaps = [], ratios = [], counts = {}, frames = [], displayFrames = [];
const monitor = p => {
  p.setDefaultTimeout(11000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  p.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url());});
};
const button = (p,name) => p.getByRole('button',{name}).first();
const overflow = async page => assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
async function layout(page) {
  await page.locator('[data-scene-hotspot]').first().waitFor();
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(330);
    const gap = await page.evaluate(()=>{
      const pins = [...document.querySelectorAll('[data-scene-hotspot]')];
      return Math.min(...pins.map(pin=>{
        const a=pin.getBoundingClientRect(), ui=pin.parentElement.nextElementSibling;
        return Math.min(a.top-ui.firstElementChild.getBoundingClientRect().bottom,
          ui.lastElementChild.getBoundingClientRect().top-a.bottom,
          ...pins.filter(p=>p!==pin).map(p=>{
            const b=p.getBoundingClientRect();
            return Math.hypot(Math.max(0,a.left-b.right,b.left-a.right),Math.max(0,a.top-b.bottom,b.top-a.bottom));
          }));
      }));
    });
    gaps.push(gap);
    assert(Number.isFinite(gap) && gap >= 3.5,JSON.stringify({width,height,gap}));
    await overflow(page);
  }
  await page.setViewportSize({width:1280,height:800});
}
try {
  const base=await app.listen({host:'127.0.0.1',port:0});
  for (const [moduleId,location] of [['mod_orpheus_zero_second','三楼配电箱检修间'],['mod_midnight_dorm_404','404 声学隔离实验室']]) {
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
    monitor(page);
    const failedSlots = [];
    if (moduleId.includes('orpheus')) {
      await page.route('**/api/artwork-slots', route => route.fulfill({json:['gear/gear_1.webp','gear/gear_1.jpg']}));
      await page.route('**/gear/gear_1.*', route => {
        failedSlots.push(route.request().url().split('.').pop());
        return route.fulfill({status:200,body:'decode error',contentType:'image/jpeg'});
      });
    }
    await page.goto(base,{waitUntil:'networkidle'});
    await button(page,/插画图鉴/).click();
    const gallery=page.getByRole('dialog',{name:'插画与立绘图鉴'});
    await gallery.waitFor();
    if (moduleId.includes('orpheus')) {
      for (const theme of ['light','dark']) {
        const ratio=await gallery.evaluate((node,theme)=>{
          document.documentElement.setAttribute('data-theme',theme);
          const rgb=color=>color.match(/\d+/g).slice(0,3).map(Number);
          const l=color=>rgb(color).map(n=>n/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
              .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
          const a=l(getComputedStyle(node.querySelector('h2')).color),b=l(getComputedStyle(node).backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        },theme);
        ratios.push(ratio);
        assert(ratio>=4.5, 'contrast '+ratio);
      }
      for (const [name,n] of Object.entries({'剧本海报':11,'主场景原画':11,'角色立绘':36,'战术战图':12,'怪物志':12,'道具图鉴':22,'物证样本':9,'人物志':21})) {
        await button(gallery,new RegExp(name)).click();
        const images = gallery.locator('button.cursor-zoom-in img');
        await page.waitForFunction(n=>document.querySelectorAll('[aria-label="插画与立绘图鉴"] button.cursor-zoom-in img').length===n,n);
        counts[name]=await images.count();
        await images.evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode();})));
        await gallery.locator('button.cursor-zoom-in').first().click();
        const box=page.getByRole('dialog',{name:/赏画/});
        await box.locator('img').first().waitFor();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Escape');
        await box.waitFor({state:'hidden'});
      }
      for (const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        await button(gallery,/物证样本/).click();
        await overflow(page);
      }
      await page.setViewportSize({width:1280,height:800});
      await button(gallery,/剧本海报/).click();
      assert.deepEqual(failedSlots.slice(0,2),['webp','jpg']);
      console.log({counts,ratios,failedSlots});
    }
    const launch=page.waitForResponse(r=>r.url().endsWith('/'+moduleId+'/launch'));
    await gallery.locator('button[title*="'+(moduleId.includes('orpheus')?'俄耳甫斯号':'子夜四〇四')+'"]').first().click();
    const {campaign}=await (await launch).json();
    const branchId=campaign.activeBranchId;
    const gm=async(actionType,payload)=>{
      const res=await page.request.post(base+'/api/campaigns/'+campaign.id+'/turns',{data:{
        branchId,expectedRevisionId:repo.getBranch(branchId).headRevisionId,directCommand:{actionType,seatRole:'gm',payload}
      }});
      assert.equal(res.status(),200);
      assert.doesNotMatch(await res.text(),/event: error/);
    };
    await gallery.waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await layout(page);
    const first=await page.locator('[data-scene-hotspot]').first().getAttribute('data-scene-hotspot');
    await gm('CHANGE_SCENE',{location,time:'午夜',tension:'静默'});
    await page.locator('[data-scene-hotspot="'+first+'"]').waitFor({state:'hidden'});
    await layout(page);
    console.log(moduleId,gaps.slice(-10));
    if (!moduleId.includes('orpheus')) { await page.close(); continue; }
    // Return from the gated service deck to an unlocked, navigable zone.
    await gm('CHANGE_SCENE',{location:'主甲板沙龙 · 迎新晚宴厅',time:'午夜',tension:'静默'});
    await page.locator('[data-scene-hotspot="sh_orp_clock"]').waitFor();
    await page.locator('[data-scene-hotspot="sh_orp_tube"]').click();
    const investigate = page.waitForResponse(r => r.url().endsWith('/turns'));
    await button(page, '🔍 立即调查').click();
    await (await investigate).finished();
    await page.locator('[data-scene-hotspot="sh_orp_tube"][aria-label*="已勘察"]').waitFor();
    await gm('REVEAL_CLUE',{clueId:'public_sample',title:'电报纸',summary:'已公开的电报样本'});
    await button(page,/端详物证/).click();
    await page.getByRole('dialog',{name:'桌面物证'}).getByText('已公开的电报样本').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog',{name:'桌面物证'}).waitFor({state:'hidden'});
    await page.locator('button[title*="当前为"]').first().click();
    await button(page,'KP 幕后').click();
    await page.locator('button[title*="探索地点"]').first().click();
    await button(page,/勘察此处/).waitFor();
    await button(page,/定位至战图房间/).click();
    await button(page,/一键部署本场战图/).click();
    await page.locator('[data-highlight]').first().waitFor();
    await page.waitForTimeout(650);
    await page.locator('[data-token]').first().waitFor();
    const {roomCode}=repo.getCampaignRoom(campaign.id);
    const guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    monitor(guest);
    await guest.goto(base+'/?join='+roomCode,{waitUntil:'networkidle'});
    const joined=await guest.request.post(base+'/api/rooms/join',{data:{roomCode,playerName:'勘察员'}});
    const {token}=await joined.json();
    assert(token);
    await guest.exposeFunction('captureFrame',s=>frames.push(s));
    await guest.evaluate(({id,token})=>new Promise((ok,fail)=>{
      window.wire=new WebSocket('ws://'+location.host+'/api/campaigns/'+id+'/ws?token='+token);
      window.wire.onopen=()=>ok(true);
      window.wire.onmessage=e=>window.captureFrame(e.data);
      window.wire.onerror=()=>fail(Error('seat socket'));
    }),{id:campaign.id,token});
    const display=await browser.newPage();
    monitor(display);
    display.on('websocket',socket=>socket.on('framereceived',e=>displayFrames.push(String(e.payload))));
    await display.goto(base+'/?display=1&room='+roomCode,{waitUntil:'networkidle'});
    await display.getByText('实时同步中').waitFor();
    await display.locator('[title="切换全屏实时战术地图"]').click();
    const glow = display.locator('radialGradient[id$="lgrad_orp_l2"]');
    await glow.waitFor({state:'attached'});
    assert.equal(await display.locator('[data-switch]').count(),0);
    const reset=page.locator('button[title*="适应"],button[title*="复位"],button[title*="全图"]').first();
    await reset.click();
    const light=page.locator('[data-switch="orp_l2"]');
    await light.click();
    await page.locator('[data-switch="orp_l2"][data-enabled="false"]').waitFor();
    await glow.waitFor({state:'detached'});
    await page.locator('[data-door="orp_d_salon_inf"]').click();
    const bar=page.locator('[data-door-menu="orp_d_salon_inf"]');
    await button(bar,'上锁').click();
    await button(bar,'解锁').waitFor();
    const svg=page.locator('svg[aria-label="战术画布"]');
    for (const mode of ['圆形半径','锥形扇区','直线测距']) {
      await page.getByLabel('范围模板').selectOption(mode);
      const box=await svg.boundingBox();
      await page.mouse.move(box.x+box.width*.31,box.y+box.height*.45);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.58,box.y+box.height*.72,{steps:6});
      await page.mouse.up();
      await svg.locator('[data-area="'+mode+'"]').waitFor({state:'attached'});
      assert.match(await svg.innerText().catch(()=>svg.textContent()),/覆盖 \d+ 枚/);
    }
    await page.setViewportSize({width:375,height:812});
    await page.locator('button[title*="切换精简站位"]').click();
    for (const name of ['房间区域','光源/机关','战图热点']) {
      await button(page,name).click();
      await page.locator('div[aria-label="'+name+'"]').waitFor();
      await overflow(page);
    }
    for (const messages of [frames,displayFrames]) {
      check(messages.join(''));
      assert(messages.filter(s=>s.includes('turn_adjudicated') && s.includes('orp_l2')).length>=2);
    }
    await guest.close(); await display.close(); await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chunks:chunks.length,privateStrings:secret.length,frames:frames.length,displayFrames:displayFrames.length,counts,gaps,ratios,errors}));
} finally {
  await browser.close();
  await app.close();
}
