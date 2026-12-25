import React, { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useCropStore } from '../../store/cropStore';
import { toastManager } from '../../services/toastManager';
import {
  applyCropDrag,
  CropHandleMode,
  DEFAULT_CROP_BOX,
} from '../../utils/cropMath';
import { Check, Layers, RotateCcw } from 'lucide-react';

interface CropOverlayProps {
  canvasWidth: number;
  canvasHeight: number;
}

const HANDLES: {
  mode: Exclude<CropHandleMode, 'move'>;
  posClass: string;
  cursorClass: string;
  barClass: string;
  label: string;
}[] = [
  {
    mode: 'nw',
    posClass: '-top-3 -left-3',
    cursorClass: 'cursor-nwse-resize',
    barClass: 'w-3.5 h-3.5 rounded-sm bg-accent border-2 border-white shadow',
    label: 'Resize top-left corner',
  },
  {
    mode: 'n',
    posClass: '-top-3 left-1/2 -translate-x-1/2',
    cursorClass: 'cursor-ns-resize',
    barClass: 'w-6 h-2 rounded-full bg-accent border border-white shadow',
    label: 'Resize top edge',
  },
  {
    mode: 'ne',
    posClass: '-top-3 -right-3',
    cursorClass: 'cursor-nesw-resize',
    barClass: 'w-3.5 h-3.5 rounded-sm bg-accent border-2 border-white shadow',
    label: 'Resize top-right corner',
  },
  {
    mode: 'e',
    posClass: 'top-1/2 -right-3 -translate-y-1/2',
    cursorClass: 'cursor-ew-resize',
    barClass: 'w-2 h-6 rounded-full bg-accent border border-white shadow',
    label: 'Resize right edge',
  },
  {
    mode: 'se',
    posClass: '-bottom-3 -right-3',
    cursorClass: 'cursor-nwse-resize',
    barClass: 'w-3.5 h-3.5 rounded-sm bg-accent border-2 border-white shadow',
    label: 'Resize bottom-right corner',
  },
  {
    mode: 's',
    posClass: '-bottom-3 left-1/2 -translate-x-1/2',
    cursorClass: 'cursor-ns-resize',
    barClass: 'w-6 h-2 rounded-full bg-accent border border-white shadow',
    label: 'Resize bottom edge',
  },
  {
    mode: 'sw',
    posClass: '-bottom-3 -left-3',
    cursorClass: 'cursor-nesw-resize',
    barClass: 'w-3.5 h-3.5 rounded-sm bg-accent border-2 border-white shadow',
    label: 'Resize bottom-left corner',
  },
  {
    mode: 'w',
    posClass: 'top-1/2 -left-3 -translate-y-1/2',
    cursorClass: 'cursor-ew-resize',
    barClass: 'w-2 h-6 rounded-full bg-accent border border-white shadow',
    label: 'Resize left edge',
  },
];

