import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from './Dialog';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  historyKey?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  historyKey = 'confirmDialog',
  onConfirm,
  onCancel,
}) => {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      maxWidth="max-w-sm"
      historyKey={historyKey}
    >
      <div className="space-y-4 font-sans">
        <div className="flex items-start gap-2.5 text-xs text-paper-700 dark:text-paper-300 leading-relaxed">
          {destructive && (
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          )}
          <p>{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-800"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold text-white shadow-flat-sm ${
              destructive
                ? 'bg-accent hover:bg-accent-hover'
                : 'bg-paper-900 dark:bg-paper-100 dark:text-paper-900 hover:opacity-90'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
};
