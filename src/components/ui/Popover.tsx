import React, { useRef } from 'react';
import { useCollisionPosition, Placement } from '../../utils/collisionPositioning';

export interface PopoverProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  placement?: Placement;
  offset?: number;
  className?: string;
  children: React.ReactNode;
}

export const Popover: React.FC<PopoverProps> = ({
  isOpen,
  onClose,
  anchorRef,
  placement = 'bottom-start',
  offset = 8,
  className = '',
  children,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const pos = useCollisionPosition(anchorRef, popoverRef, { placement, offset }, isOpen);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div
        ref={popoverRef}
        role="region"
        style={{
          position: 'fixed',
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          maxWidth: `${pos.maxWidth}px`,
          maxHeight: `${pos.maxHeight}px`,
        }}
        className={`z-50 bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-xl shadow-xl p-2 font-sans overflow-y-auto ${className}`}
        data-scroll="y"
      >
        {children}
      </div>
    </>
  );
};
