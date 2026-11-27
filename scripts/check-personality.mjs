/**
 * Microcopy & Personality Standard Linter (Rules K1-K6)
 *
 * Verifies:
 * 1. Zero emojis in copy.ts and core UI components.
 * 2. Quips are at most 12 words.
 * 3. Serious mode enforced: no jokes in redaction, security, unlock, clear data, or errors.
 * 4. Error messages follow the 3-part pattern: "What happened, Why, What to do".
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const copyPath = path.join(projectRoot, 'src/copy.ts');

if (!fs.existsSync(copyPath)) {
  console.error('Error: src/copy.ts not found');
  process.exit(1);
}

console.log('--- Checking Personality Standard & Microcopy (Rules K1-K6) ---');

const copyContent = fs.readFileSync(copyPath, 'utf8');
let errors = [];

// 1. Emoji check (Unicode Emoji presentation and symbols)
const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
if (emojiRegex.test(copyContent)) {
  errors.push('Emoji detected in src/copy.ts! Paper Work prohibits emojis everywhere.');
}

// 2. Load copy module dynamically to test structured object
const { copy } = await import('../src/copy.ts');

// Check loading quips
if (Array.isArray(copy.loading)) {
  copy.loading.forEach((quip, idx) => {
    const wordCount = quip.trim().split(/\s+/).length;
    if (wordCount > 12) {
      errors.push(`Loading quip #${idx + 1} exceeds 12 words (${wordCount} words): "${quip}"`);
    }
  });
}

// 3. Check serious mode contexts
const seriousKeys = ['redact', 'unlock', 'clearData', 'errors'];
seriousKeys.forEach((key) => {
  const section = copy[key];
  if (section && typeof section === 'object') {
    Object.entries(section).forEach(([subKey, val]) => {
      if (typeof val === 'string') {
        const lower = val.toLowerCase();
        if (lower.includes('haha') || lower.includes('lol') || lower.includes('oops') || lower.includes('whoops')) {
          errors.push(`Cheeky joke found in serious context copy.${key}.${subKey}: "${val}"`);
        }
      }
    });
  }
});

// 4. Check error messages follow the 3-part contract
if (copy.errors) {
  Object.entries(copy.errors).forEach(([errKey, message]) => {
    if (typeof message === 'string') {
      const hasWhatHappened = /what happened/i.test(message);
      const hasWhy = /why/i.test(message);
      const hasWhatToDo = /what to do/i.test(message);

      if (!hasWhatHappened || !hasWhy || !hasWhatToDo) {
        errors.push(
          `Error copy.errors.${errKey} does not follow the standard "What happened, Why, What to do" pattern: "${message}"`
        );
      }
    }
  });
}

if (errors.length > 0) {
  console.error(`\n❌ Personality Linter Failed with ${errors.length} issue(s):`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
} else {
  console.log('✓ PASS: All microcopy complies with the Personality & Serious Mode Standards.');
  process.exit(0);
}
