import React from 'react';

export interface ToolbarProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  sticky?: boolean;
}

const sizeMap = {
  sm: 'min-h-[36px]',
  md: 'min-h-[44px]',
  lg: 'min-h-[48px]',
};

export const Toolbar: React.FC<ToolbarProps> = ({
  size = 'md',
  sticky = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      role="toolbar"
      className={`w-full flex items-center min-w-0 ${sizeMap[size]} px-3 py-1.5 bg-paper-100/90 dark:bg-paper-900/90 border-b border-paper-300 dark:border-paper-800 ${
        sticky ? 'sticky top-0 z-40 backdrop-blur-xs' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
