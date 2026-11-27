import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Mascot } from './Mascot';
import { useMascot } from '../../context/MascotContext';
import { X } from 'lucide-react';
import { evaluateClipSituation } from '../../clip/rules';
import {
  markProactiveRemarkDismissed,
  markProactiveRemarkShown,
  useClipSituation,
} from '../../clip/situationStore';

export const ScrollCompanionClip: React.FC = () => {
  const {
    hushClip,
    isContextBubbleOpen,
    isClipMenuOpen,
    openContextBubble,
    openClipMenu,
  } = useMascot();
  const situation = useClipSituation();

  const [dismissedRemarkId, setDismissedRemarkId] = useState<string | null>(null);
  const [activeRemark, setActiveRemark] = useState<{ id: string; speech: string } | null>(null);
  const [nudge, setNudge] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const lastRemarkShownIdRef = useRef<string | null>(null);
  const touchTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const decision = useMemo(() => evaluateClipSituation(situation), [situation]);

  // Listen to directional nudge / reset events from ClipMenu
  useEffect(() => {
    const onMove = (e: Event) => {
      const dir = (e as CustomEvent<{ dir?: string }>).detail?.dir;
      const step = 36;
      setNudge((prev) => {
        if (dir === 'reset') return { x: 0, y: 0 };
        const maxX = typeof window !== 'undefined' ? Math.max(0, window.innerWidth - 96) : 240;
        const maxY = typeof window !== 'undefined' ? Math.max(0, window.innerHeight - 140) : 320;
        if (dir === 'left') return { ...prev, x: Math.max(-maxX, prev.x - step) };
        if (dir === 'right') return { ...prev, x: Math.min(0, prev.x + step) };
        if (dir === 'up') return { ...prev, y: Math.max(-maxY, prev.y - step) };
        if (dir === 'down') return { ...prev, y: Math.min(0, prev.y + step) };
        return prev;
      });
    };
    window.addEventListener('clip-move-direction', onMove);
    return () => window.removeEventListener('clip-move-direction', onMove);
  }, []);

  // Proactive remark display governed strictly by rateLimiter + max-2-shows memory
  useEffect(() => {
    if (hushClip || isContextBubbleOpen || isClipMenuOpen) {
      setActiveRemark(null);
      return;
    }

    const candidate = decision.proactiveRemark;
    if (!candidate || candidate.id === dismissedRemarkId) {
      return;
    }
    if (lastRemarkShownIdRef.current === candidate.id) {
      return;
    }

    const delayTimer = window.setTimeout(() => {
      lastRemarkShownIdRef.current = candidate.id;
      setActiveRemark({ id: candidate.id, speech: candidate.speech });
      markProactiveRemarkShown(candidate.id);
    }, 450);

    return () => window.clearTimeout(delayTimer);
  }, [decision.proactiveRemark, dismissedRemarkId, hushClip, isContextBubbleOpen, isClipMenuOpen]);

  // Auto-hide proactive bubble after 5.5s
  useEffect(() => {
    if (!activeRemark) return;
    const hideTimer = window.setTimeout(() => {
      setActiveRemark(null);
    }, 5500);
    return () => window.clearTimeout(hideTimer);
  }, [activeRemark]);

  const handleDismissRemark = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeRemark) {
      setDismissedRemarkId(activeRemark.id);
      markProactiveRemarkDismissed();
    }
    setActiveRemark(null);
  };

  const handleClipClick = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    setActiveRemark(null);
    openContextBubble(containerRef.current);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveRemark(null);
    openClipMenu(containerRef.current);
  };

  const handleTouchStart = () => {
    longPressFiredRef.current = false;
    touchTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setActiveRemark(null);
      openClipMenu(containerRef.current, { fromLongPress: true });
    }, 450);
  };

  const cancelTouchTimer = () => {
    if (touchTimerRef.current) {
      window.clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="floating-marketing-clip"
      style={{
        transform: `translate3d(${nudge.x}px, ${nudge.y}px, 0)`,
      }}
      className="fixed bottom-6 right-6 z-30 flex flex-col items-end gap-2 pointer-events-none select-none transition-transform duration-150"
    >
      {/* Rate-limited Proactive Remark Bubble (at most 12 words, dismissible; absolute so zero CLS) */}
      {activeRemark && !hushClip && !isContextBubbleOpen && !isClipMenuOpen && (
        <div
          role="status"
          aria-live="polite"
          data-testid="clip-proactive-remark"
          style={{ position: 'absolute', bottom: '100%', right: 0, marginBottom: '8px', width: 'max-content', maxWidth: '280px' }}
          className="hidden md:block pointer-events-auto bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border border-paper-700 dark:border-paper-300 py-1.5 px-3 rounded-xl shadow-xl text-xs font-sans font-medium leading-snug"
        >
          <div className="flex items-start justify-between gap-2">
            <span>{activeRemark.speech}</span>
            <button
              type="button"
              onClick={handleDismissRemark}
              className="text-paper-400 hover:text-accent p-0.5 rounded focus-visible:ring-2 focus-visible:ring-accent"
              title="Dismiss remark"
              aria-label="Dismiss remark"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Clip companion trigger (>= 48x48 touch target) */}
      <div
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchEnd={cancelTouchTimer}
        onTouchCancel={cancelTouchTimer}
        onTouchMove={cancelTouchTimer}
        className="pointer-events-auto rounded-full p-1 bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 shadow-lg"
      >
        <Mascot
          state={decision.ambientPose}
          prop={decision.prop}
          pointDirection={decision.pointDirection}
          size={48}
          interactive
          showSpeech={false}
          onClick={() => handleClipClick()}
        />
      </div>
    </div>
  );
};
