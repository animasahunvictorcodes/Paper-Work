import React, { useState, useRef } from 'react';
import { useCollisionPosition, Placement } from '../../utils/collisionPositioning';

export interface TooltipProps {
  content: React.ReactNode;
  placement?: Placement;
  offset?: number;
  delayMs?: number;
  children: React.ReactElement;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  placement = 'top',
  offset = 6,
  delayMs = 200,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const anchorRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const pos = useCollisionPosition(anchorRef, tooltipRef, { placement, offset }, isOpen);

  const show = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setIsOpen(true), delayMs);
  };

  const hide = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(false);
  };

  if (!content) return children;

  return (
    <>
      {React.cloneElement(children, {
        ref: anchorRef,
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
      })}
      {isOpen && (
        <div
          ref={tooltipRef}
          role="tooltip"
          style={{
            position: 'fixed',
            left: `${pos.x}px`,
            top: `${pos.y}px`,
            maxWidth: `${Math.min(pos.maxWidth, 280)}px`,
          }}
          className="z-50 pointer-events-none px-2.5 py-1.5 rounded-lg bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-xs font-sans font-medium shadow-md border border-paper-700 dark:border-paper-300 animate-fade-in leading-snug"
        >
          {content}
        </div>
      )}
    </>
  );
};
