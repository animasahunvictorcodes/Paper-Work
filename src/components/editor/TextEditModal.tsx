import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  X,
  Trash2,
  Type,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  RotateCcw,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Pipette,
  Eraser,
  Sparkles,
} from 'lucide-react';
import { copy } from '../../copy';
import { evaluateWidthFit } from '../../services/textMetrics';
import { useModalHistory } from '../../services/modalHistory';

export interface TextEditItemData {
  id?: string;
  originalText: string;
  currentText: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily?: 'sans-serif' | 'serif' | 'monospace';
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline';
  textAlign?: 'left' | 'center' | 'right';
  color: string;
  backgroundColor?: string;
  paddingX?: number;
  targetPageIndex?: number;
  modalCanvasWidth?: number;
  modalCanvasHeight?: number;
  pdfX?: number;
  pdfY?: number;
  pdfWidth?: number;
  pdfHeight?: number;
  ascentPt?: number;
  descentPt?: number;
  fitToWidth?: boolean;
  matchQuality?: 'Good' | 'Approximate' | 'Limited';
  qualityReason?: string;
}

interface TextEditModalProps {
  item: TextEditItemData;
  canvasWidth: number;
  canvasHeight: number;
  onSave: (data: {
    text: string;
    fontSize: number;
    fontFamily: 'sans-serif' | 'serif' | 'monospace';
    fontWeight: 'normal' | 'bold';
    fontStyle: 'normal' | 'italic';
    textDecoration?: 'none' | 'underline';
    textAlign?: 'left' | 'center' | 'right';
    color: string;
    backgroundColor: string;
    paddingX: number;
    fitToWidth: boolean;
    pdfX?: number;
    pdfY?: number;
    pdfWidth?: number;
    pdfHeight?: number;
    ascentPt?: number;
    descentPt?: number;
    matchQuality?: 'Good' | 'Approximate' | 'Limited';
    qualityReason?: string;
  }) => void;
  onDelete?: () => void;
  onClose: () => void;
  onAddTextBoxInstead?: () => void;
}

