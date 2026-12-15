// End-to-end "暴躁新手" UX & Dirty-Environment Audit (Desktop 1440x900 + Mobile 390x844).
// Spawns an isolated server process with offline mock AI, cleans PID & temp DB in finally,
// and saves key screenshots under artifacts/ux-audit/.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const repoRoot = resolve(import.meta.dirname, '..');
const staticDir = resolve(repoRoot, 'apps/web/dist');
const serverEntry = resolve(repoRoot, 'apps/server/dist/index.js');
const shotDir = resolve(repoRoot, 'artifacts/ux-audit');
mkdirSync(shotDir, { recursive: true });

const tempDataDir = mkdtempSync(join(tmpdir(), 'trpg-ux-audit-'));
const dbPath = join(tempDataDir, 'audit.db');

function spawnAuditServer() {
  return new Promise((resolveReady, rejectReady) => {
    const proc = spawn(process.execPath, [serverEntry], {
      cwd: repoRoot,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: '0',
        DATA_DIR: tempDataDir,
        DB_PATH: dbPath,
        STATIC_DIR: staticDir
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdoutBuf = '';
    let stderrBuf = '';
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        rejectReady(new Error(`Server startup timeout.\nstdout:\n${stdoutBuf}\nstderr:\n${stderrBuf}`));
      }
    }, 15000);

    proc.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      const match = stdoutBuf.match(/TAVERN_SERVER_READY\s+(\{[^\r\n]+\})/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        const info = JSON.parse(match[1]);
        resolveReady({ proc, baseUrl: info.url });
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
    });

    proc.once('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        rejectReady(new Error(`Server exited early with code ${code}.\nstderr:\n${stderrBuf}`));
      }
    });
  });
}

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until healthy
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Health check did not pass at ${baseUrl}/api/health`);
}

async function waitTurnIdle(page) {
  await page.waitForFunction(() => {
    const btns = [...document.querySelectorAll('button')];
    return !btns.some((b) => /中止|停止/.test(b.textContent || '') && b.offsetParent !== null);
  }, { timeout: 15000 });
  await page.waitForTimeout(350);
}

async function assertComposerVisibleAndUnobstructed(page, label) {
  const layout = await page.evaluate(() => {
    const doc = document.documentElement;
    const ta = document.querySelector('textarea[aria-label="行动输入"]');
    const form = ta?.closest('form');
    const submit = form?.querySelector('button[type="submit"]');
    if (!ta || !submit) {
      return { missing: true, scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth };
    }
    const taRect = ta.getBoundingClientRect();
    const btnRect = submit.getBoundingClientRect();
    const taHit = document.elementFromPoint(
      Math.max(1, Math.min(window.innerWidth - 2, taRect.left + taRect.width / 2)),
      Math.max(1, Math.min(window.innerHeight - 2, taRect.top + taRect.height / 2))
    );
    const btnHit = document.elementFromPoint(
      Math.max(1, Math.min(window.innerWidth - 2, btnRect.left + btnRect.width / 2)),
      Math.max(1, Math.min(window.innerHeight - 2, btnRect.top + btnRect.height / 2))
    );
    return {
      missing: false,
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      taRect: { top: taRect.top, bottom: taRect.bottom, left: taRect.left, right: taRect.right, width: taRect.width, height: taRect.height },
      btnRect: { top: btnRect.top, bottom: btnRect.bottom, left: btnRect.left, right: btnRect.right, width: btnRect.width, height: btnRect.height },
      taNotCovered: Boolean(taHit && (taHit === ta || form?.contains(taHit))),
      btnNotCovered: Boolean(btnHit && (btnHit === submit || submit.contains(btnHit)))
    };
  });

  assert.equal(layout.missing, false, `[${label}] composer textarea/submit missing`);
  assert(
    layout.scrollWidth <= layout.innerWidth,
    `[${label}] horizontal overflow detected: scrollWidth=${layout.scrollWidth} > innerWidth=${layout.innerWidth}`
  );
  assert(
    layout.taRect.width > 40 && layout.taRect.height > 20 && layout.taRect.top >= 0 && layout.taRect.bottom <= layout.innerHeight,
    `[${label}] composer textarea outside viewport: ${JSON.stringify(layout.taRect)} (vh=${layout.innerHeight})`
  );
  assert(
    layout.btnRect.width > 30 && layout.btnRect.height > 20 && layout.btnRect.top >= 0 && layout.btnRect.bottom <= layout.innerHeight,
    `[${label}] primary submit button outside viewport: ${JSON.stringify(layout.btnRect)} (vh=${layout.innerHeight})`
  );
  assert(layout.taNotCovered, `[${label}] composer textarea is obstructed by another element`);
  assert(layout.btnNotCovered, `[${label}] submit button is obstructed by another element`);
}

let serverProc = null;
let browser = null;

try {
  const started = await spawnAuditServer();
  serverProc = started.proc;
  const baseUrl = started.baseUrl;
  await waitForHealth(baseUrl);

  // Confirm server defaults to offline mock provider (never calling external paid models)
  const settingsRes = await fetch(`${baseUrl}/api/settings`);
  assert.equal(settingsRes.status, 200);
  const settingsJson = await settingsRes.json();
  assert.equal(settingsJson.settings.provider, 'mock', 'Expected clean audit DB to use offline mock AI');

  browser = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || 'msedge'
  });

  const runJourney = async (modeName, viewport, mobileOpts = {}) => {
    const ctx = await browser.newContext({
      viewport,
      acceptDownloads: true,
      ...mobileOpts
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);

    const pageErrors = [];
    const consoleErrors = [];
    const unexpectedHttp = [];
    let allowIntentionalImport400 = false;

    page.on('pageerror', (err) => pageErrors.push(`${modeName} pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        if (allowIntentionalImport400 && /status of 400/i.test(msg.text())) return;
        consoleErrors.push(`${modeName} console.error: ${msg.text()}`);
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        if (allowIntentionalImport400 && res.status() === 400 && res.url().includes('/api/modules/import')) {
          return;
        }
        unexpectedHttp.push(`${modeName} HTTP ${res.status()} ${res.url()}`);
      }
    });

    try {
      // 01. Welcome Hall cold start
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      const hall = page.getByRole('dialog', { name: '欢迎来到跑团编年史' });
      await hall.waitFor({ timeout: 10000 });
      await page.screenshot({ path: join(shotDir, `${modeName}-01-hall.png`) });

      // 02. Launch Tutorial《失窃的星铜怀表》
      await page.getByRole('button', { name: /失窃的星铜怀表/ }).click();
      await hall.waitFor({ state: 'hidden', timeout: 10000 });
      await page.locator('img[src*="scene-tutorial-watch"]').waitFor({ timeout: 10000 });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      await assertComposerVisibleAndUnobstructed(page, `${modeName}-cold-open`);
      await page.screenshot({ path: join(shotDir, `${modeName}-02-tutorial-open.png`) });

      // 03a. First beat choice
      await page.locator('.choice-card-lift > button').first().click();
      await waitTurnIdle(page);

      const listAfterBeat1 = await (await page.request.get(`${baseUrl}/api/campaigns`)).json();
      const campaignId = listAfterBeat1.campaigns[0]?.id;
      assert(campaignId, `[${modeName}] expected created campaignId`);
      const stateBeforeDouble = await (await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/state?audience=gm`)).json();
      const beforeTimelineCount = stateBeforeDouble.timeline.length;

      // 03b. Free-text action triggering a roll + intentional rapid double-click idempotency check
      const composer = page.locator('textarea[aria-label="行动输入"]');
      await composer.fill('仔细侦查柜台和地面上的划痕与脚印');
      await assertComposerVisibleAndUnobstructed(page, `${modeName}-before-double-click`);

      // Rapid double click directly inside the browser in the same synchronous tick
      await page.evaluate(() => {
        const submit = document.querySelector('form button[type="submit"]');
        if (!(submit instanceof HTMLElement)) throw new Error('Missing submit button');
        submit.click();
        submit.click();
      });
      await waitTurnIdle(page);

      const stateAfterDouble = await (await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/state?audience=gm`)).json();
      assert.equal(
        stateAfterDouble.timeline.length,
        beforeTimelineCount + 1,
        `[${modeName}] rapid double-click caused duplicate settlement (${beforeTimelineCount} -> ${stateAfterDouble.timeline.length})`
      );
      await page.screenshot({ path: join(shotDir, `${modeName}-03-input-and-roll.png`) });

      // 04. Open clues / status drawer
      if (viewport.width < 1024) {
        await page.locator('button[title*="左侧资料栏"]').click();
        const aside = page.locator('aside').first();
        await aside.waitFor({ state: 'visible', timeout: 5000 });
        const cluesTab = aside.locator('nav[aria-label="战役资料"] button', { hasText: /线索/ });
        if (await cluesTab.count()) await cluesTab.first().click();
        await page.waitForTimeout(200);
        await page.screenshot({ path: join(shotDir, `${modeName}-04-drawer-open.png`) });
        await page.locator('button[title="关闭侧栏"]').click();
        await aside.waitFor({ state: 'hidden', timeout: 5000 });
      } else {
        const leftNavClues = page.locator('aside nav[aria-label="战役资料"] button', { hasText: /线索/ });
        if (await leftNavClues.count()) await leftNavClues.first().click();
        await page.waitForTimeout(200);
        await page.screenshot({ path: join(shotDir, `${modeName}-04-drawer-open.png`) });
      }

      // 05. Reload recovery & draft preservation
      const draftMarker = `应急草稿_${modeName}_请勿丢失`;
      await composer.fill(draftMarker);
      await page.waitForTimeout(150);
      await page.reload({ waitUntil: 'networkidle' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      const restoredDraft = await page.locator('textarea[aria-label="行动输入"]').inputValue();
      assert.equal(restoredDraft, draftMarker, `[${modeName}] draft not preserved across reload`);
      await assertComposerVisibleAndUnobstructed(page, `${modeName}-after-reload`);

      // Clear draft cleanly before opening Recap / exports
      await page.locator('textarea[aria-label="行动输入"]').fill('');

      // 06. Session Recap modal + HTML Session Report endpoint verification
      await page.locator('button[aria-label="更多功能"]').click();
      await page.getByRole('button', { name: '本场高光与桌游称号' }).click();
      const recapDialog = page.locator('[role="dialog"]').last();
      await recapDialog.waitFor({ state: 'visible', timeout: 8000 });
      await page.waitForTimeout(260);
      await page.screenshot({ path: join(shotDir, `${modeName}-05-recap-export.png`) });
      await page.keyboard.press('Escape');
      await recapDialog.waitFor({ state: 'hidden', timeout: 5000 });

      const reportRes = await page.request.get(`${baseUrl}/api/campaigns/${campaignId}/export-log?format=html`);
      assert.equal(reportRes.status(), 200, `[${modeName}] expected 200 from HTML export-log`);
      const reportHtml = await reportRes.text();
      assert(reportHtml.includes('<!DOCTYPE html') || reportHtml.includes('<html'), `[${modeName}] invalid exported HTML report`);

      // 07. Dirty-environment browser resiliency checks on Desktop
      if (modeName === 'desktop') {
        // 7a. Inject localStorage QuotaExceededError and confirm zero crash & UI continuity
        await page.evaluate(() => {
          Storage.prototype.setItem = function () {
            throw new DOMException('QuotaExceededError simulated', 'QuotaExceededError');
          };
        });
        await page.locator('textarea[aria-label="行动输入"]').fill('内存兜底草稿测试');
        await page.waitForTimeout(200);
        assert.equal(await page.locator('textarea[aria-label="行动输入"]').inputValue(), '内存兜底草稿测试');

        // 7b. Upload corrupt .docx in ModuleLibrary -> friendly Chinese alert, campaigns count preserved
        const beforeCount = (await (await page.request.get(`${baseUrl}/api/campaigns`)).json()).campaigns.length;
        allowIntentionalImport400 = true;
        await page.locator('button[title*="内置模组与剧本拆解"]').click();
        const modDialog = page.getByRole('dialog', { name: '跑团模组库' });
        await modDialog.waitFor({ timeout: 8000 });
        await modDialog.getByRole('button', { name: '模版中心 / 导入' }).click();
        await modDialog.locator('input[accept=".md,.txt,.docx"]').setInputFiles({
          name: 'corrupt-audit.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          buffer: Buffer.from('NOT_A_VALID_DOCX_CONTENT', 'utf8')
        });
        const modAlert = modDialog.locator('[role="alert"]');
        await modAlert.waitFor({ state: 'visible', timeout: 8000 });
        const alertText = await modAlert.innerText();
        assert(/Word \(\.docx\)|损坏/.test(alertText), `Expected Chinese corrupt .docx error, got: ${alertText}`);
        allowIntentionalImport400 = false;

        await page.keyboard.press('Escape');
        await modDialog.waitFor({ state: 'hidden', timeout: 5000 });
        const afterCount = (await (await page.request.get(`${baseUrl}/api/campaigns`)).json()).campaigns.length;
        assert.equal(afterCount, beforeCount, 'Corrupt .docx upload mutated campaigns count');
      }

      // Clean up campaign created during this viewport pass so the next viewport sees fresh Welcome Hall
      const delRes = await page.request.delete(`${baseUrl}/api/campaigns/${campaignId}`);
      assert.equal(delRes.status(), 200);

      assert.deepEqual(pageErrors, [], `Unhandled pageerror(s): ${pageErrors.join(' | ')}`);
      assert.deepEqual(consoleErrors, [], `Console error(s): ${consoleErrors.join(' | ')}`);
      assert.deepEqual(unexpectedHttp, [], `Unexpected HTTP errors: ${unexpectedHttp.join(' | ')}`);
    } finally {
      await ctx.close();
    }
  };

  await runJourney('desktop', { width: 1440, height: 900 });
  await runJourney('mobile', { width: 390, height: 844 }, { hasTouch: true, isMobile: true });

  console.log('UX Audit E2E PASSED (desktop 1440x900 + mobile 390x844, screenshots in artifacts/ux-audit/)');
} finally {
  if (browser) {
    await browser.close().catch(() => {});
  }
  if (serverProc && serverProc.exitCode === null) {
    try {
      serverProc.kill('SIGTERM');
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 300));
    if (process.platform === 'win32' && serverProc.exitCode === null && serverProc.pid) {
      spawnSync('taskkill', ['/PID', String(serverProc.pid), '/T', '/F'], { stdio: 'ignore' });
    }
  }
  try {
    rmSync(tempDataDir, { recursive: true, force: true });
  } catch {
    // ignore locked cleanup on Windows
  }
}
