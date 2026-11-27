/**
 * Type System Monospace Purge & Migration Script (Rule T1-T3)
 *
 * Automatically replaces font-mono in all UI chrome components outside the
 * allowlist with font-sans, tabular-nums, or font-heading.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcDir = path.join(projectRoot, 'src');
const allowlistPath = path.join(projectRoot, 'docs/type-system/allowlist.json');

const allowlistData = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
const allowedFiles = new Set(
  Object.keys(allowlistData.allowedFiles || {}).map((f) => path.normalize(f).replace(/\\/g, '/'))
);

console.log('--- Migrating Monospace to New Type System ---');

let totalModified = 0;
let totalReplacements = 0;

function processFile(filePath) {
  const relPath = path.relative(projectRoot, filePath).replace(/\\/g, '/');
  if (allowedFiles.has(relPath)) {
    return;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  // 1. Replace stamp / badge monospace with font-heading
  content = content.replace(/\bfont-mono\s+uppercase\s+tracking-widest\b/g, 'font-heading font-black tracking-wider uppercase');
  content = content.replace(/\bfont-mono\s+tracking-wider\s+uppercase\b/g, 'font-heading font-bold tracking-wide uppercase');
  content = content.replace(/\bfont-mono\s+font-bold\s+uppercase\b/g, 'font-heading font-bold uppercase');

  // 2. Tabular numerals for pages, sizes, counters, coordinates
  content = content.replace(/\bfont-mono\s+tabular-nums\b/g, 'font-sans tabular-nums');
  content = content.replace(/\bfont-mono\s+text-xs\s+tabular-nums\b/g, 'text-xs font-sans tabular-nums');

  // 3. General font-mono replacement with font-sans
  content = content.replace(/\bfont-mono\b/g, 'font-sans');

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    totalModified++;
    console.log(`Updated: ${relPath}`);
  }
}

function walkDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') {
        walkDir(fullPath);
      }
    } else if (
      (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      processFile(fullPath);
    }
  }
}

walkDir(srcDir);
console.log(`\nMigration Complete: Modified ${totalModified} files.`);
