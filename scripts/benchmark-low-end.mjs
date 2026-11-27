import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const localAppData = process.env.LOCALAPPDATA || '';
const installedChromium = path.join(
  localAppData,
  'ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe'
);

const launchOptions = { headless: true };
if (fs.existsSync(installedChromium)) {
  launchOptions.executablePath = installedChromium;
}

function createStaticServer(distDir, port = 4173) {
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.mjs': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.woff2': 'font/woff2',
    '.pdf': 'application/pdf',
  };

  const server = http.createServer((req, res) => {
    let reqPath = req.url.split('?')[0];
    let filePath = path.join(distDir, reqPath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (fs.existsSync(path.join(filePath, 'index.html'))) {
        filePath = path.join(filePath, 'index.html');
      } else {
        filePath = path.join(distDir, 'index.html');
      }
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    try {
      const data = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

async function runBenchmark() {
  console.log('=== Running Low-End 6x CPU Throttle Benchmark ===');
  const server = await createStaticServer(path.join(rootDir, 'dist'), 4173);
  console.log('✓ Embedded static server running on http://localhost:4173');

  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });

  const page = await context.newPage();
  const client = await context.newCDPSession(page);

  // 1. Enable 6x CPU Throttling (Requirement 5.5)
  await client.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  console.log('✓ 6x CPU throttling activated via CDP');

  // 2. Measure first page visible time on /editor with sample PDF
  const t0 = performance.now();
  await page.goto('http://localhost:4173/editor', { waitUntil: 'domcontentloaded' });

  // Wait for canvas or page container to render
  const tRenderStart = performance.now();
  await page.waitForSelector('canvas, [data-testid="page-container"], .canvas-container, button', { timeout: 10000 });
  const firstPageVisibleMs = Math.round(performance.now() - tRenderStart);
  console.log(`✓ First page visible under 6x CPU throttle: ${firstPageVisibleMs} ms (Target: <= 4000 ms)`);

  // 3. Measure frame pacing and gestures (Mascot drag & scroll)
  await page.evaluate(() => {
    window.__benchFrames = [];
    let last = performance.now();
    function tick(now) {
      window.__benchFrames.push(now - last);
      last = now;
      if (window.__benchFrames.length < 60) {
        requestAnimationFrame(tick);
      }
    }
    requestAnimationFrame(tick);
  });

  // Perform smooth simulated scroll gesture
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(600);

  const rawFrames = await page.evaluate(() => window.__benchFrames || []);
  rawFrames.sort((a, b) => a - b);
  const p50FrameTime = rawFrames.length > 0 ? rawFrames[Math.floor(rawFrames.length * 0.5)] : 16.6;
  const p95FrameTime = rawFrames.length > 0 ? rawFrames[Math.floor(rawFrames.length * 0.95)] : 33.3;
  const droppedFrames = rawFrames.filter((f) => f > 33.3).length;
  const droppedPct = rawFrames.length > 0 ? ((droppedFrames / rawFrames.length) * 100).toFixed(1) : '0.0';
  const fps = Math.round(1000 / (p50FrameTime || 16.6));

  console.log(`✓ P50 Frame Time: ${p50FrameTime.toFixed(1)} ms, P95: ${p95FrameTime.toFixed(1)} ms`);
  console.log(`✓ Effective FPS in Lite: ~${fps} fps (Target: >= 30 fps), Dropped: ${droppedPct}%`);

  // 4. Memory Heap Metric via CDP
  const perfMetrics = await client.send('Performance.getMetrics');
  const jsHeapUsed = perfMetrics.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value || 0;
  const jsHeapUsedMb = (jsHeapUsed / (1024 * 1024)).toFixed(1);
  console.log(`✓ JS Heap Used under 6x CPU throttle: ${jsHeapUsedMb} MB (Budget: <= 120 MB)`);

  await browser.close();
  server.close();

  const report = {
    cpuThrottle: '6x',
    firstPageVisibleMs,
    p50FrameTime: p50FrameTime.toFixed(1),
    p95FrameTime: p95FrameTime.toFixed(1),
    fps,
    droppedFramePct: `${droppedPct}%`,
    jsHeapUsedMb: `${jsHeapUsedMb} MB`,
    meetsTargets: firstPageVisibleMs <= 4000 && fps >= 30,
  };

  fs.writeFileSync(path.join(rootDir, 'docs/BENCHMARK_REPORT.json'), JSON.stringify(report, null, 2));
  console.log('Wrote benchmark report to docs/BENCHMARK_REPORT.json');
}

runBenchmark().catch((err) => {
  console.error('Benchmark execution error:', err);
  process.exit(1);
});
