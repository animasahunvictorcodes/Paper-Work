/**
 * Filename Sanitization & Validation Service (Round 13, Requirement 3.1)
 *
 * Rules:
 * 1. Remove illegal characters: \ / : * ? " < > | and control characters (ASCII 0-31, 127).
 * 2. Trim leading/trailing whitespace and periods.
 * 3. Collapse multiple consecutive spaces to a single space.
 * 4. Truncate base name so the entire filename (including .pdf) is at most 120 characters.
 * 5. Ensure the filename always ends with ".pdf" (case-insensitive check, normalized to lowercase .pdf).
 * 6. Guard against Windows reserved device names:
 *    CON, PRN, AUX, NUL, COM1-COM9, LPT1-LPT9.
 * 7. Provide explicit diagnostic reasons whenever sanitization alters the user's input.
 * 8. Provide sensible timestamped default names for Scan, Merge, Split, and Extract outputs.
 */

const WINDOWS_RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9'
]);

// Characters strictly prohibited across Windows, POSIX, and URL filesystems: \ / : * ? " < > | plus control chars
const ILLEGAL_CHARS_REGEX = /[<>:"/\\|?*\x00-\x1F\x7F]/g;

export interface SanitizeResult {
  sanitized: string;
  original: string;
  changed: boolean;
  reasons: string[];
}

export function sanitizeFileName(rawName: string, fallbackDefault = 'document.pdf'): SanitizeResult {
  const reasons: string[] = [];
  const original = rawName ?? '';

  let name = original;

  // 1. If empty or only whitespace, return fallback
  if (!name.trim()) {
    return {
      sanitized: fallbackDefault.endsWith('.pdf') ? fallbackDefault : `${fallbackDefault}.pdf`,
      original,
      changed: true,
      reasons: ['File name cannot be empty; applied default name'],
    };
  }

  // 2. Strip forbidden characters
  if (ILLEGAL_CHARS_REGEX.test(name)) {
    name = name.replace(ILLEGAL_CHARS_REGEX, '');
    reasons.push('Removed forbidden characters (\\ / : * ? " < > |)');
  }

  // 3. Normalize whitespace (collapse multiple spaces, replace tabs/newlines)
  const collapsed = name.replace(/\s+/g, ' ');
  if (collapsed !== name) {
    name = collapsed;
    reasons.push('Collapsed consecutive whitespace');
  }

  // 4. Strip leading/trailing spaces and dots
  const trimmed = name.replace(/^[\s.]+|[\s.]+$/g, '');
  if (trimmed !== name) {
    name = trimmed;
    reasons.push('Trimmed leading or trailing spaces/dots');
  }

  // If everything was stripped away, fallback
  if (!name) {
    return {
      sanitized: fallbackDefault.endsWith('.pdf') ? fallbackDefault : `${fallbackDefault}.pdf`,
      original,
      changed: true,
      reasons: ['File name contained only invalid characters; applied default name'],
    };
  }

  // 5. Ensure .pdf extension
  let baseName = name;
  if (/\.pdf$/i.test(name)) {
    baseName = name.slice(0, -4).replace(/[\s.]+$/, '');
  } else {
    reasons.push('Appended .pdf extension');
  }

  if (!baseName) {
    baseName = 'document';
  }

  // 6. Check Windows reserved device names (e.g. CON, PRN, AUX, NUL, COM1)
  if (WINDOWS_RESERVED_NAMES.has(baseName.toLowerCase())) {
    baseName = `${baseName.toLowerCase()}-document`;
    reasons.push('Prevented system reserved device name collision');
  }

  // 7. Enforce maximum 120 character length (including ".pdf" -> base max 116 chars)
  const MAX_TOTAL_LEN = 120;
  const EXT = '.pdf';
  const MAX_BASE_LEN = MAX_TOTAL_LEN - EXT.length;

  if (baseName.length > MAX_BASE_LEN) {
    baseName = baseName.slice(0, MAX_BASE_LEN).trim().replace(/[\s.]+$/, '');
    reasons.push(`Truncated to maximum ${MAX_TOTAL_LEN} characters`);
  }

  const sanitized = `${baseName}${EXT}`;
  const changed = sanitized !== original;

  return {
    sanitized,
    original,
    changed,
    reasons,
  };
}

/**
 * Generate sensible default filename with timestamp for batch tools (Requirement 3.1)
 * Example: "Scan 2026-11-26 10.30.pdf", "Merged 2026-11-26 10.30.pdf"
 */
export function generateDefaultFileName(prefix: 'Scan' | 'Merged' | 'Split' | 'Extract' | 'Document', date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const mins = pad(date.getMinutes());

  return `${prefix} ${year}-${month}-${day} ${hours}.${mins}.pdf`;
}
