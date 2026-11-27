import React, { useEffect, useRef } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useMascot, MascotProp } from '../../context/MascotContext';
import {
  recordClipUserAction,
  updateClipSituation,
} from '../../clip/situationStore';
import { DocState, SelectedObjectType, ToolStep } from '../../clip/types';

function propForEditorTool(tool: string): MascotProp {
  switch (tool) {
    case 'organize':
      return 'merge';
    case 'annotate':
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
    case 'unlock':
    case 'protect':
      return 'unlock';
    default:
      return 'none';
  }
}

/**
 * Mounted only inside EditorPage so marketing pages never import editorStore or PDF runtime.
 */
export const EditorClipBridge: React.FC = () => {
  const {
    pdfBytes,
    pages,
    currentPageIndex,
    activeTool,
    annotationSubTool,
    selectedPageIndices,
    selectedAnnotationId,
    annotations,
    redactions,
    pendingSignature,
    savedSignatures,
    compressionResult,
    historyPast,
    historyFuture,
    zoom,
    isExporting,
    exportSuccess,
    errorMessage,
    isLargeDocument,
    passwordRequired,
    isGestureActive,
    isSearchOpen,
    isGridOrganizerOpen,
    formFieldsByPage,
  } = useEditorStore();
  const { emit, hushClip } = useMascot();

  const prevToolRef = useRef(activeTool);
  const prevToolChangesRef = useRef(0);
  const prevTotalChangesRef = useRef(0);
  const prevRedactsRef = useRef(0);
  const prevPageRef = useRef(currentPageIndex);
  const prevDocBytesRef = useRef<Uint8Array | null>(null);
  const lastActivityRef = useRef(Date.now());
  const firstUnsavedAtRef = useRef<number>(0);

  useEffect(() => {
    const docState: DocState = passwordRequired
      ? 'locked'
      : !pdfBytes || pages.length === 0
      ? 'none'
      : isLargeDocument || pages.length > 80
      ? 'large'
      : Object.values(formFieldsByPage).some((f) => f && f.length > 0)
      ? 'form'
      : 'small';

    const pageAnnots = annotations[currentPageIndex] || [];
    const selectedAnnot = selectedAnnotationId
      ? pageAnnots.find((a) => a.id === selectedAnnotationId)
      : undefined;

    const selectedObjectType: SelectedObjectType = selectedAnnot
      ? (selectedAnnot.type as SelectedObjectType)
      : 'none';

    const allAnnots = Object.values(annotations).flat();
    const totalAnnots = allAnnots.length;
    const totalRedacts = Object.values(redactions).reduce((acc, arr) => acc + (arr?.length || 0), 0);
    const changeCount = totalAnnots + totalRedacts + historyPast.length;

    const hasPlacedSignature = allAnnots.some((a) => a.type === 'signature');
    const signStep: 'create' | 'place' | 'adjust' | 'done' =
      selectedObjectType === 'signature'
        ? 'adjust'
        : hasPlacedSignature
        ? 'done'
        : pendingSignature || savedSignatures.length > 0
        ? 'place'
        : 'create';

    const lastTextEdit = [...allAnnots]
      .reverse()
      .find((a) => a.type === 'text-edit' && a.matchQuality);

    const isSignedPdf = Object.values(formFieldsByPage)
      .flat()
      .some((f: any) => f?.fieldType === 'Sig' || f?.subtype === 'Sig' || f?.type === 'Sig');

    const lastCompressBeforeBytes = compressionResult
      ? Math.round(parseFloat(compressionResult.originalMb || '0') * 1024 * 1024)
      : 0;
    const lastCompressAfterBytes = compressionResult
      ? Math.round(parseFloat(compressionResult.newMb || '0') * 1024 * 1024)
      : 0;

    const toolStep: ToolStep =
      docState === 'none'
        ? 'pick'
        : exportSuccess
        ? 'done'
        : selectedObjectType !== 'none' || changeCount > 0
        ? 'apply'
        : 'configure';

    const zoomState = zoom > 1.2 ? 'zoomed-in' : zoom < 0.72 ? 'zoomed-out' : 'fitted';

    if (changeCount > 0 && firstUnsavedAtRef.current === 0) {
      firstUnsavedAtRef.current = Date.now();
    } else if (changeCount === 0 || exportSuccess) {
      firstUnsavedAtRef.current = 0;
    }

    // Track unapplied tool switches
    let switchedWithoutApplyingTool: string | null = null;
    if (prevToolRef.current !== activeTool) {
      const prev = prevToolRef.current;
      if (
        ['crop', 'watermark', 'redact', 'edit-text'].includes(prev) &&
        changeCount === prevToolChangesRef.current
      ) {
        switchedWithoutApplyingTool = prev;
      }
      prevToolRef.current = activeTool;
      prevToolChangesRef.current = changeCount;
      lastActivityRef.current = Date.now();
      if (!hushClip && docState !== 'none') {
        emit('tool_switch', {
          expression: activeTool === 'redact' ? 'serious' : 'happy',
          prop: propForEditorTool(activeTool),
          priority: 'ambient',
          duration: 1200,
        });
      }
    }

    // Fast event reactions (< 100ms in Lively when not hushed)
    if (!hushClip && docState !== 'none') {
      if (pdfBytes && pdfBytes !== prevDocBytesRef.current) {
        prevDocBytesRef.current = pdfBytes;
        emit('file_opened', {
          expression: 'happy',
          speech: `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} loaded.`,
          priority: 'hint',
          duration: 2000,
        });
      } else if (totalRedacts > prevRedactsRef.current) {
        emit('redact_added', {
          expression: 'serious',
          prop: 'redact',
          priority: 'hint',
          duration: 1400,
        });
      } else if (changeCount > prevTotalChangesRef.current) {
        lastActivityRef.current = Date.now();
        emit('edit_applied', {
          expression: 'happy',
          priority: 'ambient',
          duration: 1000,
        });
      } else if (changeCount < prevTotalChangesRef.current) {
        lastActivityRef.current = Date.now();
        emit('edit_removed', {
          expression: 'wince',
          priority: 'ambient',
          duration: 1000,
        });
      } else if (currentPageIndex !== prevPageRef.current) {
        emit('page_changed', {
          expression: 'curious',
          priority: 'ambient',
          duration: 800,
        });
      }
    }

    prevRedactsRef.current = totalRedacts;
    prevTotalChangesRef.current = changeCount;
    prevPageRef.current = currentPageIndex;

    updateClipSituation({
      docState,
      pageCount: pages.length,
      currentPageIndex,
      activeTool,
      annotationSubTool,
      toolStep,
      selectedObjectType,
      selectedPageCount: selectedPageIndices.length,
      signStep,
      redactionBoxCount: totalRedacts,
      editTextLastQuality: lastTextEdit?.matchQuality || null,
      isSignedPdf,
      lastCompressBeforeBytes,
      lastCompressAfterBytes,
      ...(switchedWithoutApplyingTool ? { switchedWithoutApplyingTool } : {}),
      changeCount,
      canUndo: historyPast.length > 0,
      canRedo: historyFuture.length > 0,
      zoom,
      zoomState,
      exportState: errorMessage
        ? 'error'
        : isExporting
        ? 'running'
        : exportSuccess
        ? 'done'
        : 'idle',
      recentError: errorMessage ? { message: errorMessage, at: Date.now() } : null,
      activeGesture: isGestureActive,
      modalOrSheetOpen: isSearchOpen || isGridOrganizerOpen,
    });
  }, [
    pdfBytes,
    pages.length,
    currentPageIndex,
    activeTool,
    annotationSubTool,
    selectedPageIndices.length,
    selectedAnnotationId,
    annotations,
    redactions,
    pendingSignature,
    savedSignatures.length,
    compressionResult,
    historyPast.length,
    historyFuture.length,
    zoom,
    isExporting,
    exportSuccess,
    errorMessage,
    isLargeDocument,
    passwordRequired,
    isGestureActive,
    isSearchOpen,
    isGridOrganizerOpen,
    formFieldsByPage,
    emit,
    hushClip,
  ]);

  // Low-frequency stuck & 30-min unsaved dwell check (paused on visibilitychange, zero setInterval)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timer: number | null = null;
    const tick = () => {
      if (!document.hidden && pdfBytes && activeTool) {
        const stuckSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
        const unsavedSec = firstUnsavedAtRef.current
          ? Math.floor((Date.now() - firstUnsavedAtRef.current) / 1000)
          : 0;
        updateClipSituation({
          stuckOnToolSec: stuckSec,
          unsavedEditDurationSec: unsavedSec,
        });
      }
      if (!document.hidden) {
        timer = window.setTimeout(tick, 5000);
      }
    };
    const onVis = () => {
      if (document.hidden && timer) {
        window.clearTimeout(timer);
        timer = null;
      } else if (!document.hidden && !timer) {
        timer = window.setTimeout(tick, 5000);
      }
    };
    timer = window.setTimeout(tick, 5000);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pdfBytes, activeTool]);

  // Listen to undo actions & modal opens from global editor shortcuts
  useEffect(() => {
    const onUndoKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        recordClipUserAction('undo');
      }
    };
    window.addEventListener('keydown', onUndoKey);
    return () => window.removeEventListener('keydown', onUndoKey);
  }, []);

  return null;
};
