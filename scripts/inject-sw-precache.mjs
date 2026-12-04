import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');

function walkFiles(dir, predicate) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (!predicate || predicate(entry.name, full)) {
      results.push(full);
    }
  }
  return results;
}

export function injectSwPrecache() {
  console.log('--- Generating Service Worker Precache Manifest ---');

  if (!fs.existsSync(distDir)) {
    console.warn('dist/ does not exist. Run vite build first.');
    return;
  }

  const appShellSet = new Set([
    '/',
    '/index.html',
    '/editor/index.html',
    '/manifest.json',
    '/favicon.svg',
    '/icon-192.png',
    '/icon-512.png',
    '/icon-maskable-512.png',
    '/apple-touch-icon.png',
  ]);
  const pdfjsSet = new Set(['/pdf.worker.min.mjs']);
  const fontsSet = new Set();
  const glyphsAndCmapsSet = new Set();

  // 1. Read Vite bundler manifest (`dist/.vite/manifest.json`) for every JS/CSS entry, lazy chunk & asset
  const viteManifestPath = path.join(distDir, '.vite', 'manifest.json');
  if (fs.existsSync(viteManifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(viteManifestPath, 'utf8'));
      for (const entry of Object.values(manifest)) {
        const files = [
          entry.file,
          ...(entry.css || []),
          ...(entry.assets || []),
        ].filter(Boolean);
        for (const rel of files) {
          const urlPath = `/${rel.replace(/^\/+/, '')}`;
          if (/pdfjs|pdf-lib|pdf\.worker|\.wasm$/i.test(urlPath)) {
            pdfjsSet.add(urlPath);
          } else {
            appShellSet.add(urlPath);
          }
        }
      }
      console.log(`✓ Read Vite manifest: ${Object.keys(manifest).length} module entries`);
    } catch (err) {
      console.warn('Could not parse Vite manifest.json, falling back to asset scan:', err.message);
    }
  }

  // 2. Also scan dist/assets recursively to ensure workers (.mjs) / WASM / unreferenced chunks are included
  for (const fullPath of walkFiles(path.join(distDir, 'assets'), (name) =>
    /\.(js|mjs|css|wasm|json|woff2)$/i.test(name)
  )) {
    const rel = path.relative(distDir, fullPath).replace(/\\/g, '/');
    const urlPath = `/${rel}`;
    if (/pdfjs|pdf-lib|pdf\.worker|\.wasm$/i.test(urlPath)) {
      pdfjsSet.add(urlPath);
    } else {
      appShellSet.add(urlPath);
    }
  }

  // 3. Scan dist/fonts for local font stylesheets & variable .woff2 files
  for (const fullPath of walkFiles(path.join(distDir, 'fonts'), (name) =>
    /\.(css|woff2|woff)$/i.test(name)
  )) {
    const rel = path.relative(distDir, fullPath).replace(/\\/g, '/');
    fontsSet.add(`/${rel}`);
  }

  // 4. Scan dist/standard_fonts and dist/cmaps recursively
  for (const fullPath of walkFiles(path.join(distDir, 'standard_fonts'), (name) =>
    /\.(ttf|otf|pfb|bcmap)$/i.test(name)
  )) {
    const rel = path.relative(distDir, fullPath).replace(/\\/g, '/');
    glyphsAndCmapsSet.add(`/${rel}`);
  }

  for (const fullPath of walkFiles(path.join(distDir, 'cmaps'), (name) =>
    /\.bcmap$/i.test(name)
  )) {
    const rel = path.relative(distDir, fullPath).replace(/\\/g, '/');
    glyphsAndCmapsSet.add(`/${rel}`);
  }

  // 5. Prerendered HTML pages (precache /editor/index.html directly to avoid 301 trailing-slash redirects)
  if (fs.existsSync(path.join(distDir, 'editor', 'index.html'))) {
    appShellSet.add('/editor/index.html');
  }

  const offlineManifest = {
    version: '1.1.1',
    cacheName: 'paperwork-v1.1.1',
    appShell: Array.from(appShellSet),
    pdfjs: Array.from(pdfjsSet),
    fonts: Array.from(fontsSet),
    glyphsAndCmaps: Array.from(glyphsAndCmapsSet),
  };

  fs.writeFileSync(
    path.join(distDir, 'offline-manifest.json'),
    JSON.stringify(offlineManifest, null, 2),
    'utf8'
  );
  appShellSet.add('/offline-manifest.json');
  offlineManifest.appShell = Array.from(appShellSet);
  fs.writeFileSync(
    path.join(distDir, 'offline-manifest.json'),
    JSON.stringify(offlineManifest, null, 2),
    'utf8'
  );

  const urlsToPrecache = Array.from(
    new Set([
      ...offlineManifest.appShell,
      ...offlineManifest.pdfjs,
      ...offlineManifest.fonts,
      ...offlineManifest.glyphsAndCmaps,
    ])
  );

  console.log(
    `Pre-caching ${urlsToPrecache.length} assets (shell=${offlineManifest.appShell.length}, pdfjs=${offlineManifest.pdfjs.length}, fonts=${offlineManifest.fonts.length}, glyphs/cmaps=${offlineManifest.glyphsAndCmaps.length}).`
  );

  // 6. Inject into dist/sw.js
  const distSwPath = path.join(distDir, 'sw.js');
  if (fs.existsSync(distSwPath)) {
    let swContent = fs.readFileSync(distSwPath, 'utf8');
    const injectionCode = `PRECACHE_URLS.push(...${JSON.stringify(urlsToPrecache, null, 2)});\n`;
    swContent = swContent.replace('/* __BUILD_PRECACHE_INJECTION__ */', injectionCode);
    fs.writeFileSync(distSwPath, swContent, 'utf8');
    console.log('✓ Successfully injected precache manifest into dist/sw.js and dist/offline-manifest.json');
  } else {
    console.warn('dist/sw.js not found.');
  }
}

if (process.argv[1] && process.argv[1].endsWith('inject-sw-precache.mjs')) {
  injectSwPrecache();
}
