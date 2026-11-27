import { chromium, webkit } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '../../..');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');
export const REVIEW_DIR = path.join(ROOT_DIR, 'review');
export const SCREENS_DIR = path.join(REVIEW_DIR, 'screens');
export const SLICES_DIR = path.join(REVIEW_DIR, 'slices');
export const DATA_DIR = path.join(REVIEW_DIR, 'data');
export const LOGS_DIR = path.join(REVIEW_DIR, 'logs');
export const FIXTURES_DIR = path.join(ROOT_DIR, 'test-fixtures');

const localAppData = process.env.LOCALAPPDATA || 'C:\\Users\\HP\\AppData\\Local';
export const CHROME_PATH = path.join(localAppData, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
export const WEBKIT_PATH = path.join(localAppData, 'ms-playwright', 'webkit-2359', 'Playwright.exe');

export const BASE_URL = 'http://localhost:4173';

export function ensureReviewDirs() {
  for (const d of [REVIEW_DIR, SCREENS_DIR, SLICES_DIR, DATA_DIR, LOGS_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

export async function startPreviewServer(port = 4173) {
  // Prefer real `vite preview` server over `dist/` so headers/routing match preview exactly
  const isWin = process.platform === 'win32';
  const bin = isWin ? 'npx.cmd' : 'npx';
  const child = spawn(bin, ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWin,
  });

  const startTime = Date.now();
  while (Date.now() - startTime < 15000) {
    try {
      const res = await fetch(`http://localhost:${port}/`);
      if (res.ok) {
        return {
          url: `http://localhost:${port}`,
          close: () => {
            try {
              if (isWin && child.pid) {
                spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], { stdio: 'ignore' });
              } else {
                child.kill('SIGTERM');
              }
            } catch {}
          },
        };
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }

  // Fallback: static server if vite preview failed
  try {
    child.kill();
  } catch {}
  return startStaticDistServer(port);
}

export async function startStaticDistServer(port = 4173) {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.wasm': 'application/wasm',
    '.woff2': 'font/woff2',
    '.json': 'application/json; charset=utf-8',
    '.pdf': 'application/pdf',
    '.bcmap': 'application/octet-stream',
  };

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
    let statusCode = 200;

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (fs.existsSync(path.join(filePath, 'index.html'))) {
        filePath = path.join(filePath, 'index.html');
      } else if (fs.existsSync(filePath + '.html')) {
        filePath = filePath + '.html';
      } else if (reqPath === '/404' && fs.existsSync(path.join(DIST_DIR, '404.html'))) {
        filePath = path.join(DIST_DIR, '404.html');
        statusCode = 404;
      } else {
        filePath = path.join(DIST_DIR, '404.html');
        if (!fs.existsSync(filePath)) filePath = path.join(DIST_DIR, 'index.html');
        statusCode = 404;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(statusCode, {
      'Content-Type': mimeTypes[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(fs.readFileSync(filePath));
  });

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://localhost:${port}`,
    close: () => server.close(),
  };
}

export async function launchBrowsers() {
  const chromeOpts = { headless: true };
  if (fs.existsSync(CHROME_PATH)) chromeOpts.executablePath = CHROME_PATH;
  const chromiumBrowser = await chromium.launch(chromeOpts);

  let webkitBrowser = chromiumBrowser;
  let realWebKit = false;
  try {
    const wkOpts = { headless: true };
    if (fs.existsSync(WEBKIT_PATH)) wkOpts.executablePath = WEBKIT_PATH;
    webkitBrowser = await webkit.launch(wkOpts);
    realWebKit = true;
  } catch (err) {
    console.warn('WebKit failed to launch, falling back to Chromium:', err.message);
  }

  return { chromiumBrowser, webkitBrowser, realWebKit };
}

export function buildDeviceProfiles(chromiumBrowser, webkitBrowser, realWebKit) {
  return {
    'phone-s': {
      name: 'phone-s',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 320, height: 568 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    },
    'phone-android': {
      name: 'phone-android',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 360, height: 800 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    },
    'phone-android-l': {
      name: 'phone-android-l',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2.625,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    },
    'phone-iphone': {
      name: 'phone-iphone',
      engine: realWebKit ? 'webkit' : 'chromium-iphone-fallback',
      browser: webkitBrowser,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    },
    'phone-landscape': {
      name: 'phone-landscape',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 800, height: 360 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    },
    tablet: {
      name: 'tablet',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 768, height: 1024 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
    'desktop-1310': {
      name: 'desktop-1310',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 1310, height: 800 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    },
    'desktop-m': {
      name: 'desktop-m',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 1366, height: 768 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    },
    'desktop-l': {
      name: 'desktop-l',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    },
    'desktop-xl': {
      name: 'desktop-xl',
      engine: 'chromium',
      browser: chromiumBrowser,
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    },
  };
}

export async function createDeterministicContext(dev, { theme = 'light', forcedColors = false, skipTour = true, blockSw = true } = {}) {
  const context = await dev.browser.newContext({
    viewport: dev.viewport,
    deviceScaleFactor: dev.deviceScaleFactor,
    isMobile: dev.isMobile,
    hasTouch: dev.hasTouch,
    userAgent: dev.userAgent,
    reducedMotion: 'reduce',
    colorScheme: theme,
    forcedColors: forcedColors ? 'active' : 'none',
    serviceWorkers: blockSw ? 'block' : 'allow',
  });

  await context.addInitScript(({ th, skip }) => {
    // Fixed deterministic clock (preserving Date constructor)
    const FIXED_NOW = 1795708800000; // 2026-11-26T16:00:00Z
    Date.now = () => FIXED_NOW;
    // Seeded deterministic Math.random
    let seed = 424242;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    try {
      localStorage.setItem('pw_theme', th);
      if (skip) {
        localStorage.setItem('paperwork_phone_tour_completed', 'true');
        localStorage.setItem('paperwork_tour_dismissed', 'true');
      } else {
        localStorage.removeItem('paperwork_phone_tour_completed');
        localStorage.removeItem('paperwork_tour_dismissed');
      }
    } catch {}
  }, { th: theme, skip: skipTour });

  return context;
}

export function attachPageLogs(page, stateId, logsStore) {
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      logsStore.console.push({
        stateId,
        type,
        text: msg.text(),
        location: msg.location()?.url || '',
      });
    }
  });
  page.on('pageerror', (err) => {
    logsStore.pageErrors.push({
      stateId,
      message: err.message,
      stack: err.stack?.slice(0, 400) || '',
    });
  });
  page.on('request', (req) => {
    const url = req.url();
    const isLocal = url.startsWith('http://localhost:') || url.startsWith('http://127.0.0.1:') || url.startsWith('data:') || url.startsWith('blob:');
    if (!isLocal || req.method() !== 'GET') {
      logsStore.network.push({
        stateId,
        url,
        method: req.method(),
        resourceType: req.resourceType(),
        isThirdParty: !isLocal,
        postDataLen: req.postData()?.length || 0,
      });
    }
  });
  page.on('requestfailed', (req) => {
    logsStore.failedRequests.push({
      stateId,
      url: req.url(),
      method: req.method(),
      failure: req.failure()?.errorText || 'unknown',
    });
  });
  page.on('securitypolicyviolation', (e) => {
    logsStore.cspViolations.push({ stateId, event: String(e) });
  });
}

export async function injectCaptureCssAndWaitReady(page, { waitCanvas = false } = {}) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important;
        caret-color: transparent !important;
      }
      input, textarea {
        caret-color: transparent !important;
      }
    `,
  });

  // Verify fonts loaded + check intended UI and heading fonts
  const fontStatus = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = [];
    for (const f of document.fonts) {
      loaded.push({ family: f.family, status: f.status, weight: f.weight });
    }
    const interLoaded = loaded.some((f) => f.family.includes('Inter') && f.status === 'loaded');
    const bricolageLoaded = loaded.some((f) => f.family.includes('Bricolage') && f.status === 'loaded');
    return { interLoaded, bricolageLoaded, count: loaded.length };
  });

  if (waitCanvas) {
    await page.waitForFunction(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      return canvases.some((c) => c.width > 10 && c.height > 10);
    }, { timeout: 8000 }).catch(() => {});
  }

  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(120);
  return fontStatus;
}

export function formatShotName({ nn, area, state, device, theme, textScale = 100 }) {
  const pad = String(nn).padStart(2, '0');
  const suffix = textScale && textScale !== 100 ? `_${textScale}` : '';
  return `${pad}_${area}_${state}_${device}_${theme}${suffix}.png`;
}

export async function captureSlicesIfTall(page, dev, baseFileName) {
  const totalHeight = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const sliceFiles = [];
  if (totalHeight <= 1400) {
    return sliceFiles;
  }

  const maxH = 1400;
  const overlap = 40;
  const step = maxH - overlap; // 1360
  const vw = dev.viewport.width;
  const baseNoExt = baseFileName.replace(/\.png$/, '');

  let y = 0;
  let idx = 1;
  while (y < totalHeight) {
    const h = Math.min(maxH, totalHeight - y);
    const sliceName = `${baseNoExt}_slice${idx}.png`;
    const slicePath = path.join(SLICES_DIR, sliceName);
    try {
      await page.screenshot({
        path: slicePath,
        clip: { x: 0, y, width: vw, height: h },
      });
      sliceFiles.push(`slices/${sliceName}`);
    } catch {
      // Fallback for WebKit texture limit on full-page clip: scroll and viewport capture
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
      await page.waitForTimeout(80);
      await page.screenshot({ path: slicePath, fullPage: false });
      sliceFiles.push(`slices/${sliceName}`);
    }
    if (y + h >= totalHeight) break;
    y += step;
    idx++;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return sliceFiles;
}
