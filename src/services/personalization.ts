export type CursorStyle = 'system' | 'ring' | 'nib';
export type PaperTone = 'warm' | 'crisp' | 'sepia';
export type InkAccent = 'vermilion' | 'forest' | 'cobalt' | 'ochre';

export const INK_PALETTES: Record<
  InkAccent,
  { label: string; hex: string; hover: string; light: string; rgb: string }
> = {
  vermilion: {
    label: 'Vermilion',
    hex: '#c93b2b',
    hover: '#a82f21',
    light: '#faf1f0',
    rgb: '201 59 43',
  },
  forest: {
    label: 'Forest',
    hex: '#1e6b4e',
    hover: '#16523b',
    light: '#eff6f3',
    rgb: '30 107 78',
  },
  cobalt: {
    label: 'Cobalt',
    hex: '#2456c4',
    hover: '#1d459e',
    light: '#f0f4fc',
    rgb: '36 86 196',
  },
  ochre: {
    label: 'Ochre',
    hex: '#a65210',
    hover: '#87410b',
    light: '#faf3ec',
    rgb: '166 82 16',
  },
};

export type DeviceClass = 'mobile' | 'desktop';

const CURSOR_STYLE_KEY = 'paperwork_cursor_style';
const PAPER_TONE_KEY = 'paperwork_paper_tone';
const INK_ACCENT_KEY = 'paperwork_ink_accent';
const PAPER_GRAIN_KEY = 'paperwork_paper_grain';
export const PERSONALIZATION_EVENT = 'paperwork-personalization-changed';

export function getDeviceClass(): DeviceClass {
  if (typeof window === 'undefined') return 'desktop';
  const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const mobileUa = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');
  return coarsePointer || mobileUa || window.innerWidth <= 768 ? 'mobile' : 'desktop';
}

export function getDeviceScopedItem(baseKey: string, device?: DeviceClass): string | null {
  if (typeof window === 'undefined') return null;
  const cls = device ?? getDeviceClass();
  try {
    const scoped = window.localStorage.getItem(`${baseKey}:${cls}`);
    if (scoped !== null) return scoped;
    return window.localStorage.getItem(baseKey);
  } catch {
    return null;
  }
}

export function setDeviceScopedItem(baseKey: string, value: string, device?: DeviceClass): void {
  if (typeof window === 'undefined') return;
  const cls = device ?? getDeviceClass();
  try {
    window.localStorage.setItem(`${baseKey}:${cls}`, value);
  } catch {
    // ignore storage errors
  }
}

export function getCursorStyle(): CursorStyle {
  if (typeof window === 'undefined') return 'system';
  if (getDeviceClass() === 'mobile') return 'system';
  const val = getDeviceScopedItem(CURSOR_STYLE_KEY, 'desktop');
  if (val === 'system' || val === 'ring' || val === 'nib') return val;
  return 'ring';
}

export function setCursorStyle(style: CursorStyle): void {
  if (typeof window === 'undefined') return;
  setDeviceScopedItem(CURSOR_STYLE_KEY, style, 'desktop');
  window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
}

export function getPaperTone(): PaperTone {
  if (typeof window === 'undefined') return 'warm';
  const val = getDeviceScopedItem(PAPER_TONE_KEY);
  if (val === 'warm' || val === 'crisp' || val === 'sepia') return val;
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
  setDeviceScopedItem(PAPER_TONE_KEY, tone);
  applyPaperToneToDocument(tone);
  window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
}

export function getInkAccent(): InkAccent {
  if (typeof window === 'undefined') return 'vermilion';
  const val = getDeviceScopedItem(INK_ACCENT_KEY);
  if (val === 'vermilion' || val === 'forest' || val === 'cobalt' || val === 'ochre') {
    return val;
  }
  return 'vermilion';
}

export function applyInkAccentToDocument(accent: InkAccent): void {
  if (typeof document === 'undefined') return;
  const palette = INK_PALETTES[accent] || INK_PALETTES.vermilion;
  const root = document.documentElement;
  root.setAttribute('data-ink-accent', accent);
  root.style.setProperty('--ac', palette.hex);
  root.style.setProperty('--ah', palette.hover);
  root.style.setProperty('--al', palette.light);
  root.style.setProperty('--a', palette.rgb);
}

export function setInkAccent(accent: InkAccent): void {
  if (typeof window === 'undefined') return;
  setDeviceScopedItem(INK_ACCENT_KEY, accent);
  applyInkAccentToDocument(accent);
  window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
}

export function getPaperGrain(): boolean {
  if (typeof window === 'undefined') return true;
  const val = getDeviceScopedItem(PAPER_GRAIN_KEY);
  if (val === 'false') return false;
  return true;
}

export function applyPaperGrainToDocument(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-paper-grain', enabled ? 'true' : 'false');
}

export function setPaperGrain(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  setDeviceScopedItem(PAPER_GRAIN_KEY, String(enabled));
  applyPaperGrainToDocument(enabled);
  window.dispatchEvent(new CustomEvent(PERSONALIZATION_EVENT));
}

export function applyAllPersonalization(): void {
  applyPaperToneToDocument(getPaperTone());
  applyInkAccentToDocument(getInkAccent());
  applyPaperGrainToDocument(getPaperGrain());
}
