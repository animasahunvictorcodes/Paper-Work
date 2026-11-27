/**
 * Type System & Monospace Restriction Checker (Rule T3)
 *
 * Scans all source files in src/ to ensure font-mono / monospace is strictly
 * confined to the authorized allowlist (docs/type-system/allowlist.json).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcDir = path.join(projectRoot, 'src');
const allowlistPath = path.join(projectRoot, 'docs/type-system/allowlist.json');

if (!fs.existsSync(allowlistPath)) {
  console.error('Error: allowlist.json not found at', allowlistPath);
  process.exit(1);
}

const allowlistData = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
const allowedFiles = new Set(
  Object.keys(allowlistData.allowedFiles || {}).map((f) => path.normalize(f).replace(/\\/g, '/'))
);

console.log('--- Checking Type System & Monospace Restrictions (Rule T3) ---');
console.log(`Allowed files count: ${allowedFiles.size}`);

let violations = [];
let totalMonospaceCount = 0;

function scanDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(projectRoot, fullPath).replace(/\\/g, '/');

    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') {
        scanDir(fullPath);
      }
    } else if (
      (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts') || entry.name.endsWith('.css')) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');

      lines.forEach((line, index) => {
        // Match font-mono utility class or font-family: monospace
        if (
          /\bfont-mono\b/.test(line) ||
          /font-family\s*:\s*[^;]*monospace/i.test(line) ||
          /fontFamily\s*:\s*['"][^'"]*monospace/i.test(line)
        ) {
          totalMonospaceCount++;
          if (!allowedFiles.has(relPath)) {
            violations.push({
              file: relPath,
              line: index + 1,
              content: line.trim(),
            });
          }
        }
      });
    }
  }
}

scanDir(srcDir);

console.log(`Total monospace occurrences in codebase: ${totalMonospaceCount}`);

if (violations.length > 0) {
  console.error(`\n❌ Type System Violation: Found ${violations.length} unauthorized monospace occurrences:`);
  violations.slice(0, 30).forEach((v) => {
    console.error(`  - ${v.file}:${v.line} -> "${v.content.slice(0, 80)}"`);
  });
  if (violations.length > 30) {
    console.error(`  ... and ${violations.length - 30} more.`);
  }
  console.error('\nMonospace is forbidden for UI chrome. Replace with font-sans, font-heading, or font-stamp.');
  process.exit(1);
} else {
  console.log('✓ PASS: All monospace usage strictly conforms to the authorized allowlist.');
  process.exit(0);
}
