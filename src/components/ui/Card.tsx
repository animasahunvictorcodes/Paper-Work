import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'flat' | 'raised' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-2.5',
  md: 'p-4',
  lg: 'p-6',
};

const variantMap = {
  flat: 'bg-paper-100/60 dark:bg-paper-900/60 border border-paper-300 dark:border-paper-800',
  raised: 'bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 shadow-lg',
  interactive: 'bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 hover:border-accent hover:shadow-flat cursor-pointer transition-all active:scale-[0.99]',
};

export const Card: React.FC<CardProps> = ({
  variant = 'flat',
  padding = 'md',
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`min-w-0 rounded-2xl ${paddingMap[padding]} ${variantMap[variant]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
