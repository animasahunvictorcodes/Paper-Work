import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

export interface BannerProps {
  variant?: 'info' | 'warning' | 'error' | 'success';
  title?: string;
  onDismiss?: () => void;
  className?: string;
  children: React.ReactNode;
}

const variantStyles = {
  info: 'bg-blue-500/10 border-blue-500/30 text-blue-900 dark:text-blue-200',
  warning: 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200',
  error: 'bg-red-500/10 border-red-500/30 text-red-900 dark:text-red-200',
  success: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200',
};

const iconMap = {
  info: <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />,
  error: <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />,
  success: <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />,
};

export const Banner: React.FC<BannerProps> = ({
  variant = 'info',
  title,
  onDismiss,
  className = '',
  children,
}) => {
  return (
    <div
      role="alert"
      className={`w-full min-w-0 p-3 rounded-xl border flex items-start gap-3 text-xs font-sans transition-all select-none ${variantStyles[variant]} ${className}`}
    >
      {iconMap[variant]}
      <div className="flex-1 min-w-0 space-y-0.5">
        {title && <div className="font-bold tracking-tight">{title}</div>}
        <div className="leading-relaxed font-sans opacity-90 break-words">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss banner"
          className="p-1 -mr-1 text-current opacity-60 hover:opacity-100 rounded-lg shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
