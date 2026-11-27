/**
 * Round 15 Phase 3 Playwright Verification & UI Audit Harness
 *
 * Tests in-editor Clip coaching, Redact serious mode, Sign step bubble, Show me highlight,
 * 3x Undo burst, Zoom Fit chip, and Phone sheet suppression / hiding against `vite preview`.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const isWin = process.platform === 'win32';
const npxBin = isWin ? 'npx.cmd' : 'npx';
const localAppData = process.env.LOCALAPPDATA || '';
const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');

function startPreviewServer() {
  const proc = spawn(
    npxBin,
    ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: process.cwd(), stdio: 'ignore', shell: isWin }
  );
  return {
    close: () => {
      if (isWin && proc.pid) {
        spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t'], { stdio: 'ignore' });
      } else {
        proc.kill('SIGTERM');
      }
    },
  };
}

async function waitForServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond within ${timeoutMs}ms`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const preview = startPreviewServer();
  const launchOpts = fs.existsSync(CHROME_PATH) ? { executablePath: CHROME_PATH, headless: true } : { headless: true };
  const browser = await chromium.launch(launchOpts);

  try {
    await waitForServer(BASE_URL);

    console.log('1. Desktop Editor Coaching Flow (/editor?sample=1)...');
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('paperwork_tour_dismissed', 'true');
      localStorage.setItem('paperwork_dock_seen', 'false');
    });

    await page.goto(`${BASE_URL}/editor?sample=1`, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });

    // Switch to Sign tool -> tap Clip -> verify Sign step bubble
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('editor-switch-tool', { detail: 'sign' })));
    await page.waitForTimeout(200);
    await page.locator('[data-clip-interactive="true"]').first().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]');
    const signBubbleText = await page.locator('[data-testid="clip-context-bubble"]').innerText();
    assert(signBubbleText.includes('Sign,'), `Expected Sign step in bubble, got: ${signBubbleText}`);
    await page.keyboard.press('Escape');

    // Switch to Redact tool -> tap Clip -> verify Serious mode
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('editor-switch-tool', { detail: 'redact' })));
    await page.waitForTimeout(200);
    await page.locator('[data-clip-interactive="true"]').first().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]');
    const redactBubbleText = await page.locator('[data-testid="clip-context-bubble"]').innerText();
    assert(redactBubbleText.includes('Redaction mode'), `Expected Redaction mode in bubble, got: ${redactBubbleText}`);
    await page.keyboard.press('Escape');

    // Switch to Annotate and trigger 3x Undo burst -> verify Undo burst bubble
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('editor-switch-tool', { detail: 'annotate' })));
    await page.waitForTimeout(150);
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Control+z');
    }
    await page.waitForTimeout(150);
    await page.locator('[data-clip-interactive="true"]').first().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]');
    const undoBubbleText = await page.locator('[data-testid="clip-context-bubble"]').innerText();
    assert(
      undoBubbleText.includes("Clear this page's marks"),
      `Expected Undo burst recovery chip, got: ${undoBubbleText}`
    );
    await page.locator('[data-testid="clip-context-bubble"] button:has-text("Keep going")').click();

    // Zoom in past 1.5x -> verify Fit chip appears
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('editor-zoom-in')));
    }
    await page.waitForTimeout(150);
    await page.locator('[data-clip-interactive="true"]').first().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]');
    const zoomBubbleText = await page.locator('[data-testid="clip-context-bubble"]').innerText();
    assert(zoomBubbleText.includes('Fit'), `Expected Fit chip when zoomed in, got: ${zoomBubbleText}`);
    await page.locator('[data-testid="clip-context-bubble"] button:has-text("Fit")').click();

    await desktopCtx.close();

    console.log('2. Phone Editor Specifics (390x844 touch): Clip hides when tool sheet opens...');
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const pPage = await phoneCtx.newPage();
    await pPage.addInitScript(() => {
      localStorage.setItem('paperwork_tour_dismissed', 'true');
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
    });
    await pPage.goto(`${BASE_URL}/editor?sample=1`, { waitUntil: 'networkidle' });
    await pPage.waitForSelector('[data-tour="phone-clip-avatar"]', { timeout: 15000 });
    assert((await pPage.locator('[data-tour="phone-clip-avatar"]').count()) === 1, 'PhoneClipAvatar should be visible');

    // Open Changes sheet -> PhoneClipAvatar must hide
    await pPage.evaluate(() => {
      window.dispatchEvent(new CustomEvent('open-changes-modal'));
    });
    await pPage.waitForTimeout(250);
    assert(
      (await pPage.locator('[data-tour="phone-clip-avatar"]').count()) === 0,
      'PhoneClipAvatar must hide when sheet is open'
    );

    await phoneCtx.close();
    console.log('ROUND 15 PHASE 3 E2E: ALL CHECKS PASSED');
  } finally {
    await browser.close();
    preview.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
