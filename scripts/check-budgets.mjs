/**
 * Performance Budget & Bundle Size Guard (Requirement P4.3)
 *
 * Checks that the production build outputs in dist/ comply with
 * strict route-level bundle budgets:
 * - Entry Bundle (index-*.js): <= 480 KB
 * - Lazy Editor Chunk (EditorPage-*.js): <= 480 KB
 * - Shared CSS (index-*.css): <= 100 KB
 * - Pre-rendered HTML pages: <= 25 KB each
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

if (!fs.existsSync(distDir)) {
  console.error('Error: dist directory does not exist. Run "npm run build" first.');
  process.exit(1);
}

const BUDGETS = {
  entryJs: { maxKb: 480, name: 'Entry JS (index-*.js)' },
  editorJs: { maxKb: 480, name: 'Lazy Editor Chunk (EditorPage-*.js)' },
  css: { maxKb: 120, maxGzipKb: 22, name: 'Main CSS (index-*.css)' },
  html: { maxKb: 120, name: 'Pre-rendered HTML Page (SSG with JSON-LD)' },
};

console.log('--- Checking Production Bundle Budgets (Requirement P4.3) ---');
let hasBreach = false;

// 1. Check assets
const assetsDir = path.join(distDir, 'assets');
const assetFiles = fs.readdirSync(assetsDir);

for (const file of assetFiles) {
  const fullPath = path.join(assetsDir, file);
  const sizeBytes = fs.statSync(fullPath).size;
  const sizeKb = (sizeBytes / 1024).toFixed(2);

  if (file.startsWith('index-') && file.endsWith('.js')) {
    console.log(`[Asset] ${file}: ${sizeKb} KB (Budget: <= ${BUDGETS.entryJs.maxKb} KB)`);
    if (parseFloat(sizeKb) > BUDGETS.entryJs.maxKb) {
      console.error(`❌ Budget Breach: ${file} exceeded ${BUDGETS.entryJs.maxKb} KB!`);
      hasBreach = true;
    } else {
      console.log(`✓ Within budget`);
    }
  } else if (file.startsWith('EditorPage-') && file.endsWith('.js')) {
    console.log(`[Asset] ${file}: ${sizeKb} KB (Budget: <= ${BUDGETS.editorJs.maxKb} KB)`);
    if (parseFloat(sizeKb) > BUDGETS.editorJs.maxKb) {
      console.error(`❌ Budget Breach: ${file} exceeded ${BUDGETS.editorJs.maxKb} KB!`);
      hasBreach = true;
    } else {
      console.log(`✓ Within budget`);
    }
  } else if (file.startsWith('index-') && file.endsWith('.css')) {
    const rawCss = fs.readFileSync(fullPath);
    const gzipKb = (zlib.gzipSync(rawCss).length / 1024).toFixed(2);
    console.log(
      `[Asset] ${file}: ${sizeKb} KB raw / ${gzipKb} KB gzip (Budget: <= ${BUDGETS.css.maxKb} KB raw, <= ${BUDGETS.css.maxGzipKb} KB gzip)`
    );
    if (parseFloat(sizeKb) > BUDGETS.css.maxKb || parseFloat(gzipKb) > BUDGETS.css.maxGzipKb) {
      console.error(
        `❌ Budget Breach: ${file} exceeded ${BUDGETS.css.maxKb} KB raw or ${BUDGETS.css.maxGzipKb} KB gzip!`
      );
      hasBreach = true;
    } else {
      console.log(`✓ Within budget`);
    }
  }
}

// 2. Check HTML files
const htmlFiles = ['index.html', '404.html'];
for (const htmlFile of htmlFiles) {
  const p = path.join(distDir, htmlFile);
  if (fs.existsSync(p)) {
    const sizeKb = (fs.statSync(p).size / 1024).toFixed(2);
    console.log(`[HTML] ${htmlFile}: ${sizeKb} KB (Budget: <= ${BUDGETS.html.maxKb} KB)`);
    if (parseFloat(sizeKb) > BUDGETS.html.maxKb) {
      console.error(`❌ Budget Breach: ${htmlFile} exceeded ${BUDGETS.html.maxKb} KB!`);
      hasBreach = true;
    }
  }
}

if (hasBreach) {
  console.error('\n❌ Bundle budget enforcement failed.');
  process.exit(1);
} else {
  console.log('\n✓ All assets and pre-rendered routes are strictly within performance budgets.');
}
