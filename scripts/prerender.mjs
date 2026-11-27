import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toAbsolute = (p) => path.resolve(__dirname, '..', p);
const toUrl = (p) => pathToFileURL(toAbsolute(p)).href;

async function prerender() {
  console.log('--- Starting Static Pre-Rendering ---');

  // 1. Build SSR bundle
  await build({
    build: {
      ssr: 'src/entry-server.tsx',
      outDir: 'dist/server',
      rollupOptions: {
        output: {
          format: 'es',
        },
      },
    },
  });

  const { render, toolsData, getSeoForRoute, BASE_URL } = await import(
    toUrl('dist/server/entry-server.js')
  );

  const template = fs.readFileSync(toAbsolute('dist/index.html'), 'utf-8');

  // Marketing / content routes to statically pre-render
  const routesToPrerender = [
    '/',
    '/how-it-works',
    '/faq',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/security-model',
    '/licenses',
    '/404',
    ...toolsData.map((t) => `/${t.slug}`),
  ];

  // App-only workspace / diagnostic routes (ship clean client shell with SEO meta, zero SSR Suspense bailouts)
  const appOnlyRoutes = ['/editor', '/clip-lab', '/type-specimen', '/diagnostics'];

  const applySeoTags = (baseHtml, seo) => {
    let html = baseHtml;
    html = html.replace(/<title>.*?<\/title>/, `<title>${seo.title}</title>`);
    if (html.includes('<meta name="description"')) {
      html = html.replace(
        /<meta name="description" content=".*?" \/>/,
        `<meta name="description" content="${seo.description}" />`
      );
    } else {
      html = html.replace(
        '</head>',
        `  <meta name="description" content="${seo.description}" />\n  </head>`
      );
    }
    const canonicalTag = `<link rel="canonical" href="${seo.canonical}" />`;
    html = html.replace('</head>', `  ${canonicalTag}\n  </head>`);
    html = html.replace(
      /<meta property="og:title" content=".*?" \/>/,
      `<meta property="og:title" content="${seo.title}" />`
    );
    html = html.replace(
      /<meta property="og:description" content=".*?" \/>/,
      `<meta property="og:description" content="${seo.description}" />`
    );
    if (seo.jsonLd && seo.jsonLd.length > 0) {
      const jsonLdScript = `  <script type="application/ld+json">\n${JSON.stringify(
        seo.jsonLd.length === 1 ? seo.jsonLd[0] : seo.jsonLd,
        null,
        2
      )}\n  </script>`;
      html = html.replace('</head>', `${jsonLdScript}\n  </head>`);
    }
    return html;
  };

  console.log(`Prerendering ${routesToPrerender.length} static marketing pages...`);

  for (const url of routesToPrerender) {
    const appHtml = render(url);
    const seo = getSeoForRoute(url);
    let html = applySeoTags(template, seo);

    // Inject prerendered App HTML into #root
    html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);

    // Determine output file path
    let filePath;
    if (url === '/') {
      filePath = toAbsolute('dist/index.html');
      fs.writeFileSync(filePath, html);
    } else if (url === '/404') {
      filePath = toAbsolute('dist/404.html');
      fs.writeFileSync(filePath, html);
    } else {
      const dir = toAbsolute(`dist${url}`);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      filePath = path.join(dir, 'index.html');
      fs.writeFileSync(filePath, html);

      // Note: We avoid writing duplicate dist${url}.html files alongside dist${url}/ directories
      // to prevent Apache MultiViews / mod_negotiation 404/406 conflicts on cPanel hosts.
    }
    console.log(`✓ Pre-rendered: ${url} -> ${path.relative(toAbsolute('dist'), filePath)}`);
  }

  for (const url of appOnlyRoutes) {
    const seo = getSeoForRoute(url);
    const html = applySeoTags(template, seo);
    const dir = toAbsolute(`dist${url}`);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const filePath = path.join(dir, 'index.html');
    fs.writeFileSync(filePath, html);
    console.log(`✓ Static app shell: ${url} -> ${path.relative(toAbsolute('dist'), filePath)}`);
  }

  // 2. Generate sitemap.xml
  const sitemapUrls = [...routesToPrerender, '/editor']
    .filter((r) => r !== '/404') // 404 should not be in sitemap
    .map(
      (r) => `  <url>
    <loc>${BASE_URL}${r === '/' ? '' : r}</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>${r === '/' || r === '/editor' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${r === '/' ? '1.0' : r === '/editor' ? '0.9' : '0.8'}</priority>
  </url>`
    )
    .join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>`;

  fs.writeFileSync(toAbsolute('dist/sitemap.xml'), sitemapXml);
  console.log('✓ Generated dist/sitemap.xml');

  // 3. Generate robots.txt
  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml
`;
  fs.writeFileSync(toAbsolute('dist/robots.txt'), robotsTxt);
  console.log('✓ Generated dist/robots.txt');

  // 4. Optimize CSS bundle with lightningcss modern targets (Requirement P4.3 <= 100 KB budget)
  try {
    const { transform } = await import('lightningcss');
    const assetsDir = toAbsolute('dist/assets');
    const files = fs.readdirSync(assetsDir);
    const cssFile = files.find((f) => f.startsWith('index-') && f.endsWith('.css'));
    if (cssFile) {
      const cssPath = path.join(assetsDir, cssFile);
      const raw = fs.readFileSync(cssPath);
      const res = transform({
        filename: 'index.css',
        code: raw,
        minify: true,
      });
      fs.writeFileSync(cssPath, res.code);
      console.log(`✓ Optimized ${cssFile}: ${(res.code.length / 1024).toFixed(2)} KB (Target: <= 100 KB)`);
    }
  } catch (err) {
    console.warn('CSS optimization pass skipped:', err.message);
  }

  // 5. Inject comprehensive build-time precache manifest into dist/sw.js (Requirement 4.2)
  try {
    const { injectSwPrecache } = await import('./inject-sw-precache.mjs');
    injectSwPrecache();
  } catch (err) {
    console.warn('Precache injection warning:', err.message);
  }

  // Clean up server build folder
  fs.rmSync(toAbsolute('dist/server'), { recursive: true, force: true });
  console.log('--- Static Pre-Rendering Completed Successfully ---');
}

prerender().catch((err) => {
  console.error('Prerender error:', err);
  process.exit(1);
});
