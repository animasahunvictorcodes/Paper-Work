/**
 * Round 14 Phase 1 — Permanent Playwright S0 & Real-Touch Regression Suite
 *
 * Covers:
 *  1.1 Offline PWA reload + sample + annotate + export (phone 360x800 & desktop 1440x900)
 *  1.1b Forced lazy chunk failure -> ErrorBoundary "Reload to finish updating" (no MascotProvider crash)
 *  1.2 Hydration mismatches across ALL routes (phone 390x844 & desktop 1440x900 + WebKit) & zero SSR Suspense bailouts
 *  1.3 Tablet/Desktop/Phone top bar width sweep (320..2560, 23 widths incl. 768, 820, 1024, 1180, 1310, 1366, 1440)
 *  1.4 Hidden S0s with real CDP TouchEvents (Chromium mobile & WebKit):
 *      a) Edit-text tap opens TextEditModal and saves
 *      b) Clip drag snaps to nearest edge without triggering Quick Actions; tap opens Quick Actions
 *      c) Rename on mobile updates file chip & Export filename + sanitization
 *      d) Export Result card: Save, Share, Open in Tab with sanitized filename
 *      e) Share-in POST /share-target stores, redirects, loads with "Received 1 file", cleans cache
 */

import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const localAppData = process.env.LOCALAPPDATA || '';
const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const WEBKIT_PATH = path.join(localAppData, 'ms-playwright', 'webkit-2359', 'Playwright.exe');

