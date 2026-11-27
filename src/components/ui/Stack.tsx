import React from 'react';

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: '1' | '2' | '3' | '4' | '5' | '6' | '8';
  align?: 'start' | 'center' | 'end' | 'stretch';
  justify?: 'start' | 'center' | 'end' | 'between';
  divider?: boolean;
}

const gapMap = {
  '1': 'gap-1',
  '2': 'gap-2',
  '3': 'gap-3',
  '4': 'gap-4',
  '5': 'gap-5',
  '6': 'gap-6',
  '8': 'gap-8',
};

const alignMap = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

const justifyMap = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
};

export const Stack: React.FC<StackProps> = ({
  gap = '3',
  align = 'stretch',
  justify = 'start',
  divider = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`flex flex-col min-w-0 ${gapMap[gap]} ${alignMap[align]} ${justifyMap[justify]} ${
        divider ? 'divide-y divide-paper-200 dark:divide-paper-800' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
