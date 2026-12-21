// Browser check for v1.4 item use, deduction board, NPC card, and poster export.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServerApp } from '../apps/server/dist/app.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { app } = await createServerApp({
  dbPath: ':memory:',
  staticDir: resolve(import.meta.dirname, '../apps/web/dist')
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  executablePath: process.env.BROWSER_PATH || undefined
});
const base = await app.listen({ host: '127.0.0.1', port: 0 });

function luminance(color) {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return 0;
  const [r, g, b] = match.slice(1).map((n) => Number(n) / 255);
  const lin = (c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

async function view(page) {
  const id = await page.getByLabel('选择战役').inputValue();
  const res = await page.request.get(`${base}/api/campaigns/${id}/state?audience=gm`);
  assert.equal(res.status(), 200);
  return { id, ...(await res.json()) };
}

async function turn(page, actionType, payload, seatRole) {
  const current = await view(page);
  const res = await page.request.post(`${base}/api/campaigns/${current.id}/turns`, {
    data: {
      branchId: current.activeBranch.id,
      expectedRevisionId: current.activeBranch.headRevisionId,
      directCommand: { actionType, ...(seatRole ? { seatRole } : {}), payload }
    }
  });
  assert.equal(res.status(), 200, await res.text());
}

try {
  for (const [width, height] of [[1280, 800], [375, 812], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto(base);
    await page.getByRole('button', { name: /子夜四〇四/ }).first().click();
    await page.keyboard.press('Escape');
    await page.locator('textarea:visible').last().waitFor();

    if (width < 800) await page.locator('button[title*="右侧跑团工具箱"]').click();
    const expandGear = page.getByRole('button', { name: /展开使用/ });
    if (await expandGear.isVisible()) await expandGear.click();
    const wounded = await view(page);
    const woundedId = Object.keys(wounded.projectedState.investigators)[0];
    await turn(page, 'ADJUST_STAT', { actorId: woundedId, stat: 'hp', delta: -3, reason: '先受伤再包扎' }, 'gm');
    const use = page.locator('div.flex.flex-wrap.items-center').filter({ hasText: '急救绷带' }).first().getByRole('button', { name: '使用', exact: true });
    await use.click();
    await page.getByText(/道具 ·/).first().waitFor();
    if (width < 800) await page.keyboard.press('Escape');

    await turn(page, 'REVEAL_CLUE', { clueId: 'clue_guard_log', title: '撕碎的值班登记压痕', summary: '周屿拿走了备用钥匙。' }, 'gm');
    await turn(page, 'REVEAL_CLUE', { clueId: 'clue_tape_warning', title: '封条上的警告', summary: '警告还贴在门上。' }, 'gm');
    await page.getByText('撕碎的值班登记压痕').first().waitFor();

    if (width < 800) await page.locator('button[title*="左侧资料栏"]').click();
    await page.getByRole('button', { name: /线索推理板/ }).first().click();
    await page.getByRole('button', { name: /撕碎的值班登记压痕/ }).click();
    await page.getByRole('button', { name: /封条上的警告/ }).click();
    await page.getByRole('button', { name: '验证这条推理' }).click();
    await page.getByText(/推理成立/).first().waitFor();

    if (width < 800 && !(await page.getByRole('button', { name: '剧情', exact: true }).isVisible())) {
      await page.locator('button[title*="左侧资料栏"]').click();
    }
    await page.getByRole('button', { name: '剧情', exact: true }).click();
    await page.getByRole('button', { name: '物理系学姐苏晴', exact: true }).filter({ visible: true }).click();
    await page.getByRole('button', { name: '向 TA 交涉 / 察言观色' }).filter({ visible: true }).click();
    await page.getByText(/向物理系学姐苏晴交涉|NPC 态度变化/).first().waitFor();
    await page.keyboard.press('Escape');
    if (width < 800) await page.locator('button[title*="左侧资料栏"]').click();
    await page.getByRole('button', { name: '剧情', exact: true }).click();
    await page.getByRole('button', { name: '物理系学姐苏晴', exact: true }).filter({ visible: true }).click();
    await page.getByText(/记得：/).first().waitFor();

    const readable = async (selector) => {
      const colors = await page.locator(selector).first().evaluate((el) => {
        let node = el;
        let background = 'rgba(0, 0, 0, 0)';
        while (node) {
          const bg = getComputedStyle(node).backgroundColor;
          if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
            background = bg;
            break;
          }
          node = node.parentElement;
        }
        return { color: getComputedStyle(el).color, background };
      });
      const contrast = Math.abs(luminance(colors.color) - luminance(colors.background));
      assert(contrast > 0.2, `low contrast ${selector} at ${width}: ${colors.color} on ${colors.background}`);
      return colors.color;
    };
    await page.keyboard.press('Escape');
    const tone = () => page.evaluate(() => {
      const shell = document.querySelector('.app-viewport-shell') ?? document.body;
      const probe = document.createElement('span');
      probe.style.color = 'var(--text-main)';
      shell.appendChild(probe);
      const color = getComputedStyle(probe).color;
      const background = getComputedStyle(shell).backgroundColor;
      probe.remove();
      return { color, background };
    });
    const darkTone = await tone();
    assert(Math.abs(luminance(darkTone.color) - luminance(darkTone.background)) > 0.25, JSON.stringify(darkTone));
    await page.getByRole('button', { name: '更多功能' }).click();
    await page.getByRole('button', { name: '切换至浅色护眼主题' }).click();
    const lightTone = await tone();
    assert(Math.abs(luminance(lightTone.color) - luminance(lightTone.background)) > 0.25, JSON.stringify(lightTone));
    assert.notEqual(darkTone.color, lightTone.color);
    await page.getByRole('button', { name: '更多功能' }).click();
    await page.getByRole('button', { name: '本场高光与桌游称号' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('save-poster').click()
    ]);
    const file = await download.path();
    const bytes = readFileSync(file);
    assert(bytes.length > 1000, `poster too small at ${width}`);
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes[1], 0x50);
    assert.equal(bytes[2], 0x4e);
    assert.equal(bytes[3], 0x47);

    await readable('#session-recap-title');
    await page.getByRole('button', { name: '关闭高光战报' }).click();

    const omenNow = Number((await view(page)).projectedState.omenTension ?? 0);
    if (omenNow < 4) await turn(page, 'NUDGE_OMEN', { delta: 4 - omenNow }, 'gm');
    await page.getByText(/暗流渐起|风暴将至/).first().waitFor();
    const omenActor = Object.keys((await view(page)).projectedState.investigators)[0];
    await turn(page, 'DRAW_DESTINY', { actorId: omenActor, cardId: 'coc_dest_powercut' }, 'gm');
    await page.getByText('环境昏暗').first().waitFor();
    const lampState = await view(page);
    const actorId = Object.keys(lampState.projectedState.investigators).find((id) => lampState.projectedState.investigators[id].gear?.some((item) => item.name === '强光手电'));
    const lamp = lampState.projectedState.investigators[actorId].gear.find((item) => item.name === '强光手电');
    await turn(page, 'USE_ITEM', { actorId, itemId: lamp.id, targetActorId: actorId });
    await page.getByText('驱散黑暗').first().waitFor();
    if (width < 800) await page.locator('button[title*="左侧资料栏"]').click();
    await page.getByRole('button', { name: /^线索 / }).first().click();
    await page.getByRole('button', { name: /线索推理板/ }).first().click();
    await page.getByText('案件疑点方向').first().waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: '线索推理板' }).waitFor({ state: 'hidden' });
    if (width < 800) await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '更多功能' }).click();
    await page.getByRole('button', { name: '本场高光与桌游称号' }).click();
    await page.getByTestId('preview-poster').click();
    const preview = page.getByAltText('高光海报预览');
    await preview.waitFor();
    const previewSize = await preview.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
    assert(previewSize.w >= 1000 && previewSize.h >= 800, JSON.stringify(previewSize));
    await page.getByRole('button', { name: '关闭高光战报' }).click();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(overflow <= 1, `horizontal overflow ${overflow} at ${width}`);
    const composer = await page.locator('textarea:visible').last().boundingBox();
    assert(composer && composer.y + composer.height <= height + 1, `composer off screen at ${width}`);
    assert.deepEqual(errors, [], `console errors at ${width}: ${errors.join(' | ')}`);
    if (width === 1280) {
      const host = await view(page);
      const room = await page.request.get(`${base}/api/campaigns/${host.id}/room`);
      assert.equal(room.status(), 200, await room.text());
      const code = (await room.json()).roomCode;
      const guest = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const guestErrors = [];
      guest.on('pageerror', (error) => guestErrors.push(error.message));
      await guest.goto(`${base}/?join=${code}`);
      await guest.getByRole('button', { name: '查找房间' }).click();
      await guest.getByPlaceholder('例如：阿哲').fill('旁听同学');
      const openSeat = guest.getByRole('button', { name: /可认领/ }).first();
      if (await openSeat.isVisible()) await openSeat.click();
      await guest.getByRole('button', { name: '加入桌面开始跑团' }).click();
      await guest.locator('textarea:visible').last().waitFor();
      const guestText = await guest.locator('body').innerText();
      assert(!guestText.includes('旧录音带压在楼梯间第三级踏板下面'), 'guest saw an untrusted secret');
      assert(!guestText.includes('SECRET_TAPE_WARNING'), 'guest saw a gm secret');
      assert.deepEqual(guestErrors, []);
      await guest.close();
    }
    await page.close();
  }
  console.log('v14 ui ok');
} finally {
  await browser.close();
  await app.close();
}
