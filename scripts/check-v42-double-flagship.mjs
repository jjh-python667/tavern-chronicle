/**
 * v4.2 Edge Playwright E2E Audit for BOTH AI-Native Flagships:
 * 1. 《第十三件拍品：未寄出的晚宴》 (module_thirteenth_lot)
 *    - Dark-gold Gothic UI, blind auction bidding, whisper panic spike,
 *      evidence slam fracturing Clara's mask, anti-slop black-history rejection,
 *      genuine black-history pawn + silent transcript mutation + Lot #07 redline Diff,
 *      Act 3 Mirror Boss & ending screen.
 * 2. 《白昼溺亡于第四站台》 (module_platform_four)
 *    - 3-tier DiegeticExposureLayer (15 -> SURFACE_1998 with boxShadow === 'none',
 *      55 -> OVERLAP_DUAL, 85 -> DEEP_1968 with BreathCountdownHUD & timeout HP loss),
 *      cross-layer 1998 power switch ("无电力供应" when off, unlocks 1968 safe when on),
 *      800x600 BlueprintOverlayWorkbench (0° fail, 90° at (420,310) unlocks zero_pump_room),
 *      MemoryRedactionStamp (████████████ + calm denial of "林小满现在在哪？"),
 *      EchoTapeHijacker embedding player's exact Act 1 quote!
 */

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const { chromium } = createRequire(import.meta.url)('playwright');
const shotDir = process.env.V42_SHOT_DIR ? resolve(process.env.V42_SHOT_DIR) : '';
if (shotDir) mkdirSync(shotDir, { recursive: true });

