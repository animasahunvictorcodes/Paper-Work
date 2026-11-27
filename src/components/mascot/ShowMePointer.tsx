import React, { useEffect, useState } from 'react';
import { useMascot } from '../../context/MascotContext';

export const ShowMePointer: React.FC = () => {
  const { showMeTarget, clearShowMe, hushClip, emit } = useMascot();
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isPointerVisible, setIsPointerVisible] = useState(false);
  const [missingMessage, setMissingMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!showMeTarget) {
      setTargetRect(null);
      setIsPointerVisible(false);
      setMissingMessage(null);
      return;
    }

    const targetEl = document.querySelector(`[data-clip-target="${showMeTarget}"]`) as HTMLElement | null;

    if (!targetEl || targetEl.offsetParent === null) {
      setMissingMessage(`Control "${showMeTarget}" is currently hidden. Select its tool tab first.`);
      emit('show_me_missing', {
        expression: 'confused',
        speech: 'That control is currently hidden. Open its tab first.',
        priority: 'hint',
        duration: 3500,
      });
      const timer = setTimeout(() => {
        clearShowMe();
      }, 3500);
      return () => clearTimeout(timer);
    }

    // Scroll into view
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Calculate rect after a brief tick for smooth scroll start
    const updateRect = () => {
      const rect = targetEl.getBoundingClientRect();
      setTargetRect(rect);
      setIsPointerVisible(true);
    };

    updateRect();
    const scrollTimer = setTimeout(updateRect, 150);

    // Auto dismiss after 1.4 seconds
    const dismissTimer = setTimeout(() => {
      clearShowMe();
    }, 1500);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(dismissTimer);
    };
  }, [showMeTarget, clearShowMe, emit]);

  if (!showMeTarget) return null;

  if (missingMessage) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-xs font-sans rounded-lg shadow-flat border border-accent animate-float-up"
      >
        {missingMessage}
      </div>
    );
  }

  if (!targetRect || !isPointerVisible) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {/* High-Contrast Pulsing Highlight Ring around Target */}
      <div
        className="absolute rounded-lg border-2 border-accent ring-4 ring-accent/30 animate-pulse transition-all duration-300"
        style={{
          top: `${targetRect.top - 4}px`,
          left: `${targetRect.left - 4}px`,
          width: `${targetRect.width + 8}px`,
          height: `${targetRect.height + 8}px`,
        }}
      />

      {/* Ghost cursor pointer arrow (if motion is allowed) */}
      {!hushClip && (
        <div
          className="absolute transition-transform duration-500 ease-out"
          style={{
            top: `${Math.max(8, targetRect.top - 28)}px`,
            left: `${Math.max(8, targetRect.left + targetRect.width / 2 - 12)}px`,
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            className="text-accent drop-shadow-md animate-bounce"
          >
            <path
              d="M12 22 L12 2 M12 22 L5 15 M12 22 L19 15"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
};
