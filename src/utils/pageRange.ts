/**
 * Utility for parsing and validating PDF page range expressions (e.g. "1-3, 5, 8-10").
 */

export interface ParseRangeResult {
  valid: boolean;
  pages: number[]; // 1-based page numbers sorted ascending and deduplicated
  zeroIndexedPages: number[]; // 0-based page indices
  error?: string;
}

export function parsePageRange(input: string, maxPages: number): ParseRangeResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, pages: [], zeroIndexedPages: [], error: 'Range is empty' };
  }

  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { valid: false, pages: [], zeroIndexedPages: [], error: 'Range is empty' };
  }

  const resultSet = new Set<number>();

  for (const part of parts) {
    if (part.includes('-')) {
      const tokens = part.split('-');
      if (tokens.length !== 2) {
        return {
          valid: false,
          pages: [],
          zeroIndexedPages: [],
          error: `Invalid range format: "${part}"`,
        };
      }
      const start = Number(tokens[0].trim());
      const end = Number(tokens[1].trim());

      if (isNaN(start) || isNaN(end) || !Number.isInteger(start) || !Number.isInteger(end)) {
        return {
          valid: false,
          pages: [],
          zeroIndexedPages: [],
          error: `Range values must be integers: "${part}"`,
        };
      }
      if (start < 1 || end > maxPages || start > end) {
        return {
          valid: false,
          pages: [],
          zeroIndexedPages: [],
          error: `Range "${part}" is out of bounds (document has ${maxPages} pages).`,
        };
      }
      for (let p = start; p <= end; p++) {
        resultSet.add(p);
      }
    } else {
      const num = Number(part);
      if (isNaN(num) || !Number.isInteger(num)) {
        return {
          valid: false,
          pages: [],
          zeroIndexedPages: [],
          error: `Page "${part}" is not a valid number.`,
        };
      }
      if (num < 1 || num > maxPages) {
        return {
          valid: false,
          pages: [],
          zeroIndexedPages: [],
          error: `Page ${num} is out of bounds (1 to ${maxPages}).`,
        };
      }
      resultSet.add(num);
    }
  }

  const sortedPages = Array.from(resultSet).sort((a, b) => a - b);
  return {
    valid: true,
    pages: sortedPages,
    zeroIndexedPages: sortedPages.map((p) => p - 1),
  };
}
