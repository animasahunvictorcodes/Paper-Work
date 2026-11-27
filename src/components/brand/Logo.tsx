import React from 'react';

interface LogoProps {
  variant?: 'full' | 'mark' | 'compact';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  interactive?: boolean;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  interactive = true,
}) => {
  // Size dimensions for the icon mark
  const iconSizes = {
    sm: { width: 24, height: 28, strokeWidth: 2 },
    md: { width: 32, height: 38, strokeWidth: 2.2 },
    lg: { width: 40, height: 48, strokeWidth: 2.5 },
    xl: { width: 56, height: 66, strokeWidth: 3 },
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-4xl',
  };

  const dim = iconSizes[size] || iconSizes.md;

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none ${
        interactive ? 'group cursor-pointer' : ''
      } ${className}`}
    >
      {/* Vector Paper Logo Mark */}
      <div
        className={`relative flex items-center justify-center shrink-0 transition-transform duration-200 ${
          interactive ? 'group-hover:rotate-[-3deg] group-hover:scale-105' : ''
        }`}
        style={{ width: `${dim.width}px`, height: `${dim.height}px` }}
      >
        <svg
          width={dim.width}
          height={dim.height}
          viewBox="0 0 32 38"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-sm"
        >
          {/* Main Paper Sheet with Folded Corner */}
          {/* Coordinates: Top-left (3,3), Top-right before fold (20,3), Corner cut (29,12), Bottom-right (29,35), Bottom-left (3,35) */}
          <path
            d="M3 3H20L29 12V35H3V3Z"
            className="fill-paper-100 dark:fill-paper-800 stroke-paper-900 dark:stroke-paper-100"
            strokeWidth={dim.strokeWidth}
            strokeLinejoin="round"
          />

          {/* Folded Corner Flap with Brand Accent Fill */}
          <path
            d="M20 3V12H29L20 3Z"
            className="fill-accent stroke-paper-900 dark:stroke-paper-100"
            strokeWidth={dim.strokeWidth}
            strokeLinejoin="round"
          />

          {/* Mascot Clip's Friendly Eyes (Subtle signature personality) */}
          <circle cx="11.5" cy="18" r="1.6" className="fill-paper-900 dark:fill-paper-100" />
          <circle cx="19.5" cy="18" r="1.6" className="fill-paper-900 dark:fill-paper-100" />

          {/* Document Content Lines */}
          <line
            x1="8"
            y1="24"
            x2="23"
            y2="24"
            className="stroke-paper-400 dark:stroke-paper-600"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="8"
            y1="28.5"
            x2="17"
            y2="28.5"
            className="stroke-paper-400 dark:stroke-paper-600"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Typography */}
      {variant !== 'mark' && (
        <span
          className={`font-black tracking-tight leading-none text-paper-900 dark:text-paper-100 ${textSizes[size]}`}
        >
          <span>Paper</span>
          <span className="text-paper-900 dark:text-paper-100 ml-1">Work</span>
          <span className="text-accent text-lg leading-none font-black ml-0.5">.</span>
        </span>
      )}
    </div>
  );
};
