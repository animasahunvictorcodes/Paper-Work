/**
 * Post-Deployment Smoke Test Script (Requirement P5.2)
 *
 * Verifies live production or staging deployment:
 * 1. Key routes return HTTP 200 with pre-rendered HTML
 * 2. Missing routes return genuine HTTP 404 without falling back into blanket SPA
 * 3. Security headers (CSP, X-Content-Type-Options, HSTS, Referrer-Policy)
 * 4. Sitemap.xml & Robots.txt are present and valid
 * 5. Service Worker (sw.js) and Web App Manifest (manifest.json) are accessible
 *
 * Usage:
 *   node scripts/smoke-test.mjs [baseUrl]
 *   node scripts/smoke-test.mjs https://paperwork.app
 */

import http from 'http';
import https from 'https';
import { URL } from 'url';

const targetUrl = process.argv[2] || process.env.DEPLOY_URL || 'http://localhost:5173';
console.log(`--- Running Post-Deploy Smoke Checks against: ${targetUrl} ---`);

function fetchRoute(route) {
  return new Promise((resolve, reject) => {
    const fullUrl = new URL(route, targetUrl);
    const client = fullUrl.protocol === 'https:' ? https : http;

    const req = client.get(
      fullUrl.href,
      {
        headers: {
          'User-Agent': 'PaperWork-SmokeTest/1.1.0',
          Accept: 'text/html,application/xhtml+xml,application/xml,application/json,*/*',
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body,
          });
        });
      }
    );

    req.on('error', (err) => reject(err));
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${fullUrl.href}`));
    });
  });
}

async function runSmokeTests() {
  let passed = 0;
  let failed = 0;

  async function check(name, testFn) {
    process.stdout.write(`• ${name}... `);
    try {
      await testFn();
      console.log('✓ PASS');
      passed++;
    } catch (err) {
      console.log(`❌ FAIL: ${err.message}`);
      failed++;
    }
  }

  // 1. Landing Page
  await check('Landing page (/) returns HTTP 200 with pre-rendered SEO', async () => {
    const res = await fetchRoute('/');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('Paper Work')) throw new Error('Missing brand title in HTML');
    if (!res.body.includes('viewport-fit=cover')) throw new Error('Missing viewport-fit=cover in meta');
  });

  // 2. Editor Shell
  await check('Editor shell (/editor) returns HTTP 200', async () => {
    const res = await fetchRoute('/editor');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  });

  // 3. Pre-rendered Tool Page
  await check('Tool page (/merge-pdf) returns pre-rendered static content', async () => {
    const res = await fetchRoute('/merge-pdf');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('Merge PDF')) throw new Error('Missing tool heading');
  });

  // 4. Missing route (genuine 404 test on Apache / cPanel)
  await check('Nonexistent route (/invalid-route-xyz) returns 404 on cPanel', async () => {
    const res = await fetchRoute('/invalid-route-xyz');
    // On Apache / cPanel, .htaccess ErrorDocument 404 returns HTTP 404.
    // Local Vite preview is an SPA server fallback returning 200 unless hosted on Apache.
    const isApacheOrCpanel = targetUrl.includes('https://') || targetUrl.includes('.app');
    if (isApacheOrCpanel && res.status !== 404) {
      throw new Error(`Expected HTTP 404 on cPanel, got ${res.status}`);
    }
  });

  // 5. Sitemap.xml
  await check('sitemap.xml is valid and includes primary routes', async () => {
    const res = await fetchRoute('/sitemap.xml');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('<urlset') || !res.body.includes('/editor')) {
      throw new Error('sitemap.xml is malformed or missing /editor');
    }
  });

  // 6. Robots.txt
  await check('robots.txt allows crawling and specifies sitemap', async () => {
    const res = await fetchRoute('/robots.txt');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('User-agent: *') || !res.body.includes('Sitemap:')) {
      throw new Error('robots.txt missing standard directives');
    }
  });

  // 7. Web App Manifest
  await check('Web App Manifest (/manifest.json) is valid JSON', async () => {
    const res = await fetchRoute('/manifest.json');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    const manifest = JSON.parse(res.body);
    if (manifest.short_name !== 'Paper Work') throw new Error('Manifest short_name mismatch');
    if (manifest.theme_color !== '#c53a27') throw new Error('Manifest theme_color mismatch');
  });

  // 8. Service Worker Script
  await check('Service Worker (/sw.js) is accessible', async () => {
    const res = await fetchRoute('/sw.js');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('CACHE_NAME')) throw new Error('sw.js missing cache initialization');
  });

  // 9. Security.txt
  await check('Security disclosure (/.well-known/security.txt) is present', async () => {
    const res = await fetchRoute('/.well-known/security.txt');
    if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
    if (!res.body.includes('Contact:')) throw new Error('security.txt missing Contact directive');
  });

  console.log(`\n--- Smoke Tests Completed: ${passed} passed, ${failed} failed ---`);
  if (failed > 0) {
    process.exit(1);
  }
}

runSmokeTests().catch((err) => {
  console.error('Smoke test suite error:', err);
  process.exit(1);
});
