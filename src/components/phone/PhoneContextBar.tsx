import React from 'react';
import { useEditorStore, AnnotationSubTool } from '../../store/editorStore';
import {
  Undo,
  Redo,
  Sliders,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Check,
  RotateCcw,
  PenTool,
  Highlighter,
  Type,
  Square,
  Eraser,
} from 'lucide-react';

interface PhoneContextBarProps {
  onOpenToolSheet: () => void;
  onOpenTextModal?: () => void;
}

export const PhoneContextBar: React.FC<PhoneContextBarProps> = ({
  onOpenToolSheet,
  onOpenTextModal,
}) => {
  const {
    activeTool,
    touchMode,
    setTouchMode,
    annotationSubTool,
    setAnnotationSubTool,
    redactTouchMode,
    setRedactTouchMode,
    redactions,
    currentPageIndex,
    undo,
    redo,
    clearRedactions,
    showTextAreas,
    setShowTextAreas,
    setPageCrop,
  } = useEditorStore();

  const pageReds = redactions[currentPageIndex] || [];

  // When browsing pages or no specific tool is active, omit context bar
  if (!activeTool || activeTool === 'organize') {
    return null;
  }

  const getAnnotateInstruction = () => {
    if (touchMode === 'pan') return 'Pan & zoom canvas (drawing paused)';
    switch (annotationSubTool) {
      case 'text':
        return 'Tap the page to add text';
      case 'draw':
        return 'Draw on page';
      case 'highlight':
        return 'Highlight text or draw';
      case 'rect':
      case 'circle':
      case 'line':
      case 'arrow':
        return 'Drag to draw shape';
      case 'eraser':
        return 'Tap stroke to erase';
      case 'underline':
        return 'Underline text on page';
      case 'strikeout':
        return 'Strike out text on page';
      case 'sticky-note':
        return 'Tap page to add note';
      case 'stamp':
        return 'Tap page to place stamp';
      case 'image':
        return 'Tap page to place image';
      default:
        return 'Draw or pan on page';
    }
  };

  const getSubToolLabel = () => {
    if (['rect', 'circle', 'line', 'arrow'].includes(annotationSubTool)) return 'Shape';
    return annotationSubTool;
  };

  return (
    <div
      data-tour="phone-context-bar"
      aria-label="Tool Options Bar"
      className="h-14 w-full bg-paper-100/95 dark:bg-paper-900/95 border-b border-paper-300 dark:border-paper-800 flex items-center justify-between px-2.5 shrink-0 z-20 select-none overflow-x-clip text-xs font-sans"
    >
      {/* Tool: Annotate (C2: Compact 5-tool strip, Draw|Pan segmented control, live dynamic instruction) */}
      {activeTool === 'annotate' && (
        <div className="w-full flex flex-col justify-center gap-1 py-0.5">
          {/* Top micro row: Live dynamic instruction matching selected sub-tool */}
          <div className="flex items-center justify-between text-[11px] leading-tight text-paper-700 dark:text-paper-300 font-medium px-1">
            <span className="truncate" data-testid="annotate-instruction">
              {getAnnotateInstruction()}
            </span>
            <span className="text-[10px] text-paper-500 font-sans uppercase tracking-wider shrink-0 ml-1">
              {touchMode === 'pan' ? 'Pan' : getSubToolLabel()}
            </span>
          </div>

          {/* Bottom row: [Draw | Pan] two-option segmented control + 5 visible tools + More */}
          <div className="flex items-center justify-between gap-1 w-full overflow-x-auto no-scrollbar">
            {/* Action: Draw | Pan two-option segmented control */}
            <div
              className="flex items-center rounded-lg bg-paper-200 dark:bg-paper-800 p-0.5 border border-paper-300 dark:border-paper-700 shrink-0"
              role="group"
              aria-label="Touch mode"
            >
              <button
                type="button"
                onClick={() => setTouchMode('draw')}
                className={`min-h-[28px] px-2 py-0.5 rounded text-[11px] font-sans font-bold transition-all ${
                  touchMode === 'draw'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-paper-700 dark:text-paper-300 hover:text-paper-900 dark:hover:text-paper-100'
                }`}
                aria-pressed={touchMode === 'draw'}
                data-testid="mode-draw-btn"
              >
                Draw
              </button>
              <button
                type="button"
                onClick={() => setTouchMode('pan')}
                className={`min-h-[28px] px-2 py-0.5 rounded text-[11px] font-sans font-bold transition-all ${
                  touchMode === 'pan'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-paper-700 dark:text-paper-300 hover:text-paper-900 dark:hover:text-paper-100'
                }`}
                aria-pressed={touchMode === 'pan'}
                data-testid="mode-pan-btn"
              >
                Pan
              </button>
            </div>

            {/* Compact 5-Tool Strip: Pen, Highlighter, Text, Shapes, Eraser */}
            <div className="flex items-center gap-1 shrink-0" role="toolbar" aria-label="Annotation tools">
              {([
                { id: 'draw' as AnnotationSubTool, icon: <PenTool className="w-3.5 h-3.5" />, title: 'Pen' },
                { id: 'highlight' as AnnotationSubTool, icon: <Highlighter className="w-3.5 h-3.5" />, title: 'Highlighter' },
                { id: 'text' as AnnotationSubTool, icon: <Type className="w-3.5 h-3.5" />, title: 'Text' },
                { id: 'rect' as AnnotationSubTool, icon: <Square className="w-3.5 h-3.5" />, title: 'Shapes', isShape: true },
                { id: 'eraser' as AnnotationSubTool, icon: <Eraser className="w-3.5 h-3.5" />, title: 'Eraser' },
              ]).map((t) => {
                const isSelected = t.isShape
                  ? ['rect', 'circle', 'line', 'arrow'].includes(annotationSubTool)
                  : annotationSubTool === t.id;
                const isActive = isSelected && touchMode === 'draw';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAnnotationSubTool(t.id);
                      setTouchMode('draw');
                    }}
                    className={`min-h-[28px] min-w-[30px] p-1 rounded-lg flex items-center justify-center transition-all ${
                      isActive
                        ? 'bg-accent text-accent-contrast shadow-sm'
                        : 'bg-paper-200/80 dark:bg-paper-800/80 text-paper-700 dark:text-paper-300 hover:bg-paper-300 dark:hover:bg-paper-700'
                    }`}
                    title={t.title}
                    aria-label={t.title}
                    aria-pressed={isActive}
                    data-testid={`tool-${t.id}-btn`}
                  >
                    {t.icon}
                  </button>
                );
              })}

              {/* Undo & Redo actions */}
              <button
                type="button"
                onClick={undo}
                className="min-h-[28px] min-w-[28px] p-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 flex items-center justify-center"
                title="Undo last stroke"
                aria-label="Undo stroke"
              >
                <Undo className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={redo}
                className="min-h-[28px] min-w-[28px] p-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 flex items-center justify-center"
                title="Redo stroke"
                aria-label="Redo stroke"
              >
                <Redo className="w-3.5 h-3.5" />
              </button>

              {/* More button (opens properties sheet for colors, width, additional tools) */}
              <button
                type="button"
                onClick={onOpenToolSheet}
                className="min-h-[28px] px-2 py-0.5 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded-lg border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1 text-[11px]"
                title="Properties (Color & Width)"
                aria-label="Options"
                data-testid="annotate-more-btn"
              >
                <Sliders className="w-3 h-3" />
                <span>More</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tool: Redact */}
      {activeTool === 'redact' && (
        <>
          <div className="flex items-center gap-1.5 font-medium text-paper-900 dark:text-paper-100 whitespace-nowrap shrink-0 text-xs font-sans">
            <span>Draw box to redact</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Draw | Pan segmented control for Redact */}
            <div
              className="flex items-center rounded-lg bg-paper-200 dark:bg-paper-800 p-0.5 border border-paper-300 dark:border-paper-700 shrink-0"
              role="group"
              aria-label="Redact touch mode"
            >
              <button
                type="button"
                onClick={() => setRedactTouchMode('draw')}
                className={`min-h-[28px] px-2 py-0.5 rounded text-[11px] font-sans font-bold transition-all ${
                  redactTouchMode === 'draw'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-paper-700 dark:text-paper-300 hover:text-paper-900 dark:hover:text-paper-100'
                }`}
                aria-pressed={redactTouchMode === 'draw'}
              >
                Draw
              </button>
              <button
                type="button"
                onClick={() => setRedactTouchMode('pan')}
                className={`min-h-[28px] px-2 py-0.5 rounded text-[11px] font-sans font-bold transition-all ${
                  redactTouchMode === 'pan'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-paper-700 dark:text-paper-300 hover:text-paper-900 dark:hover:text-paper-100'
                }`}
                aria-pressed={redactTouchMode === 'pan'}
              >
                Pan
              </button>
            </div>

            <button
              type="button"
              onClick={undo}
              disabled={pageReds.length === 0}
              className="min-h-[36px] min-w-[36px] p-2 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200 flex items-center justify-center disabled:opacity-40"
              title="Undo redaction"
              aria-label="Undo"
            >
              <Undo className="w-4 h-4" />
            </button>

            {pageReds.length > 0 && (
              <button
                type="button"
                onClick={() => clearRedactions(currentPageIndex)}
                className="min-h-[36px] min-w-[36px] p-2 rounded hover:bg-accent/10 text-accent flex items-center justify-center"
                title="Clear page redactions"
                aria-label="Clear page"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenToolSheet}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          </div>
        </>
      )}

      {/* Tool: Sign (Requirement M3.3 Stepper: Create, Place, Adjust) */}
      {activeTool === 'sign' && (
        <>
          <div className="flex items-center gap-1.5 font-medium text-paper-900 dark:text-paper-100 whitespace-nowrap shrink-0 text-xs font-sans">
            {useEditorStore.getState().pendingSignature ? (
              <span>Tap page to place</span>
            ) : useEditorStore.getState().selectedAnnotationId ? (
              <span>Adjust signature position</span>
            ) : (
              <span>Create signature mark</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {useEditorStore.getState().pendingSignature ? (
              <button
                type="button"
                onClick={() => useEditorStore.getState().setPendingSignature(null)}
                className="min-h-[36px] px-3 py-1 bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 rounded font-sans font-bold flex items-center gap-1"
              >
                <span>Cancel</span>
              </button>
            ) : useEditorStore.getState().selectedAnnotationId ? (
              <>
                <button
                  type="button"
                  onClick={() => useEditorStore.getState().selectAnnotation(null)}
                  className="min-h-[36px] px-3 py-1 bg-accent text-accent-contrast rounded font-sans font-bold flex items-center gap-1 shadow-flat-sm"
                  title="Confirm placement"
                  aria-label="Confirm placement"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Done</span>
                </button>
                <button
                  type="button"
                  onClick={() => useEditorStore.getState().deleteSelectedAnnotations()}
                  className="min-h-[36px] min-w-[36px] p-2 rounded hover:bg-accent/15 text-accent flex items-center justify-center"
                  title="Delete signature"
                  aria-label="Delete signature"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenToolSheet}
                className="min-h-[36px] px-3 py-1 bg-accent text-accent-contrast rounded font-sans font-bold shadow-flat-sm flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Signature</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenToolSheet}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          </div>
        </>
      )}

      {/* Tool: Edit Text */}
      {activeTool === 'edit-text' && (
        <>
          <div className="flex items-center gap-1.5 font-medium text-paper-900 dark:text-paper-100 whitespace-nowrap shrink-0 text-xs font-sans">
            <span>Tap text to edit</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextAreas(!showTextAreas)}
              className="min-h-[36px] min-w-[36px] p-2 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-200 flex items-center justify-center"
              title={showTextAreas ? 'Hide editable text outlines' : 'Show editable text outlines'}
              aria-label="Toggle text boxes outline"
            >
              {showTextAreas ? <Eye className="w-4 h-4 text-accent" /> : <EyeOff className="w-4 h-4" />}
            </button>

            {onOpenTextModal && (
              <button
                type="button"
                onClick={onOpenTextModal}
                className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Text Box</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenToolSheet}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          </div>
        </>
      )}

      {/* Tool: Crop */}
      {activeTool === 'crop' && (
        <>
          <div className="flex items-center gap-1.5 font-medium text-paper-900 dark:text-paper-100 whitespace-nowrap shrink-0 text-xs font-sans">
            <span>Drag corners to crop</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPageCrop(currentPageIndex, undefined)}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => useEditorStore.getState().setActiveTool('organize')}
              className="min-h-[36px] px-3 py-1 bg-accent text-accent-contrast rounded font-sans font-bold flex items-center gap-1 shadow-flat-sm"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
            <button
              type="button"
              onClick={onOpenToolSheet}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          </div>
        </>
      )}

      {/* Secondary Tools: Watermark, Numbers, Compress, Convert */}
      {['watermark', 'page-numbers', 'compress', 'convert'].includes(activeTool) && (
        <>
          <div className="flex items-center gap-1.5 font-medium text-paper-900 dark:text-paper-100 whitespace-nowrap shrink-0 text-xs font-sans">
            {activeTool === 'watermark' && <span>Configure watermark</span>}
            {activeTool === 'page-numbers' && <span>Add page numbering</span>}
            {activeTool === 'compress' && <span>Optimize file size</span>}
            {activeTool === 'convert' && <span>Convert document format</span>}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenToolSheet}
              className="min-h-[36px] px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-sans font-bold flex items-center gap-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
