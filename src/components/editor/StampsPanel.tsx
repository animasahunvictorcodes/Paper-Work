import React, { useRef, useState, useEffect } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { copy } from '../../copy';
import { Stamp, ListOrdered, Image as ImageIcon, Type, Upload, Trash2, AlertTriangle, ArrowUp } from 'lucide-react';
import { pdfRenderer } from '../../services/pdfRenderer';

export const StampsPanel: React.FC = () => {
  const {
    activeTool,
    watermark,
    updateWatermark,
    pageNumbers,
    updatePageNumbers,
    pages,
    currentPageIndex,
    sourceDocs,
  } = useEditorStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hasTextCollision, setHasTextCollision] = useState(false);
  const [hasExistingNumbering, setHasExistingNumbering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const checkCollision = async () => {
      const activePage = pages[currentPageIndex];
      if (!activePage) return;
      const bytes = sourceDocs[activePage.sourceDocId];
      if (!bytes) return;

      try {
        const docProxy = await pdfRenderer.loadDocument(bytes, activePage.sourceDocId);
        const textLayer = await pdfRenderer.extractTextLayer(docProxy, activePage.sourcePageIndex + 1, 1.0, activePage.rotation);
        if (cancelled) return;

        if (activeTool === 'page-numbers') {
          const isBottom = pageNumbers.position.startsWith('bottom');
          const isTop = pageNumbers.position.startsWith('top');

          // C5: Detect if footer already contains numbering (text matching "Page N of M" or a lone number in bottom margin)
          const footerNumberingRegex = /(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\b\d+\s*(?:of|\/)\s*\d+\b|^\s*[-–—]?\s*\d+\s*[-–—]?\s*$|^\s*[-–—]?\s*[ivxlcdm]+\s*[-–—]?\s*$)/i;

          let footerNumbering = false;
          let generalCollision = false;

          for (const item of textLayer) {
            const trimmed = item.str?.trim() || '';
            const inBottomMargin = item.y > 680;
            const inTopMargin = item.y < 60;

            if (inBottomMargin && footerNumberingRegex.test(trimmed)) {
              footerNumbering = true;
            }

            if ((isBottom && inBottomMargin) || (isTop && inTopMargin)) {
              generalCollision = true;
            }
          }

          setHasExistingNumbering(footerNumbering);
          setHasTextCollision(generalCollision);

          if (footerNumbering && isBottom) {
            updatePageNumbers({ hasCollision: true });
          } else {
            updatePageNumbers({ hasCollision: false });
          }
        } else if (activeTool === 'watermark') {
          const centerTextCount = textLayer.filter(item => item.y > 250 && item.y < 550).length;
          setHasTextCollision(centerTextCount > 5 && Boolean(watermark.text || watermark.imageDataUrl));
        }
      } catch {}
    };

    checkCollision();
    return () => {
      cancelled = true;
    };
  }, [pages, currentPageIndex, sourceDocs, activeTool, pageNumbers.position, watermark.text, watermark.imageDataUrl, updatePageNumbers]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateWatermark({
          type: 'image',
          imageDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  if (activeTool === 'watermark') {
    const isImage = watermark.type === 'image';

    return (
      <div className="p-4 bg-paper-50 dark:bg-paper-900 border-l border-paper-300 dark:border-paper-800 w-full lg:w-80 flex flex-col h-full text-sm select-none space-y-4">
        <div className="flex items-center gap-2 font-bold text-paper-900 dark:text-paper-100">
          <Stamp className="w-4 h-4 text-accent" />
          <span>{copy.stampsAndMarks.watermarkTitle}</span>
        </div>

        {/* Text Collision Warning with 1-click nudge */}
        {hasTextCollision && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 animate-float-up">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>This stamp may cover text on page {currentPageIndex + 1}. Move it?</span>
            </div>
            <button
              onClick={() => {
                updateWatermark({ rotation: -45, opacity: 0.15 });
                setHasTextCollision(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-200 dark:bg-amber-800 hover:bg-amber-300 dark:hover:bg-amber-700 text-amber-900 dark:text-amber-100 font-bold font-sans text-[11px] shrink-0 transition-colors"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Nudge</span>
            </button>
          </div>
        )}

        {/* Type Switcher: Text vs Image */}
        <div className="flex gap-2 p-1 bg-paper-200 dark:bg-paper-800 rounded border border-paper-300 dark:border-paper-700">
          <button
            onClick={() => updateWatermark({ type: 'text' })}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1 text-xs font-medium rounded transition-all ${
              !isImage
                ? 'bg-white dark:bg-paper-900 text-accent shadow-flat-sm font-bold'
                : 'text-paper-600 dark:text-paper-400 hover:text-paper-900'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Text</span>
          </button>
          <button
            onClick={() => updateWatermark({ type: 'image' })}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1 text-xs font-medium rounded transition-all ${
              isImage
                ? 'bg-white dark:bg-paper-900 text-accent shadow-flat-sm font-bold'
                : 'text-paper-600 dark:text-paper-400 hover:text-paper-900'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Image</span>
          </button>
        </div>

        {!isImage ? (
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">
              {copy.stampsAndMarks.watermarkTextPrompt}
            </label>
            <input
              type="text"
              value={watermark.text}
              onChange={(e) => updateWatermark({ text: e.target.value })}
              className="w-full px-3 py-1.5 text-sm rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
              placeholder="e.g. CONFIDENTIAL, DRAFT"
            />
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block text-xs font-sans text-paper-500 mb-1">
              Watermark Image (PNG/JPG)
            </label>
            {watermark.imageDataUrl ? (
              <div className="p-2 border border-paper-300 dark:border-paper-700 rounded bg-white dark:bg-paper-950 flex items-center justify-between gap-2">
                <img
                  src={watermark.imageDataUrl}
                  alt="Watermark preview"
                  className="h-10 max-w-[140px] object-contain"
                />
                <button
                  onClick={() => updateWatermark({ imageDataUrl: undefined })}
                  className="p-1 text-paper-400 hover:text-accent rounded"
                  title="Remove image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-4 border-2 border-dashed border-paper-300 dark:border-paper-700 hover:border-accent rounded flex flex-col items-center justify-center gap-1 text-paper-500 hover:text-accent transition-colors"
              >
                <Upload className="w-5 h-5 mb-0.5" />
                <span className="text-xs font-medium">Select watermark image</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleImageUpload}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">
            {copy.stampsAndMarks.opacity}: {Math.round(watermark.opacity * 100)}%
          </label>
          <input
            type="range"
            min="0.05"
            max="1.0"
            step="0.05"
            value={watermark.opacity}
            onChange={(e) => updateWatermark({ opacity: parseFloat(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">
            {copy.stampsAndMarks.rotation}: {watermark.rotation}&deg;
          </label>
          <input
            type="range"
            min="-90"
            max="90"
            step="5"
            value={watermark.rotation}
            onChange={(e) => updateWatermark({ rotation: parseInt(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        {!isImage ? (
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">
              Font Size: {watermark.fontSize}px
            </label>
            <input
              type="range"
              min="20"
              max="96"
              step="2"
              value={watermark.fontSize}
              onChange={(e) => updateWatermark({ fontSize: parseInt(e.target.value) })}
              className="w-full accent-accent"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">
              Image Scale: {Math.round((watermark.imageScale || 0.5) * 100)}%
            </label>
            <input
              type="range"
              min="0.1"
              max="1.5"
              step="0.05"
              value={watermark.imageScale || 0.5}
              onChange={(e) => updateWatermark({ imageScale: parseFloat(e.target.value) })}
              className="w-full accent-accent"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">Pages to Apply</label>
          <div className="flex gap-2">
            <button
              onClick={() => updateWatermark({ applyTo: 'all' })}
              className={`flex-1 py-1 text-xs font-medium rounded border ${
                watermark.applyTo === 'all'
                  ? 'border-accent bg-accent text-white'
                  : 'border-paper-300 dark:border-paper-700'
              }`}
            >
              All Pages
            </button>
            <button
              onClick={() => updateWatermark({ applyTo: 'custom' })}
              className={`flex-1 py-1 text-xs font-medium rounded border ${
                watermark.applyTo === 'custom'
                  ? 'border-accent bg-accent text-white'
                  : 'border-paper-300 dark:border-paper-700'
              }`}
            >
              Custom Pages
            </button>
          </div>
          {watermark.applyTo === 'custom' && (
            <input
              type="text"
              placeholder="e.g. 2-5, 8"
              value={watermark.pagesList}
              onChange={(e) => updateWatermark({ pagesList: e.target.value })}
              className="mt-2 w-full px-2 py-1 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          )}
        </div>

        <div className="pt-2 border-t border-paper-200 dark:border-paper-800 space-y-2">
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Header Text (Optional)</label>
            <input
              type="text"
              value={pageNumbers.headerText || ''}
              onChange={(e) => updatePageNumbers({ headerText: e.target.value })}
              placeholder="e.g. Confidential · {page}/{total}"
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Footer Text (Optional)</label>
            <input
              type="text"
              value={pageNumbers.footerText || ''}
              onChange={(e) => updatePageNumbers({ footerText: e.target.value })}
              placeholder="e.g. Internal Review"
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
        </div>

        <div className="pt-2 text-xs font-sans text-paper-400">
          {copy.stampsAndMarks.previewNote}
        </div>
      </div>
    );
  }

  if (activeTool === 'page-numbers') {
    return (
      <div className="p-4 bg-paper-50 dark:bg-paper-900 border-l border-paper-300 dark:border-paper-800 w-full lg:w-80 flex flex-col h-full text-sm select-none space-y-4">
        <div className="flex items-center justify-between gap-2 font-bold text-paper-900 dark:text-paper-100">
          <div className="flex items-center gap-2">
            <ListOrdered className="w-4 h-4 text-accent" />
            <span>{copy.stampsAndMarks.pageNumbersTitle}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(pageNumbers.enabled)}
            onClick={() => updatePageNumbers({ enabled: !pageNumbers.enabled })}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
              pageNumbers.enabled
                ? 'bg-accent text-white'
                : 'bg-paper-200 dark:bg-paper-800 text-paper-600 dark:text-paper-400'
            }`}
          >
            {pageNumbers.enabled ? 'On' : 'Off'}
          </button>
        </div>

        {/* C5: Existing numbering warning: "These pages seem to be numbered already. Add anyway?" */}
        {hasExistingNumbering && pageNumbers.position.startsWith('bottom') && !pageNumbers.confirmedCollision ? (
          <div
            role="alert"
            data-testid="page-numbers-collision-alert"
            className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-400 dark:border-amber-600 text-xs text-amber-950 dark:text-amber-100 space-y-2 animate-float-up"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="font-semibold leading-relaxed">
                These pages seem to be numbered already. Add anyway?
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  updatePageNumbers({ confirmedCollision: true });
                }}
                className="px-3 py-1.5 rounded-lg bg-accent text-accent-contrast font-bold text-xs shadow-flat-sm hover:brightness-110"
                data-testid="page-numbers-add-anyway-btn"
              >
                Add anyway
              </button>
              <button
                type="button"
                onClick={() => {
                  updatePageNumbers({ position: 'top-center', hasCollision: false });
                }}
                className="px-3 py-1.5 rounded-lg bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 font-bold text-xs hover:bg-paper-300 dark:hover:bg-paper-700"
              >
                Place at top
              </button>
            </div>
          </div>
        ) : hasTextCollision && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 animate-float-up">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>This stamp may cover text on page {currentPageIndex + 1}. Move it?</span>
            </div>
            <button
              onClick={() => {
                updatePageNumbers({
                  position: pageNumbers.position.startsWith('bottom') ? 'top-center' : 'bottom-center',
                });
                setHasTextCollision(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-200 dark:bg-amber-800 hover:bg-amber-300 dark:hover:bg-amber-700 text-amber-900 dark:text-amber-100 font-bold font-sans text-[11px] shrink-0 transition-colors"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Nudge upward</span>
            </button>
          </div>
        )}

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">Format</label>
          <select
            value={pageNumbers.format}
            onChange={(e) => updatePageNumbers({ enabled: true, format: e.target.value as any })}
            className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
          >
            <option value="Page 1 of {total}">Page 1 of {'{total}'}</option>
            <option value="Page 1">Page 1</option>
            <option value="1 / {total}">1 / {'{total}'}</option>
            <option value="1">1</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">Position</label>
          <select
            value={pageNumbers.position}
            onChange={(e) => updatePageNumbers({ enabled: true, position: e.target.value as any })}
            className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
          >
            <option value="bottom-center">Bottom Center</option>
            <option value="bottom-right">Bottom Right</option>
            <option value="bottom-left">Bottom Left</option>
            <option value="top-center">Top Center</option>
            <option value="top-right">Top Right</option>
            <option value="top-left">Top Left</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Start Page</label>
            <input
              type="number"
              min="1"
              value={pageNumbers.startPage}
              onChange={(e) => updatePageNumbers({ enabled: true, startPage: parseInt(e.target.value) || 1 })}
              className="w-full px-2.5 py-1 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Start Number</label>
            <input
              type="number"
              min="1"
              value={pageNumbers.startNumber}
              onChange={(e) => updatePageNumbers({ enabled: true, startNumber: parseInt(e.target.value) || 1 })}
              className="w-full px-2.5 py-1 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-sans text-paper-500 mb-1">
            Font Size: {pageNumbers.fontSize} pt (Default: 10 pt Helvetica)
          </label>
          <input
            type="range"
            min="9"
            max="18"
            value={pageNumbers.fontSize}
            onChange={(e) => updatePageNumbers({ enabled: true, fontSize: parseInt(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        <div className="pt-2 border-t border-paper-200 dark:border-paper-800 space-y-2">
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Header Text (Optional)</label>
            <input
              type="text"
              value={pageNumbers.headerText || ''}
              onChange={(e) => updatePageNumbers({ headerText: e.target.value })}
              placeholder="e.g. Confidential · {page}/{total}"
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
          <div>
            <label className="block text-xs font-sans text-paper-500 mb-1">Footer Text (Optional)</label>
            <input
              type="text"
              value={pageNumbers.footerText || ''}
              onChange={(e) => updatePageNumbers({ footerText: e.target.value })}
              placeholder="e.g. Internal Review"
              className="w-full px-2.5 py-1.5 text-xs rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 font-sans"
            />
          </div>
        </div>

        <div className="pt-2 text-xs font-sans text-paper-400">
          {copy.stampsAndMarks.previewNote}
        </div>
      </div>
    );
  }

  return null;
};
