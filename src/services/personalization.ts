export type CursorStyle = 'system' | 'ring' | 'nib';
export type PaperTone = 'warm' | 'crisp' | 'sepia';

const CURSOR_STYLE_KEY = 'paperwork_cursor_style';
const PAPER_TONE_KEY = 'paperwork_paper_tone';
export const PERSONALIZATION_EVENT = 'paperwork-personalization-changed';

export function getCursorStyle(): CursorStyle {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = window.localStorage.getItem(CURSOR_STYLE_KEY);
    if (val === 'system' || val === 'ring' || val === 'nib') return val;
  } catch {
    // ignore storage errors
  }
  return 'ring';
}

export function setCursorStyle(style: CursorStyle): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURSOR_STYLE_KEY, style);
    window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getPaperTone(): PaperTone {
  if (typeof window === 'undefined') return 'warm';
  try {
    const val = window.localStorage.getItem(PAPER_TONE_KEY);
    if (val === 'warm' || val === 'crisp' || val === 'sepia') return val;
  } catch {
    // ignore storage errors
  }
  return 'warm';
}

export function applyPaperToneToDocument(tone: PaperTone): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-paper-tone', tone);
  if (root.classList.contains('dark')) {
    document.body.style.backgroundColor = '';
    return;
  }
  if (tone === 'sepia') {
    document.body.style.backgroundColor = '#f4ede0';
  } else if (tone === 'crisp') {
    document.body.style.backgroundColor = '#ffffff';
  } else {
    document.body.style.backgroundColor = '';
  }
}

export function setPaperTone(tone: PaperTone): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PAPER_TONE_KEY, tone);
    applyPaperToneToDocument(tone);
    window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
  } catch {
    // ignore storage errors
  }
}
