/**
 * cPanel Deployment Packaging Script
 *
 * Packages the production `dist/` directory into a cPanel-compatible zip file:
 * - Includes root `.htaccess` (with MIME types, gzip, caching, CSP, and SPA routing)
 * - Includes all pre-rendered HTML routes, assets, service workers, and `.well-known`
 * - Files are archived at the zip root (ready to extract directly into `public_html`)
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import JSZip from 'jszip';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const publicDir = path.join(projectRoot, 'public');
const outputZip = path.join(projectRoot, 'cpanel-paperwork.zip');

async function packageForCpanel() {
  console.log('=== Packaging Paper Work for cPanel Deployment ===');

  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ directory not found! Run "npm run build" first.');
  }

  // 1. Ensure .htaccess is copied freshly into dist/
  const distHtaccess = path.join(distDir, '.htaccess');
  const publicHtaccess = path.join(publicDir, '.htaccess');
  if (fs.existsSync(publicHtaccess)) {
    fs.copyFileSync(publicHtaccess, distHtaccess);
    console.log('✓ Copied .htaccess to dist/');
  }

  // 2. Ensure .well-known is in dist/
  const distWellKnown = path.join(distDir, '.well-known');
  const publicWellKnown = path.join(publicDir, '.well-known');
  if (!fs.existsSync(distWellKnown) && fs.existsSync(publicWellKnown)) {
    fs.cpSync(publicWellKnown, distWellKnown, { recursive: true });
    console.log('✓ Copied .well-known directory to dist/');
  }

  // 3. Collect all files recursively
  const zip = new JSZip();
  let totalFiles = 0;
  let totalBytes = 0;

  function addDirectoryToZip(currentDir, relativePath = '') {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const entryRelPath = relativePath ? `${relativePath}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        addDirectoryToZip(fullPath, entryRelPath);
      } else {
        const content = fs.readFileSync(fullPath);
        // Force forward slashes for cross-platform zip compatibility
        const zipPath = entryRelPath.replace(/\\/g, '/');
        zip.file(zipPath, content);
        totalFiles++;
        totalBytes += content.length;
      }
    }
  }

  addDirectoryToZip(distDir);

  console.log(`Archiving ${totalFiles} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB uncompressed)...`);

  // 4. Generate compressed zip
  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  fs.writeFileSync(outputZip, zipBuffer);

  // 5. Compute SHA256 checksum
  const hash = crypto.createHash('sha256').update(zipBuffer).digest('hex');
  const zipSizeMb = (zipBuffer.length / (1024 * 1024)).toFixed(2);
  const zipSizeKb = (zipBuffer.length / 1024).toFixed(1);

  console.log(`\n✓ SUCCESS: Created cPanel deployment package:`);
  console.log(`  File:      ${outputZip}`);
  console.log(`  Size:      ${zipSizeMb} MB (${zipSizeKb} KB)`);
  console.log(`  Files:     ${totalFiles} files`);
  console.log(`  SHA256:    ${hash}`);
  console.log(`\nReady to upload to cPanel File Manager -> public_html and Extract!`);
}

packageForCpanel().catch((err) => {
  console.error('Packaging failed:', err);
  process.exit(1);
});
