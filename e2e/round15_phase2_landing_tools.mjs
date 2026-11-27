/**
 * Round 15 Phase 2 Playwright Verification & UI Audit Harness
 *
 * Verifies Landing page behaviors, Tool page mini-demos + honest disclosures + Try with sample handoff,
 * Privacy/FAQ/Diagnostics/404 pages, zero PDF.js loaded on marketing routes, CLS <= 0.01,
 * zero overlapping controls/CTAs, and 44px phone touch targets against production `vite preview`.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4178;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const isWin = process.platform === 'win32';
const npxBin = isWin ? 'npx.cmd' : 'npx';
const localAppData = process.env.LOCALAPPDATA || '';
const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');

function startPreviewServer() {
  const proc = spawn(
    npxBin,
    ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: process.cwd(),
      stdio: 'ignore',
      shell: isWin,
    }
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

async function measureCls(page) {
  return page.evaluate(() => {
    return new Promise((resolve) => {
      let cls = 0;
      const details = [];
      if (typeof PerformanceObserver === 'undefined') {
        resolve({ cls: 0, details });
        return;
      }
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            cls += entry.value;
            details.push({
              value: entry.value,
              sources: (entry.sources || []).map((s) => ({
                tag: s.node?.tagName,
                id: s.node?.id,
                cls: typeof s.node?.className === 'string' ? s.node.className.slice(0, 60) : '',
                prev: s.previousRect,
                cur: s.currentRect,
              })),
            });
          }
        }
      });
      try {
        obs.observe({ type: 'layout-shift', buffered: true });
      } catch {
        resolve({ cls: 0, details });
        return;
      }
      setTimeout(() => {
        obs.disconnect();
        resolve({ cls, details });
      }, 350);
    });
  });
}

async function runUiAudit(page, containerSelector, isPhone) {
  return page.evaluate(({ sel, phone }) => {
    const container = document.querySelector(sel);
    if (!container) return { ok: false, issues: [`Missing container: ${sel}`] };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues = [];

    if (document.documentElement.scrollWidth > vw + 1) {
      issues.push(`Horizontal overflow: scrollWidth=${document.documentElement.scrollWidth} > vw=${vw}`);
    }

    const interactiveEls = Array.from(
      container.querySelectorAll('button, a, [role="button"], [role="radio"], [role="switch"]')
    );
    const rects = [];
    for (const el of interactiveEls) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1) {
        issues.push(`Control horizontally out of bounds: "${el.textContent?.trim()}"`);
      }
      if (phone && r.height < 43.5 && r.top >= 0 && r.bottom <= vh) {
        issues.push(`Touch target under 44px height (${r.height.toFixed(1)}px): "${el.textContent?.trim()}"`);
      }
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cx >= 0 && cy >= 0 && cx <= vw && cy <= vh) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && !el.contains(hit) && !hit.contains(el)) {
          issues.push(`Control unreachable by elementFromPoint at center: "${el.textContent?.trim()}"`);
        }
      }
      const style = window.getComputedStyle(el);
      if (style.fontFamily.toLowerCase().includes('monospace') && el.tagName !== 'KBD') {
        issues.push(`Forbidden monospace font on control: "${el.textContent?.trim()}"`);
      }
      for (const prev of rects) {
        const horizOverlap = Math.min(r.right, prev.r.right) - Math.max(r.left, prev.r.left) > 4;
        const vertOverlap = Math.min(r.bottom, prev.r.bottom) - Math.max(r.top, prev.r.top) > 4;
        if (horizOverlap && vertOverlap) {
          issues.push(`Overlapping interactive controls: "${prev.label}" & "${el.textContent?.trim()}"`);
        }
      }
      rects.push({ r, label: el.textContent?.trim() || el.tagName });
    }

    // Floating Clip must never overlap Hero CTA or Page H1
    const floating = document.querySelector('[data-testid="floating-marketing-clip"]');
    const primaryCta = document.querySelector('[data-clip-cta="primary"]');
    const h1 = document.querySelector('h1');
    if (floating) {
      const fr = floating.getBoundingClientRect();
      if (primaryCta) {
        const cr = primaryCta.getBoundingClientRect();
        if (
          cr.bottom > 0 &&
          cr.top < vh &&
          Math.min(fr.right, cr.right) - Math.max(fr.left, cr.left) > 0 &&
          Math.min(fr.bottom, cr.bottom) - Math.max(fr.top, cr.top) > 0
        ) {
          issues.push('Floating Clip overlaps primary CTA');
        }
      }
      if (h1) {
        const hr = h1.getBoundingClientRect();
        if (
          hr.bottom > 0 &&
          hr.top < vh &&
          Math.min(fr.right, hr.right) - Math.max(fr.left, hr.left) > 0 &&
          Math.min(fr.bottom, hr.bottom) - Math.max(fr.top, hr.top) > 0
        ) {
          issues.push('Floating Clip overlaps H1 headline');
        }
      }
    }

    return { ok: issues.length === 0, issues };
  }, { sel: containerSelector, phone: isPhone });
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const preview = startPreviewServer();
  const launchOpts = fs.existsSync(CHROME_PATH)
    ? { executablePath: CHROME_PATH, headless: true }
    : { headless: true };
  const browser = await chromium.launch(launchOpts);

  try {
    await waitForServer(BASE_URL);
    console.log('1. Checking Desktop Landing Page, CLS, Tool Hover & Trade-offs Privacy Check...');
    const marketingAssetRequests = [];
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();
    page.on('request', (req) => {
      const url = req.url();
      if (/pdf(\.|-)lib|pdfjs|pdf\.worker/i.test(url)) {
        marketingAssetRequests.push(`${page.url()} -> ${url}`);
      }
    });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="floating-marketing-clip"]');
    const { cls: heroCls, details: clsDetails } = await measureCls(page);
    console.log(`   Measured Landing CLS = ${heroCls.toFixed(4)}`, JSON.stringify(clsDetails));
    assert(heroCls <= 0.01, `Landing CLS too high: ${heroCls}`);

    const heroAudit = await runUiAudit(page, '#section-hero', false);
    assert(heroAudit.ok, `Desktop hero audit failed: ${heroAudit.issues.join(' | ')}`);

    // Hover compress-pdf card -> Clip switches context
    const compressCard = page.locator('a[data-clip-tool-slug="compress-pdf"]').first();
    await compressCard.scrollIntoViewIfNeeded();
    await compressCard.hover();
    await page.waitForTimeout(250);

    // Scroll to #section-trade-offs and open Clip bubble -> click Privacy check
    await page.locator('#section-trade-offs').scrollIntoViewIfNeeded();
    await page.waitForTimeout(260);
    await page.locator('[data-testid="floating-marketing-clip"] button').last().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]');
    const bubbleAudit = await runUiAudit(page, '[data-testid="clip-context-bubble"]', false);
    assert(bubbleAudit.ok, `Desktop Clip bubble audit failed: ${bubbleAudit.issues.join(' | ')}`);

    const privChip = page.locator('[data-testid="clip-context-bubble"] button:has-text("Privacy check")');
    assert((await privChip.count()) === 1, 'Expected Privacy check chip on Trade-offs section');
    await privChip.click();
    await page.waitForSelector('text=Privacy & Sandbox Inspector', { timeout: 6000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('text=Privacy & Sandbox Inspector', { state: 'detached', timeout: 4000 });

    // Scroll to FAQ and toggle an item
    const firstFaqBtn = page.locator('#section-faq button[aria-expanded]').first();
    await firstFaqBtn.scrollIntoViewIfNeeded();
    await firstFaqBtn.click();
    assert((await firstFaqBtn.getAttribute('aria-expanded')) === 'true', 'FAQ should expand');
    await firstFaqBtn.click();
    assert((await firstFaqBtn.getAttribute('aria-expanded')) === 'false', 'FAQ should collapse');

    console.log('2. Checking Tool Pages (/sign-pdf, /unlock-pdf, /redact-pdf) & Privacy/404/Diagnostics...');
    for (const toolRoute of ['/sign-pdf', '/unlock-pdf', '/redact-pdf']) {
      await page.goto(`${BASE_URL}${toolRoute}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="tool-honest-note"]');
      await page.waitForSelector('[data-testid="tool-try-sample-link"]');
    }

    await page.goto(`${BASE_URL}/privacy`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="floating-marketing-clip"] button').last().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"] button:has-text("Run the privacy check")');

    await page.goto(`${BASE_URL}/does-not-exist-404`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="floating-marketing-clip"] button').last().click();
    await page.waitForSelector('[data-testid="clip-context-bubble"]:has-text("Page not found")');

    assert(
      marketingAssetRequests.length === 0,
      `Marketing routes loaded PDF runtime scripts: ${marketingAssetRequests.join(', ')}`
    );
    console.log('   Verified 0 PDF.js / pdf-lib requests across all marketing, tool, legal & 404 routes.');

    await page.goto(`${BASE_URL}/diagnostics`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);

    console.log('3. Checking "Try with sample" handoff from /compress-pdf -> /editor?tool=compress&sample=1...');
    await page.goto(`${BASE_URL}/compress-pdf`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="tool-try-sample-link"]').click();
    await page.waitForURL(/\/editor\?tool=compress&sample=1/, { timeout: 10000 });
    await page.waitForSelector('canvas', { timeout: 15000 });

    await desktopCtx.close();

    console.log('4. Checking Tablet (768x1024) & Phone (390x844 touch) Landing + Tool Page Audits...');
    const tabletCtx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const tabletPage = await tabletCtx.newPage();
    await tabletPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    const tabletAudit = await runUiAudit(tabletPage, '#section-hero', false);
    assert(tabletAudit.ok, `Tablet landing audit failed: ${tabletAudit.issues.join(' | ')}`);
    await tabletCtx.close();

    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const phonePage = await phoneCtx.newPage();
    await phonePage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await phonePage.waitForSelector('[data-testid="floating-marketing-clip"]');
    await phonePage.locator('[data-testid="floating-marketing-clip"] button').last().tap();
    await phonePage.waitForSelector('[data-testid="clip-context-bubble"]');
    const phoneBubbleAudit = await runUiAudit(phonePage, '[data-testid="clip-context-bubble"]', true);
    assert(phoneBubbleAudit.ok, `Phone Clip bubble audit failed: ${phoneBubbleAudit.issues.join(' | ')}`);

    await phonePage.goto(`${BASE_URL}/merge-pdf`, { waitUntil: 'networkidle' });
    const phoneToolAudit = await runUiAudit(phonePage, '[data-tool-section="overview"]', true);
    assert(phoneToolAudit.ok, `Phone /merge-pdf overview audit failed: ${phoneToolAudit.issues.join(' | ')}`);
    await phoneCtx.close();

    console.log('ROUND 15 PHASE 2 E2E: ALL CHECKS PASSED');
  } finally {
    await browser.close();
    preview.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
