import React from 'react';

interface StampBadgeProps {
  children: React.ReactNode;
  rotation?: number; // degrees, e.g. -2, 2, 3
  className?: string;
  variant?: 'accent' | 'neutral';
}

export const StampBadge: React.FC<StampBadgeProps> = ({
  children,
  rotation = -2,
  className = '',
  variant = 'accent',
}) => {
  const colorStyles =
    variant === 'accent'
      ? 'border-accent text-accent dark:border-accent-dark dark:text-accent-dark bg-accent-light/40 dark:bg-accent/10'
      : 'border-paper-800 text-paper-900 dark:border-paper-200 dark:text-paper-100 bg-paper-100 dark:bg-paper-800';

  return (
    <span
      className={`inline-flex items-center px-3 py-1 font-sans text-xs uppercase tracking-wider font-bold border-2 rounded-sm select-none transition-transform duration-200 ${colorStyles} ${className}`}
      style={{
        transform: `rotate(${rotation}deg)`,
      }}
    >
      {children}
    </span>
  );
};
