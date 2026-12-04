/**
 * Comprehensive 15-Viewport Responsive Design Audit Suite
 * Tests: 320x568, 360x640, 375x812, 390x844, 414x896, 430x932,
 *        768x1024, 820x1180, 1024x768, 1280x800, 1366x768, 1440x900,
 *        1536x864, 1920x1080, 2560x1440
 */

import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const localAppData = process.env.LOCALAPPDATA || '';
const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const PORT = Number(process.env.RESPONSIVE_PORT || 4185);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SHOTS_DIR = path.join(os.tmpdir(), 'paperwork-responsive-audit');

const VIEWPORTS = [
  { name: 'small-mobile-320', width: 320, height: 568, shot: 'mobile_320.png' },
  { name: 'mobile-360', width: 360, height: 640 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'mobile-390', width: 390, height: 844, shot: 'mobile_390.png' },
  { name: 'mobile-414', width: 414, height: 896 },
  { name: 'large-mobile-430', width: 430, height: 932 },
  { name: 'tablet-768', width: 768, height: 1024, shot: 'tablet_768.png' },
  { name: 'tablet-820', width: 820, height: 1180 },
  { name: 'laptop-1024', width: 1024, height: 768, shot: 'laptop_1024.png' },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900, shot: 'desktop_1440.png' },
  { name: 'desktop-1536', width: 1536, height: 864 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-2560', width: 2560, height: 1440 },
];

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function startPreview(port) {
  const isWin = process.platform === 'win32';
  const child = spawn(
    isWin ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT_DIR, shell: isWin, stdio: 'ignore' }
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

async function createSamplePdf() {
  const { PDFDocument, StandardFonts, degrees } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([612, 792]);
  p1.drawText('Responsive Audit Page 1', { x: 72, y: 700, size: 18, font });
  const p2 = doc.addPage([612, 792]);
  p2.setRotation(degrees(90));
  p2.drawText('Responsive Audit Rotated Page 2', { x: 72, y: 700, size: 18, font });
  return await doc.save();
}

async function main() {
  assert(fs.existsSync(CHROME_PATH), `Chromium binary missing at ${CHROME_PATH}`);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });

  const server = await startPreview(PORT);
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  const tmpDir = fs.mkdtempSync(path.join(ROOT_DIR, '.tmp-resp-'));

  try {
    const pdfBytes = await createSamplePdf();
    const pdfPath = path.join(tmpDir, 'responsive-fixture.pdf');
    fs.writeFileSync(pdfPath, pdfBytes);

    for (const vp of VIEWPORTS) {
      const isMobile = vp.width < 768;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: isMobile,
      });
      await context.addInitScript(() => {
        try {
          localStorage.setItem('paperwork_tour_completed', 'true');
          localStorage.setItem('paperwork_spotlight_seen', 'true');
        } catch {}
      });

      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      // 1. Check Marketing, Tool, FAQ, Privacy routes for horizontal overflow
      for (const route of ['/', '/merge-pdf', '/faq', '/privacy']) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        );
        assert(!overflow, `${vp.name}: Horizontal overflow on ${route}`);
      }

      // 2. Check Editor with loaded 2-page (portrait + 90° rotated) PDF
      await page.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
      await page.waitForSelector('input[type="file"]', { state: 'attached', timeout: 15000 });
      await page.locator('input[type="file"]').first().setInputFiles(pdfPath);
      await page.waitForSelector('canvas', { timeout: 15000 });

      const editorOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      assert(!editorOverflow, `${vp.name}: Horizontal overflow on /editor`);

      // Verify Export button stays inside viewport
      const exportLocator = page.locator('#btn-export-pdf, header button:has-text("Export")').first();
      if (await exportLocator.isVisible().catch(() => false)) {
        const exportRect = await exportLocator.boundingBox();
        if (exportRect && exportRect.width > 0) {
          assert(
            exportRect.x >= -1 && exportRect.x + exportRect.width <= vp.width + 1,
            `${vp.name}: Export button outside viewport (${JSON.stringify(exportRect)})`
          );
        }
      }

      // 3. Desktop/Tablet specific checks (>= 768px)
      if (vp.width >= 768) {
        // Check thumbnail sidebar buttons (S/M/L, Collapse) stay strictly inside sidebar bounds
        const sidebarBoundsOverflow = await page.evaluate(() => {
          const aside = document.querySelector('[data-tour="thumbnails"] aside');
          if (!aside) return null;
          const ar = aside.getBoundingClientRect();
          const controls = Array.from(aside.querySelectorAll('button'));
          for (const btn of controls) {
            const br = btn.getBoundingClientRect();
            if (br.width > 0 && br.right > ar.right + 1) {
              return { text: btn.textContent?.trim() || btn.getAttribute('aria-label'), right: br.right, asideRight: ar.right };
            }
          }
          return null;
        });
        assert(!sidebarBoundsOverflow, `${vp.name}: Thumbnail sidebar control overflowed: ${JSON.stringify(sidebarBoundsOverflow)}`);

        // Check thumbnail badge single-line (no vertical wrapping of 'P · 0°')
        const badgeHeights = await page.evaluate(() => {
          const spans = Array.from(document.querySelectorAll('[data-tour="thumbnails"] span[title*="rotation"]'));
          return spans.map((s) => s.getBoundingClientRect().height);
        });
        for (const h of badgeHeights) {
          assert(h <= 26, `${vp.name}: Thumbnail rotation badge wrapped onto multiple lines (height=${h})`);
        }

        // Tablet (768-1023px): verify Expand tools panel opens slide-over drawer inside viewport
        if (vp.width < 1024) {
          const expandBtn = page.getByRole('button', { name: 'Expand tools panel' });
          if (await expandBtn.isVisible().catch(() => false)) {
            await expandBtn.click();
            const drawer = page.locator('[data-tour="properties-panel"]');
            await drawer.waitFor({ state: 'visible', timeout: 5000 });
            const box = await drawer.boundingBox();
            assert(box && box.x >= 0 && box.x + box.width <= vp.width + 1, `${vp.name}: Tablet tools drawer overflowed`);
            if (vp.shot) {
              await page.screenshot({ path: path.join(SHOTS_DIR, 'tablet_768_drawer.png') });
            }
            await page.getByRole('button', { name: 'Collapse tools panel' }).click();
          }
        }
      }

      // 4. Mobile (< 768px) bottom nav & modal viewport bounds
      if (isMobile) {
        const navRect = await page.evaluate(() => {
          const nav = document.querySelector('nav[aria-label="Mobile editor navigation"]');
          if (!nav) return null;
          const r = nav.getBoundingClientRect();
          return { left: r.left, right: r.right, bottom: r.bottom, height: r.height };
        });
        if (navRect) {
          assert(
            navRect.left >= -1 && navRect.right <= vp.width + 1 && navRect.bottom <= vp.height + 1,
            `${vp.name}: Mobile nav outside viewport`
          );
        }
      }

      if (vp.shot) {
        await page.screenshot({ path: path.join(SHOTS_DIR, vp.shot) });
      }

      assert(pageErrors.length === 0, `${vp.name}: pageerrors: ${pageErrors.join('; ')}`);
      await context.close();
      console.log(`  ✓ ${vp.name} (${vp.width}x${vp.height}): 0 overflow, 0 errors, controls verified`);
    }

    console.log(`\n✓ ALL ${VIEWPORTS.length} VIEWPORTS PASSED RESPONSIVE AUDIT.`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    await browser.close();
    server.close();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
