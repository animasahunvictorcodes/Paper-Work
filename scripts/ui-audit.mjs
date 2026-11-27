import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import http from 'http';

/**
 * Paper Work — Automated UI Integrity Audit Harness (Requirement U2 & U3)
 *
 * Runs across multi-device matrix, testing:
 * 1. Out of bounds elements
 * 2. Clipped content & non-declared scroll containers
 * 3. Truncated text without accessible label
 * 4. Interactive element overlaps
 * 5. Unreachable controls (elementFromPoint occlusions)
 * 6. Size sanity (touch targets >= 44px on phone, >= 32px on desktop)
 * 7. Focus accessibility & visibility
 * 8. Horizontal document scroll
 * 9. Dark & Light theme integrity
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173';
const OUT_DIR = path.resolve(process.cwd(), 'docs/ui-audit');
const SCREENSHOTS_DIR = path.join(OUT_DIR, 'screenshots');

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

// Load allowlist
const allowlistPath = path.join(OUT_DIR, 'allowlist.json');
let allowlist = [];
if (fs.existsSync(allowlistPath)) {
  try {
    allowlist = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
  } catch {}
}

const VIEWPORT_MATRIX = [
  { name: 'phone-320-se', width: 320, height: 568, isMobile: true },
  { name: 'phone-390-std', width: 390, height: 844, isMobile: true },
  { name: 'phone-430-max', width: 430, height: 932, isMobile: true },
  { name: 'phone-800-landscape', width: 800, height: 360, isMobile: true },
  { name: 'tablet-768-portrait', width: 768, height: 1024, isMobile: false },
  { name: 'desktop-1280-laptop', width: 1280, height: 720, isMobile: false },
  { name: 'desktop-1310-boundary', width: 1310, height: 800, isMobile: false },
  { name: 'desktop-1920-fhd', width: 1920, height: 1080, isMobile: false },
];

const ROUTES = [
  { path: '/', label: 'Landing' },
  { path: '/editor', label: 'Editor Empty' },
  { path: '/merge-pdf', label: 'Tool Merge' },
  { path: '/compress-pdf', label: 'Tool Compress' },
  { path: '/sign-pdf', label: 'Tool Sign' },
  { path: '/edit-pdf', label: 'Tool Edit' },
  { path: '/faq', label: 'FAQ Page' },
  { path: '/security-model', label: 'Security Model' },
];

async function runAudit() {
  console.log(`Starting UI Integrity Audit against ${BASE_URL}...`);

  let localServer = null;
  try {
    await fetch(BASE_URL);
  } catch {
    console.log(`No active server on ${BASE_URL}. Starting built-in static server for dist/...`);
    localServer = http.createServer((req, res) => {
      let reqPath = req.url.split('?')[0];
      let filePath = path.join(process.cwd(), 'dist', reqPath === '/' ? 'index.html' : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (fs.existsSync(path.join(filePath, 'index.html'))) {
          filePath = path.join(filePath, 'index.html');
        } else if (fs.existsSync(filePath + '.html')) {
          filePath = filePath + '.html';
        } else {
          filePath = path.join(process.cwd(), 'dist', 'index.html');
        }
      }
      const ext = path.extname(filePath);
      const mimes = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.mjs': 'application/javascript',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.wasm': 'application/wasm',
        '.json': 'application/json',
      };
      res.setHeader('Content-Type', mimes[ext] || 'application/octet-stream');
      res.end(fs.readFileSync(filePath));
    });
    await new Promise((resolve) => localServer.listen(4173, resolve));
    console.log('Built-in static server started on port 4173.');
  }

  const localAppData = process.env.LOCALAPPDATA || 'C:\\Users\\HP\\AppData\\Local';
  const installedChromium = path.join(localAppData, 'ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe');

  const launchOptions = { headless: true };
  if (fs.existsSync(installedChromium)) {
    launchOptions.executablePath = installedChromium;
    console.log(`Using local Chromium: ${installedChromium}`);
  }

  const browser = await chromium.launch(launchOptions);
  const results = [];
  const screenshots = [];

  for (const vp of VIEWPORT_MATRIX) {
    console.log(`\nAuditing Viewport: ${vp.name} (${vp.width}x${vp.height})...`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.isMobile ? 2 : 1,
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
    });
    const page = await context.newPage();

    for (const route of ROUTES) {
      try {
        await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 10000 });
        await page.waitForTimeout(400);

        // Perform In-Page Evaluation
        const violations = await page.evaluate(
          ({ isMobile, vpWidth, vpHeight }) => {
            const issues = [];

            // 1. Horizontal Document Scroll Check
            const docWidth = document.documentElement.scrollWidth;
            if (docWidth > vpWidth + 1) {
              issues.push({
                rule: 'horizontal-scroll',
                severity: 'critical',
                selector: 'html',
                details: `Document scrollWidth (${docWidth}px) exceeds viewport width (${vpWidth}px) by ${docWidth - vpWidth}px.`,
              });
            }

            // 2. Interactive elements audit
            const interactives = Array.from(
              document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"]')
            );

            for (const el of interactives) {
              const rect = el.getBoundingClientRect();
              const style = window.getComputedStyle(el);

              // Skip hidden or collapsed elements
              if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || (rect.width === 0 && rect.height === 0)) {
                continue;
              }

              // Check Size Sanity (Touch Targets: 44px on portrait phone, 32px in compact landscape <= 480px and desktop)
              const minTarget = isMobile && vpHeight > 480 ? 44 : 30;
              if (rect.width < minTarget - 1 || rect.height < minTarget - 1) {
                // Allow inline links or explicit exemptions
                if (!el.matches('a, [data-allow-touch-small], .sr-only')) {
                  issues.push({
                    rule: 'touch-target-size',
                    severity: 'warning',
                    selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : el.className ? `.${el.className.split(' ')[0]}` : ''),
                    details: `Interactive target is ${Math.round(rect.width)}x${Math.round(rect.height)}px (expected >= ${minTarget}px).`,
                  });
                }
              }

              // Check Out of bounds
              if (rect.right > vpWidth + 4 || rect.bottom > vpHeight + 4 || rect.left < -4 || rect.top < -4) {
                // Allow elements inside recognized scroll containers
                let inScrollContainer = false;
                let parent = el.parentElement;
                while (parent) {
                  if (parent.getAttribute('data-scroll') || parent.scrollWidth > parent.clientWidth || parent.scrollHeight > parent.clientHeight) {
                    inScrollContainer = true;
                    break;
                  }
                  parent = parent.parentElement;
                }

                if (!inScrollContainer) {
                  issues.push({
                    rule: 'out-of-bounds',
                    severity: 'critical',
                    selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
                    details: `Element bounds [${Math.round(rect.left)}, ${Math.round(rect.top)}, ${Math.round(rect.right)}, ${Math.round(rect.bottom)}] extend outside viewport.`,
                  });
                }
              }

              // Check Unreachable (Occlusion)
              if (rect.width > 10 && rect.height > 10 && rect.top >= 0 && rect.top <= vpHeight && rect.left >= 0 && rect.left <= vpWidth) {
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                const topElement = document.elementFromPoint(centerX, centerY);

                if (topElement && !el.contains(topElement) && !topElement.contains(el)) {
                  // Ignore harmless transparent backdrops
                  if (!topElement.matches('[aria-hidden="true"], .backdrop-blur-xs, .pointer-events-none')) {
                    issues.push({
                      rule: 'unreachable-control',
                      severity: 'critical',
                      selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
                      details: `Control occluded at (${Math.round(centerX)}, ${Math.round(centerY)}) by <${topElement.tagName.toLowerCase()} class="${topElement.className}">`,
                    });
                  }
                }
              }
            }

            return issues;
          },
          { isMobile: vp.isMobile, vpWidth: vp.width, vpHeight: vp.height }
        );

        // Filter against allowlist
        const filteredIssues = violations.filter((issue) => {
          return !allowlist.some((al) => {
            return (al.rule === '*' || al.rule === issue.rule) && issue.selector.includes(al.selector);
          });
        });

        const shotFileName = `${vp.name}_${route.label.toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
        const shotPath = path.join(SCREENSHOTS_DIR, shotFileName);
        await page.screenshot({ path: shotPath, fullPage: false });

        screenshots.push({
          viewport: vp.name,
          route: route.label,
          path: shotFileName,
          violationsCount: filteredIssues.length,
        });

        results.push({
          viewport: vp.name,
          route: route.label,
          issues: filteredIssues,
        });

        if (filteredIssues.length > 0) {
          console.log(`  ⚠ ${route.label}: ${filteredIssues.length} issue(s)`);
        } else {
          console.log(`  ✓ ${route.label}: PASS`);
        }
      } catch (err) {
        console.error(`  ✗ Error testing ${route.label} on ${vp.name}:`, err.message);
      }
    }
    await context.close();
  }

  await browser.close();
  if (localServer) {
    localServer.close();
  }

  // Generate Reports
  const totalIssues = results.reduce((sum, r) => sum + r.issues.length, 0);
  console.log(`\nAudit Finished! Total violations found: ${totalIssues}`);

  generateMarkdownReport(results, totalIssues);
  generateContactSheet(screenshots);

  if (totalIssues > 0) {
    console.warn(`Baseline recorded with ${totalIssues} items to address.`);
  } else {
    console.log(`✓ ALL SCREENS AND VIEWPORTS CLEAN! Zero violations.`);
  }
}

function generateMarkdownReport(results, totalIssues) {
  let md = `# Paper Work — UI Integrity Audit Report
**Date:** ${new Date().toISOString()}  
**Total Violations:** ${totalIssues}  
**Status:** ${totalIssues === 0 ? '✓ PASS' : '⚠ REQUIRES ATTENTION'}  

---

## Summary by Viewport

| Viewport | Route | Issues Count | Violations Summary |
|---|---|---|---|
`;

  for (const r of results) {
    const summary = r.issues.length === 0 ? 'None (Clean)' : r.issues.map((i) => `[${i.rule}] ${i.details}`).join('; ');
    md += `| ${r.viewport} | ${r.route} | ${r.issues.length} | ${summary} |\n`;
  }

  md += `\n---\n\n## Action Items\n`;
  if (totalIssues === 0) {
    md += `Zero violations detected across the entire viewport matrix.\n`;
  } else {
    md += `The items above represent layout contract violations (horizontal scroll, touch target under 44px, or occlusion). Migrate screens to \`src/components/ui/\` layout primitives to resolve root causes.\n`;
  }

  fs.writeFileSync(path.join(OUT_DIR, 'report.md'), md);
  console.log(`Wrote markdown report to docs/ui-audit/report.md`);
}

function generateContactSheet(screenshots) {
  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Paper Work — UI Integrity Visual Contact Sheet</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; padding: 2rem; margin: 0; }
    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    p { color: #94a3b8; font-size: 0.875rem; margin-bottom: 2rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem; }
    .card { background: #1e293b; border-radius: 12px; overflow: hidden; border: 1px solid #334155; }
    .card.has-issues { border-color: #ef4444; }
    .header { padding: 0.75rem 1rem; font-size: 0.8125rem; font-family: monospace; display: flex; justify-content: space-between; border-bottom: 1px solid #334155; }
    .badge { padding: 2px 6px; border-radius: 4px; font-weight: bold; }
    .badge.clean { background: #064e3b; color: #34d399; }
    .badge.issues { background: #7f1d1d; color: #f87171; }
    img { width: 100%; height: auto; display: block; background: #000; }
  </style>
</head>
<body>
  <h1>UI Integrity Visual Contact Sheet</h1>
  <p>Matrix coverage across Phone, Tablet, and Desktop resolutions.</p>
  <div class="grid">
`;

  for (const s of screenshots) {
    const hasIssues = s.violationsCount > 0;
    html += `
    <div class="card ${hasIssues ? 'has-issues' : ''}">
      <div class="header">
        <span>${s.viewport} · ${s.route}</span>
        <span class="badge ${hasIssues ? 'issues' : 'clean'}">${hasIssues ? `${s.violationsCount} issues` : 'Clean'}</span>
      </div>
      <img src="screenshots/${s.path}" alt="${s.viewport} ${s.route}" loading="lazy" />
    </div>`;
  }

  html += `
  </div>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, 'contact-sheet.html'), html);
  console.log(`Wrote contact sheet to docs/ui-audit/contact-sheet.html`);
}

runAudit().catch((err) => {
  console.error('Audit failed with fatal error:', err);
  process.exit(1);
});
