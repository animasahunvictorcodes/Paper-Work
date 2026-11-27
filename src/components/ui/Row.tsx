import React from 'react';

export interface RowProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: '1' | '2' | '3' | '4' | '5' | '6' | '8';
  align?: 'start' | 'center' | 'end' | 'baseline' | 'stretch';
  justify?: 'start' | 'center' | 'end' | 'between' | 'around';
  wrap?: boolean;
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
  baseline: 'items-baseline',
  stretch: 'items-stretch',
};

const justifyMap = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  around: 'justify-around',
};

export const Row: React.FC<RowProps> = ({
  gap = '2',
  align = 'center',
  justify = 'start',
  wrap = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`flex flex-row min-w-0 ${wrap ? 'flex-wrap' : 'flex-nowrap'} ${gapMap[gap]} ${alignMap[align]} ${justifyMap[justify]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