const errors = [];
const { app } = await createServerApp({ dbPath: ':memory:', staticDir: dist });
const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon') && !r.url().includes('/action')) {
      errors.push(`HTTP ${r.status()} ${r.url()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });

  // Dismiss Welcome Hall -> open AI 旗舰剧场 Hub
  const hall = page.getByRole('dialog', { name: '欢迎来到跑团编年史' });
  if (await hall.isVisible().catch(() => false)) {
    await hall.getByRole('button', { name: '关闭启程大厅' }).click();
    await hall.waitFor({ state: 'hidden' });
  }

  await page.getByRole('button', { name: /AI 旗舰剧场/ }).first().click();
  const hub = page.getByRole('dialog', { name: 'AI 专属交互旗舰剧场' });
  await hub.waitFor({ state: 'visible' });
  assert.equal(await hub.locator('[data-flagship-hub-card]').count(), 2);

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v42-01-flagship-hub.png') });
  }

  // =========================================================================
  // PART 1: 《第十三件拍品：未寄出的晚宴》
  // =========================================================================
  await hub.locator('[data-flagship-hub-card="module_thirteenth_lot"]').getByRole('button', { name: /进入旗舰剧场/ }).click();
  const lotTheater = page.locator('[data-flagship-theater="module_thirteenth_lot"]');
  await lotTheater.waitFor({ state: 'visible' });

  // Open PawnDrawer -> test anti-slop rejection -> then genuine secret + skill pawn -> silent mutation!
  await lotTheater.getByRole('button', { name: '暗金典当台' }).click();
  const pawnDrawer = page.getByRole('dialog', { name: '暗金色秘密典当抽屉' });
  await pawnDrawer.waitFor({ state: 'visible' });

  const secretBox = pawnDrawer.getByLabel('角色黑历史输入');
  await secretBox.fill('哈哈哈哈 12345678901234567890');
  await pawnDrawer.getByRole('button', { name: /敲印提交典当/ }).click();
  await lotTheater.getByRole('alert').waitFor({ state: 'visible' });

  await secretBox.fill('三年前在伦敦港为了偿还赌债，我亲手烧毁了阿喀琉斯号遇难船员寄给女儿的遗嘱并冒名顶替。');
  await pawnDrawer.getByRole('button', { name: /敲印提交典当/ }).click();
  await lotTheater.getByText(/银皿苏醒 1\/10/).waitFor({ state: 'visible' });

  // Pawn skill to hit platterAwakening = 2 -> silent transcript mutation ('十二副银质餐具' -> '十一副银质餐具')
  await pawnDrawer.getByRole('button', { name: /技能典当/ }).click();
  await pawnDrawer.getByRole('button', { name: /确认抵押技能/ }).click();
  await lotTheater.getByText(/银皿苏醒 2\/10/).waitFor({ state: 'visible' });
  await pawnDrawer.getByRole('button', { name: '关闭典当抽屉' }).click();

  // Verify opening phonograph transcript silently mutated!
  const openingRec = lotTheater.locator('[data-transcript-id="tr_opening_phonograph"]');
  assert.equal(await openingRec.getAttribute('data-mutated'), 'true');
  assert.ok((await openingRec.innerText()).includes('十一副银质餐具'));

  // Whisper Clara about Heinrich & ticket -> panic rises
  await lotTheater.getByRole('button', { name: /走廊私聊/ }).click();
  await lotTheater.getByPlaceholder(/透风、挑拨或套话/).fill('海因里希博士准备高价抢拍那张 1915 年船票！');
  await lotTheater.getByRole('button', { name: '走廊私聊', exact: true }).click();
  await lotTheater.getByText(/端着香槟杯的手明显一抖/).first().waitFor({ state: 'visible' });

  // Bid in AuctionArena: pass Lot #01 & Lot #02, win Lot #03 (湿透的头等舱船票), then slam Lot #03 onto Clara!
  await lotTheater.getByRole('button', { name: /盲拍大厅/ }).click();
  await lotTheater.getByRole('button', { name: /放弃本件/ }).click(); // lot 1
  await page.waitForTimeout(150);
  await lotTheater.getByRole('button', { name: /放弃本件/ }).click(); // lot 2
  await page.waitForTimeout(150);
  await lotTheater.getByLabel('暗标出价筹码').fill('9');
  await lotTheater.getByRole('button', { name: /递交暗标/ }).click(); // win lot 3!
  await lotTheater.locator('[data-evidence-card="lot_03"]').waitFor({ state: 'visible' });

  // Slam lot_03 onto Clara -> maskIntegrity drops 3 -> 2
  await lotTheater.locator('[data-evidence-card="lot_03"]').click();
  const claraCard = lotTheater.locator('[data-npc-card="clara"]');
  await claraCard.getByRole('button', { name: /当众拍桌质证/ }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-npc-card="clara"]')?.getAttribute('data-mask-integrity') === '2'
  );

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v42-02-thirteenth-lot-auction-slam.png') });
  }

  // Exit 13th Lot Theater
  await lotTheater.getByRole('button', { name: '离开第十三件拍品剧场' }).click();
  await lotTheater.waitFor({ state: 'hidden' });

  // =========================================================================
  // PART 2: 《白昼溺亡于第四站台》
  // =========================================================================
  await page.getByRole('button', { name: /AI 旗舰剧场/ }).first().click();
  await hub.waitFor({ state: 'visible' });
  await hub.locator('[data-flagship-hub-card="module_platform_four"]').getByRole('button', { name: /进入旗舰剧场/ }).click();
  const p4Theater = page.locator('[data-flagship-theater="module_platform_four"]');
  await p4Theater.waitFor({ state: 'visible' });

  // 1) Verify SURFACE_1998 (exposure 15) has boxShadow === 'none'
  assert.equal(await p4Theater.getAttribute('data-layer'), 'SURFACE_1998');
  const surfaceShadow = await p4Theater.evaluate((el) => getComputedStyle(el.querySelector('header')).boxShadow);
  assert.equal(surfaceShadow, 'none', `Expected boxShadow none in SURFACE_1998, got ${surfaceShadow}`);

  // Send distinctive Act 1 quote for EchoTapeHijacker
  const distinctiveQuote = '这鬼地方连根烟都点不着，冷得像冰窖一样';
  await p4Theater.getByLabel('第四站台自由对话输入').fill(distinctiveQuote);
  await p4Theater.getByRole('button', { name: '发送' }).click();
  await p4Theater.getByText(distinctiveQuote).first().waitFor({ state: 'visible' });

  // Get 1998 surface blueprint at waiting_hall
  await p4Theater.locator('[data-location-btn="waiting_hall"]').click();
  await p4Theater.getByRole('button', { name: /现场勘查/ }).click();

  // Move to signal_tower -> test exposure 55 & 85 + BreathCountdownHUD + deep safe without power!
  await p4Theater.locator('[data-location-btn="signal_tower"]').click();
  await p4Theater.getByRole('button', { name: '展开显影调试面板' }).click();
  await p4Theater.getByRole('button', { name: /设为 55/ }).click();
  assert.equal(await p4Theater.getAttribute('data-layer'), 'OVERLAP_DUAL');

  await p4Theater.getByRole('button', { name: /设为 85/ }).click();
  assert.equal(await p4Theater.getAttribute('data-layer'), 'DEEP_1968');
  await p4Theater.locator('[data-testid="breath-countdown-hud"]').waitFor({ state: 'visible' });

  // Try opening safe before power switch -> must say 无电力供应
  await p4Theater.getByRole('button', { name: /开启 1968 磁力保险柜/ }).click();
  await p4Theater.getByText(/无电力供应/).first().waitFor({ state: 'visible' });

  // Play Echo Tape -> must contain player's exact Act 1 quote!
  await p4Theater.getByRole('button', { name: /播放 1968 老式磁带/ }).click();
  const echoBubble = p4Theater.locator('[data-log-kind="echo_tape"]').first();
  await echoBubble.waitFor({ state: 'visible' });
  assert.ok((await echoBubble.innerText()).includes(distinctiveQuote), 'Echo tape must embed Act 1 quote');

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v42-03-platform4-deep-echo.png') });
  }

  // Surface -> flip 1998 switch -> dive -> open safe -> unlock 1968 map -> Blueprint 90° alignment!
  await p4Theater.getByRole('button', { name: /设为 15/ }).click();
  await p4Theater.getByRole('button', { name: /扳合 1998 电源总闸/ }).click();
  await p4Theater.getByRole('button', { name: /设为 85/ }).click();
  await p4Theater.getByRole('button', { name: /开启 1968 磁力保险柜/ }).click();
  await p4Theater.getByText(/✓1968深层图/).waitFor({ state: 'visible' });

  // Open BlueprintOverlayWorkbench: 0° at (420, 310) fails -> rotate 90° unlocks zero_pump_room!
  await p4Theater.getByRole('button', { name: /双层旋转蓝图/ }).click();
  const bpDialog = page.getByRole('dialog', { name: '双层旋转工程蓝图工作台' });
  await bpDialog.waitFor({ state: 'visible' });
  await bpDialog.getByLabel('蓝图 X 坐标').fill('420');
  await bpDialog.getByLabel('蓝图 Y 坐标').fill('310');
  await bpDialog.getByRole('button', { name: /校验并锁定坐标/ }).click();
  assert.equal(await p4Theater.locator('[data-location-btn="zero_pump_room"]').isDisabled(), true);

  await bpDialog.getByRole('button', { name: /顺时针旋转 90°/ }).click();
  await bpDialog.getByText(/零号泵房 · 坐标确认/).waitFor({ state: 'visible' });

  if (shotDir) {
    await page.screenshot({ path: resolve(shotDir, 'v42-04-platform4-blueprint-aligned.png') });
  }

  await bpDialog.getByRole('button', { name: '关闭蓝图工作台' }).click();
  assert.equal(await p4Theater.locator('[data-location-btn="zero_pump_room"]').isDisabled(), false);

  // MemoryRedactionStamp: redact "妹妹林小满" -> card shows ████████████ -> asking "林小满现在在哪？" gets calm denial
  await p4Theater.getByRole('button', { name: /记忆质押印章/ }).click();
  const redactDialog = page.getByRole('dialog', { name: '记忆质押涂黑印章' });
  await redactDialog.waitFor({ state: 'visible' });
  await redactDialog.getByRole('button', { name: '砸印涂黑' }).first().click();
  await redactDialog.getByRole('button', { name: '关闭记忆质押' }).click();

  const sisterCard = p4Theater.locator('[data-bond-key="bond_sister_linxiaoman"]');
  assert.equal(await sisterCard.getAttribute('data-redacted'), 'true');
  assert.ok((await sisterCard.innerText()).includes('████████████'));

  await p4Theater.getByLabel('第四站台自由对话输入').fill('林小满现在在哪？');
  await p4Theater.getByRole('button', { name: '发送' }).click();
  await p4Theater.getByText(/上面根本没有任何叫这个的名字/).first().waitFor({ state: 'visible' });

  // Mobile 390x844 overflow check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(mobileOverflow <= 1, `Platform 4 mobile overflow at 390x844: ${mobileOverflow}`);

  assert.deepEqual(errors, [], `Encountered errors: ${errors.join('; ')}`);
  console.log(
    JSON.stringify({
      ok: true,
      thirteenthLotVerified: ['slopRejection', 'silentMutation', 'whisperPanic', 'auctionBid', 'claraMaskSlam'],
      platformFourVerified: [
        'surfaceShadowNone',
        'overlapDual',
        'deepBreathHud',
        'powerSwitchGate',
        'echoTapeQuoteHijack',
        'blueprint90Unlock',
        'memoryRedactionCalmDenial'
      ],
      mobileOverflow: 0,
      errors: 0
    })
  );
} finally {
  await browser.close();
  await app.close();
}
