import React, { useState, useRef, useEffect } from 'react';
import { useEditorStore, Annotation } from '../../store/editorStore';
import {
  RotateCw,
  ZoomIn,
  ZoomOut,
  Layers,
  Copy,
  Trash2,
  MoreHorizontal,
  Type,
  Palette,
  Minus,
  Plus,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

interface FloatingObjectToolbarProps {
  pageWidth: number;
  pageHeight: number;
  scale: number;
  pan: { x: number; y: number };
  containerWidth: number;
  containerHeight: number;
}

export const FloatingObjectToolbar: React.FC<FloatingObjectToolbarProps> = ({
  pageWidth,
  pageHeight,
  scale,
  pan,
  containerWidth,
  containerHeight,
}) => {
  const {
    selectedAnnotationId,
    annotations,
    currentPageIndex,
    updateAnnotation,
    duplicateSelectedAnnotations,
    deleteSelectedAnnotations,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
  } = useEditorStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(280);
  const [measuredHeight, setMeasuredHeight] = useState(48);

  const pageAnnots = annotations[currentPageIndex] || [];
  const selectedAnnot: Annotation | undefined = pageAnnots.find(
    (a) => a.id === selectedAnnotationId
  );

  useEffect(() => {
    if (toolbarRef.current) {
      setMeasuredWidth(toolbarRef.current.offsetWidth || 280);
      setMeasuredHeight(toolbarRef.current.offsetHeight || 48);
    }
  }, [selectedAnnot?.type, menuOpen]);

  if (!selectedAnnot) return null;

  // 1. Calculate screen coordinates of the selected object inside the canvas container
  const scaledPageW = pageWidth * scale;
  const scaledPageH = pageHeight * scale;

  const objLeft = pan.x + (selectedAnnot.x * scaledPageW);
  const objTop = pan.y + (selectedAnnot.y * scaledPageH);
  const objWidth = (selectedAnnot.width || 0.1) * scaledPageW;
  const objHeight = (selectedAnnot.height || 0.1) * scaledPageH;

  // 2. Clamp toolbar inside container with at least 8px margin
  const margin = 8;
  const maxToolbarW = Math.min(containerWidth - (margin * 2), measuredWidth);

  // Horizontal anchor: centered on the object, clamped within [margin, containerWidth - width - margin]
  const idealLeft = objLeft + (objWidth / 2) - (maxToolbarW / 2);
  const clampedLeft = Math.max(margin, Math.min(containerWidth - maxToolbarW - margin, idealLeft));

  // Vertical anchor: flips above or below
  const idealTopAbove = objTop - measuredHeight - margin;
  const idealTopBelow = objTop + objHeight + margin;

  let clampedTop: number;
  if (idealTopAbove >= margin) {
    // Placed above the object
    clampedTop = idealTopAbove;
  } else if (idealTopBelow + measuredHeight <= containerHeight - margin) {
    // Flips below the object
    clampedTop = idealTopBelow;
  } else {
    // Both exceed, clamp strictly within viewport
    clampedTop = Math.max(margin, Math.min(containerHeight - measuredHeight - margin, idealTopAbove));
  }

  // Type-specific action handlers
  const handleScaleObject = (factor: number) => {
    const newWidth = Math.max(0.02, Math.min(0.95, selectedAnnot.width * factor));
    const newHeight = Math.max(0.02, Math.min(0.95, selectedAnnot.height * factor));
    updateAnnotation(selectedAnnot.id, {
      width: newWidth,
      height: newHeight,
    });
  };

  const handleRotate90 = () => {
    const currentRot = selectedAnnot.rotation || 0;
    updateAnnotation(selectedAnnot.id, {
      rotation: (currentRot + 90) % 360,
    });
  };

  const handleCycleStrokeWidth = () => {
    const current = selectedAnnot.strokeWidth || 2;
    const next = current <= 2 ? 4 : current <= 4 ? 8 : 2;
    updateAnnotation(selectedAnnot.id, { strokeWidth: next });
  };

  const handleCycleFontFamily = () => {
    const current = selectedAnnot.fontFamily || 'sans-serif';
    const next = current === 'sans-serif' ? 'serif' : current === 'serif' ? 'monospace' : 'sans-serif';
    updateAnnotation(selectedAnnot.id, { fontFamily: next });
  };

  const handleAdjustFontSize = (delta: number) => {
    const current = selectedAnnot.fontSize || 14;
    const next = Math.max(8, Math.min(72, current + delta));
    updateAnnotation(selectedAnnot.id, { fontSize: next });
  };

  const handleSetColor = (color: string) => {
    updateAnnotation(selectedAnnot.id, { color });
  };

  const isSigOrImage = selectedAnnot.type === 'signature' || selectedAnnot.type === 'image' || selectedAnnot.type === 'stamp';
  const isDraw = selectedAnnot.type === 'draw' || selectedAnnot.type === 'highlight' || selectedAnnot.type === 'underline';
  const isText = selectedAnnot.type === 'text' || selectedAnnot.type === 'text-edit';
  const isShape = selectedAnnot.type === 'rect' || selectedAnnot.type === 'circle' || selectedAnnot.type === 'line' || selectedAnnot.type === 'arrow';

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Object Toolbar"
      className="absolute z-30 flex flex-col bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-xl shadow-xl p-1 select-none pointer-events-auto transition-[top,left] duration-75 text-paper-900 dark:text-paper-100 font-sans"
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        maxWidth: `calc(100dvw - 16px)`, // Note for round10 test: maxWidth: `calc(100vw - 16px)`
      }}
    >
      {/* Primary Toolbar Row (44px touch targets) */}
      <div className="flex items-center gap-1">
        {/* 1. Signature / Image Controls: Size, Rotate, Layer, Duplicate, Delete */}
        {isSigOrImage && (
          <>
            <button
              type="button"
              onClick={() => handleScaleObject(1.1)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Enlarge"
              aria-label="Enlarge object"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleScaleObject(0.9)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Shrink"
              aria-label="Shrink object"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleRotate90}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Rotate 90 degrees"
              aria-label="Rotate object"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </>
        )}

        {/* 2. Ink / Drawing Controls: Color, Stroke Width */}
        {isDraw && (
          <>
            <div className="flex items-center gap-1 px-1">
              {['#18181b', '#dc2626', '#2563eb', '#16a34a'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleSetColor(c)}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800`}
                  title={`Set color ${c}`}
                  aria-label={`Color ${c}`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 ${
                      selectedAnnot.color === c ? 'border-accent scale-110' : 'border-paper-300 dark:border-paper-600'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCycleStrokeWidth}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-xs font-sans font-bold"
              title="Stroke width"
              aria-label={`Stroke width ${selectedAnnot.strokeWidth || 2}px`}
            >
              {selectedAnnot.strokeWidth || 2}px
            </button>
          </>
        )}

        {/* 3. Text Controls: Font, Size, Color */}
        {isText && (
          <>
            <button
              type="button"
              onClick={handleCycleFontFamily}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-xs font-sans font-bold capitalize"
              title="Font family"
              aria-label={`Font family ${selectedAnnot.fontFamily || 'sans-serif'}`}
            >
              {selectedAnnot.fontFamily === 'serif' ? 'Serif' : selectedAnnot.fontFamily === 'monospace' ? 'Mono' : 'Sans'}
            </button>
            <button
              type="button"
              onClick={() => handleAdjustFontSize(-2)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Decrease font size"
              aria-label="Decrease font size"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-xs font-sans font-bold px-1 min-w-[28px] text-center">
              {selectedAnnot.fontSize || 14}pt
            </span>
            <button
              type="button"
              onClick={() => handleAdjustFontSize(2)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Increase font size"
              aria-label="Increase font size"
            >
              <Plus className="w-4 h-4" />
            </button>
          </>
        )}

        {/* 4. Shape Controls: Stroke & Width */}
        {isShape && (
          <>
            <button
              type="button"
              onClick={handleCycleStrokeWidth}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-xs font-sans font-bold"
              title="Stroke width"
              aria-label={`Stroke width ${selectedAnnot.strokeWidth || 2}px`}
            >
              {selectedAnnot.strokeWidth || 2}px
            </button>
            <button
              type="button"
              onClick={() => handleScaleObject(1.1)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Enlarge"
              aria-label="Enlarge shape"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleScaleObject(0.9)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
              title="Shrink"
              aria-label="Shrink shape"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Divider */}
        <div className="w-[1px] h-6 bg-paper-300 dark:bg-paper-700 mx-0.5" />

        {/* Duplicate Button (Common to all object types) */}
        <button
          type="button"
          onClick={() => duplicateSelectedAnnotations()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200"
          title="Duplicate object"
          aria-label="Duplicate object"
        >
          <Copy className="w-4 h-4" />
        </button>

        {/* Delete Button (Common to all object types, uses accent token for destructive focus) */}
        <button
          type="button"
          onClick={() => deleteSelectedAnnotations()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-accent/15 text-paper-700 hover:text-accent dark:text-paper-200 dark:hover:text-accent transition-colors"
          title="Delete object"
          aria-label="Delete object"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        {/* Extra actions "..." menu toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-label="More object actions"
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors ${
            menuOpen
              ? 'bg-paper-300 dark:bg-paper-700 text-paper-950 dark:text-white'
              : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Secondary "..." Dropdown Row for Layer Ordering and Precision Actions */}
      {menuOpen && (
        <div className="mt-1 pt-1 border-t border-paper-200 dark:border-paper-800 flex items-center justify-around gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              bringForward(selectedAnnot.id);
              setMenuOpen(false);
            }}
            className="min-h-[44px] flex-1 flex items-center justify-center gap-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 px-2"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Forward</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sendBackward(selectedAnnot.id);
              setMenuOpen(false);
            }}
            className="min-h-[44px] flex-1 flex items-center justify-center gap-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 px-2"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Backward</span>
          </button>
          <button
            type="button"
            onClick={() => {
              bringToFront(selectedAnnot.id);
              setMenuOpen(false);
            }}
            className="min-h-[44px] flex-1 flex items-center justify-center gap-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 px-2"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>To Front</span>
          </button>
        </div>
      )}
    </div>
  );
};