export const TextEditModal: React.FC<TextEditModalProps> = ({
  item,
  canvasWidth,
  canvasHeight,
  onSave,
  onDelete,
  onClose,
  onAddTextBoxInstead,
}) => {
  const [text, setText] = useState(() =>
    String(item.currentText ?? (item as { text?: string }).text ?? item.originalText ?? '')
  );

  // Derive initial font size in pt: prefer pdfHeight if present, else fallback
  const detectedPt = Math.max(
    6,
    item.pdfHeight ? Math.round(item.pdfHeight) : Math.round((item.fontSize || 14) * 0.75)
  );
  const [fontSizePt, setFontSizePt] = useState(detectedPt);

  const [fontFamily, setFontFamily] = useState<'sans-serif' | 'serif' | 'monospace'>(
    item.fontFamily || 'sans-serif'
  );
  const [fontWeight, setFontWeight] = useState<'normal' | 'bold'>(item.fontWeight || 'normal');
  const [fontStyle, setFontStyle] = useState<'normal' | 'italic'>(item.fontStyle || 'normal');
  const [textDecoration, setTextDecoration] = useState<'none' | 'underline'>(item.textDecoration || 'none');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>(item.textAlign || 'left');
  const [color, setColor] = useState(item.color || '#000000');
  const [bgColor, setBgColor] = useState(item.backgroundColor || '#ffffff');
  const [paddingX, setPaddingX] = useState(item.paddingX ?? 2); // default minimal 2 pt
  const [isComposing, setIsComposing] = useState(false);

  // Fit to width: default ON when new width is within ~12%
  const [fitToWidth, setFitToWidth] = useState<boolean>(item.fitToWidth ?? true);

  // Disclosures & toggles
  const [showOriginal, setShowOriginal] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [previewMode, setPreviewMode] = useState<'after' | 'before'>('after');

  // Bind modal to browser history back button (Requirement P4.1)
  useModalHistory(true, onClose, 'textEditModal');

  // Viewport tracking for mobile virtual keyboard
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const handleViewport = () => {
      if (window.visualViewport) {
        const offset = window.innerHeight - window.visualViewport.height;
        setKeyboardOffset(Math.max(0, offset));
      }
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewport);
      window.visualViewport.addEventListener('scroll', handleViewport);
    }
    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewport);
        window.visualViewport.removeEventListener('scroll', handleViewport);
      }
    };
  }, []);

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(180, Math.max(64, textareaRef.current.scrollHeight))}px`;
    }
  }, [text]);

  // Missing characters check (ASCII / Latin-1 printable range)
  const missingChars = Array.from(text || '').filter((char) => {
    const code = char.charCodeAt(0);
    return code > 255 && !['—', '–', '“', '”', '’', '‘', '•', '…'].includes(char);
  });

  // Calculate width fit estimate
  const origWidth = item.pdfWidth || item.width * (canvasWidth || 600);
  const charWidth = fontSizePt * (fontFamily === 'monospace' ? 0.6 : 0.52);
  const newCalculatedWidth = (text || '').length * charWidth;
  const widthFitInfo = evaluateWidthFit(origWidth, newCalculatedWidth);

  const handleMatchOriginalStyle = () => {
    setFontFamily(item.fontFamily || 'sans-serif');
    setFontWeight(item.fontWeight || 'normal');
    setFontStyle(item.fontStyle || 'normal');
    setFontSizePt(detectedPt);
    setColor(item.color || '#000000');
  };

  const handleRemoveText = () => {
    setText('');
    const renderPx = Math.round(fontSizePt / 0.75);
    onSave({
      text: '',
      fontSize: renderPx,
      fontFamily,
      fontWeight,
      fontStyle,
      textDecoration: 'none',
      textAlign: 'left',
      color,
      backgroundColor: bgColor,
      paddingX,
      fitToWidth: false,
      pdfX: item.pdfX,
      pdfY: item.pdfY,
      pdfWidth: item.pdfWidth,
      pdfHeight: fontSizePt,
      ascentPt: item.ascentPt,
      descentPt: item.descentPt,
      matchQuality: item.matchQuality,
      qualityReason: 'Text removed; background whiteout mask applied to line bounds',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      const renderPx = Math.round(fontSizePt / 0.75);
      onSave({
        text,
        fontSize: renderPx,
        fontFamily,
        fontWeight,
        fontStyle,
        textDecoration,
        textAlign,
        color,
        backgroundColor: bgColor,
        paddingX,
        fitToWidth,
        pdfX: item.pdfX,
        pdfY: item.pdfY,
        pdfWidth: item.pdfWidth,
        pdfHeight: fontSizePt,
        ascentPt: item.ascentPt,
        descentPt: item.descentPt,
        matchQuality: item.matchQuality,
        qualityReason: item.qualityReason,
      });
    }
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const content = (
    <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-t-2xl md:rounded-lg p-4 sm:p-5 max-w-lg w-full max-h-[88dvh] overflow-y-auto shadow-2xl space-y-3.5 select-none text-xs">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-2.5">
        <div className="flex items-center gap-2 font-bold text-paper-900 dark:text-paper-100 text-sm">
          <Type className="w-4 h-4 text-accent" />
          <span>Edit Document Text</span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Match Quality Banner (Requirement B.11) */}
      <div className="p-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 border border-neutral-300 dark:border-neutral-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black uppercase ${
              item.matchQuality === 'Good'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : item.matchQuality === 'Limited'
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
            }`}
          >
            {item.matchQuality || 'Good'} Match
          </span>
          <span className="text-[11px] text-paper-700 dark:text-paper-300 truncate max-w-[240px]">
            {item.qualityReason || 'Metric-compatible font match'}
          </span>
        </div>
        {item.matchQuality === 'Limited' && onAddTextBoxInstead && (
          <button
            type="button"
            onClick={onAddTextBoxInstead}
            className="text-[11px] font-mono text-accent hover:underline font-bold shrink-0"
          >
            Add text box instead
          </button>
        )}
      </div>

      {/* Collapsed Original Text */}
      <div className="bg-paper-100 dark:bg-paper-800/80 p-2.5 rounded-lg border border-paper-300 dark:border-paper-700 space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-paper-500 font-bold">
            Original Text on Page
          </span>
          <button
            type="button"
            onClick={() => setShowOriginal(!showOriginal)}
            className="text-[11px] font-mono font-bold text-accent hover:underline flex items-center gap-0.5"
          >
            <span>{showOriginal ? 'Collapse' : 'Show original'}</span>
            {showOriginal ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
        <div
          className={`font-mono text-paper-800 dark:text-paper-200 ${
            showOriginal ? 'whitespace-pre-wrap break-words' : 'truncate'
          }`}
        >
          "{item.originalText}"
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Replacement Textarea */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-mono font-bold text-paper-800 dark:text-paper-200">
              Replacement Text
            </label>
            {text !== item.originalText && (
              <button
                type="button"
                onClick={() => setText(item.originalText)}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-accent hover:underline font-bold"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Revert to original</span>
              </button>
            )}
          </div>
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            onPaste={(e) => {
              e.preventDefault();
              const plain = e.clipboardData.getData('text/plain');
              const start = e.currentTarget.selectionStart;
              const end = e.currentTarget.selectionEnd;
              const val = text.substring(0, start) + plain + text.substring(end);
              setText(val.slice(0, 5000));
            }}
            spellCheck={true}
            maxLength={5000}
            rows={2}
            autoFocus
            className="w-full px-3 py-2 text-base md:text-sm rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 focus:outline-none focus:ring-2 focus:ring-accent resize-none leading-relaxed"
            style={{
              fontFamily:
                fontFamily === 'serif'
                  ? 'Georgia, serif'
                  : fontFamily === 'monospace'
                  ? 'monospace'
                  : 'sans-serif',
              fontWeight: fontWeight === 'bold' ? 'bold' : 'normal',
              fontStyle: fontStyle === 'italic' ? 'italic' : 'normal',
              textDecoration: textDecoration === 'underline' ? 'underline' : 'none',
              textAlign: textAlign,
            }}
            placeholder="Type replacement text..."
          />

          {missingChars.length > 0 && (
            <p className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
              ⚠️ {missingChars.length} character(s) use a fallback font.
            </p>
          )}
        </div>

        {/* Font Family, Weight & Style */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-mono font-semibold text-paper-700 dark:text-paper-300">
              Font Family & Style
            </label>
            <button
              type="button"
              onClick={handleMatchOriginalStyle}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-accent hover:underline font-bold"
              title="Copy font family, size and color from detected original"
            >
              <Pipette className="w-3 h-3" />
              <span>Match style</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value as any)}
              className="flex-1 min-w-0 max-w-full px-2.5 py-2 text-base md:text-xs rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 font-mono"
            >
              <option value="sans-serif">Sans-serif (Helvetica / Arial / Calibri)</option>
              <option value="serif">Serif (Times / Cambria)</option>
              <option value="monospace">Monospace (Courier)</option>
            </select>

            <button
              type="button"
              onClick={() => setFontWeight(fontWeight === 'bold' ? 'normal' : 'bold')}
              className={`p-2 rounded-lg border text-xs font-bold min-w-[34px] flex items-center justify-center transition-colors ${
                fontWeight === 'bold'
                  ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-900'
                  : 'bg-white dark:bg-paper-950 text-paper-700 dark:text-paper-300 border-paper-300 dark:border-paper-700'
              }`}
              title="Toggle Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setFontStyle(fontStyle === 'italic' ? 'normal' : 'italic')}
              className={`p-2 rounded-lg border text-xs min-w-[34px] flex items-center justify-center transition-colors ${
                fontStyle === 'italic'
                  ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-900'
                  : 'bg-white dark:bg-paper-950 text-paper-700 dark:text-paper-300 border-paper-300 dark:border-paper-700'
              }`}
              title="Toggle Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setTextDecoration(textDecoration === 'underline' ? 'none' : 'underline')}
              className={`p-2 rounded-lg border text-xs min-w-[34px] flex items-center justify-center transition-colors ${
                textDecoration === 'underline'
                  ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-paper-900'
                  : 'bg-white dark:bg-paper-950 text-paper-700 dark:text-paper-300 border-paper-300 dark:border-paper-700'
              }`}
              title="Toggle Underline"
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center rounded-lg border border-paper-300 dark:border-paper-700 overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setTextAlign('left')}
                className={`p-1.5 transition-colors ${textAlign === 'left' ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900' : 'bg-white dark:bg-paper-950 text-paper-600'}`}
                title="Align Left"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTextAlign('center')}
                className={`p-1.5 transition-colors ${textAlign === 'center' ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900' : 'bg-white dark:bg-paper-950 text-paper-600'}`}
                title="Align Center"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTextAlign('right')}
                className={`p-1.5 transition-colors ${textAlign === 'right' ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900' : 'bg-white dark:bg-paper-950 text-paper-600'}`}
                title="Align Right"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Font Size in PDF points & Text Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start sm:items-center">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
              <label className="text-xs font-mono font-semibold text-paper-700 dark:text-paper-300">
                Font Size (pt)
              </label>
              <span className="text-[11px] font-mono text-paper-500">
                Detected: {detectedPt} pt
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="6"
                max="72"
                step="1"
                value={fontSizePt}
                onChange={(e) => setFontSizePt(Math.max(6, Math.min(72, Number(e.target.value) || 12)))}
                className="w-full px-3 py-1.5 text-base md:text-xs rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 font-mono font-bold"
              />
              <span className="font-mono text-paper-500 text-xs">pt</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono font-semibold text-paper-700 dark:text-paper-300 mb-1">
              Text Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-8 h-8 rounded border border-paper-300 dark:border-paper-700 p-0.5 cursor-pointer bg-white"
              />
              <span className="font-mono text-xs text-paper-700 dark:text-paper-300 uppercase">
                {color}
              </span>
            </div>
          </div>
        </div>

        {/* Fit to Original Width Toggle (Requirement B.11) */}
        <div className="p-2.5 bg-paper-100 dark:bg-paper-800/40 rounded-lg border border-paper-200 dark:border-paper-800 flex items-center justify-between">
          <div>
            <div className="font-mono font-bold text-xs text-paper-800 dark:text-paper-200">
              Fit to original line width
            </div>
            <div className="text-[11px] text-paper-600 dark:text-paper-400">
              {widthFitInfo.canFit
                ? `Close match (within ${widthFitInfo.deltaPct.toFixed(0)}%). Scale adjusted.`
                : 'Width differs significantly; keeping natural width.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={fitToWidth}
            onChange={(e) => setFitToWidth(e.target.checked)}
            className="w-4 h-4 accent-accent rounded"
          />
        </div>

        {/* Tight Non-Bleeding Cover Box */}
        <div className="p-3 bg-paper-100 dark:bg-paper-800/40 rounded-lg border border-paper-200 dark:border-paper-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-xs text-paper-800 dark:text-paper-200">
              Cover original line
            </span>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
              Tight (1-2 pt margin)
            </span>
          </div>
          <p className="text-[11px] text-paper-600 dark:text-paper-400">
            Covers only the exact line bounds with sampled background color. Neighboring lines are never touched.
          </p>

          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-[11px] font-mono font-bold text-accent hover:underline flex items-center gap-1 pt-1"
          >
            <span>Advanced cover settings</span>
            {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          {showAdvanced && (
            <div className="pt-2 space-y-2.5 border-t border-paper-200 dark:border-paper-700/60">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-paper-600 dark:text-paper-400">Extra cover width padding:</span>
                <span className="font-bold">+{paddingX} pt</span>
              </div>
              <input
                type="range"
                min="0"
                max="24"
                value={paddingX}
                onChange={(e) => setPaddingX(Number(e.target.value))}
                className="w-full accent-accent"
              />
              <div className="flex items-center justify-between text-[11px] font-mono pt-1">
                <span className="text-paper-600 dark:text-paper-400">Cover background color:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-6 h-6 rounded border border-paper-300 dark:border-paper-700 p-0 cursor-pointer"
                  />
                  <span className="uppercase text-[10px]">{bgColor}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-paper-500 font-bold">
              Live Preview ({previewMode === 'after' ? 'After' : 'Before'})
            </span>
            <div className="flex items-center bg-paper-200 dark:bg-paper-800 p-0.5 rounded border border-paper-300 dark:border-paper-700 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setPreviewMode('before')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  previewMode === 'before'
                    ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold'
                    : 'text-paper-600 dark:text-paper-400'
                }`}
              >
                Before
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('after')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  previewMode === 'after'
                    ? 'bg-accent text-white font-bold'
                    : 'text-paper-600 dark:text-paper-400'
                }`}
              >
                After
              </button>
            </div>
          </div>

          <div
            className="min-h-[48px] p-3 rounded-lg border border-paper-300 dark:border-paper-700 flex items-center justify-start overflow-hidden leading-relaxed shadow-inner"
            style={{ backgroundColor: bgColor }}
          >
            <div
              className="w-full break-words"
              style={{
                fontFamily:
                  fontFamily === 'serif'
                    ? 'Georgia, serif'
                    : fontFamily === 'monospace'
                    ? 'monospace'
                    : 'sans-serif',
                fontSize: `${fontSizePt}pt`,
                fontWeight: fontWeight === 'bold' ? 'bold' : 'normal',
                fontStyle: fontStyle === 'italic' ? 'italic' : 'normal',
                color: previewMode === 'after' ? color : '#333333',
              }}
            >
              {previewMode === 'after' ? (text || 'Sample Replacement Text') : item.originalText}
            </div>
          </div>
        </div>

        {/* Footer Actions (sticky so Apply/Cancel remain reachable above soft keyboard) */}
        <div className="sticky bottom-0 -mx-4 sm:-mx-5 px-4 sm:px-5 pb-1 pt-3 bg-paper-50 dark:bg-paper-900 flex items-center justify-between border-t border-paper-200 dark:border-paper-800 gap-2 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-1.5">
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 text-xs text-red-600 hover:text-red-700 font-mono hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                title="Discard edit and restore original document text"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden xs:inline">Revert edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRemoveText}
              className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 font-mono hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
              title="Remove this text line and mask with background whiteout"
            >
              <Eraser className="w-4 h-4" />
              <span>Remove text</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-700 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-accent hover:bg-accent-hover text-white font-bold text-xs rounded-lg shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Check className="w-4 h-4" />
              <span>Apply</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Document Text"
      data-testid="text-edit-modal"
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4"
      style={{
        paddingBottom: isMobile && keyboardOffset > 0 ? `${keyboardOffset}px` : undefined,
      }}
    >
      {content}
    </div>
  );
};
