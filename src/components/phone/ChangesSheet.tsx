import React from 'react';
import { useDocumentChanges, DocumentChangeItem } from '../../hooks/useDocumentChanges';
import { CornerUpLeft, ExternalLink, CheckCircle2, ListChecks } from 'lucide-react';
import { PhoneBottomSheet } from './PhoneBottomSheet';

interface ChangesSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangesSheet: React.FC<ChangesSheetProps> = ({ isOpen, onClose }) => {
  const { totalChanges, groupedChanges } = useDocumentChanges();

  return (
    <PhoneBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Document Changes"
      icon={<ListChecks className="w-4 h-4 text-accent" />}
      isModal={true}
      initialSnap="half"
      headerRight={
        <span className="px-2 py-0.5 rounded-full text-[11px] font-sans font-bold bg-accent/15 text-accent border border-accent/30 mr-1">
          {totalChanges}
        </span>
      }
    >
      {/* Screen Reader Announcement */}
      <div className="sr-only" role="status" aria-live="polite">
        {totalChanges === 0 ? 'No changes yet.' : `${totalChanges} document changes recorded.`}
      </div>

      {/* Content Body */}
      <div className="space-y-4">
        {totalChanges === 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-paper-600 dark:text-paper-400"
          >
            <CheckCircle2 className="w-8 h-8 text-paper-400 stroke-1" />
            <p className="text-sm font-sans font-semibold text-paper-800 dark:text-paper-200">No changes yet.</p>
            <p className="text-xs font-sans text-paper-600 dark:text-paper-400 max-w-[240px]">
              Rotations, annotations, signatures, and edits will appear here.
            </p>
          </div>
        ) : (
          groupedChanges.map((group) => (
            <div key={group.pageIndex} className="space-y-1.5">
              <div className="text-[12px] font-sans font-bold text-paper-600 dark:text-paper-400 uppercase tracking-wider px-1">
                {group.pageLabel} ({group.items.length})
              </div>

              <div className="space-y-1.5">
                {group.items.map((item: DocumentChangeItem) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg bg-paper-50 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700/80 flex items-center justify-between gap-2 text-xs font-sans"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-paper-200 dark:bg-paper-700 text-paper-800 dark:text-paper-200">
                          {item.typeLabel}
                        </span>
                      </div>
                      <p className="text-paper-900 dark:text-paper-100 truncate text-xs">
                        {item.summary}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          item.onJump();
                          onClose();
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded hover:bg-paper-200 dark:hover:bg-paper-700 text-paper-700 dark:text-paper-300"
                        title="Jump to page"
                        aria-label={`Jump to page ${item.pageIndex + 1}`}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={item.onRemove}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded hover:bg-accent/15 text-paper-700 hover:text-accent dark:text-paper-300 dark:hover:text-accent"
                        title="Undo / Remove change"
                        aria-label={`Remove ${item.summary}`}
                      >
                        <CornerUpLeft className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </PhoneBottomSheet>
  );
};
