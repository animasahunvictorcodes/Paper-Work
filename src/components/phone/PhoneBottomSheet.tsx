import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useModalHistory } from '../../services/modalHistory';

export type SheetSnapPoint = 'half' | 'full';

export interface PhoneBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  isModal?: boolean; // false for interactive tools (canvas stays interactive), true for dialogs
  initialSnap?: SheetSnapPoint;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
  className?: string;
}

export const PhoneBottomSheet: React.FC<PhoneBottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  icon,
  isModal = false,
  initialSnap = 'half',
  children,
  headerRight,
  className = '',
}) => {
  const [snap, setSnap] = useState<SheetSnapPoint>(initialSnap);
  const [keyboardOffset, setKeyboardOffset] = useState<number>(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const wasOpenRef = useRef(false);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  // Reset snap point whenever sheet opens or tool's initialSnap changes
  useEffect(() => {
    setSnap(initialSnap);
  }, [initialSnap, isOpen]);

  // History back-gesture interception for Android and iOS
  const historyKey = `phone-sheet-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  useModalHistory(isOpen, onClose, historyKey);

  // Focus management: save focus on open, restore only when transitioning open -> closed
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      previousActiveElement.current = document.activeElement as HTMLElement | null;
      requestAnimationFrame(() => {
        sheetRef.current?.focus();
      });
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      previousActiveElement.current?.focus();
    }
  }, [isOpen]);

  // Visual Viewport tracking for virtual keyboard docking
  useEffect(() => {
    if (!isOpen) return;

    const vv = window.visualViewport;
    if (!vv) return;

    const handleViewportChange = () => {
      const offset = Math.max(0, window.innerHeight - vv.height - (vv.offsetTop || 0));
      setKeyboardOffset(offset);
    };

    vv.addEventListener('resize', handleViewportChange);
    vv.addEventListener('scroll', handleViewportChange);
    handleViewportChange();

    return () => {
      vv.removeEventListener('resize', handleViewportChange);
      vv.removeEventListener('scroll', handleViewportChange);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Drag handle touch/pointer logic
  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartY.current = e.clientY;
    didDragRef.current = false;
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const deltaY = e.clientY - dragStartY.current;
    dragStartY.current = null;

    if (Math.abs(deltaY) > 10) {
      didDragRef.current = true;
    }

    if (deltaY < -40) {
      // Swiped UP -> expand to 85% full snap
      setSnap('full');
    } else if (deltaY > 40) {
      // Swiped DOWN
      if (snap === 'full') {
        // From 85% full snap down to 40% half snap
        setSnap('half');
      } else {
        // From 40% half snap down to close
        onClose();
      }
    }
  };

  const handlePointerCancel = () => {
    dragStartY.current = null;
    didDragRef.current = false;
  };

  const toggleSnap = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    setSnap((prev) => (prev === 'half' ? 'full' : 'half'));
  };

  return (
    <div
      role={isModal ? 'dialog' : 'region'}
      aria-modal={isModal ? 'true' : 'false'}
      aria-label={title}
      className={`fixed inset-0 ${isModal ? 'z-50' : 'z-40'} flex flex-col justify-end select-none animate-fade-in ${
        isModal ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Backdrop (Modal only: intercepts touches; Non-modal: transparent, pointer-events-none) */}
      {isModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity pointer-events-auto"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sheet Container (Snap points: ~40% half and ~85% full) */}
      <div
        ref={sheetRef}
        tabIndex={-1}
        className={`relative z-10 w-full flex flex-col bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-700 rounded-t-2xl shadow-2xl overflow-hidden animate-float-up pointer-events-auto transition-[height] duration-200 ease-out focus:outline-none ${
          snap === 'half' ? 'h-[40dvh] max-h-[40dvh]' : 'h-[85dvh] max-h-[85dvh]'
        } ${className}`}
        style={{
          bottom: `${keyboardOffset}px`,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Drag Handle: Swipe to snap, tap to toggle */}
        <div
          role="button"
          tabIndex={0}
          aria-label={`Toggle sheet height between 40% and 85%. Currently ${snap === 'half' ? '40%' : '85%'}.`}
          onClick={toggleSnap}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          className="w-full flex flex-col items-center justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none shrink-0"
        >
          <div className="w-12 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
        </div>

        {/* Sheet Header */}
        <div className="px-4 py-2 border-b border-paper-200 dark:border-paper-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-accent shrink-0">{icon}</span>}
            <h2 className="text-sm font-sans font-bold text-paper-900 dark:text-paper-100 truncate">
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerRight}

            {/* Close Button: 44px minimum touch target */}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-paper-600 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
              aria-label="Close sheet"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3">
          {children}
        </div>
      </div>
    </div>
  );
};
