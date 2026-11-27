import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useMascot, MascotProp } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { useClipDraggable } from '../mascot/useClipDraggable';
import { clipToolTips } from '../../copy';
import { Sparkles, Eye, X, CheckCircle2, AlertTriangle, FileText, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { pdfRenderer } from '../../services/pdfRenderer';

export const EditorMascotDock: React.FC = () => {
  const { activeTool, setActiveTool, pdfBytes, pages, fileName } = useEditorStore();
  const { triggerShowMe, emit, hushClip, openQuickActions } = useMascot();

  const {
    isDragging,
    dangleAngle,
    scaleTransform,
    isCollidingWall,
    screenPos,
    snappedCorner,
    resetClipPosition,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = useClipDraggable({
    enabled: true,
  });

  const [isHopping, setIsHopping] = useState(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState(() => {
    try {
      return localStorage.getItem('paperwork_dock_seen') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('paperwork_dock_seen', 'true');
    } catch {}
  }, []);

  // Review hook listener (VITE_REVIEW / dev review only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleDockCollapse = (e: any) => {
      if (typeof e.detail?.collapsed === 'boolean') {
        setIsDockCollapsed(e.detail.collapsed);
      }
    };
    window.addEventListener('review-dock-collapse', handleDockCollapse);
    return () => window.removeEventListener('review-dock-collapse', handleDockCollapse);
  }, []);
  const prevToolRef = useRef(activeTool);

  // File Check Heuristic State
  const [fileCheck, setFileCheck] = useState<{
    type: 'scanned' | 'form' | 'large' | 'clean';
    message: string;
    actionLabel?: string;
    targetTool?: EditorTool;
  } | null>(null);
  const [fileCheckDismissed, setFileCheckDismissed] = useState(false);
  const lastScannedPdfRef = useRef<Uint8Array | null>(null);

  // Map active tool to mascot prop
  const getToolProp = (tool: EditorTool): MascotProp => {
    switch (tool) {
      case 'organize':
        return 'merge';
      case 'annotate':
        return 'sign';
      case 'sign':
        return 'sign';
      case 'edit-text':
        return 'edit-text';
      case 'crop':
        return 'crop';
      case 'watermark':
        return 'watermark';
      case 'page-numbers':
        return 'page-numbers';
      case 'redact':
        return 'redact';
      case 'compress':
        return 'compress';
      case 'convert':
        return 'image-to-pdf';
      default:
        return 'none';
    }
  };

  // Tool Hop animation when active tool changes
  useEffect(() => {
    if (prevToolRef.current !== activeTool) {
      prevToolRef.current = activeTool;
      if (!hushClip) {
        setIsHopping(true);
        const timer = setTimeout(() => setIsHopping(false), 260);
        return () => clearTimeout(timer);
      }
    }
  }, [activeTool, hushClip]);

  // Scan file on load (sample first 3 pages)
  useEffect(() => {
    if (!pdfBytes || pdfBytes === lastScannedPdfRef.current) return;
    lastScannedPdfRef.current = pdfBytes;
    setFileCheckDismissed(false);

    let isMounted = true;

    async function scanDocument() {
      try {
        const doc = await pdfRenderer.loadDocument(pdfBytes!);
        const pageCount = doc.numPages;
        const totalBytes = pdfBytes!.byteLength;
        const avgPageBytes = pageCount > 0 ? totalBytes / pageCount : 0;

        // 1. Check for AcroForm fields (sample first 3 pages)
        let hasFormFields = false;
        const sampleCount = Math.min(3, pageCount);
        for (let i = 1; i <= sampleCount; i++) {
          const fields = await pdfRenderer.extractFormFields(doc, i);
          if (fields && fields.length > 0) {
            hasFormFields = true;
            break;
          }
        }

        if (hasFormFields) {
          if (isMounted) {
            import('../../clip/situationStore').then((m) => m.updateClipSituation({ fileCheck: 'form' })).catch(() => {});
            setFileCheck({
              type: 'form',
              message: 'This document has fillable fields.',
              actionLabel: 'Fill form',
              targetTool: 'sign',
            });
          }
          return;
        }

        // 2. Check for scanned page (sample first 3 pages for text)
        let detectedTextLength = 0;
        for (let i = 1; i <= sampleCount; i++) {
          const textItems = await pdfRenderer.extractTextLayer(doc, i);
          detectedTextLength += textItems.reduce((acc: number, t) => acc + (t.str ? t.str.trim().length : 0), 0);
        }

        if (detectedTextLength < 10) {
          if (isMounted) {
            import('../../clip/situationStore').then((m) => m.updateClipSituation({ fileCheck: 'scanned' })).catch(() => {});
            setFileCheck({
              type: 'scanned',
              message: 'Looks scanned. Text editing won\'t work here. Try Annotate.',
              actionLabel: 'Annotate',
              targetTool: 'annotate',
            });
          }
          return;
        }

        // 3. Check for heavy file (>1.5MB per page)
        if (avgPageBytes > 1_500_000) {
          if (isMounted) {
            import('../../clip/situationStore').then((m) => m.updateClipSituation({ fileCheck: 'large' })).catch(() => {});
            setFileCheck({
              type: 'large',
              message: 'Big file per page. Compress may help before sharing.',
              actionLabel: 'Compress',
              targetTool: 'compress',
            });
          }
          return;
        }

        // Clean document
        if (isMounted) {
          import('../../clip/situationStore').then((m) => m.updateClipSituation({ fileCheck: 'clean' })).catch(() => {});
          setFileCheck({
            type: 'clean',
            message: 'All pages verified. Document structure is standard.',
          });
        }
      } catch {
        // scan error fallback
      }
    }

    scanDocument();

    return () => {
      isMounted = false;
    };
  }, [pdfBytes, pages.length]);

  const currentTip = clipToolTips[activeTool] || {
    tip: 'Select a tool above to begin editing.',
  };

  const handleShowMe = () => {
    if (currentTip.targetId) {
      triggerShowMe(currentTip.targetId);
    }
  };

  if (isDockCollapsed) {
    return (
      <div className="w-full h-10 border-t border-paper-300 dark:border-paper-800 bg-paper-100/90 dark:bg-paper-950/80 px-3 flex items-center justify-between text-xs font-sans select-none shrink-0">
        <div className="flex items-center gap-2">
          <Mascot size={26} showSpeech={false} interactive={false} />
          <span className="text-[11px] text-paper-700 dark:text-paper-300 font-bold">Clip Companion</span>
        </div>
        <button
          onClick={() => setIsDockCollapsed(false)}
          className="text-[11px] font-sans text-paper-700 dark:text-paper-300 hover:underline font-bold px-2 py-1"
          aria-label="Expand Clip Companion dock"
        >
          Expand
        </button>
      </div>
    );
  }

  return (
    <div className="w-full border-t border-paper-200 dark:border-paper-800 bg-paper-100/90 dark:bg-paper-950/80 p-3 select-none transition-colors mt-auto">
      <div className="flex items-start gap-3">
        {/* Clip Avatar with Tool Hop and Drag Trigger (Requirement B.12: size at least 56px) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`shrink-0 cursor-grab active:cursor-grabbing transition-all duration-200 ${
            isHopping ? '-translate-y-2' : 'translate-y-0'
          } ${
            isDragging || snappedCorner
              ? 'opacity-20 scale-95 border border-dashed border-accent/40 rounded-xl'
              : 'opacity-100'
          }`}
          title="Clip companion for this tool. Click for actions, hold or right-click for menu, or drag."
        >
          <Mascot
            state={activeTool === 'redact' ? 'serious' : 'idle'}
            prop={getToolProp(activeTool)}
            size={56}
            interactive={!isDragging && !snappedCorner}
            showSpeech={false}
          />
        </div>

        {/* Tool Tip & Show Me & Quick Actions */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-paper-700 dark:text-paper-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Clip Companion</span>
            </span>
            <div className="flex items-center gap-1">
              {currentTip.targetId && (
                <button
                  onClick={handleShowMe}
                  className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold px-2 py-0.5 rounded bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-accent hover:text-white transition-colors"
                  title="Point to this control"
                >
                  <Eye className="w-3 h-3" />
                  <span>Show me</span>
                </button>
              )}
              <button
                onClick={() => setIsDockCollapsed(true)}
                className="p-0.5 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
                title="Collapse helper dock"
                aria-label="Collapse helper dock"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-xs font-sans text-paper-700 dark:text-paper-300 leading-snug">
            {currentTip.tip}
          </p>

          {/* Quick Actions trigger button */}
          <button
            onClick={openQuickActions}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-paper-200/90 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-800 dark:text-paper-200 text-[11px] font-sans font-bold transition-colors mt-2"
            title="Open Quick Actions Palette (Ctrl+K)"
          >
            <span>Quick actions</span>
            <kbd className="px-1 py-0.2 bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded text-[9px] text-paper-600 dark:text-paper-400">
              Ctrl+K
            </kbd>
          </button>
        </div>
      </div>

      {/* File Check Card (Compact, at most 3 lines, dismissible) */}
      {fileCheck && !fileCheckDismissed && fileCheck.type !== 'clean' && (
        <div className="mt-2.5 p-2 rounded-lg bg-paper-200/90 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 flex items-start justify-between gap-2 text-xs animate-float-up">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-sans font-bold text-[10px] uppercase tracking-wider text-paper-500 block">
                File Check
              </span>
              <p className="text-paper-800 dark:text-paper-200 font-medium leading-snug">
                {fileCheck.message}
              </p>
              {fileCheck.actionLabel && fileCheck.targetTool && (
                <button
                  onClick={() => {
                    setActiveTool(fileCheck.targetTool!);
                    setFileCheckDismissed(true);
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-sans font-bold rounded bg-accent text-white hover:bg-accent-hover transition-colors"
                >
                  <span>{fileCheck.actionLabel}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <button
            onClick={() => setFileCheckDismissed(true)}
            aria-label="Dismiss file check"
            className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-300/50 dark:hover:bg-paper-800 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsed File Check Row */}
      {fileCheck && fileCheckDismissed && fileCheck.type !== 'clean' && (
        <div className="mt-2 flex items-center justify-between text-[10px] font-sans text-paper-500 px-1">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-accent" /> File check noticed: {fileCheck.type}
          </span>
          <button
            onClick={() => setFileCheckDismissed(false)}
            className="hover:text-accent underline transition-colors"
          >
            Review
          </button>
        </div>
      )}

      {/* Floating Dragged Clip via Portal: Always on top of ALL DOM elements in document.body */}
      {typeof document !== 'undefined' && (isDragging || snappedCorner) && createPortal(
        <div
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            transform: `translate3d(${screenPos.x}px, ${screenPos.y}px, 0) rotate(${dangleAngle}deg) ${scaleTransform}`,
            zIndex: 99999999,
            pointerEvents: isDragging ? 'none' : 'auto',
            transition: isDragging
              ? isCollidingWall
                ? 'transform 70ms cubic-bezier(0.1, 0.9, 0.2, 1)'
                : 'none'
              : 'transform 240ms cubic-bezier(0.2, 0.9, 0.3, 1.2)',
          }}
          onDoubleClick={resetClipPosition}
          className="select-none will-change-transform filter drop-shadow-2xl cursor-grab active:cursor-grabbing group"
        >
          <Mascot
            state={isCollidingWall ? 'surprised' : isDragging ? 'surprised' : 'idle'}
            prop={getToolProp(activeTool)}
            size={52}
            interactive={!isDragging}
            showSpeech={true}
          />
          {snappedCorner && !isDragging && (
            <button
              onClick={resetClipPosition}
              className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-paper-900/90 text-white dark:bg-paper-100 dark:text-paper-900 text-[10px] font-sans whitespace-nowrap shadow-md opacity-90 hover:opacity-100 transition-opacity"
              title="Double-click or click here to return to dock"
            >
              Dock back
            </button>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};
