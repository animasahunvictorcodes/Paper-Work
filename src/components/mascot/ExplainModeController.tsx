import React, { useEffect, useState, useRef } from 'react';
import { useMascot } from '../../context/MascotContext';
import { Compass, X, Check } from 'lucide-react';

interface PopoverInfo {
  text: string;
  rect: DOMRect;
  targetEl: HTMLElement;
}

export const ExplainModeController: React.FC = () => {
  const { isExplainMode, toggleExplainMode } = useMascot();
  const [popover, setPopover] = useState<PopoverInfo | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Apply cursor: help and active outline styles
  useEffect(() => {
    if (!isExplainMode) {
      setPopover(null);
      document.body.classList.remove('clip-explain-active');
      return;
    }

    document.body.classList.add('clip-explain-active');

    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('[data-clip-explain]') as HTMLElement | null;
      if (target) {
        e.preventDefault();
        e.stopPropagation();
        const text = target.getAttribute('data-clip-explain');
        if (text) {
          const rect = target.getBoundingClientRect();
          setPopover({ text, rect, targetEl: target });
        }
      } else if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (popover) {
          setPopover(null);
        } else {
          toggleExplainMode();
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        const active = document.activeElement as HTMLElement | null;
        const target = active?.closest('[data-clip-explain]') as HTMLElement | null;
        if (target && target.getAttribute('data-clip-explain')) {
          e.preventDefault();
          const text = target.getAttribute('data-clip-explain')!;
          const rect = target.getBoundingClientRect();
          setPopover({ text, rect, targetEl: target });
        }
      }
    };

    window.addEventListener('click', handleClick, true);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.body.classList.remove('clip-explain-active');
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isExplainMode, popover, toggleExplainMode]);

  if (!isExplainMode) return null;

  return (
    <>
      {/* Floating Mode Indicator Badge */}
      <aside
        aria-label="Explain mode status"
        className="fixed top-18 right-6 z-50 flex items-center gap-3 px-4 py-2 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 rounded-full shadow-flat border-2 border-accent text-xs font-sans select-none animate-float-up"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-accent animate-ping" />
        <Compass className="w-4 h-4 text-accent" />
        <span className="font-bold">Explain Mode: Click any outlined control</span>
        <button
          onClick={toggleExplainMode}
          className="ml-2 px-2 py-0.5 rounded bg-accent text-white hover:bg-accent-hover text-[11px] font-bold transition-colors"
          title="Exit Explain Mode (Esc)"
        >
          Exit (Esc)
        </button>
      </aside>

      {/* Popover Description */}
      {popover && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-label="Feature explanation"
          className="fixed z-50 p-3 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-100 rounded-xl shadow-flat max-w-xs text-xs font-sans text-paper-900 dark:text-paper-100 animate-float-up select-none"
          style={{
            top: `${Math.min(window.innerHeight - 120, Math.max(16, popover.rect.bottom + 8))}px`,
            left: `${Math.min(window.innerWidth - 320, Math.max(16, popover.rect.left))}px`,
          }}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="font-sans font-bold text-accent text-[11px] uppercase tracking-wider flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" /> What is this?
            </span>
            <button
              onClick={() => setPopover(null)}
              className="p-0.5 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
              aria-label="Close popover"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-sm font-medium leading-snug mb-3">
            {popover.text}
          </p>
          <div className="flex items-center justify-end gap-2 pt-1 border-t border-paper-200 dark:border-paper-800">
            <button
              onClick={() => setPopover(null)}
              className="px-2.5 py-1 rounded bg-paper-200 dark:bg-paper-800 hover:bg-accent hover:text-white text-xs font-sans font-semibold transition-colors flex items-center gap-1"
            >
              <Check className="w-3 h-3" /> Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