const PORT = Number(process.env.S0_PORT || 4179);
const BASE_URL = `http://127.0.0.1:${PORT}`;

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function startPreview(port) {
  const isWin = process.platform === 'win32';
  const child = spawn(
    isWin ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: ROOT_DIR,
      shell: isWin,
      stdio: 'ignore',
    }
  );
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) {
        return {
          close: () => {
            if (isWin && child.pid) {
              spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], { stdio: 'ignore' });
            } else {
              child.kill('SIGTERM');
            }
          },
        };
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for vite preview on port ${port}`);
}

async function createTinyPdfBytes() {
  const { PDFDocument, StandardFonts } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText('Paper Work Share Test Invoice #2026', { x: 72, y: 700, size: 18, font });
  page.drawText('Total Amount: $149.00 USD', { x: 72, y: 660, size: 14, font });
  return await pdf.save();
}

async function cdpTap(cdp, x, y) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, radiusX: 4, radiusY: 4, force: 1, id: 1 }],
  });
  await new Promise((r) => setTimeout(r, 40));
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

async function cdpDrag(cdp, x1, y1, x2, y2, steps = 14) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x1, y: y1, radiusX: 4, radiusY: 4, force: 1, id: 1 }],
  });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y, radiusX: 4, radiusY: 4, force: 1, id: 1 }],
    });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

function getAllRoutes() {
  const routes = new Set([
    '/',
    '/editor',
    '/how-it-works',
    '/faq',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/security-model',
    '/licenses',
    '/clip-lab',
    '/type-specimen',
    '/diagnostics',
  ]);
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    const matches = xml.matchAll(/<loc>https?:\/\/[^<]+?(\/[^<]*)<\/loc>/g);
    for (const m of matches) {
      routes.add(m[1] || '/');
    }
  }
  return Array.from(routes);
}

async function testOfflineWorkflow(browser, profile) {
  console.log(`\n[1.1 Offline PWA] Testing profile: ${profile.name}`);
  const context = await browser.newContext({
    viewport: profile.viewport,
    isMobile: profile.isMobile,
    hasTouch: profile.hasTouch,
    acceptDownloads: true,
    serviceWorkers: 'allow',
  });
  await context.addInitScript((isDesktopProfile) => {
    try {
      localStorage.setItem('paperwork_tour_seen', 'true');
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
      localStorage.setItem('paperwork_tour_dismissed', 'true');
      if (isDesktopProfile && 'showSaveFilePicker' in window) {
        // Ensure headless Chromium uses standard download stream instead of hanging on native FS dialog
        delete window.showSaveFilePicker;
      }
    } catch {}
  }, !profile.isMobile);
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedReqs = [];
  const badStatuses = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    failedReqs.push(`${req.method()} ${req.url()} -> ${req.failure()?.errorText}`);
  });
  page.on('response', (res) => {
    if (res.status() === 503 || res.status() >= 500) {
      badStatuses.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Go online to /editor & wait for SW ready
  await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, reason: 'no sw' };
    const reg = await navigator.serviceWorker.ready;
    return {
      ok: Boolean(reg && reg.active),
      state: reg?.active?.state,
      hasCtrl: Boolean(navigator.serviceWorker.controller),
    };
  });
  assert(swReady.ok, `SW did not become active on ${profile.name}: ${JSON.stringify(swReady)}`);

  // Reload once online so page is actively controlled by SW
  await page.reload({ waitUntil: 'networkidle' });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  assert(controlled, `SW controller missing after reload on ${profile.name}`);

  // Verify real Settings > Storage status is Offline ready (if desktop More/Settings or phone App menu)
  const cacheStats = await page.evaluate(async () => {
    const res = await fetch('/offline-manifest.json');
    const manifest = await res.json();
    const cache = await caches.open('paperwork-v1.1.1');
    const keys = await cache.keys();
    return {
      totalCached: keys.length,
      hasCmaps: manifest.glyphsAndCmaps.some((u) => u.startsWith('/cmaps/')),
      manifestCmaps: manifest.glyphsAndCmaps.filter((u) => u.startsWith('/cmaps/')).length,
    };
  });
  assert(cacheStats.hasCmaps && cacheStats.manifestCmaps >= 100, `cmaps missing in offline manifest: ${JSON.stringify(cacheStats)}`);
  assert(cacheStats.totalCached >= 180, `Too few assets cached in SW: ${cacheStats.totalCached}`);

  // Clear log buckets before going offline
  consoleErrors.length = 0;
  pageErrors.length = 0;
  failedReqs.length = 0;
  badStatuses.length = 0;

  // 2. Go offline & reload /editor
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('button:has-text("Try a sample")', { timeout: 15000 });
  await page.waitForTimeout(800);

  // 3. Open sample PDF offline
  await page.click('button:has-text("Try a sample")');
  await page.waitForSelector('canvas', { timeout: 20000 });
  await page.waitForFunction(() => {
    const c = document.querySelector('canvas');
    return c && c.width > 100 && c.height > 100;
  }, { timeout: 20000 });

  // 4. Switch to Annotate offline & draw a stroke so document has a real change
  if (profile.isMobile) {
    await page.locator('[data-tour="phone-bottom-nav"] button:has-text("Annotate")').first().click();
    await page.waitForTimeout(300);
    // Minimize/close bottom sheet so canvas is exposed for drawing
    const collapseBtn = page.locator('[aria-label="Close sheet"], [aria-label="Close"], [aria-label="Collapse"]').first();
    if (await collapseBtn.isVisible().catch(() => false)) {
      await collapseBtn.click().catch(() => {});
      await page.waitForTimeout(200);
    }
  } else {
    await page.locator('nav[aria-label="Editor Tools"] button[aria-label="Annotate"]').first().click();
    await page.waitForTimeout(300);
    const drawBtn = page.locator('button:has-text("Pen"), button:has-text("Draw"), button[aria-label*="Draw"], button[aria-label*="Pen"]').first();
    if (await drawBtn.isVisible().catch(() => false)) {
      await drawBtn.click().catch(() => {});
      await page.waitForTimeout(150);
    }
  }

  const canvasBox = await page.locator('canvas').first().boundingBox();
  assert(canvasBox && canvasBox.width > 50, 'Canvas bounding box invalid offline');
  await page.mouse.move(canvasBox.x + 80, canvasBox.y + 80);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + 150, canvasBox.y + 110, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);

  // 5. Open Export dialog & export while offline
  const exportTrigger = page.locator('#btn-export-pdf, header button:has-text("Export")').first();
  await exportTrigger.click();
  await page.waitForSelector('[aria-labelledby="export-dialog-title"]', { timeout: 15000 });

  const confirmExport = page.locator('[aria-labelledby="export-dialog-title"] button:has-text("Export")').last();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    confirmExport.click(),
  ]);
  const dlPath = await download.path();
  assert(dlPath && fs.existsSync(dlPath), 'Offline export download missing on disk');
  const head = fs.readFileSync(dlPath).subarray(0, 5).toString();
  assert(head === '%PDF-', `Offline exported file is not valid PDF (${head})`);

  await page.waitForSelector('[aria-labelledby="export-dialog-title"] button:has-text("Save PDF")', { timeout: 15000 });

  // 6. Verify Settings > Storage real status while still offline (lazy SettingsModal chunk + real cache check)
  await page.click('button[aria-label="Close export dialog"]');
  if (profile.isMobile) {
    await page.click('button[aria-label="App options"]');
    await page.waitForSelector('button:has-text("Settings")');
    await page.click('button:has-text("Settings")');
  } else {
    await page.click('button[aria-label="Exit to site navigation"]');
    await page.waitForSelector('button:has-text("Editor Settings")');
    await page.click('button:has-text("Editor Settings")');
  }
  await page.waitForSelector('button:has-text("Storage")', { timeout: 15000 });
  await page.click('button:has-text("Storage")');
  await page.waitForSelector('[data-testid="offline-status-badge"]:has-text("Offline ready")', { timeout: 15000 });

  assert(badStatuses.length === 0, `5xx/503 responses offline on ${profile.name}: ${badStatuses.join('; ')}`);
  assert(failedReqs.length === 0, `Failed requests offline on ${profile.name}: ${failedReqs.join('; ')}`);
  assert(pageErrors.length === 0, `Page errors offline on ${profile.name}: ${pageErrors.join('; ')}`);
  assert(consoleErrors.length === 0, `Console errors offline on ${profile.name}: ${consoleErrors.join('; ')}`);

  await context.close();
  console.log(`  PASS: ${profile.name} (${cacheStats.totalCached} cached items, 0 failed reqs, 0 503s, 0 errors)`);
}

async function testForcedChunkFailureFallback(browser) {
  console.log('\n[1.1b Chunk Failure] Testing ErrorBoundary fallback inside MascotProvider');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();

  const mascotCrashErrors = [];
  page.on('pageerror', (e) => {
    if (/useMascot must be used/i.test(e.message)) mascotCrashErrors.push(e.message);
  });

  // Intercept EditorPage lazy chunk so React.lazy rejects into ErrorBoundary
  await page.route('**/assets/EditorPage*.js', (route) => route.abort('failed'));
  await page.goto(`${BASE_URL}/editor`, { waitUntil: 'domcontentloaded' });

  await page.waitForSelector('h1:has-text("Reload to finish updating")', { timeout: 15000 });
  const hasRestore = await page.locator('button:has-text("Restore session")').isVisible();
  const hasReload = await page.locator('button:has-text("Reload")').isVisible();

  assert(hasRestore, 'Restore session button missing in chunk-failure ErrorBoundary');
  assert(hasReload, 'Reload button missing in chunk-failure ErrorBoundary');
  assert(mascotCrashErrors.length === 0, `ErrorBoundary crashed on MascotContext: ${mascotCrashErrors.join('; ')}`);

  await context.close();
  console.log('  PASS: Forced chunk failure caught cleanly inside MascotProvider with Restore session & Reload');
}

async function testHydrationAcrossAllRoutes(browser, engineName, isPhone) {
  const viewport = isPhone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  console.log(`\n[1.2 Hydration] (${engineName} ${viewport.width}x${viewport.height}) checking ALL routes`);
  const routes = getAllRoutes();

  // Disk-level static check first
  for (const appRoute of ['/editor', '/clip-lab', '/diagnostics']) {
    const file = path.join(DIST_DIR, appRoute.slice(1), 'index.html');
    assert(fs.existsSync(file), `Missing static shell for ${appRoute}`);
    const html = fs.readFileSync(file, 'utf8');
    assert(!html.includes('<!--$!-->'), `SSR Suspense bailout <!--$!--> found in ${file}`);
    assert(html.includes('<div id="root"></div>'), `App-only route ${appRoute} should have clean empty #root skeleton`);
  }
  for (const mktFile of ['index.html', 'about/index.html', 'how-it-works/index.html', 'merge-pdf/index.html']) {
    const html = fs.readFileSync(path.join(DIST_DIR, mktFile), 'utf8');
    assert(!html.includes('<!--$!-->'), `SSR Suspense bailout found in ${mktFile}`);
    const afterRoot = html.split('<div id="root">')[1]?.split('</body>')[0] || '';
    assert(afterRoot.includes('<main') && afterRoot.length > 500, `Prerendered marketing page ${mktFile} lacks real SSR content`);
  }

  const context = await browser.newContext({
    viewport,
    isMobile: isPhone && engineName === 'chromium',
    hasTouch: isPhone,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();

  const hydrationErrors = [];
  for (const route of routes) {
    const routeErrs = [];
    const onConsole = (m) => {
      if (m.type() === 'error') {
        const txt = m.text();
        if (/418|423|425|hydrat|Minified React error/i.test(txt)) {
          routeErrs.push(txt.slice(0, 220));
        }
      }
    };
    const onPageErr = (e) => {
      routeErrs.push(e.message.slice(0, 220));
    };
    page.on('console', onConsole);
    page.on('pageerror', onPageErr);

    await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(100);

    page.off('console', onConsole);
    page.off('pageerror', onPageErr);

    if (routeErrs.length > 0) {
      hydrationErrors.push(`${route}: ${routeErrs.join(' | ')}`);
    }
  }

  // Also test dark theme hydration parity on marketing routes
  await page.addInitScript(() => {
    try { localStorage.setItem('pw_theme', 'dark'); } catch {}
  });
  for (const darkRoute of ['/', '/about', '/merge-pdf']) {
    const darkErrs = [];
    const onPageErr = (e) => darkErrs.push(e.message);
    page.on('pageerror', onPageErr);
    await page.goto(`${BASE_URL}${darkRoute}`, { waitUntil: 'networkidle' });
    page.off('pageerror', onPageErr);
    assert(darkErrs.length === 0, `Dark theme hydration error on ${darkRoute}: ${darkErrs.join('; ')}`);
  }

  await context.close();
  assert(hydrationErrors.length === 0, `Hydration errors (${engineName}):\n  ${hydrationErrors.join('\n  ')}`);
  console.log(`  PASS: ${routes.length} routes + dark theme parity clean with 0 hydration errors (${engineName} ${viewport.width}x${viewport.height})`);
}

async function testTabletWidthSweep(browser) {
  console.log('\n[1.3 Width Sweep] Sweeping 23 widths from 320 to 2560');
  const widths = [
    320, 360, 390, 412, 480, 640, 767, 768, 800, 820, 900, 960,
    1024, 1100, 1180, 1240, 1310, 1366, 1440, 1600, 1920, 2200, 2560,
  ];
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('paperwork_tour_seen', 'true');
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
      localStorage.setItem('paperwork_tour_dismissed', 'true');
    } catch {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Try a sample")');
  await page.waitForSelector('canvas', { timeout: 20000 });

  for (const w of widths) {
    const h = w === 768 ? 1024 : w < 600 ? 780 : 900;
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(160);

    const check = await page.evaluate(() => {
      const vw = window.innerWidth;
      const overflow = document.documentElement.scrollWidth > vw;
      const exportBtn = document.querySelector('#btn-export-pdf, header button[aria-label="Export PDF"]');
      const changesBtn = document.querySelector('button[aria-label^="View session changes"], button[aria-label^="Changes"]');
      const er = exportBtn ? exportBtn.getBoundingClientRect() : null;
      const cr = changesBtn ? changesBtn.getBoundingClientRect() : null;
      return {
        vw,
        scrollWidth: document.documentElement.scrollWidth,
        overflow,
        exportRect: er ? { left: er.left, right: er.right, width: er.width, height: er.height } : null,
        changesRect: cr ? { left: cr.left, right: cr.right, width: cr.width, height: cr.height } : null,
      };
    });

    assert(!check.overflow, `Horizontal overflow at width ${w}: scrollWidth=${check.scrollWidth} > vw=${check.vw}`);
    assert(
      check.exportRect && check.exportRect.width >= 72 && check.exportRect.left >= 0 && check.exportRect.right <= w + 0.5,
      `Export button out of bounds or collapsed at width ${w}: ${JSON.stringify(check.exportRect)}`
    );
    assert(
      check.changesRect && check.changesRect.width > 20 && check.changesRect.left >= 0 && check.changesRect.right <= w + 0.5,
      `Changes button out of bounds at width ${w}: ${JSON.stringify(check.changesRect)}`
    );
  }

  await context.close();
  console.log(`  PASS: All ${widths.length} widths (320..2560, incl. 768x1024) kept Export & Changes inside viewport with 0 horizontal overflow`);
}

async function testTouchS0FlowsChromium(browser) {
  console.log('\n[1.4 a-e Touch S0 Flows] Chromium real CDP TouchEvents (390x844)');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
    serviceWorkers: 'allow',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('paperwork_tour_seen', 'true');
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
      localStorage.setItem('paperwork_tour_dismissed', 'true');
    } catch {}
    // Track navigator.share invocations without needing Android OS picker
    try {
      const shareCalls = [];
      (window).__pwShareCalls = shareCalls;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: () => true,
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data) => {
          shareCalls.push({
            title: data?.title,
            files: (data?.files || []).map((f) => ({ name: f.name, size: f.size, type: f.type })),
          });
        },
      });
    } catch {}
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('button:has-text("Try a sample")');
  await page.waitForSelector('canvas', { timeout: 20000 });
  await page.waitForTimeout(400);

  // --- 1.4a Edit-text real touch tap ---
  const editTextTab = page.locator('[data-tour="phone-bottom-nav"] button:has-text("Edit")').first();
  await editTextTab.click();
  const firstTextBox = page.locator('[data-testid="edit-text-item"]').first();
  await firstTextBox.waitFor({ state: 'visible', timeout: 15000 });
  const tbRect = await firstTextBox.boundingBox();
  assert(tbRect && tbRect.width > 0, 'Text item bounding box missing');
  await cdpTap(cdp, tbRect.x + tbRect.width / 2, tbRect.y + tbRect.height / 2);

  const textModalInput = page.locator('[data-testid="text-edit-modal"] textarea, [data-testid="text-edit-modal"] input[type="text"]').first();
  await textModalInput.waitFor({ state: 'visible', timeout: 10000 });
  const initialVal = await textModalInput.inputValue();
  assert(initialVal.trim().length > 0, 'TextEditModal opened with empty text value');
  await textModalInput.fill('Edited Mobile Sample Line');
  const changesBeforeRaw = await page.locator('button[aria-label^="Changes"]').innerText();
  const changesBeforeCount = parseInt(changesBeforeRaw.replace(/\D+/g, '') || '0', 10);
  await page.click('[data-testid="text-edit-modal"] button:has-text("Apply")');
  await textModalInput.waitFor({ state: 'hidden', timeout: 10000 });
  const changesAfterRaw = await page.locator('button[aria-label^="Changes"]').innerText();
  const changesAfterCount = parseInt(changesAfterRaw.replace(/\D+/g, '') || '0', 10);
  assert(
    changesAfterCount > changesBeforeCount,
    `Expected Changes count to increase after mobile text edit (before=${changesBeforeCount}, after=${changesAfterCount})`
  );
  console.log('  PASS 1.4a: Real touch tap opened TextEditModal and saved edit');

  // --- 1.4b Clip drag anywhere -> snap edge & no accidental Context Bubble / Quick Actions ---
  const clipBtn = page.locator('[data-tour="phone-clip-avatar"] button[data-clip-interactive="true"]').first();
  await clipBtn.waitFor({ state: 'visible', timeout: 10000 });
  const cbStart = await clipBtn.boundingBox();
  assert(cbStart, 'Clip avatar bounding box missing');
  await cdpDrag(cdp, cbStart.x + cbStart.width / 2, cbStart.y + cbStart.height / 2, 70, cbStart.y - 60);
  await page.waitForTimeout(450);

  const cbAfterDrag = await clipBtn.boundingBox();
  assert(cbAfterDrag && cbAfterDrag.x <= 24, `Clip did not snap to left edge after drag: ${JSON.stringify(cbAfterDrag)}`);
  const bubbleOpenAfterDrag = await page.locator('[data-testid="clip-context-bubble"]').isVisible().catch(() => false);
  const quickActionsOpen = await page.locator('[aria-labelledby="phone-quick-actions-title"]').isVisible().catch(() => false);
  assert(!bubbleOpenAfterDrag && !quickActionsOpen, 'Clip drag mistakenly triggered Context Bubble or Quick Actions afterwards!');

  // Verify real tap on Clip opens Context Bubble -> Search tools opens Quick Actions
  await cdpTap(cdp, cbAfterDrag.x + cbAfterDrag.width / 2, cbAfterDrag.y + cbAfterDrag.height / 2);
  await page.waitForSelector('[data-testid="clip-context-bubble"]', { timeout: 10000 });
  await page.locator('[data-testid="clip-context-bubble"] button', { hasText: 'Search tools' }).click();
  await page.waitForSelector('[aria-labelledby="phone-quick-actions-title"]', { timeout: 10000 });
  await page.click('[aria-label="Close quick actions"]');
  await page.waitForTimeout(200);
  console.log('  PASS 1.4b: Real touch drag snapped Clip to edge without firing bubble; tap opens context bubble -> Search tools');

  // --- 1.4c Rename on mobile + Export sanitized file name ---
  await page.click('button[aria-label="Rename file"]');
  await page.waitForSelector('#mobileRenameInput', { timeout: 10000 });
  await page.fill('#mobileRenameInput', 'Audit_Contract_Mobile');
  await page.click('[data-testid="rename-modal"] button:has-text("Save Name")');
  await page.waitForTimeout(200);
  const chipText = await page.locator('[data-tour="phone-file-chip"]').innerText();
  assert(chipText.includes('Audit_Contract_Mobile.pdf'), `File chip did not reflect rename: ${chipText}`);

  // Open Export, verify renamed filename carries over and test sanitization
  await page.click('button[aria-label="Export PDF"]');
  await page.waitForSelector('#exportFileNameInput', { timeout: 10000 });
  const prefill = await page.inputValue('#exportFileNameInput');
  assert(prefill.includes('Audit_Contract_Mobile'), `Export input missing renamed base: ${prefill}`);
  await page.fill('#exportFileNameInput', 'Client/Deal: <2026> Final');
  const sanitizePreview = await page.locator('[aria-labelledby="export-dialog-title"]').innerText();
  assert(sanitizePreview.includes('ClientDeal 2026 Final.pdf'), `Sanitized name preview missing in Export: ${sanitizePreview}`);
  console.log('  PASS 1.4c: Rename on mobile updates File Chip and carries cleanly + sanitizes into Export');

  // --- 1.4d Export result on phone (Save, Share, Open in Tab) ---
  const exportBtnConfirm = page.locator('[aria-labelledby="export-dialog-title"] button:has-text("Export")').last();
  const [dlAuto] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    exportBtnConfirm.click(),
  ]);
  assert(dlAuto.suggestedFilename().endsWith('.pdf'), `Unexpected filename: ${dlAuto.suggestedFilename()}`);
  assert(dlAuto.suggestedFilename() === 'ClientDeal 2026 Final.pdf', `Wrong sanitized filename: ${dlAuto.suggestedFilename()}`);

  await page.waitForSelector('button:has-text("Save PDF")', { timeout: 15000 });
  const [dlSave] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('button:has-text("Save PDF")'),
  ]);
  assert(dlSave.suggestedFilename() === 'ClientDeal 2026 Final.pdf', `Save PDF wrong filename: ${dlSave.suggestedFilename()}`);

  await page.click('button:has-text("Share")');
  await page.waitForTimeout(200);
  const shareCalls = await page.evaluate(() => window.__pwShareCalls || []);
  assert(shareCalls.length >= 1 && shareCalls[0].files[0].name === 'ClientDeal 2026 Final.pdf', `Share sheet payload invalid: ${JSON.stringify(shareCalls)}`);

  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 15000 }),
    page.click('button:has-text("Open in Tab")'),
  ]);
  assert(popup.url().startsWith('blob:'), `Open in Tab did not open blob URL: ${popup.url()}`);
  await popup.close();
  await page.click('button[aria-label="Close export dialog"]');
  console.log('  PASS 1.4d: Phone Export Result Save, Share, and Open in Tab verified with sanitized filename');

  // --- 1.4e Share-in POST /share-target ---
  const sharePdf = Array.from(await createTinyPdfBytes());
  await page.evaluate(async (bytesArr) => {
    const file = new File([new Uint8Array(bytesArr)], 'shared_receipt.pdf', { type: 'application/pdf' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/share-target';
    form.enctype = 'multipart/form-data';
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.name = 'files';
    inp.files = dt.files;
    form.appendChild(inp);
    document.body.appendChild(form);
    form.submit();
  }, sharePdf);

  await page.waitForURL((u) => u.pathname.startsWith('/editor'), { timeout: 20000 });
  await page.waitForSelector('text=Received 1 file', { timeout: 15000 });
  await page.waitForFunction(() => {
    const chip = document.querySelector('[data-tour="phone-file-chip"]');
    return chip && chip.textContent && chip.textContent.includes('shared_receipt.pdf');
  }, { timeout: 15000 });

  const leftoverShareCount = await page.evaluate(async () => {
    const cache = await caches.open('paperwork-shared-files');
    const keys = await cache.keys();
    return keys.length;
  });
  assert(leftoverShareCount === 0, `Share-in temp copies not cleaned up! ${leftoverShareCount} remaining`);
  console.log('  PASS 1.4e: Share-in POST /share-target stored, redirected, opened "Received 1 file" -> "shared_receipt.pdf", and cleaned temp cache');

  await context.close();
}

async function testWebKitMobileChecks(webkitBrowser) {
  console.log('\n[WebKit Mobile Verification] (390x844 iPhone emulation)');
  await testHydrationAcrossAllRoutes(webkitBrowser, 'webkit', true);

  const context = await webkitBrowser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('paperwork_tour_seen', 'true');
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
      localStorage.setItem('paperwork_tour_dismissed', 'true');
    } catch {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Try a sample")');
  await page.waitForSelector('canvas', { timeout: 20000 });

  // Edit text & Rename & Export check under WebKit
  await page.locator('[data-tour="phone-bottom-nav"] button:has-text("Edit")').first().click();
  await page.locator('[data-testid="edit-text-item"]').first().waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('[data-testid="edit-text-item"]').first().click();
  const txtInput = page.locator('[data-testid="text-edit-modal"] textarea, [data-testid="text-edit-modal"] input[type="text"]').first();
  await txtInput.waitFor({ state: 'visible', timeout: 10000 });
  await txtInput.fill('WebKit Edit OK');
  await page.click('[data-testid="text-edit-modal"] button:has-text("Apply")');

  await page.click('button[aria-label="Rename file"]');
  await page.fill('#mobileRenameInput', 'WebKit_Invoice');
  await page.click('[data-testid="rename-modal"] button:has-text("Save Name")');
  const chipTxt = await page.locator('[data-tour="phone-file-chip"]').innerText();
  assert(chipTxt.includes('WebKit_Invoice.pdf'), `WebKit rename failed: ${chipTxt}`);

  await context.close();
  console.log('  PASS: WebKit iPhone viewport hydration, Edit Text & Rename verified');
}

async function main() {
  assert(fs.existsSync(DIST_DIR), 'dist/ missing — run npm run build first');
  const server = await startPreview(PORT);
  const chromeOpts = { headless: true };
  if (fs.existsSync(CHROME_PATH)) chromeOpts.executablePath = CHROME_PATH;
  const browser = await chromium.launch(chromeOpts);

  let webkitBrowser = null;
  if (fs.existsSync(WEBKIT_PATH)) {
    try {
      webkitBrowser = await webkit.launch({ executablePath: WEBKIT_PATH, headless: true });
    } catch (e) {
      console.warn('WebKit launch skipped:', e.message);
    }
  }

  try {
    await testOfflineWorkflow(browser, {
      name: 'phone-android (360x800)',
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true,
    });
    await testOfflineWorkflow(browser, {
      name: 'desktop (1440x900)',
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
    });
    await testForcedChunkFailureFallback(browser);
    await testHydrationAcrossAllRoutes(browser, 'chromium', true);
    await testHydrationAcrossAllRoutes(browser, 'chromium', false);
    await testTabletWidthSweep(browser);
    await testTouchS0FlowsChromium(browser);

    if (webkitBrowser) {
      await testWebKitMobileChecks(webkitBrowser);
    }

    console.log('\nALL ROUND 14 PHASE 1 S0 E2E CHECKS PASSED.');
  } finally {
    await browser.close();
    if (webkitBrowser) await webkitBrowser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('\nFAIL:', err);
  process.exit(1);
});
