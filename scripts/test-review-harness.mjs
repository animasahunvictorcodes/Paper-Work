import { chromium, webkit } from 'playwright';
import path from 'path';
import http from 'http';
import fs from 'fs';

const distDir = path.resolve('dist');
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  let p = path.join(distDir, reqPath === '/' ? 'index.html' : reqPath);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    if (fs.existsSync(path.join(p, 'index.html'))) p = path.join(p, 'index.html');
    else p = path.join(distDir, 'index.html');
  }
  const ext = path.extname(p);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(p));
});

server.listen(4173, async () => {
  console.log('Test review server running on 4173');
  const base = 'C:\\Users\\HP\\AppData\\Local\\ms-playwright';
  const chromePath = path.join(base, 'chromium-1243', 'chrome-win64', 'chrome.exe');
  const browser = await chromium.launch({ executablePath: chromePath });
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  
  await page.goto('http://localhost:4173/editor?review=1');
  await page.waitForTimeout(600);

  const reviewReady = await page.evaluate(() => typeof window.__review !== 'undefined');
  console.log('window.__review ready:', reviewReady);

  if (reviewReady) {
    console.log('Testing openSample()...');
    await page.evaluate(() => window.__review.openSample());
    await page.waitForTimeout(1000);

    const docState = await page.evaluate(() => {
      const canvases = document.querySelectorAll('canvas').length;
      const phoneShell = !!document.querySelector('[data-testid="phone-shell"]');
      const text = document.body.innerText.slice(0, 100);
      return { canvases, phoneShell, text };
    });
    console.log('Doc state after openSample:', docState);

    console.log('Testing openSheet("annotate")...');
    await page.evaluate(() => window.__review.openSheet('annotate', 'half'));
    await page.waitForTimeout(600);

    const sheetState = await page.evaluate(() => {
      const hasSheet = !!document.querySelector('.phone-bottom-sheet') || !!document.querySelector('[role="region"][aria-label*="Annotation"]');
      return { hasSheet };
    });
    console.log('Sheet state:', sheetState);
  }

  console.log('Testing WebKit...');
  const webkitPath = path.join(base, 'webkit-2359', 'Playwright.exe');
  try {
    const webkitBrowser = await webkit.launch({ executablePath: webkitPath });
    const wkPage = await webkitBrowser.newPage({ viewport: { width: 390, height: 844 } });
    await wkPage.goto('http://localhost:4173/editor?review=1');
    const wkTitle = await wkPage.title();
    console.log('WebKit launched and loaded page:', wkTitle);
    await webkitBrowser.close();
  } catch (err) {
    console.error('WebKit test error:', err.message);
  }

  await browser.close();
  server.close();
  process.exit(0);
});
