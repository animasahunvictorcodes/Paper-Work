import React, { useEffect, useRef } from 'react';
import { useEditorStore, PageItem, Annotation } from '../../store/editorStore';
import { AppIcon } from '../common/iconMap';
import { X, ExternalLink, Trash2, RotateCcw, AlertCircle } from 'lucide-react';
import { sounds } from '../../services/soundEffects';

export interface DocumentChangeItem {
  id: string;
  pageIndex: number;
  type: 'rotate' | 'crop' | 'text-edit' | 'annotate' | 'sign' | 'redact' | 'watermark' | 'page-numbers';
  title: string;
  summary: string;
  revert: () => void;
}

export function getSessionChanges(
  pages: PageItem[],
  annotations: Record<number, Annotation[]>,
  redactions: Record<number, { id: string; x: number; y: number; width: number; height: number }[]>,
  watermark?: any,
  pageNumbers?: any
): DocumentChangeItem[] {
  const list: DocumentChangeItem[] = [];

  // 1. Page Rotations
  pages.forEach((p, idx) => {
    if (p.rotation !== 0) {
      list.push({
        id: `rot_${p.id}`,
        pageIndex: idx,
        type: 'rotate',
        title: 'Page Rotation',
        summary: `Rotated ${p.rotation}° clockwise`,
        revert: () => {
          useEditorStore.getState().rotatePage(idx, -p.rotation);
        },
      });
    }
  });

  // 2. Page Crops
  pages.forEach((p, idx) => {
    if (p.crop) {
      list.push({
        id: `crop_${p.id}`,
        pageIndex: idx,
        type: 'crop',
        title: 'Page Crop',
        summary: `Framed area: ${Math.round(p.crop.width * 100)}% x ${Math.round(p.crop.height * 100)}%`,
        revert: () => {
          useEditorStore.getState().setPageCrop(idx, undefined as any);
        },
      });
    }
  });

  // 3. Annotations, Signatures, and Text Edits
  Object.entries(annotations).forEach(([pStr, annos]) => {
    const pIdx = parseInt(pStr, 10);
    annos.forEach((a) => {
      let type: DocumentChangeItem['type'] = 'annotate';
      let title = 'Annotation';
      let summary = `${a.type.toUpperCase()} object`;

      if (a.type === 'text-edit') {
        type = 'text-edit';
        title = 'Text Edit';
        summary = `"${(a.text || '').slice(0, 32)}${(a.text || '').length > 32 ? '...' : ''}"`;
      } else if (a.type === 'signature') {
        type = 'sign';
        title = 'Signature';
        summary = 'Drawn or typed signature';
      } else if (a.type === 'rect') {
        title = 'Rectangle Box';
        summary = `Color: ${a.color}`;
      } else if (a.type === 'draw') {
        title = 'Freehand Drawing';
        summary = `${a.points?.length || 0} ink points`;
      } else if (a.type === 'highlight') {
        title = 'Highlight';
        summary = 'Text highlighter marking';
      }

      list.push({
        id: a.id,
        pageIndex: pIdx,
        type,
        title,
        summary,
        revert: () => {
          useEditorStore.getState().deleteAnnotation(a.id);
        },
      });
    });
  });

  // 4. Redactions
  Object.entries(redactions).forEach(([pStr, reds]) => {
    const pIdx = parseInt(pStr, 10);
    reds.forEach((r, rIdx) => {
      list.push({
        id: r.id,
        pageIndex: pIdx,
        type: 'redact',
        title: 'Redaction Mask',
        summary: `Redacted area #${rIdx + 1}`,
        revert: () => {
          useEditorStore.getState().removeRedaction(pIdx, r.id);
        },
      });
    });
  });

  // 5. Watermark
  if (watermark && (watermark.text?.trim() || watermark.imageDataUrl)) {
    list.push({
      id: 'doc_watermark',
      pageIndex: 0,
      type: 'watermark',
      title: 'Watermark',
      summary: watermark.type === 'image' ? 'Image watermark' : `"${watermark.text}"`,
      revert: () => {
        useEditorStore.getState().updateWatermark({ text: '', imageDataUrl: undefined });
      },
    });
  }

  // 6. Page Numbers
  if (pageNumbers && pageNumbers.enabled !== false && pageNumbers.format) {
    list.push({
      id: 'doc_page_numbers',
      pageIndex: 0,
      type: 'page-numbers',
      title: 'Page Numbers',
      summary: `Format: ${pageNumbers.format}`,
      revert: () => {
        useEditorStore.getState().updatePageNumbers({ enabled: false });
      },
    });
  }

  return list;
}

