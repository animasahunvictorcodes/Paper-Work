import React, { useEffect, useState } from 'react';
import { toastManager, ToastItem } from '../../services/toastManager';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    return toastManager.subscribe((items) => {
      setToasts(items);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notifications"
      className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-[110] pointer-events-none flex flex-col items-center gap-2 max-w-[92vw] w-max select-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';
        const isSuccess = toast.type === 'success';

        let themeClasses = 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-700 dark:border-paper-300';
        if (isError) {
          themeClasses = 'bg-red-950 text-red-100 border-red-700 shadow-red-950/40';
        } else if (isWarning) {
          themeClasses = 'bg-amber-950 text-amber-100 border-amber-600 shadow-amber-950/40';
        } else if (isSuccess) {
          themeClasses = 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-accent';
        }

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-lg shadow-2xl border text-xs font-sans transition-all animate-float-up ${themeClasses}`}
          >
            {isError && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
            {isWarning && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
            {isSuccess && <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />}
            {!isError && !isWarning && !isSuccess && <Info className="w-4 h-4 text-paper-400 shrink-0" />}

            <span className="leading-snug max-w-[280px] sm:max-w-md">{toast.message}</span>

            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  toastManager.dismiss(toast.id);
                }}
                className={`ml-1.5 px-2.5 py-1 rounded text-[11px] font-bold shrink-0 transition-all ${
                  toast.action.accent
                    ? 'bg-accent text-white hover:brightness-110 shadow-flat-sm'
                    : 'bg-paper-800 text-paper-100 dark:bg-paper-200 dark:text-paper-900 hover:brightness-105'
                }`}
              >
                {toast.action.label}
              </button>
            )}

            {toast.dismissible && (
              <button
                type="button"
                onClick={() => toastManager.dismiss(toast.id)}
                className="p-1 rounded text-paper-400 hover:text-white dark:hover:text-paper-900 transition-colors shrink-0"
                aria-label="Dismiss message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </aside>
  );
};
