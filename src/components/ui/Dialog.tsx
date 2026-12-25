import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useModalHistory } from '../../services/modalHistory';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: string;
  maxWidth?: string;
  historyKey?: string;
  children: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  maxWidth = 'max-w-md',
  historyKey = 'uiDialog',
  children,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);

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
      aria-label={typeof title === 'string' ? title : 'Dialog'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-backdrop-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidth} max-w-[calc(100dvw-32px)] max-h-[calc(100dvh-32px)] bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl shadow-2xl flex flex-col font-sans animate-dialog-in overflow-hidden`}
      >
        {/* Header */}
        {(title || description) && (
          <div className="flex items-center justify-between px-4 py-3 border-b border-paper-200 dark:border-paper-800 shrink-0">
            <div className="min-w-0 flex-1 pr-2">
              {title && (
                <h3 className="font-bold text-sm text-paper-900 dark:text-paper-100 truncate">
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-[11px] text-paper-500 font-sans truncate">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-500 hover:text-paper-950 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 min-w-0" data-scroll="y">
          {children}
        </div>
      </div>
    </div>
  );
};
