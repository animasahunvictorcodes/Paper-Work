import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useModalHistory } from '../../services/modalHistory';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: string;
  maxHeight?: string;
  historyKey?: string;
  children: React.ReactNode;
}

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
  maxHeight = 'max-h-[85dvh]',
  historyKey = 'uiSheet',
  children,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);

  useModalHistory(isOpen, onClose, historyKey);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : 'Sheet'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs select-none"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg bg-paper-50 dark:bg-paper-900 border-t-2 sm:border-2 border-paper-900 dark:border-paper-700 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col font-sans animate-float-up overflow-hidden pb-[calc(env(safe-area-inset-bottom,0px)+12px)] ${maxHeight}`}
      >
        {/* Header with Drag Handle & Close */}
        <div className="flex flex-col px-4 pt-3 pb-2 border-b border-paper-200 dark:border-paper-800 shrink-0">
          <div className="w-10 h-1 bg-paper-300 dark:bg-paper-700 rounded-full mx-auto mb-2.5 sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {title && (
                <div className="font-bold text-sm text-paper-900 dark:text-paper-100 truncate">
                  {title}
                </div>
              )}
              {description && (
                <div className="text-[11px] text-paper-500 font-sans truncate">
                  {description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sheet"
              className="p-1.5 min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-500 hover:text-paper-950 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto p-4 min-w-0" data-scroll="y">
          {children}
        </div>
      </div>
    </div>
  );
};