interface ChangesPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangesPanel: React.FC<ChangesPanelProps> = ({ isOpen, onClose }) => {
  const { pages, annotations, redactions, watermark, pageNumbers, setCurrentPageIndex } = useEditorStore();
  const modalRef = useRef<HTMLDivElement>(null);

  const changes = getSessionChanges(pages, annotations, redactions, watermark, pageNumbers);

  // Group changes by pageIndex
  const groupedChanges = changes.reduce<Record<number, DocumentChangeItem[]>>((acc, item) => {
    if (!acc[item.pageIndex]) acc[item.pageIndex] = [];
    acc[item.pageIndex].push(item);
    return acc;
  }, {});

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="changes-panel-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans select-none animate-fade-in"
    >
      <div
        ref={modalRef}
        className="max-w-lg w-full bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-float-up"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-paper-300 dark:border-paper-800 bg-paper-50 dark:bg-paper-950">
          <div className="flex items-center gap-2">
            <AppIcon name="changes" className="w-5 h-5 text-accent" />
            <h2 id="changes-panel-title" className="text-base font-bold text-paper-900 dark:text-paper-100">
              Document Changes ({changes.length})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
            aria-label="Close changes panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Changes List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {changes.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <AlertCircle className="w-8 h-8 text-paper-400 mx-auto opacity-50" />
              <p className="text-sm font-semibold text-paper-700 dark:text-paper-300">No Changes Made Yet</p>
              <p className="text-xs text-paper-500 max-w-xs mx-auto">
                Any annotations, signatures, rotations, text edits, or redactions will appear here.
              </p>
            </div>
          ) : (
            Object.entries(groupedChanges).map(([pageStr, items]) => {
              const pNum = parseInt(pageStr, 10) + 1;
              return (
                <div
                  key={pageStr}
                  className="bg-paper-50 dark:bg-paper-950 border border-paper-300 dark:border-paper-800 rounded-xl p-3 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-1.5">
                    <span className="text-xs font-sans font-bold text-paper-800 dark:text-paper-200">
                      Page {pNum}
                    </span>
                    <button
                      onClick={() => {
                        setCurrentPageIndex(pNum - 1);
                        sounds.playPaperRustle();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-accent hover:underline"
                    >
                      <span>Jump to page</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-paper-100 dark:bg-paper-900 border border-paper-200 dark:border-paper-800 text-xs font-sans"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-paper-200 dark:bg-paper-800 text-[10px] font-bold uppercase tracking-wider text-paper-700 dark:text-paper-300 shrink-0">
                            {item.type}
                          </span>
                          <span className="truncate text-paper-800 dark:text-paper-200 font-semibold" title={item.summary}>
                            {item.summary}
                          </span>
                        </div>

                        <button
                          onClick={() => {
                            item.revert();
                            sounds.playTrashScrap();
                          }}
                          className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950 transition-colors shrink-0"
                          title="Undo / Remove this change"
                          aria-label={`Remove change ${item.summary}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-paper-300 dark:border-paper-800 bg-paper-50 dark:bg-paper-950 flex items-center justify-between text-xs font-sans text-paper-500">
          <span>All edits saved locally</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-bold hover:bg-paper-300 dark:hover:bg-paper-700 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
