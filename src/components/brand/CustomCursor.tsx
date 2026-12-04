import React, { useEffect, useState } from 'react';
import {
  CursorStyle,
  INK_PALETTES,
  PERSONALIZATION_EVENT,
  applyAllPersonalization,
  getCursorStyle,
  getInkAccent,
} from '../../services/personalization';

function buildCursorSvgs(accent: string) {
  const enc = (svg: string) => encodeURIComponent(svg);

  return {
    ringDefault: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.5" fill="none" stroke="#ffffff" stroke-opacity="0.72" stroke-width="2.5"/><circle cx="14" cy="14" r="10.5" fill="none" stroke="#1c1917" stroke-opacity="0.78" stroke-width="1.5"/><circle cx="14" cy="14" r="2.6" fill="${accent}"/></svg>`
    ),
    ringPointer: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="1.9"/><circle cx="16" cy="16" r="3" fill="${accent}"/></svg>`
    ),
    nibDefault: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 3L19 10L12 13L9 20L4 3Z" fill="#faf9f6" stroke="#1c1917" stroke-width="1.8" stroke-linejoin="round"/><circle cx="5.5" cy="4.5" r="1.7" fill="${accent}"/></svg>`
    ),
    nibPointer: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 3L19 10L12 13L9 20L4 3Z" fill="${accent}" stroke="#1c1917" stroke-width="1.6" stroke-linejoin="round"/><circle cx="5.5" cy="4.5" r="1.7" fill="#faf9f6"/></svg>`
    ),
    textBeam: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M9 4H15M9 20H15M12 4V20" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/><path d="M9 4H15M9 20H15M12 4V20" stroke="#1c1917" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="${accent}"/></svg>`
    ),
    grab: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="9.5" fill="#faf9f6" fill-opacity="0.88" stroke="#1c1917" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="13" cy="13" r="2.5" fill="${accent}"/></svg>`
    ),
    grabbing: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="#1c1917"/></svg>`
    ),
    crosshair: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M14 3V10M14 18V25M3 14H10M18 14H25" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><path d="M14 3V10M14 18V25M3 14H10M18 14H25" stroke="#1c1917" stroke-width="1.6" stroke-linecap="round"/><circle cx="14" cy="14" r="2.2" fill="${accent}"/></svg>`
    ),
    colResize: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><path d="M13 4V22M8 9L4 13L8 17M18 9L22 13L18 17" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 4V22M8 9L4 13L8 17M18 9L22 13L18 17" fill="none" stroke="${accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    ),
    disabled: enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="8.5" fill="#faf9f6" fill-opacity="0.8" stroke="#78716c" stroke-width="1.6"/><path d="M7.5 18.5L18.5 7.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/></svg>`
    ),
  };
}

/**
 * Hardware-composited multi-state custom cursor (0ms lag, 0% CPU pointer tracking)
 * with state-specific SVGs (pointer, text, grab, grabbing, crosshair, resize, disabled)
 * and lightweight click ink-ripple feedback.
 * Automatically disabled on touch devices, reduced motion, and Lite mode.
 */
export const CustomCursor: React.FC = () => {
  const [styleMode, setStyleMode] = useState<CursorStyle>('system');
  const [accentHex, setAccentHex] = useState<string>(INK_PALETTES.vermilion.hex);
  const [enabled, setEnabled] = useState(false);
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncPreferences = () => {
      applyAllPersonalization();
      const finePointer = window.matchMedia?.('(pointer: fine) and (hover: hover)').matches ?? false;
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const liteMode = document.documentElement.getAttribute('data-lite-mode') === 'true';
      const chosen = getCursorStyle();
      const accent = INK_PALETTES[getInkAccent()]?.hex || INK_PALETTES.vermilion.hex;
      setStyleMode(chosen);
      setAccentHex(accent);
      setEnabled(finePointer && !reducedMotion && !liteMode && chosen !== 'system');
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

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    let timer: number | undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      setRipple({ id: Date.now(), x: e.clientX, y: e.clientY });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setRipple(null), 340);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [enabled]);

  if (!enabled) return null;

  const svgs = buildCursorSvgs(accentHex);

  const baseCursor =
    styleMode === 'ring'
      ? `url("data:image/svg+xml,${svgs.ringDefault}") 14 14, auto`
      : `url("data:image/svg+xml,${svgs.nibDefault}") 4 3, auto`;

  const pointerCursor =
    styleMode === 'ring'
      ? `url("data:image/svg+xml,${svgs.ringPointer}") 16 16, pointer`
      : `url("data:image/svg+xml,${svgs.nibPointer}") 4 3, pointer`;

  const textCursor = `url("data:image/svg+xml,${svgs.textBeam}") 12 12, text`;
  const grabCursor = `url("data:image/svg+xml,${svgs.grab}") 13 13, grab`;
  const grabbingCursor = `url("data:image/svg+xml,${svgs.grabbing}") 12 12, grabbing`;
  const crosshairCursor = `url("data:image/svg+xml,${svgs.crosshair}") 14 14, crosshair`;
  const colResizeCursor = `url("data:image/svg+xml,${svgs.colResize}") 13 13, col-resize`;
  const disabledCursor = `url("data:image/svg+xml,${svgs.disabled}") 13 13, not-allowed`;

  return (
    <>
      <style>{`
        html, body {
          cursor: ${baseCursor};
        }
        a, button, [role="button"], [role="menuitem"], [role="radio"], select, label[for], [data-clip-interactive="true"], .cursor-pointer {
          cursor: ${pointerCursor} !important;
        }
        input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="number"], textarea, [contenteditable="true"], .cursor-text {
          cursor: ${textCursor} !important;
        }
        [draggable="true"], .cursor-grab {
          cursor: ${grabCursor} !important;
        }
        .cursor-grab:active, .cursor-grabbing {
          cursor: ${grabbingCursor} !important;
        }
        .cursor-crosshair {
          cursor: ${crosshairCursor} !important;
        }
        .cursor-col-resize {
          cursor: ${colResizeCursor} !important;
        }
        button:disabled, [aria-disabled="true"], .cursor-not-allowed {
          cursor: ${disabledCursor} !important;
        }
        [data-paper-grain="true"] .pw-workspace-surface {
          background-image: radial-gradient(rgba(120, 113, 108, 0.14) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        @keyframes pwInkRipple {
          0% { transform: translate(-50%, -50%) scale(0.35); opacity: 0.7; }
          100% { transform: translate(-50%, -50%) scale(1.7); opacity: 0; }
        }
        .pw-ink-ripple {
          animation: pwInkRipple 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>
      {ripple && (
        <div
          key={ripple.id}
          aria-hidden="true"
          className="pw-ink-ripple fixed pointer-events-none z-[9999] w-6 h-6 rounded-full border-2 border-accent"
          style={{ left: ripple.x, top: ripple.y }}
        />
      )}
    </>
  );
};
