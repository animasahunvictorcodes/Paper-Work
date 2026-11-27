import React from 'react';
import { CheckCircle, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export interface ToastProps {
  id?: string;
  type?: 'success' | 'warning' | 'error' | 'info';
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  onDismiss?: () => void;
  className?: string;
}

const typeStyles = {
  success: 'bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 border-paper-700 dark:border-paper-300',
  error: 'bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 border-red-500/50',
  warning: 'bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 border-amber-500/50',
  info: 'bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 border-paper-700 dark:border-paper-300',
};

const iconMap = {
  success: <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />,
  error: <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />,
  info: <Info className="w-4 h-4 text-blue-400 shrink-0" />,
};

export const Toast: React.FC<ToastProps> = ({
  type = 'info',
  message,
  action,
  onDismiss,
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`min-h-[44px] max-w-sm px-3.5 py-2.5 rounded-xl border shadow-2xl flex items-center gap-3 text-xs font-sans font-medium animate-float-up pointer-events-auto select-none ${typeStyles[type]} ${className}`}
    >
      {iconMap[type]}
      <span className="flex-1 min-w-0 break-words leading-snug">{message}</span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="text-accent underline font-bold px-1 hover:brightness-125 shrink-0"
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close notification"
          className="p-1 text-current opacity-60 hover:opacity-100 rounded shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
