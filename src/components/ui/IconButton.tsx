import React from 'react';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string; // Mandatory for accessibility
  size?: 'sm' | 'md' | 'lg';
  variant?: 'ghost' | 'outline' | 'primary' | 'destructive';
  active?: boolean;
}

const sizeClasses = {
  sm: 'min-w-[32px] min-h-[32px] p-1 text-xs',
  md: 'min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-2 text-sm',
  lg: 'min-w-[48px] min-h-[48px] p-2.5 text-base',
};

const variantClasses = {
  ghost: 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white',
  outline: 'border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200',
  primary: 'bg-accent text-white shadow-flat-sm hover:brightness-110 active:scale-95',
  destructive: 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/20',
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      'aria-label': ariaLabel,
      size = 'md',
      variant = 'ghost',
      active = false,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={ariaLabel}
        aria-pressed={active ? true : undefined}
        className={`inline-flex items-center justify-center rounded-xl transition-all font-sans select-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:pointer-events-none shrink-0 ${
          sizeClasses[size]
        } ${variantClasses[variant]} ${
          active ? 'bg-accent/15 text-accent border border-accent/40 font-bold' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
