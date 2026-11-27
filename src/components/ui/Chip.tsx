import React from 'react';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  variant?: 'neutral' | 'accent' | 'success' | 'warning';
  icon?: React.ReactNode;
}

const variantStyles = {
  neutral:
    'bg-paper-200/70 dark:bg-paper-800/70 text-paper-800 dark:text-paper-200 border-paper-300 dark:border-paper-700 hover:bg-paper-300 dark:hover:bg-paper-700',
  accent:
    'bg-accent/10 text-accent border-accent/30 hover:bg-accent/20',
  success:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20',
  warning:
    'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20',
};

export const Chip: React.FC<ChipProps> = ({
  active = false,
  variant = 'neutral',
  icon,
  className = '',
  children,
  ...props
}) => {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 min-h-[32px] sm:min-h-[28px] px-3 py-1 rounded-full text-xs font-sans font-medium border transition-all shrink-0 max-w-full overflow-hidden select-none focus-visible:ring-2 focus-visible:ring-accent ${
        variantStyles[variant]
      } ${
        active
          ? '!bg-accent !text-white !border-accent shadow-flat-sm font-bold scale-[1.02]'
          : ''
      } ${className}`}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="truncate min-w-0" title={typeof children === 'string' ? children : undefined}>
        {children}
      </span>
    </button>
  );
};
