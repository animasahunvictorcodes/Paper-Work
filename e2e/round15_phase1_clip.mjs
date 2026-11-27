/**
 * Round 15 Phase 1 Playwright Verification & UI Audit Harness
 *
 * Tests Clip 2.0 tap (context bubble) vs long-press / right-click / '.' / Shift+Enter (Clip menu),
 * corner viewport clamping & zero-overlap, context-filtered menus across surfaces and shells,
 * and Context Simulator + Privacy disclosure against the PRODUCTION build (`vite preview`).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4177;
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

async function runUiIntegrityAudit(page, containerSelector, isPhone) {
  return page.evaluate(({ sel, phone }) => {
    const container = document.querySelector(sel);
    if (!container) return { ok: false, reason: `Missing ${sel}` };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues = [];

    const containerRect = container.getBoundingClientRect();
    if (
      containerRect.left < -1 ||
      containerRect.top < -1 ||
      containerRect.right > vw + 1 ||
      containerRect.bottom > vh + 1
    ) {
      issues.push(`Container out of viewport bounds: ${JSON.stringify(containerRect)} vs ${vw}x${vh}`);
    }

    const interactiveEls = Array.from(container.querySelectorAll('button, a, [role="button"], [role="radio"], [role="switch"]'));
    const rects = [];
    for (const el of interactiveEls) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        issues.push(`Control out of bounds: "${el.textContent?.trim()}"`);
      }
      if (phone && r.height < 43.5) {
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
      rects.push({ r, label: el.textContent?.trim() || el.getAttribute('aria-label') || '' });
    }

    // Ensure zero AI / Chat / Assistant wording in rendered Clip UI
    const text = container.innerText || '';
    if (/\bAI\b|Assistant/i.test(text)) {
      issues.push(`Forbidden AI/Assistant wording in ${sel}: "${text.slice(0, 120)}"`);
    }

    return { ok: issues.length === 0, issues, checkedControls: rects.length };
  }, { sel: containerSelector, phone: isPhone });
}

async function assertNotOverlappingClip(page, overlaySelector, clipSelector) {
  return page.evaluate(({ ov, cl }) => {
    const o = document.querySelector(ov)?.getBoundingClientRect();
    const c = document.querySelector(cl)?.getBoundingClientRect();
    if (!o || !c) return { ok: false, reason: `Missing rect for ${ov} or ${cl}` };
    const overlapX = Math.max(0, Math.min(o.right, c.right) - Math.max(o.left, c.left));
    const overlapY = Math.max(0, Math.min(o.bottom, c.bottom) - Math.max(o.top, c.top));
    const area = overlapX * overlapY;
    return { ok: area < 4, overlapArea: area, o, c };
  }, { ov: overlaySelector, cl: clipSelector });
}

async function main() {
  const preview = startPreviewServer();
  const failures = [];
  const check = (name, cond, detail = '') => {
    if (!cond) {
      failures.push(`${name}: ${detail}`);
      console.error(`❌ ${name} -> ${detail}`);
    } else {
      console.log(`✓ ${name}${detail ? ` (${detail})` : ''}`);
    }
  };

  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await chromium.launch({
      headless: true,
      executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    });

    // 1. Desktop Checks (Landing -> Merge Tool -> Privacy -> Editor -> Clip Lab)
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await desktopCtx.newPage();
    await dPage.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_dismissed', 'true');
        localStorage.setItem('paperwork_phone_tour_completed', 'true');
      } catch {}
    });

    const pageErrors = [];
    dPage.on('pageerror', (err) => pageErrors.push(err.message));

    await dPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await dPage.locator('[data-testid="floating-marketing-clip"] button[data-clip-interactive="true"]').click();
    await dPage.waitForSelector('[data-testid="clip-context-bubble"]');
    const landingBubbleText = await dPage.locator('[data-testid="clip-context-bubble"]').innerText();
    check('Desktop Landing tap opens context bubble', landingBubbleText.includes('Home,'), landingBubbleText.replace(/\n/g, ' | '));

    const landingAudit = await runUiIntegrityAudit(dPage, '[data-testid="clip-context-bubble"]', false);
    check('Desktop Landing bubble UI audit', landingAudit.ok, JSON.stringify(landingAudit.issues));

    // Right-click opens Clip Menu
    await dPage.locator('[data-testid="floating-marketing-clip"] button[data-clip-interactive="true"]').click({ button: 'right' });
    await dPage.waitForSelector('[data-testid="clip-menu"]');
    const landingMenuText = await dPage.locator('[data-testid="clip-menu"]').innerText();
    check('Desktop Landing menu title is Clip menu (no Assistant)', landingMenuText.includes('Clip menu') && !/Assistant/i.test(landingMenuText));
    check('Desktop Landing menu omits Replay tour (landing has no tour)', !landingMenuText.includes('Replay tour'));
    check('Desktop Landing menu includes Keyboard shortcuts & Runs on your device footer', landingMenuText.includes('Keyboard shortcuts') && landingMenuText.includes('Runs on your device'));

    const menuAudit = await runUiIntegrityAudit(dPage, '[data-testid="clip-menu"]', false);
    check('Desktop Clip menu UI audit', menuAudit.ok, JSON.stringify(menuAudit.issues));

    await dPage.keyboard.press('Escape');
    await dPage.waitForSelector('[data-testid="clip-menu"]', { state: 'detached' });

    // Tool page check
    await dPage.goto(`${BASE_URL}/merge-pdf`, { waitUntil: 'networkidle' });
    await dPage.locator('[data-testid="floating-marketing-clip"] button[data-clip-interactive="true"]').click();
    await dPage.waitForSelector('[data-testid="clip-context-bubble"]');
    const toolBubbleText = await dPage.locator('[data-testid="clip-context-bubble"]').innerText();
    check('Tool page (/merge-pdf) tap shows Merge PDF page context', toolBubbleText.includes('Merge PDF page'), toolBubbleText.replace(/\n/g, ' | '));

    // Privacy page documents Clip memory
    await dPage.goto(`${BASE_URL}/privacy`, { waitUntil: 'networkidle' });
    const privacyBody = await dPage.locator('main').innerText();
    check('Privacy page documents Clip local memory & Reset control', privacyBody.includes('Clip Companion Local Memory') && privacyBody.includes("Reset Clip's memory"));

    // '.' keyboard shortcut opens Clip Menu on editor with Replay tour present
    await dPage.goto(`${BASE_URL}/editor`, { waitUntil: 'networkidle' });
    await dPage.keyboard.press('.');
    await dPage.waitForSelector('[data-testid="clip-menu"]');
    const editorMenuText = await dPage.locator('[data-testid="clip-menu"]').innerText();
    check('Editor "." key opens Clip menu including Replay tour', editorMenuText.includes('Clip menu') && editorMenuText.includes('Replay tour'));

    // Clip Lab Context Simulator check
    await dPage.goto(`${BASE_URL}/clip-lab?debug=1`, { waitUntil: 'networkidle' });
    await dPage.waitForSelector('[data-testid="clip-context-simulator"]');
    const simWhyText = await dPage.locator('[data-testid="why-did-clip-panel"]').innerText();
    check('Clip Lab Context Simulator & "Why did Clip do this?" panel renders', simWhyText.includes('Winning Rule:') && simWhyText.includes('Rate Limiter / Suppression:'));

    await desktopCtx.close();

    // 2. Mobile Phone Touch Checks (tap -> bubble, 450ms hold -> menu, 4 corners, standalone hides install)
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const pPage = await phoneCtx.newPage();
    await pPage.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_dismissed', 'true');
        localStorage.setItem('paperwork_phone_tour_completed', 'true');
      } catch {}
    });

    await pPage.goto(`${BASE_URL}/editor?sample=1`, { waitUntil: 'networkidle' });
    await pPage.waitForSelector('[data-tour="phone-clip-avatar"]', { timeout: 15000 });

    const clipLocator = pPage.locator('[data-tour="phone-clip-avatar"] button[data-clip-interactive="true"]');
    const clipBox = await clipLocator.boundingBox();
    check('Phone Clip avatar mounted with >= 56px hit target', Boolean(clipBox && clipBox.width >= 55 && clipBox.height >= 55), JSON.stringify(clipBox));

    // Real touch tap (< 450ms) -> Context Bubble
    await clipLocator.tap();
    await pPage.waitForSelector('[data-testid="clip-context-bubble"]');
    const phoneBubbleAudit = await runUiIntegrityAudit(pPage, '[data-testid="clip-context-bubble"]', true);
    check('Phone tap opens 44px-compliant context bubble UI audit', phoneBubbleAudit.ok, JSON.stringify(phoneBubbleAudit.issues));

    const noOverlapDefault = await assertNotOverlappingClip(pPage, '[data-testid="clip-context-bubble"]', '[data-tour="phone-clip-avatar"]');
    check('Phone bubble does not cover Clip', noOverlapDefault.ok, JSON.stringify(noOverlapDefault));

    // Tap "More..." or perform real 520ms touch hold -> Unified Clip Menu Bottom Sheet
    await pPage.locator('[data-testid="clip-context-bubble"] button', { hasText: 'More...' }).click();
    await pPage.waitForSelector('[data-testid="clip-menu"]');
    const phoneMenuText = await pPage.locator('[data-testid="clip-menu"]').innerText();
    check('Phone Clip menu hides Keyboard shortcuts on phones', !phoneMenuText.includes('Keyboard shortcuts'));

    const phoneMenuAudit = await runUiIntegrityAudit(pPage, '[data-testid="clip-menu"]', true);
    check('Phone Clip menu 44px UI integrity audit', phoneMenuAudit.ok, JSON.stringify(phoneMenuAudit.issues));

    // Real long-press (>= 450ms via CDP touch) opens Clip menu directly
    await pPage.locator('[data-testid="clip-menu"] button[aria-label="Close Clip menu"]').click();
    await pPage.waitForSelector('[data-testid="clip-menu"]', { state: 'detached' });

    const client = await phoneCtx.newCDPSession(pPage);
    const freshBox = await clipLocator.boundingBox();
    const cx = Math.round(freshBox.x + freshBox.width / 2);
    const cy = Math.round(freshBox.y + freshBox.height / 2);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: cx, y: cy, id: 1 }],
    });
    await pPage.waitForTimeout(540);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await pPage.waitForSelector('[data-testid="clip-menu"]', { timeout: 4000 });
    check('Real touch long-press (540ms) opens Clip menu on phone', true);
    await pPage.locator('[data-testid="clip-menu"] button[aria-label="Close Clip menu"]').click();

    // Test bubble & menu stay inside viewport at all 4 corners
    const corners = [
      { name: 'top-left', x: 12, y: 64 },
      { name: 'top-right', x: 320, y: 64 },
      { name: 'bottom-left', x: 12, y: 710 },
      { name: 'bottom-right', x: 320, y: 710 },
    ];
    for (const c of corners) {
      await pPage.evaluate((pos) => {
        window.dispatchEvent(new CustomEvent('review-clip-avatar', { detail: { pos } }));
      }, { x: c.x, y: c.y });
      await pPage.waitForTimeout(340);
      await clipLocator.tap();
      await pPage.waitForSelector('[data-testid="clip-context-bubble"]');
      const bAudit = await runUiIntegrityAudit(pPage, '[data-testid="clip-context-bubble"]', true);
      const bNoOverlap = await assertNotOverlappingClip(pPage, '[data-testid="clip-context-bubble"]', '[data-tour="phone-clip-avatar"]');
      check(`Phone bubble stays in viewport & clear of Clip at ${c.name}`, bAudit.ok && bNoOverlap.ok, `${JSON.stringify(bAudit.issues)} ${JSON.stringify(bNoOverlap)}`);
      await pPage.keyboard.press('Escape');
    }

    await phoneCtx.close();

    // 3. Standalone Installed Check: Install & Add to Home Screen hidden when display-mode: standalone
    const standaloneCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const sPage = await standaloneCtx.newPage();
    await sPage.addInitScript(() => {
      try {
        localStorage.setItem('paperwork_tour_dismissed', 'true');
        Object.defineProperty(window.navigator, 'standalone', { value: true, configurable: true });
      } catch {}
    });
    await sPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await sPage.keyboard.press('.');
    await sPage.waitForSelector('[data-testid="clip-menu"]');
    const standaloneMenuText = await sPage.locator('[data-testid="clip-menu"]').innerText();
    check('Standalone mode hides Install / Add to Home Screen', !standaloneMenuText.includes('Install Paper Work') && !standaloneMenuText.includes('Add to Home Screen'));
    await standaloneCtx.close();

    check('Zero uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors));
    await browser.close();

    if (failures.length > 0) {
      console.error(`\n❌ ROUND 15 PHASE 1 PLAYWRIGHT CHECKS FAILED (${failures.length}):`);
      failures.forEach((f) => console.error(`  - ${f}`));
      process.exit(1);
    }
    console.log('\n✓ ALL ROUND 15 PHASE 1 PLAYWRIGHT CHECKS PASSED.');
  } finally {
    preview.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
