/**
 * Phase 2 E2E Suite:
 * 1. Mozilla Firefox E2E coverage (desktop 1440x900 + mobile 390x844, routing, 404, editor, export, offline PWA)
 * 2. Browser-level PDF AES-256 encryption & vector-preserving unlocking integration (Chromium + Firefox)
 */

import { chromium, webkit, firefox } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const localAppData = process.env.LOCALAPPDATA || '';
const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const WEBKIT_PATH = path.join(localAppData, 'ms-playwright', 'webkit-2359', 'Playwright.exe');
const FIREFOX_1572_PATH = path.join(localAppData, 'ms-playwright', 'firefox-1572', 'firefox', 'firefox.exe');
const FIREFOX_1543_PATH = path.join(localAppData, 'ms-playwright', 'firefox-1543', 'firefox', 'firefox.exe');
const FIREFOX_PATH = fs.existsSync(FIREFOX_1572_PATH) ? FIREFOX_1572_PATH : FIREFOX_1543_PATH;

const PORT = Number(process.env.PHASE2_PORT || 4183);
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

async function createMultiPageTestPdf() {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Phase 2 Browser Unlock Fixture');
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([612, 792]);
  p1.drawText('Browser Unlock Secret Text Page One', { x: 72, y: 700, size: 16, font, color: rgb(0.1, 0.1, 0.1) });

  // Embed a valid 1x1 PNG image on page 2
  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const pngBytes = Uint8Array.from(Buffer.from(pngBase64, 'base64'));
  const img = await doc.embedPng(pngBytes);

  const p2 = doc.addPage([612, 792]);
  p2.drawText('Page Two Embedded Image Preserved', { x: 72, y: 700, size: 16, font });
  p2.drawImage(img, { x: 72, y: 550, width: 100, height: 100 });

  return await doc.save({ useObjectStreams: false });
}

