import { useMemo } from 'react';
import { useEditorStore, Annotation } from '../store/editorStore';

export interface DocumentChangeItem {
  id: string;
  type: 'rotate' | 'crop' | 'annotation' | 'signature' | 'text-edit' | 'redaction' | 'watermark' | 'page-numbers';
  typeLabel: string;
  pageIndex: number; // 0-based
  summary: string;
  onRemove: () => void;
  onJump: () => void;
}

export interface GroupedChanges {
  pageIndex: number;
  pageLabel: string;
  items: DocumentChangeItem[];
}

/**
 * Requirement M1.4: Tracks user changes grouped by page.
 * Provides per-item Undo/Remove, Jump to page, and screen-reader announcements.
 */
export function useDocumentChanges() {
  const {
    pages,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    setCurrentPageIndex,
    deleteAnnotation,
    removeRedaction,
    rotatePage,
    setPageCrop,
    updateWatermark,
    updatePageNumbers,
  } = useEditorStore();

  const changesList = useMemo(() => {
    const list: DocumentChangeItem[] = [];

    // 1. Page Rotations & Crops
    pages.forEach((page, idx) => {
      if (page.rotation && page.rotation % 360 !== 0) {
        list.push({
          id: `rotate-${page.id}`,
          type: 'rotate',
          typeLabel: 'Rotation',
          pageIndex: idx,
          summary: `Rotated ${page.rotation}°`,
          onRemove: () => rotatePage(idx, (360 - page.rotation) % 360),
          onJump: () => setCurrentPageIndex(idx),
        });
      }
      if (page.crop) {
        list.push({
          id: `crop-${page.id}`,
          type: 'crop',
          typeLabel: 'Crop',
          pageIndex: idx,
          summary: `Custom page crop (${Math.round(page.crop.width * 100)}% × ${Math.round(page.crop.height * 100)}%)`,
          onRemove: () => setPageCrop(idx, undefined),
          onJump: () => setCurrentPageIndex(idx),
        });
      }
    });

    // 2. Annotations & Signatures & Text Edits
    Object.entries(annotations).forEach(([pageKey, pageAnnots]) => {
      const pageIdx = parseInt(pageKey, 10);
      pageAnnots.forEach((annot: Annotation) => {
        let type: DocumentChangeItem['type'] = 'annotation';
        let typeLabel = 'Annotation';
        let summary: string = String(annot.type);

        if (annot.type === 'signature' || annot.imageDataUrl?.startsWith('data:image')) {
          type = 'signature';
          typeLabel = 'Signature';
          summary = 'Placed signature';
        } else if (annot.type === 'text-edit' || annot.originalText) {
          type = 'text-edit';
          typeLabel = 'Text Edit';
          summary = `Replaced: "${(annot.text || '').slice(0, 24)}${(annot.text || '').length > 24 ? '…' : ''}"`;
        } else if (annot.type === 'draw') {
          summary = 'Freehand ink stroke';
        } else if (annot.type === 'highlight') {
          summary = 'Text highlight';
        } else if (annot.type === 'text') {
          summary = `Text: "${(annot.text || '').slice(0, 20)}"`;
        } else if (annot.type === 'stamp') {
          summary = `Stamp (${annot.stampText || annot.stampPreset || 'Stamp'})`;
        } else {
          summary = `${annot.type.charAt(0).toUpperCase() + annot.type.slice(1)} object`;
        }

        list.push({
          id: annot.id,
          type,
          typeLabel,
          pageIndex: pageIdx,
          summary,
          onRemove: () => deleteAnnotation(annot.id),
          onJump: () => setCurrentPageIndex(pageIdx),
        });
      });
    });

    // 3. Redactions
    Object.entries(redactions).forEach(([pageKey, pageReds]) => {
      const pageIdx = parseInt(pageKey, 10);
      pageReds.forEach((red, rIdx) => {
        list.push({
          id: red.id || `red-${pageIdx}-${rIdx}`,
          type: 'redaction',
          typeLabel: 'Redaction',
          pageIndex: pageIdx,
          summary: `Redaction box #${rIdx + 1}`,
          onRemove: () => removeRedaction(pageIdx, red.id),
          onJump: () => setCurrentPageIndex(pageIdx),
        });
      });
    });

    // 4. Global Watermark (if set)
    if (watermark && (watermark.text.trim() || (watermark.type === 'image' && watermark.imageDataUrl))) {
      list.push({
        id: 'global-watermark',
        type: 'watermark',
        typeLabel: 'Watermark',
        pageIndex: 0,
        summary:
          watermark.type === 'image'
            ? 'Image watermark'
            : `Watermark "${watermark.text.slice(0, 20)}"`,
        onRemove: () => updateWatermark({ text: '', imageDataUrl: undefined, type: 'text' }),
        onJump: () => setCurrentPageIndex(0),
      });
    }

    // 5. Global Page Numbers (if enabled)
    if (
      pageNumbers &&
      (pageNumbers.enabled || pageNumbers.headerText?.trim() || pageNumbers.footerText?.trim())
    ) {
      list.push({
        id: 'global-page-numbers',
        type: 'page-numbers',
        typeLabel: 'Page Numbers',
        pageIndex: 0,
        summary: `Format "${pageNumbers.format}" (${pageNumbers.position})`,
        onRemove: () => updatePageNumbers({ enabled: false, headerText: '', footerText: '' }),
        onJump: () => setCurrentPageIndex(0),
      });
    }

    return list;
  }, [pages, annotations, redactions, watermark, pageNumbers, setCurrentPageIndex, deleteAnnotation, removeRedaction, rotatePage, setPageCrop, updateWatermark, updatePageNumbers]);

  const groupedChanges: GroupedChanges[] = useMemo(() => {
    const map = new Map<number, DocumentChangeItem[]>();
    changesList.forEach((item) => {
      const existing = map.get(item.pageIndex) || [];
      existing.push(item);
      map.set(item.pageIndex, existing);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([pageIndex, items]) => ({
        pageIndex,
        pageLabel: `Page ${pageIndex + 1}`,
        items,
      }));
  }, [changesList]);

  return {
    totalChanges: changesList.length,
    changesList,
    groupedChanges,
  };
}
