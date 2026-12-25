/**
 * Lightweight filename sanitizer with zero PDF library imports
 * so tool quick-flow shells never pull pdf-lib into the main chunk.
 */

export function buildOutputFileName(
  originalName: string,
  actionSuffix: string,
  ext = 'pdf'
): string {
  const base =
    originalName
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'document';
  return `${base}-${actionSuffix}.${ext}`;
}
