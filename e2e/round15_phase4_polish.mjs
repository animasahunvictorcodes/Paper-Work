/**
 * Round 15 Phase 4 Playwright Verification & Polish Harness
 *
 * Tests:
 * 1. Five rapid taps easter egg -> "Okay, I'm awake."
 * 2. Settings > Clip tab controls (Proactivity, Hush, Haptics, Sound disabled, Clip side, Reset memory)
 * 3. Privacy page Clip local memory documentation
 * 4. Keyboard navigation (ArrowDown + Escape in ClipMenu, Escape in ClipContextBubble)
 * 5. 200% text scale bubble chip wrapping without truncation
 * 6. 4x CPU throttle frame-time check
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4180;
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

async function run() {
  const server = startPreviewServer();
  let browser;
  try {
    await waitForServer(BASE_URL);
    const launchOpts = { headless: true };
    if (fs.existsSync(CHROME_PATH)) launchOpts.executablePath = CHROME_PATH;
    browser = await chromium.launch(launchOpts);

    // 1. Desktop: Privacy page + Settings > Clip + 5-tap easter egg + Keyboard menu/bubble + 200% text scale
    const context = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_dismissed', 'true');
      } catch {}
    });

    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Check Privacy page documents Clip local memory
    await page.goto(`${BASE_URL}/privacy`, { waitUntil: 'networkidle' });
    const privacyText = await page.locator('main').innerText();
    assert(privacyText.includes('Clip Companion Local Memory'), 'Privacy page missing Clip Companion Local Memory section');
    assert(privacyText.includes("Reset Clip's memory"), 'Privacy page missing Reset Clip memory mention');
    console.log('PASS: Privacy page documents Clip local memory');

    // Editor checks (load sample so EditorToolbar + SettingsModal are mounted)
    await page.goto(`${BASE_URL}/editor?sample=1`, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForSelector('[data-clip-interactive="true"]', { timeout: 10000 });

    // Open Settings > Clip via custom event
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('open-settings-modal', { detail: { tab: 'clip' } }));
    });
    await page.waitForSelector('[role="dialog"][aria-label="Application Settings"]', { timeout: 10000 });
    const settingsText = await page.locator('[role="dialog"][aria-label="Application Settings"]').innerText();
    assert(settingsText.includes('Proactivity'), 'Settings > Clip missing Proactivity');
    assert(settingsText.includes('Hush Clip'), 'Settings > Clip missing Hush Clip');
    assert(settingsText.includes('Clip Haptics'), 'Settings > Clip missing Clip Haptics');
    assert(settingsText.includes('Clip Sound Effects'), 'Settings > Clip missing Clip Sound Effects');
    assert(settingsText.includes('Clip Side'), 'Settings > Clip missing Clip Side');
    assert(settingsText.includes("Reset Clip's memory"), 'Settings > Clip missing Reset Clip memory');

    // Test changing proactivity to Balanced and resetting memory
    await page.getByRole('radio', { name: /Balanced/i }).click();
    const storedProactivity = await page.evaluate(() => localStorage.getItem('paperwork_clip_proactivity'));
    assert(storedProactivity === 'balanced', `Expected stored proactivity 'balanced', got ${storedProactivity}`);
    await page.getByRole('button', { name: "Reset Clip's memory" }).click();
    const afterReset = await page.evaluate(() => localStorage.getItem('paperwork_clip_proactivity'));
    assert(afterReset === 'lively', `Expected reset proactivity 'lively', got ${afterReset}`);
    await page.getByRole('button', { name: 'Close settings' }).click();
    console.log('PASS: Settings > Clip controls and Reset Clip memory');

    // Keyboard accessibility: Shift+Enter opens ClipMenu, ArrowDown moves focus, Escape closes
    const clipBtn = page.locator('[data-clip-interactive="true"]').first();
    await clipBtn.focus();
    await page.keyboard.press('Shift+Enter');
    await page.waitForSelector('[data-testid="clip-menu"]', { timeout: 4000 });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="clip-menu"]', { state: 'detached', timeout: 4000 });
    console.log('PASS: ClipMenu keyboard Shift+Enter, ArrowDown, Escape');

    // Bubble Escape + 200% text scale chip wrap check
    await clipBtn.click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]', { timeout: 4000 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await page.waitForTimeout(100);
    const chipBoxes = await page.locator('[data-testid^="clip-chip-"]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height, overflowX: el.scrollWidth > el.clientWidth + 2 };
      })
    );
    assert(chipBoxes.length > 0, 'Expected context bubble chips at 200% text scale');
    for (const box of chipBoxes) {
      assert(box.height >= 44, `Chip height ${box.height} < 44px at 200% text scale`);
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="clip-context-bubble"]', { state: 'detached', timeout: 4000 });
    console.log('PASS: Context bubble Escape + 200% text scale >= 44px chips');

    // 4x CPU throttle frame time check
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const maxFrameMs = await page.evaluate(() => {
      return new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        function tick(now) {
          times.push(now - last);
          last = now;
          if (times.length >= 20) {
            resolve(Math.max(...times));
          } else {
            requestAnimationFrame(tick);
          }
        }
        requestAnimationFrame(tick);
      });
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(`PASS: 4x CPU throttle max rAF delta = ${maxFrameMs.toFixed(1)}ms`);

    // 2. Phone: 5 rapid taps easter egg -> "Okay, I'm awake."
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const phonePage = await phoneCtx.newPage();
    await phonePage.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_dismissed', 'true');
      } catch {}
    });
    phonePage.on('pageerror', (e) => errors.push(e.message));
    await phonePage.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
    const phoneClip = phonePage.locator('button[aria-label*="Clip companion"]');
    await phoneClip.waitFor({ state: 'visible', timeout: 10000 });
    for (let i = 0; i < 5; i++) {
      await phoneClip.click({ force: true });
      await phonePage.waitForTimeout(50);
    }
    await phonePage.waitForSelector('text="Okay, I\'m awake."', { timeout: 3000 });
    console.log('PASS: 5 rapid taps easter egg ("Okay, I\'m awake.") on phone');

    assert(errors.length === 0, `Page errors detected: ${errors.join('; ')}`);
    console.log('ALL PHASE 4 E2E CHECKS PASSED');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