export const CropOverlay: React.FC<CropOverlayProps> = ({ canvasWidth, canvasHeight }) => {
  const {
    pages,
    currentPageIndex,
    setPageCrop,
    setCropAllPages,
  } = useEditorStore();
  const { drafts, clearDraft, clearAllDrafts } = useCropStore();

  const activePage = pages[currentPageIndex];
  const cropBox = drafts[currentPageIndex] || activePage?.crop || DEFAULT_CROP_BOX;

  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    mode: CropHandleMode;
    lastX: number;
    lastY: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current || !canvasWidth || !canvasHeight) return;
      const dx = (e.clientX - dragRef.current.lastX) / canvasWidth;
      const dy = (e.clientY - dragRef.current.lastY) / canvasHeight;
      if (dx === 0 && dy === 0) return;

      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;

      const storeState = useEditorStore.getState();
      const idx = storeState.currentPageIndex;
      const fallback = storeState.pages[idx]?.crop || DEFAULT_CROP_BOX;
      const currentDraft = useCropStore.getState().drafts[idx] || fallback;

      const nextBox = applyCropDrag(currentDraft, dragRef.current.mode, dx, dy);
      useCropStore.getState().setDraft(idx, nextBox);
    };

    const onPointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setIsDragging(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [canvasWidth, canvasHeight]);

  const startDrag = (e: React.PointerEvent, mode: CropHandleMode) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = {
      mode,
      lastX: e.clientX,
      lastY: e.clientY,
    };
    setIsDragging(true);
  };

  const pixelW = Math.round(cropBox.width * canvasWidth);
  const pixelH = Math.round(cropBox.height * canvasHeight);

  const handleApplyPage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPageCrop(currentPageIndex, cropBox);
    clearDraft(currentPageIndex);
    toastManager.show({
      message: `Crop applied to page ${currentPageIndex + 1}.`,
      type: 'success',
      durationMs: 2500,
    });
  };

  const handleApplyAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCropAllPages(cropBox);
    clearAllDrafts();
    toastManager.show({
      message: `Crop applied to all ${pages.length} pages.`,
      type: 'success',
      durationMs: 2500,
    });
  };

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPageCrop(currentPageIndex, undefined);
    clearDraft(currentPageIndex);
    toastManager.show({
      message: `Reset crop on page ${currentPageIndex + 1}.`,
      type: 'info',
      durationMs: 2000,
    });
  };

  return (
    <div
      className="absolute inset-0 z-20 select-none touch-none"
      data-testid="crop-overlay"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Dimmed exterior mask */}
      <div
        className="absolute inset-0 bg-black/50 pointer-events-none"
        style={{
          clipPath: `polygon(
            0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
            ${cropBox.x * 100}% ${cropBox.y * 100}%,
            ${cropBox.x * 100}% ${(cropBox.y + cropBox.height) * 100}%,
            ${(cropBox.x + cropBox.width) * 100}% ${(cropBox.y + cropBox.height) * 100}%,
            ${(cropBox.x + cropBox.width) * 100}% ${cropBox.y * 100}%,
            ${cropBox.x * 100}% ${cropBox.y * 100}%
          )`,
        }}
      />

      {/* Interactive Crop Frame */}
      <div
        className={`absolute border-2 border-accent cursor-move ${
          isDragging ? 'border-accent/90' : ''
        }`}
        style={{
          boxShadow: '0 0 0 1px rgba(255,255,255,0.75)',
          left: `${cropBox.x * 100}%`,
          top: `${cropBox.y * 100}%`,
          width: `${cropBox.width * 100}%`,
          height: `${cropBox.height * 100}%`,
        }}
        onPointerDown={(e) => startDrag(e, 'move')}
      >
        {/* Rule of thirds guide grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gridTemplateRows: 'repeat(3, 1fr)',
          }}
          aria-hidden="true"
        >
          <div className="border-r border-b border-white/60" />
          <div className="border-r border-b border-white/60" />
          <div className="border-b border-white/60" />
          <div className="border-r border-b border-white/60" />
          <div className="border-r border-b border-white/60" />
          <div className="border-b border-white/60" />
          <div className="border-r border-white/60" />
          <div className="border-r border-white/60" />
          <div />
        </div>

        {/* Dimensions Pill */}
        <div
          className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-paper-900 text-white text-[10px] font-sans font-semibold pointer-events-none shadow"
          data-testid="crop-dimensions"
        >
          {Math.round(cropBox.width * 100)}% &times; {Math.round(cropBox.height * 100)}%
          {canvasWidth > 0 ? ` (${pixelW}×${pixelH}px)` : ''}
        </div>

        {/* All 8 Resize Handles */}
        {HANDLES.map((h) => (
          <button
            key={h.mode}
            type="button"
            aria-label={h.label}
            data-testid={`crop-handle-${h.mode}`}
            onPointerDown={(e) => startDrag(e, h.mode)}
            className={`absolute ${h.posClass} ${h.cursorClass} w-6 h-6 flex items-center justify-center bg-transparent z-30 touch-none`}
          >
            <span className={`block pointer-events-none ${h.barClass}`} />
          </button>
        ))}

        {/* Quick Action Bar */}
        <div
          className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-paper-900/95 text-white px-2.5 py-1.5 rounded-lg shadow-xl border border-paper-700/60 whitespace-nowrap z-30"
          style={{ bottom: cropBox.y + cropBox.height > 0.88 ? '8px' : '-44px' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleApplyPage}
            className="text-xs px-2.5 py-1 rounded bg-accent hover:bg-accent-hover text-white font-sans font-semibold flex items-center gap-1 transition-colors"
            title="Apply crop boundary to this page"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply Page</span>
          </button>
          <button
            type="button"
            onClick={handleApplyAll}
            className="text-xs px-2.5 py-1 rounded bg-paper-700 hover:bg-paper-600 text-white font-sans font-semibold flex items-center gap-1 transition-colors"
            title="Apply crop boundary across every page in this document"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Apply All</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs px-2 py-1 rounded text-paper-300 hover:text-white hover:bg-paper-800 font-sans flex items-center gap-1 transition-colors"
            title="Reset crop boundary"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};
