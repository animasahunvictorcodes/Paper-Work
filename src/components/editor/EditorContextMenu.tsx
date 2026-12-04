import React, { useEffect, useRef, useState } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

interface EditorContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

/**
 * Viewport-clamped, keyboard-accessible right-click context menu for the PDF editor.
 */
export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
  x,
  y,
  items,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const enabledIndices = items
    .map((item, idx) => (!item.disabled ? idx : -1))
    .filter((idx) => idx !== -1);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (enabledIndices.length === 0) return;
        const curPos = enabledIndices.indexOf(activeIndex);
        const nextPos = curPos < 0 ? 0 : (curPos + 1) % enabledIndices.length;
        setActiveIndex(enabledIndices[nextPos]);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (enabledIndices.length === 0) return;
        const curPos = enabledIndices.indexOf(activeIndex);
        const prevPos =
          curPos <= 0 ? enabledIndices.length - 1 : curPos - 1;
        setActiveIndex(enabledIndices[prevPos]);
      } else if (e.key === 'Enter' && activeIndex >= 0) {
        const item = items[activeIndex];
        if (item && !item.disabled) {
          e.preventDefault();
          item.onSelect();
          onClose();
        }
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex, enabledIndices, items, onClose]);

  const menuWidth = 224;
  const estHeight = Math.min(items.length * 34 + 24, 380);
  const clampedX =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8))
      : x;
  const clampedY =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(y, window.innerHeight - estHeight - 8))
      : y;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Document context menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${clampedX}px`, top: `${clampedY}px`, width: `${menuWidth}px` }}
      className="fixed z-50 max-h-[80dvh] overflow-y-auto bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-2xl p-1.5 text-xs font-sans select-none animate-float-up"
    >
      {items.map((item, idx) => (
        <React.Fragment key={item.id}>
          {item.dividerBefore && (
            <div className="my-1 border-t border-paper-200 dark:border-paper-800" />
          )}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onMouseEnter={() => {
              if (!item.disabled) setActiveIndex(idx);
            }}
            onClick={() => {
              if (item.disabled) return;
              item.onSelect();
              onClose();
            }}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
              item.disabled
                ? 'opacity-40 cursor-not-allowed text-paper-400'
                : activeIndex === idx
                  ? item.danger
                    ? 'bg-red-600 text-white font-semibold'
                    : 'bg-accent text-white font-semibold'
                  : item.danger
                    ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50'
                    : 'text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </span>
            {item.shortcut && (
              <span
                className={`text-[10px] shrink-0 ${
                  activeIndex === idx ? 'text-white/80' : 'text-paper-400'
                }`}
              >
                {item.shortcut}
              </span>
            )}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};
