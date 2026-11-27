import fs from 'fs';
import path from 'path';

/**
 * CI Viewport Units & Layout Integrity Check (Requirement U1)
 *
 * Enforces:
 * 1. Ban 100vh and 100vw across application code (use dvh, svh, % or clamp)
 * 2. Ban unconstrained fixed pixel widths on elements with user or dynamic text
 */

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');

let violations = [];

function scanDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const fullPath = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === '__tests__' || ent.name === 'node_modules') continue;
      scanDir(fullPath);
    } else if (/\.(tsx|ts|css)$/.test(ent.name)) {
      if (ent.name.endsWith('.test.ts') || ent.name.endsWith('.spec.ts')) continue;
      scanFile(fullPath);
    }
  }
}

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const relPath = path.relative(ROOT, filePath);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    // Check 1: 100vh or 100vw (excluding comments)
    const codePart = line.split('//')[0];
    if (/(?<![\w-])100vh(?![\w-])/.test(codePart) || /(?<![\w-])100vw(?![\w-])/.test(codePart)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'ban-100vh-100vw',
        message: `Found banned viewport unit (100vh or 100vw). Use 100dvh, 100svh, or percentages instead.`,
        snippet: line.trim(),
      });
    }

    // Check 2: Fixed pixel width on text containers without min-w-0 or max-w
    if (/(?<!min-|max-)w-\[\d{3,}px\]/.test(codePart)) {
      // Allow if it has min-w-0, max-w, or is an image/canvas/icon wrapper
      if (!codePart.includes('min-w-0') && !codePart.includes('max-w-') && !codePart.includes('shrink-0') && !codePart.includes('truncate') && !codePart.includes('icon') && !codePart.includes('canvas')) {
        // Flag warning or violation
        if (codePart.includes('text-') || codePart.includes('font-')) {
          violations.push({
            file: relPath,
            line: lineNum,
            rule: 'text-container-fixed-width',
            message: `Found fixed pixel width on container with text styling without min-w-0 or max-w constraint.`,
            snippet: line.trim(),
          });
        }
      }
    }
  }
}

console.log('--- Scanning codebase for Viewport Unit & Layout Contract (U1) ---');
scanDir(SRC);

if (violations.length === 0) {
  console.log('✓ PASS: Zero 100vh / 100vw occurrences and text containers adhere to layout contract.');
  process.exit(0);
} else {
  console.error(`✗ FAIL: Found ${violations.length} layout contract violation(s):`);
  for (const v of violations) {
    console.error(`  - [${v.rule}] ${v.file}:${v.line}`);
    console.error(`    ${v.message}`);
    console.error(`    Snippet: ${v.snippet}`);
  }
  process.exit(1);
}
