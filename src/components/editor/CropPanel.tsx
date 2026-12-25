import React from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useCropStore } from '../../store/cropStore';
import { toastManager } from '../../services/toastManager';
import {
  cropBoxToMarginsPercent,
  marginsPercentToCropBox,
  fitAspectToCropBox,
  detectContentCropFromRgba,
  DEFAULT_CROP_BOX,
} from '../../utils/cropMath';
import { Check, Layers, RotateCcw, Sparkles, Maximize2 } from 'lucide-react';

export const CropPanel: React.FC = () => {
  const { pages, currentPageIndex, setPageCrop, setCropAllPages } = useEditorStore();
  const { drafts, setDraft, clearDraft, clearAllDrafts } = useCropStore();

  const activePage = pages[currentPageIndex];
  const draftBox = drafts[currentPageIndex];
  const cropBox = draftBox || activePage?.crop || DEFAULT_CROP_BOX;
  const isCroppedPreview = Boolean(activePage?.crop && !draftBox);
  const margins = cropBoxToMarginsPercent(cropBox);

  const findActiveCanvas = (): HTMLCanvasElement | null => {
    const selectors = [
      `[data-testid="page-canvas-${currentPageIndex}"] canvas`,
      `[data-page-index="${currentPageIndex}"] canvas`,
      'main canvas',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel) as HTMLCanvasElement | null;
      if (el && el.width > 0 && el.height > 0) return el;
    }
    return null;
  };

  const handleMarginChange = (edge: 'top' | 'right' | 'bottom' | 'left', rawValue: string) => {
    const val = Number(rawValue);
    if (!Number.isFinite(val)) return;
    const nextBox = marginsPercentToCropBox({
      ...margins,
      [edge]: Math.max(0, Math.min(90, val)),
    });
    setDraft(currentPageIndex, nextBox);
  };

  const handleAspectPreset = (ratio: number | 'full') => {
    if (ratio === 'full') {
      setDraft(currentPageIndex, { x: 0, y: 0, width: 1, height: 1 });
      return;
    }
    const c = findActiveCanvas();
    const pageW = c?.width || 595;
    const pageH = c?.height || 842;
    const next = fitAspectToCropBox(cropBox, ratio, pageW, pageH);
    setDraft(currentPageIndex, next);
  };

  const handleAutoTrim = () => {
    const targetCanvas = findActiveCanvas();

    if (!targetCanvas) {
      toastManager.show({
        message: 'Page canvas is still rendering. Wait a moment and try again.',
        type: 'warning',
      });
      return;
    }

    try {
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      const imageData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
      const detected = detectContentCropFromRgba(imageData.data, targetCanvas.width, targetCanvas.height);
      if (!detected) {
        toastManager.show({
          message: 'No uniform white border detected on this page.',
          type: 'info',
        });
        return;
      }
      setDraft(currentPageIndex, detected);
      toastManager.show({
        message: 'Auto-trimmed surrounding white margins.',
        type: 'success',
        durationMs: 2200,
      });
    } catch {
      toastManager.show({
        message: 'Could not sample pixels from this page canvas.',
        type: 'warning',
      });
    }
  };

  const handleApplyPage = () => {
    setPageCrop(currentPageIndex, cropBox);
    clearDraft(currentPageIndex);
    toastManager.show({
      message: `Crop applied to page ${currentPageIndex + 1}.`,
      type: 'success',
      durationMs: 2200,
    });
  };

  const handleApplyAll = () => {
    setCropAllPages(cropBox);
    clearAllDrafts();
    toastManager.show({
      message: `Crop applied to all ${pages.length} pages.`,
      type: 'success',
      durationMs: 2200,
    });
  };

  const handleReset = () => {
    setPageCrop(currentPageIndex, undefined);
    clearDraft(currentPageIndex);
    toastManager.show({
      message: `Crop cleared on page ${currentPageIndex + 1}.`,
      type: 'info',
      durationMs: 1800,
    });
  };

  const croppedCount = pages.filter((p) => Boolean(p.crop)).length;

  return (
    <div className="p-3 space-y-2.5 font-sans text-xs">
      <div className="flex items-center justify-between">
        <span className="font-heading font-bold uppercase tracking-wider text-accent">
          Crop Controls
        </span>
        {croppedCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent font-semibold text-[10px]">
            {croppedCount} page{croppedCount === 1 ? '' : 's'} cropped
          </span>
        )}
      </div>

      {/* Applied Crop Banner */}
      {isCroppedPreview && activePage?.crop && (
        <div className="p-2 rounded-lg bg-accent/10 border border-accent/30 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-accent">
            <span>
              Page {currentPageIndex + 1} cropped ({Math.round(activePage.crop.width * 100)}% &times; {Math.round(activePage.crop.height * 100)}%)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDraft(currentPageIndex, { ...activePage.crop! })}
            className="w-full py-1 px-2 rounded border border-accent/40 bg-white dark:bg-paper-900 hover:bg-paper-100 dark:hover:bg-paper-800 text-paper-900 dark:text-paper-100 font-semibold text-xs transition-colors"
          >
            Adjust Crop Frame
          </button>
        </div>
      )}

      {/* Auto-Trim Smart Detection */}
      <button
        type="button"
        onClick={handleAutoTrim}
        className="w-full py-2 px-3 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent border border-accent/30 font-bold flex items-center justify-center gap-1.5 transition-colors"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>Auto-Trim White Margins</span>
      </button>

      {/* Aspect Ratio Presets */}
      <div className="space-y-1">
        <span className="block text-[11px] font-semibold text-paper-600 dark:text-paper-400">
          Aspect &amp; Framing Presets
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleAspectPreset('full')}
            className="py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-semibold flex items-center justify-center gap-1"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Full Page</span>
          </button>
          <button
            type="button"
            onClick={() => handleAspectPreset(210 / 297)}
            className="py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-semibold"
          >
            A4 Portrait
          </button>
          <button
            type="button"
            onClick={() => handleAspectPreset(8.5 / 11)}
            className="py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-semibold"
          >
            US Letter
          </button>
          <button
            type="button"
            onClick={() => handleAspectPreset(1)}
            className="py-1.5 px-2 rounded border border-paper-300 dark:border-paper-700 hover:border-accent text-paper-800 dark:text-paper-200 font-semibold"
          >
            1:1 Square
          </button>
        </div>
      </div>

      {/* Exact MarginTrim Sliders/Inputs */}
      <div className="space-y-1 p-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-paper-600 dark:text-paper-400">
            Trim Margins (%)
          </span>
          <span className="text-paper-500">
            {Math.round(cropBox.width * 100)}% &times; {Math.round(cropBox.height * 100)}%
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { key: 'top', label: 'Top' },
              { key: 'bottom', label: 'Bottom' },
              { key: 'left', label: 'Left' },
              { key: 'right', label: 'Right' },
            ] as const
          ).map(({ key, label }) => (
            <label key={key} className="block space-y-0.5">
              <span className="text-[10px] text-paper-500">{label}</span>
              <input
                type="number"
                min={0}
                max={85}
                step={0.5}
                value={margins[key]}
                onChange={(e) => handleMarginChange(key, e.target.value)}
                className="w-full px-1.5 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 text-paper-900 dark:text-paper-100 text-[11px]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Apply / Reset */}
      <div className="space-y-1.5 pt-0.5">
        <button
          type="button"
          onClick={handleApplyPage}
          className="w-full py-2 rounded-lg bg-accent hover:bg-accent-hover text-white font-bold flex items-center justify-center gap-1.5 shadow-flat-sm"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Apply to Page {currentPageIndex + 1}</span>
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleApplyAll}
            className="py-2 px-2 rounded-lg border border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800 text-paper-900 dark:text-paper-100 font-semibold flex items-center justify-center gap-1"
          >
            <Layers className="w-3.5 h-3.5 text-accent" />
            <span>Apply All</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="py-2 px-2 rounded-lg border border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800 text-paper-600 dark:text-paper-400 font-semibold flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
        <p className="text-[11px] text-paper-500 dark:text-paper-400 leading-relaxed pt-1">
          Applied crops hide outer margins right away and trim page bounds permanently on Export PDF.
        </p>
      </div>
    </div>
  );
};
