import React from 'react';

export interface ListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export const ListItem: React.FC<ListItemProps> = ({
  icon,
  trailing,
  active = false,
  disabled = false,
  onClick,
  className = '',
  children,
  ...props
}) => {
  const isInteractive = Boolean(onClick) && !disabled;

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={isInteractive ? onClick : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick!();
              }
            }
          : undefined
      }
      aria-disabled={disabled ? true : undefined}
      className={`min-h-[48px] sm:min-h-[40px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 text-xs font-sans transition-all select-none min-w-0 ${
        isInteractive
          ? 'cursor-pointer hover:bg-paper-200/80 dark:hover:bg-paper-800/80 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-accent'
          : ''
      } ${
        active
          ? 'bg-accent/10 dark:bg-accent/20 border border-accent/40 text-accent font-bold'
          : 'text-paper-900 dark:text-paper-100'
      } ${disabled ? 'opacity-40 pointer-events-none' : ''} ${className}`}
      {...props}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {icon && <span className="shrink-0 text-paper-500">{icon}</span>}
        <div className="min-w-0 flex-1 truncate">{children}</div>
      </div>
      {trailing && <div className="shrink-0 text-paper-400 dark:text-paper-500">{trailing}</div>}
    </div>
  );
};
