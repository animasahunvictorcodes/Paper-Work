import React, { useState } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { Check, X } from 'lucide-react';

interface CropOverlayProps {
  canvasWidth: number;
  canvasHeight: number;
}

export const CropOverlay: React.FC<CropOverlayProps> = ({
  canvasWidth,
  canvasHeight,
}) => {
  const {
    pages,
    currentPageIndex,
    setPageCrop,
    setCropAllPages,
    setActiveTool,
  } = useEditorStore();

  const activePage = pages[currentPageIndex];

  // Default or existing crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }
  const [cropBox, setCropBox] = useState(
    activePage?.crop || { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }
  );

  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'move' | 'nw' | 'ne' | 'se' | 'sw' | null>(null);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });

  const handleMouseDown = (
    e: React.MouseEvent,
    mode: 'move' | 'nw' | 'ne' | 'se' | 'sw'
  ) => {
    e.stopPropagation();
    setIsDragging(true);
    setDragMode(mode);
    setStartPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragMode || !canvasWidth || !canvasHeight) return;

    const dx = (e.clientX - startPos.x) / canvasWidth;
    const dy = (e.clientY - startPos.y) / canvasHeight;

    setStartPos({ x: e.clientX, y: e.clientY });

    setCropBox(prev => {
      let { x, y, width, height } = prev;

      if (dragMode === 'move') {
        x = Math.max(0, Math.min(1 - width, x + dx));
        y = Math.max(0, Math.min(1 - height, y + dy));
      } else if (dragMode === 'se') {
        width = Math.max(0.1, Math.min(1 - x, width + dx));
        height = Math.max(0.1, Math.min(1 - y, height + dy));
      } else if (dragMode === 'nw') {
        const newX = Math.max(0, Math.min(x + width - 0.1, x + dx));
        const newY = Math.max(0, Math.min(y + height - 0.1, y + dy));
        width += x - newX;
        height += y - newY;
        x = newX;
        y = newY;
      }

      return { x, y, width, height };
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragMode(null);
  };

  return (
    <div
      className="absolute inset-0 z-30 pointer-events-auto"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Darkened mask outside crop box */}
      <div
        className="absolute inset-0 bg-black/40 pointer-events-none"
        style={{
          clipPath: `polygon(
            0% 0%, 100% 0%, 100% 100%, 0% 100%,
            0% 0%,
            ${cropBox.x * 100}% ${cropBox.y * 100}%,
            ${cropBox.x * 100}% ${(cropBox.y + cropBox.height) * 100}%,
            ${(cropBox.x + cropBox.width) * 100}% ${(cropBox.y + cropBox.height) * 100}%,
            ${(cropBox.x + cropBox.width) * 100}% ${cropBox.y * 100}%,
            ${cropBox.x * 100}% ${cropBox.y * 100}%
          )`,
        }}
      />

      {/* The Crop Box */}
      <div
        className="absolute border-2 border-accent border-dashed cursor-move"
        style={{
          left: `${cropBox.x * 100}%`,
          top: `${cropBox.y * 100}%`,
          width: `${cropBox.width * 100}%`,
          height: `${cropBox.height * 100}%`,
        }}
        onMouseDown={(e) => handleMouseDown(e, 'move')}
      >
        {/* Resize Handles */}
        <div
          className="absolute -top-2 -left-2 w-4 h-4 bg-accent border-2 border-white rounded-xs cursor-nwse-resize"
          onMouseDown={(e) => handleMouseDown(e, 'nw')}
        />
        <div
          className="absolute -top-2 -right-2 w-4 h-4 bg-accent border-2 border-white rounded-xs cursor-nesw-resize"
          onMouseDown={(e) => handleMouseDown(e, 'ne')}
        />
        <div
          className="absolute -bottom-2 -right-2 w-4 h-4 bg-accent border-2 border-white rounded-xs cursor-nwse-resize"
          onMouseDown={(e) => handleMouseDown(e, 'se')}
        />
        <div
          className="absolute -bottom-2 -left-2 w-4 h-4 bg-accent border-2 border-white rounded-xs cursor-nesw-resize"
          onMouseDown={(e) => handleMouseDown(e, 'sw')}
        />

        {/* Action Pill */}
        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-paper-900 text-white px-2 py-1 rounded shadow-flat-sm text-xs font-sans whitespace-nowrap z-40">
          <button
            onClick={() => {
              setPageCrop(currentPageIndex, cropBox);
              setActiveTool('organize');
            }}
            className="flex items-center gap-1 px-2 py-0.5 bg-accent hover:bg-accent-hover rounded text-white font-bold"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply Page</span>
          </button>
          <button
            onClick={() => {
              setCropAllPages(cropBox);
              setActiveTool('organize');
            }}
            className="px-2 py-0.5 hover:bg-paper-800 rounded text-paper-200"
          >
            Apply All
          </button>
          <button
            onClick={() => {
              setPageCrop(currentPageIndex, undefined);
              setActiveTool('organize');
            }}
            className="p-0.5 hover:bg-paper-800 rounded text-paper-400 hover:text-white"
            title="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
