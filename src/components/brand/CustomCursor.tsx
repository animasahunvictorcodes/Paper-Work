import React, { useEffect, useState } from 'react';
import {
  CursorStyle,
  PERSONALIZATION_EVENT,
  applyPaperToneToDocument,
  getCursorStyle,
  getPaperTone,
} from '../../services/personalization';

const RING_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.5" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2.5"/><circle cx="14" cy="14" r="10.5" fill="none" stroke="#1c1917" stroke-opacity="0.75" stroke-width="1.5"/><circle cx="14" cy="14" r="2.6" fill="#c53a27"/></svg>`
);

const RING_POINTER_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#c53a27" fill-opacity="0.12" stroke="#c53a27" stroke-width="1.8"/><circle cx="16" cy="16" r="2.8" fill="#c53a27"/></svg>`
);

const NIB_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 3L19 10L12 13L9 20L4 3Z" fill="#faf9f6" stroke="#1c1917" stroke-width="1.8" stroke-linejoin="round"/><circle cx="5.5" cy="4.5" r="1.7" fill="#c53a27"/></svg>`
);

const NIB_POINTER_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 3L19 10L12 13L9 20L4 3Z" fill="#c53a27" stroke="#1c1917" stroke-width="1.6" stroke-linejoin="round"/><circle cx="5.5" cy="4.5" r="1.7" fill="#faf9f6"/></svg>`
);

/**
 * Hardware-composited custom cursor (0ms lag, 0% CPU, zero JS pointer/rAF loops).
 * Automatically disabled on touch devices, reduced motion, and Lite mode.
 */
export const CustomCursor: React.FC = () => {
  const [styleMode, setStyleMode] = useState<CursorStyle>('system');
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncPreferences = () => {
      const finePointer = window.matchMedia?.('(pointer: fine) and (hover: hover)').matches ?? false;
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const liteMode = document.documentElement.getAttribute('data-lite-mode') === 'true';
      const chosen = getCursorStyle();
      setStyleMode(chosen);
      setEnabled(finePointer && !reducedMotion && !liteMode && chosen !== 'system');
      applyPaperToneToDocument(getPaperTone());
    };

    syncPreferences();
    window.addEventListener(PERSONALIZATION_EVENT, syncPreferences);
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', syncPreferences);

    return () => {
      window.removeEventListener(PERSONALIZATION_EVENT, syncPreferences);
      mq?.removeEventListener?.('change', syncPreferences);
    };
  }, []);

  if (!enabled) return null;

  const baseCursor =
    styleMode === 'ring'
      ? `url("data:image/svg+xml,${RING_SVG}") 14 14, auto`
      : `url("data:image/svg+xml,${NIB_SVG}") 4 3, auto`;

  const pointerCursor =
    styleMode === 'ring'
      ? `url("data:image/svg+xml,${RING_POINTER_SVG}") 16 16, pointer`
      : `url("data:image/svg+xml,${NIB_POINTER_SVG}") 4 3, pointer`;

  return (
    <style>{`
      html, body {
        cursor: ${baseCursor};
      }
      a, button, [role="button"], select, label[for], [data-clip-interactive="true"] {
        cursor: ${pointerCursor} !important;
      }
      input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="number"], textarea, [contenteditable="true"] {
        cursor: text !important;
      }
    `}</style>
  );
};