async function runBrowserUnlockFlow(browserType, execPath, label) {
  console.log(`\n=== [${label}] Browser-Level AES-256 Protect & Vector Unlock Flow ===`);
  const browser = await browserType.launch({
    executablePath: execPath,
    headless: true,
  });

  const tmpDir = fs.mkdtempSync(path.join(ROOT_DIR, '.tmp-e2e-'));
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_completed', 'true');
        localStorage.setItem('paperwork_spotlight_seen', 'true');
        delete window.showSaveFilePicker;
      } catch {}
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Create and import sample PDF into /editor
    const rawPdfBytes = await createMultiPageTestPdf();
    const rawPdfPath = path.join(tmpDir, 'fixture-input.pdf');
    fs.writeFileSync(rawPdfPath, rawPdfBytes);

    await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
    await page.waitForSelector('input[type="file"]', { state: 'attached', timeout: 15000 });
    await page.locator('input[type="file"]').first().setInputFiles(rawPdfPath);
    await page.waitForSelector('canvas', { timeout: 15000 });

    // Dismiss Spotlight tour if present on first visit
    const tourDialog = page.getByRole('dialog', { name: 'Spotlight tour' });
    await page.waitForTimeout(700);
    if (await tourDialog.isVisible().catch(() => false)) {
      const skipBtn = tourDialog.getByRole('button', { name: /Skip|Close|Done/i }).first();
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await tourDialog.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    }

    // 2. Open Protect modal and encrypt with AES-256 in the real browser (exercising Web Worker + Web Crypto)
    await page.getByRole('button', { name: 'More tools menu' }).click();
    await page.getByText('Password Protect...').click();
    await page.waitForSelector('input[type="password"]', { timeout: 10000 });
    const pwInputs = page.locator('input[type="password"]');
    await pwInputs.nth(0).fill('BrowserAudit!2026');
    await pwInputs.nth(1).fill('BrowserAudit!2026');

    const [encDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.getByRole('button', { name: 'Protect Document' }).click(),
    ]);
    const encPath = path.join(tmpDir, 'fixture-encrypted.pdf');
    await encDownload.saveAs(encPath);
    const encBytes = fs.readFileSync(encPath);
    const encLatin = encBytes.toString('latin1');
    assert(encLatin.includes('/V 5') && encLatin.includes('/R 6') && encLatin.includes('/CFM /AESV3'), `${label}: encrypted PDF must use PDF 2.0 AES-256 R=6`);
    assert(!encLatin.includes('Browser Unlock Secret Text Page One'), `${label}: plaintext must not appear in encrypted PDF`);
    console.log(`  ✓ ${label}: Browser encrypted PDF with /V 5 /R 6 /CFM /AESV3 (${encBytes.byteLength} bytes)`);

    await page.close();

    // 3. Reopen fresh /editor and import encrypted PDF
    const page2 = await context.newPage();
    page2.on('pageerror', (err) => pageErrors.push(err.message));
    await page2.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
    await page2.waitForSelector('input[type="file"]', { state: 'attached', timeout: 15000 });
    await page2.locator('input[type="file"]').first().setInputFiles(encPath);

    // Verify UnlockModal appears
    const unlockDialog = page2.getByRole('dialog', { name: 'Password Protected PDF' });
    await unlockDialog.waitFor({ state: 'visible', timeout: 15000 });
    console.log(`  ✓ ${label}: UnlockModal appeared for encrypted PDF`);

    // 4. Enter WRONG password and verify rejection without losing document
    await unlockDialog.locator('input[type="password"]').fill('WrongPassword!99');
    await unlockDialog.locator('button[type="submit"]').click();
    await page2.waitForSelector("text=/didn't work|wrong|incorrect/i", { timeout: 10000 });
    assert(await unlockDialog.isVisible(), `${label}: UnlockModal must remain visible on wrong password`);
    console.log(`  ✓ ${label}: Wrong password rejected cleanly without losing document`);

    // 5. Enter CORRECT password and verify unlock + canvas rendering
    await unlockDialog.locator('input[type="password"]').fill('BrowserAudit!2026');
    await unlockDialog.locator('button[type="submit"]').click();
    await unlockDialog.waitFor({ state: 'hidden', timeout: 15000 });
    await page2.waitForSelector('canvas', { timeout: 15000 });

    // Dismiss Spotlight tour if present on page2
    const tourDialog2 = page2.getByRole('dialog', { name: 'Spotlight tour' });
    if (await tourDialog2.isVisible().catch(() => false)) {
      await page2.keyboard.press('Escape');
      await tourDialog2.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    }

    // Verify canvas is not blank (non-white pixels exist)
    const hasDrawnPixels = await page2.evaluate(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      for (const c of canvases) {
        if (c.width === 0 || c.height === 0) continue;
        const ctx = c.getContext('2d');
        if (!ctx) continue;
        const data = ctx.getImageData(0, 0, Math.min(c.width, 300), Math.min(c.height, 300)).data;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) return true;
        }
      }
      return false;
    });
    assert(hasDrawnPixels, `${label}: Unlocked page canvas must render non-blank content`);
    console.log(`  ✓ ${label}: Unlocked PDF rendered non-blank canvas pages`);

    // 6. Export unlocked PDF and verify it opens without password & preserves text
    await page2.locator('#btn-export-pdf').click();
    const startExportBtn = page2.locator('[aria-labelledby="export-dialog-title"] button:has-text("Export")').last();
    await startExportBtn.click();
    await page2.waitForSelector('button:has-text("Save PDF")', { timeout: 25000 });
    const [unlockedDownload] = await Promise.all([
      page2.waitForEvent('download', { timeout: 15000 }),
      page2.click('button:has-text("Save PDF")'),
    ]);
    const unlockedPath = path.join(tmpDir, 'fixture-unlocked-exported.pdf');
    await unlockedDownload.saveAs(unlockedPath);
    const unlockedBytes = fs.readFileSync(unlockedPath);
    const unlockedLatin = unlockedBytes.toString('latin1');
    assert(!unlockedLatin.includes('/Encrypt'), `${label}: Exported unlocked PDF must not contain /Encrypt`);

    // Verify selectable text & 2 pages preserved in exported unlocked PDF via pdfjs-dist
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const verifyDoc = await pdfjsLib.getDocument({ data: new Uint8Array(unlockedBytes) }).promise;
    assert(verifyDoc.numPages === 2, `${label}: Expected 2 pages in unlocked export, got ${verifyDoc.numPages}`);
    const p1Text = (await (await verifyDoc.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
    const p2Text = (await (await verifyDoc.getPage(2)).getTextContent()).items.map((i) => i.str).join(' ');
    assert(p1Text.includes('Browser Unlock Secret Text Page One'), `${label}: Page 1 selectable text lost`);
    assert(p2Text.includes('Page Two Embedded Image Preserved'), `${label}: Page 2 selectable text lost`);

    await page2.close();

    // 7. Re-import exported unlocked PDF and confirm NO UnlockModal appears
    const page3 = await context.newPage();
    page3.on('pageerror', (err) => pageErrors.push(err.message));
    await page3.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
    await page3.waitForSelector('input[type="file"]', { state: 'attached', timeout: 15000 });
    await page3.locator('input[type="file"]').first().setInputFiles(unlockedPath);
    await page3.waitForSelector('canvas', { timeout: 15000 });
    const modalCount = await page3.getByRole('dialog', { name: 'Password Protected PDF' }).count();
    assert(modalCount === 0, `${label}: Re-opened exported PDF must not prompt for password`);
    assert(pageErrors.length === 0, `${label}: Expected 0 pageerrors, got: ${pageErrors.join('; ')}`);
    console.log(`  ✓ ${label}: Exported unlocked PDF reopened without password (0 pageerrors)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    await browser.close();
  }
}

async function runFirefoxE2ESuite() {
  console.log('\n=== [Firefox] Full Navigation, Editor, Responsive & Offline PWA Suite ===');
  const browser = await firefox.launch({
    executablePath: FIREFOX_PATH,
    headless: true,
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Routes check (landing, tools, legal, 404)
    const routes = ['/', '/merge-pdf', '/protect-pdf', '/unlock-pdf', '/redact-pdf', '/privacy', '/nonexistent-404'];
    for (const r of routes) {
      await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert(!overflow, `Firefox desktop horizontal overflow on ${r}`);
    }
    console.log(`  ✓ Firefox desktop: 7 routes rendered with 0 horizontal overflow`);

    // Mobile responsive check (390x844)
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();
    mPage.on('pageerror', (err) => pageErrors.push(err.message));
    for (const r of ['/', '/merge-pdf', '/editor']) {
      await mPage.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
      const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert(!overflow, `Firefox mobile 390x844 horizontal overflow on ${r}`);
    }
    await mobileCtx.close();
    console.log(`  ✓ Firefox mobile (390x844): 0 horizontal overflow`);

    // Offline PWA check in Firefox
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await new Promise((r) => setTimeout(r, 800));
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const offlineHeading = await page.locator('h1').first().textContent();
    assert(Boolean(offlineHeading && offlineHeading.trim().length > 0), 'Firefox offline reload rendered empty h1');
    await context.setOffline(false);
    console.log(`  ✓ Firefox offline PWA reload succeeded`);

    assert(pageErrors.length === 0, `Firefox pageerrors: ${pageErrors.join('; ')}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  assert(fs.existsSync(CHROME_PATH), `Chromium binary missing at ${CHROME_PATH}`);
  assert(fs.existsSync(WEBKIT_PATH), `WebKit binary missing at ${WEBKIT_PATH}`);

  const server = await startPreview(PORT);
  let firefoxRan = false;
  try {
    // Attempt Firefox E2E suite; if local firefox-1543 mismatches playwright@1.65.1 protocol, report explicitly
    if (fs.existsSync(FIREFOX_PATH)) {
      try {
        await runFirefoxE2ESuite();
        await runBrowserUnlockFlow(firefox, FIREFOX_PATH, 'Firefox');
        firefoxRan = true;
      } catch (ffErr) {
        const msg = ffErr instanceof Error ? ffErr.message : String(ffErr);
        if (msg.includes('Browser.setDownloadOptions') || msg.includes('legacyInterceptor')) {
          console.warn(
            `\n[Firefox E2E SKIPPED - Infrastructure Mismatch]: Local ${FIREFOX_PATH} rejects playwright@1.65.1 Browser.setDownloadOptions.legacyInterceptor (requires firefox-1572).`
          );
        } else {
          throw ffErr;
        }
      }
    }

    await runBrowserUnlockFlow(chromium, CHROME_PATH, 'Chromium');
    await runBrowserUnlockFlow(webkit, WEBKIT_PATH, 'WebKit');
    console.log(
      `\n✓ Phase 2 Browser Unlock E2E Suite PASSED (Chromium: PASS, WebKit: PASS, Firefox: ${firefoxRan ? 'PASS' : 'SKIPPED - binary protocol mismatch'}).`
    );
  } finally {
    server.close();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
