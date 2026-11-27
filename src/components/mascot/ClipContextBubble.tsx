import React, { useEffect, useLayoutEffect, useRef, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useMascot, ClipAnchorRect } from '../../context/MascotContext';
import { evaluateClipSituation } from '../../clip/rules';
import { markProactiveRemarkDismissed, useClipSituation } from '../../clip/situationStore';
import { useClipCommandRunner } from '../../clip/commandRunner';
import { ClipIcon } from './ClipIcon';
import { clipCopy } from '../../copy';

function toRectBox(anchor: ClipAnchorRect | null): ClipAnchorRect {
  if (anchor) return anchor;
  if (typeof window === 'undefined') {
    return { left: 20, top: 20, width: 64, height: 64 };
  }
  return {
    left: Math.max(16, window.innerWidth - 88),
    top: Math.max(16, window.innerHeight - 104),
    width: 64,
    height: 64,
  };
}

export const ClipContextBubble: React.FC = () => {
  const {
    isContextBubbleOpen,
    contextBubbleAnchorRect,
    closeContextBubble,
    isTourActive,
  } = useMascot();
  const situation = useClipSituation();
  const runCommand = useClipCommandRunner();
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState(118);
  const timerRef = useRef<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const decision = useMemo(() => evaluateClipSituation(situation), [situation]);

  // Sort tapActions by local chip usage count (most-used first, preserving original order on ties)
  const orderedTapActions = useMemo(() => {
    const counts = situation.usedChipCounts || {};
    return [...decision.tapActions]
      .map((chip, idx) => ({ chip, idx, count: counts[chip.id] || 0 }))
      .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.idx - b.idx))
      .map((entry) => entry.chip);
  }, [decision.tapActions, situation.usedChipCounts]);

  // Synchronously measure rendered bubble height before browser paint to guarantee zero overlap with Clip
  useLayoutEffect(() => {
    if (!isContextBubbleOpen || !bubbleRef.current) return;
    const h = Math.ceil(bubbleRef.current.getBoundingClientRect().height);
    if (h > 40 && Math.abs(h - measuredHeight) > 1) {
      setMeasuredHeight(h);
    }
  }, [isContextBubbleOpen, decision.contextLabel, decision.tapActions.length, decision.offerDialItDown, measuredHeight]);

  // Auto-close after ~8 seconds unless paused on hover/focus
  useEffect(() => {
    if (!isContextBubbleOpen || isPaused) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      closeContextBubble();
    }, 8000);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [isContextBubbleOpen, isPaused, closeContextBubble]);

  // Outside tap / click & Escape closes bubble
  useEffect(() => {
    if (!isContextBubbleOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (bubbleRef.current && bubbleRef.current.contains(target)) return;
      if (target?.closest('[data-clip-interactive="true"]')) return;
      closeContextBubble();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeContextBubble();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isContextBubbleOpen, closeContextBubble]);

  if (!isContextBubbleOpen || isTourActive) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const anchor = toRectBox(contextBubbleAnchorRect);
  const bubbleWidth = Math.min(308, Math.max(220, vw - 24));
  const gap = 12;

  // Prefer placing cleanly above Clip; if insufficient headroom, flip cleanly below Clip; if tight vertically, shift sideways
  const canPlaceAbove = anchor.top - measuredHeight - gap >= 12;
  const canPlaceBelow = anchor.top + anchor.height + gap + measuredHeight <= vh - 12;

  let left = anchor.left + anchor.width / 2 - bubbleWidth / 2;
  let top = anchor.top - measuredHeight - gap;

  if (canPlaceAbove) {
    top = anchor.top - measuredHeight - gap;
  } else if (canPlaceBelow) {
    top = anchor.top + anchor.height + gap;
  } else {
    const rightRoom = vw - (anchor.left + anchor.width) - 12;
    const leftRoom = anchor.left - 12;
    if (rightRoom >= bubbleWidth + gap) {
      left = anchor.left + anchor.width + gap;
    } else if (leftRoom >= bubbleWidth + gap) {
      left = anchor.left - bubbleWidth - gap;
    }
    top = Math.max(12, Math.min(vh - measuredHeight - 12, anchor.top));
  }

  left = Math.max(12, Math.min(vw - bubbleWidth - 12, left));
  top = Math.max(12, Math.min(vh - measuredHeight - 12, top));

  const subtitle =
    situation.recentError?.message ||
    (situation.exportState === 'running' && situation.exportPhase
      ? situation.exportPhase
      : decision.proactiveRemark?.speech || null);

  return (
    <div
      ref={bubbleRef}
      data-testid="clip-context-bubble"
      role="dialog"
      aria-modal="false"
      aria-label={`Clip context actions: ${decision.contextLabel}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      style={{
        position: 'fixed',
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${Math.round(bubbleWidth)}px`,
        zIndex: 72,
      }}
      className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-600 rounded-2xl shadow-2xl p-2.5 text-paper-900 dark:text-paper-100 font-sans select-none"
    >
      {/* Screen reader live announcement */}
      <div role="status" aria-live="polite" className="sr-only">
        {decision.contextLabel}
        {subtitle ? `. ${subtitle}` : ''}
      </div>

      {/* Header row: 1-line context label + 44px dismiss button */}
      <div className="flex items-center justify-between gap-2 pl-1">
        <span className="text-xs font-bold text-paper-900 dark:text-paper-100 truncate">
          {decision.contextLabel}
        </span>
        <button
          type="button"
          onClick={() => {
            if (decision.proactiveRemark) {
              markProactiveRemarkDismissed();
            }
            closeContextBubble();
          }}
          aria-label={clipCopy.labels.closeBubble}
          className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Optional single calm status line (serious/error/remark <= 12 words) */}
      {subtitle && (
        <p className="text-[11px] text-paper-600 dark:text-paper-400 px-1 pt-0.5 pb-1 leading-snug line-clamp-2">
          {subtitle}
        </p>
      )}

      {/* Optional "Dial it down?" chip after 3 consecutive dismissals */}
      {decision.offerDialItDown && (
        <div className="px-1 pt-1">
          <button
            type="button"
            data-testid="clip-dial-down-chip"
            onClick={() => runCommand('dial-down-balanced', 'dial-down')}
            className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-xs font-semibold text-paper-800 dark:text-paper-200 flex items-center justify-between gap-2 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span>{clipCopy.labels.dialItDown}</span>
            <span className="text-[11px] text-paper-500">Switch to Balanced</span>
          </button>
        </div>
      )}

      {/* Up to 3 smart action chips (>= 44px touch targets, wrap cleanly at 200% text scale) */}
      <div className="flex flex-wrap gap-1.5 pt-1.5">
        {orderedTapActions.slice(0, 3).map((chip) => (
          <button
            key={chip.id}
            type="button"
            data-testid={`clip-chip-${chip.id}`}
            onClick={() => runCommand(chip.command, chip.id)}
            className={`flex-1 min-w-[88px] min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              chip.accent
                ? 'bg-accent text-white hover:bg-accent-hover shadow-xs'
                : 'bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700'
            }`}
          >
            {chip.icon && (
              <ClipIcon
                name={chip.icon}
                className={`w-3.5 h-3.5 shrink-0 ${
                  chip.accent ? 'text-white' : 'text-paper-600 dark:text-paper-400'
                }`}
              />
            )}
            <span className="text-center leading-tight break-words">{chip.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
