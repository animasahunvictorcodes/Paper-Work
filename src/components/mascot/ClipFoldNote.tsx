import React, { useEffect, useRef } from 'react';
import { X, Sparkles, FileText } from 'lucide-react';
import { useMascot } from '../../context/MascotContext';
import { useModalHistory } from '../../services/modalHistory';

interface ClipFoldNoteProps {
  factText?: string;
  tipText?: string;
  onClose: () => void;
}

export const ClipFoldNote: React.FC<ClipFoldNoteProps> = ({ factText, tipText, onClose }) => {
  const noteRef = useRef<HTMLDivElement>(null);
  const { hushClip } = useMascot();

  // Mobile back gesture dismisses the fold note
  useModalHistory(true, onClose, 'clipFoldNote');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={noteRef}
        role="note"
        aria-label="Clip's unfolded note"
        className="fixed inset-x-4 top-20 z-50 max-w-sm mx-auto md:absolute md:inset-auto md:top-full md:mt-2 md:right-0 md:w-64 p-3 bg-amber-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-600 rounded-xl md:rounded-lg shadow-2xl md:shadow-flat text-left select-none animate-float-up"
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-paper-300 dark:border-paper-700">
          <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-accent">
            {tipText ? <Sparkles className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            <span>{tipText ? 'Clip\'s Tool Tip' : 'Verified PDF Fact'}</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Refold note"
            className="p-1 rounded text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        </div>

        <p className="mt-2 text-xs font-sans font-medium text-paper-800 dark:text-paper-200 leading-relaxed">
          {tipText || factText || 'PDF stands for Portable Document Format.'}
        </p>

        <div className="mt-2.5 pt-1.5 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-[10px] font-sans text-paper-500">
          <span>Tap outside or Esc to refold</span>
          <button
            onClick={onClose}
            className="hover:text-accent underline font-semibold transition-colors py-1 px-1.5"
          >
            Refold
          </button>
        </div>
      </div>
    </>
  );
};
