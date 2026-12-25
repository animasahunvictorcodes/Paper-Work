import React from 'react';
import { useEditorStore, AnnotationSubTool } from '../../store/editorStore';
import { useAnnotateStyleStore, STAMP_PRESETS } from '../../store/annotateStyleStore';
import {
  MousePointer2,
  PenTool,
  Highlighter,
  Underline,
  Strikethrough,
  Type,
  MessageSquare,
  Stamp,
  Square,
  Circle,
  Minus,
  ArrowUpRight,
  Image as ImageIcon,
  Eraser,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Grid,
  Hand,
} from 'lucide-react';

const SUBTOOLS: { id: AnnotationSubTool; label: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Select', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
  { id: 'draw', label: 'Pen', icon: <PenTool className="w-3.5 h-3.5" /> },
  { id: 'highlight', label: 'Highlight', icon: <Highlighter className="w-3.5 h-3.5" /> },
  { id: 'underline', label: 'Underline', icon: <Underline className="w-3.5 h-3.5" /> },
  { id: 'strikeout', label: 'Strikeout', icon: <Strikethrough className="w-3.5 h-3.5" /> },
  { id: 'text', label: 'Text Box', icon: <Type className="w-3.5 h-3.5" /> },
  { id: 'sticky-note', label: 'Note', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  { id: 'stamp', label: 'Stamp', icon: <Stamp className="w-3.5 h-3.5" /> },
  { id: 'rect', label: 'Rectangle', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'circle', label: 'Ellipse', icon: <Circle className="w-3.5 h-3.5" /> },
  { id: 'line', label: 'Line', icon: <Minus className="w-3.5 h-3.5" /> },
  { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
  { id: 'image', label: 'Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-3.5 h-3.5" /> },
];

const QUICK_COLORS = [
  '#c53a27',
  '#000000',
  '#2563eb',
  '#16a34a',
  '#eab308',
  '#9333ea',
  '#ffffff',
];

export const AnnotatePanel: React.FC = () => {
  const {
    annotationSubTool,
    setAnnotationSubTool,
    strokeColor,
    setStrokeColor,
    fillColor,
    setFillColor,
    strokeWidth,
    setStrokeWidth,
    lineStyle,
    setLineStyle,
    opacity,
    setOpacity,
    fontSize,
    setFontSize,
    textAlign,
    setTextAlign,
    recentColors,
    addRecentColor,
    snapToGrid,
    setSnapToGrid,
    touchMode,
    setTouchMode,
    flattenAnnotationsOnExport,
    setFlattenAnnotationsOnExport,
  } = useEditorStore();

  const {
    fontFamily,
    fontWeight,
    fontStyle,
    textDecoration,
    stampPreset,
    customStampText,
    setFontFamily,
    setFontWeight,
    setFontStyle,
    setTextDecoration,
    setStampPreset,
    setCustomStampText,
  } = useAnnotateStyleStore();

  const handleSelectSubTool = (sub: AnnotationSubTool) => {
    setAnnotationSubTool(sub);
    if (sub === 'select') {
      setTouchMode('pan');
    } else {
      setTouchMode('draw');
    }
  };

  const handleColorPick = (c: string) => {
    setStrokeColor(c);
    addRecentColor(c);
  };

  const palette = Array.from(new Set([...recentColors, ...QUICK_COLORS])).slice(0, 8);
  const showTextControls = annotationSubTool === 'text';
  const showStampControls = annotationSubTool === 'stamp';
  const showShapeControls =
    annotationSubTool === 'rect' ||
    annotationSubTool === 'circle' ||
    annotationSubTool === 'line' ||
    annotationSubTool === 'arrow' ||
    annotationSubTool === 'text';

  return (
    <div className="p-4 space-y-4 font-sans text-xs">
      <div className="flex items-center justify-between">
        <span className="font-heading font-bold uppercase tracking-wider text-accent">
          Annotation Studio
        </span>
        <button
          type="button"
          onClick={() => setTouchMode(touchMode === 'draw' ? 'pan' : 'draw')}
          className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1 ${
            touchMode === 'pan'
              ? 'border-accent bg-accent/15 text-accent'
              : 'border-paper-300 dark:border-paper-700 text-paper-600 dark:text-paper-400'
          }`}
          title="Switch between panning/scrolling and drawing"
        >
          <Hand className="w-3 h-3" />
          <span>{touchMode === 'pan' ? 'Pan' : 'Draw'}</span>
        </button>
      </div>

      {/* Subtool Grid */}
      <div className="grid grid-cols-3 gap-1.5">
        {SUBTOOLS.map((tool) => {
          const active = annotationSubTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleSelectSubTool(tool.id)}
              className={`py-2 px-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 font-semibold transition-all ${
                active
                  ? 'bg-accent text-white border-accent shadow-flat-sm'
                  : 'bg-white dark:bg-paper-950 border-paper-200 dark:border-paper-800 text-paper-700 dark:text-paper-300 hover:border-paper-400'
              }`}
              title={tool.label}
            >
              {tool.icon}
              <span className="text-[10px] truncate w-full text-center">{tool.label}</span>
            </button>
          );
        })}
      </div>

      {/* Stamp Preset Picker */}
      {showStampControls && (
        <div className="p-3 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2.5">
          <span className="block text-[11px] font-bold text-paper-700 dark:text-paper-300">
            Stamp Label Preset
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {STAMP_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setStampPreset(preset.label);
                  if (preset.label !== 'CUSTOM') {
                    setStrokeColor(preset.color);
                  }
                }}
                className={`py-1.5 px-2 rounded border text-[10px] font-stamp font-bold uppercase ${
                  stampPreset === preset.label
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-paper-200 dark:border-paper-800 hover:border-paper-400'
                }`}
                style={{ color: stampPreset === preset.label ? undefined : preset.color }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {stampPreset === 'CUSTOM' && (
            <input
              type="text"
              value={customStampText}
              onChange={(e) => setCustomStampText(e.target.value.slice(0, 28))}
              placeholder="Custom stamp text..."
              className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 font-stamp font-bold uppercase text-xs"
            />
          )}
          <p className="text-[10px] text-paper-500">
            Click anywhere on the page to place this stamp, then drag corners to scale.
          </p>
        </div>
      )}

      {/* Typography Controls (Text Box tool) */}
      {showTextControls && (
        <div className="p-3 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 space-y-2.5">
          <span className="block text-[11px] font-bold text-paper-700 dark:text-paper-300">
            Text Formatting
          </span>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value as 'sans-serif' | 'serif')}
              aria-label="Text Font Family"
              className="px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 text-[11px]"
            >
              <option value="sans-serif">Sans-Serif</option>
              <option value="serif">Serif</option>
            </select>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-paper-500">Size</span>
              <input
                type="number"
                min={8}
                max={72}
                value={fontSize}
                onChange={(e) => setFontSize(Math.max(8, Math.min(72, Number(e.target.value) || 14)))}
                aria-label="Font Size"
                className="w-full px-2 py-1 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-900 tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFontWeight(fontWeight === 'bold' ? 'normal' : 'bold')}
                className={`p-1.5 rounded border ${
                  fontWeight === 'bold'
                    ? 'bg-accent text-white border-accent'
                    : 'border-paper-200 dark:border-paper-700'
                }`}
                title="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFontStyle(fontStyle === 'italic' ? 'normal' : 'italic')}
                className={`p-1.5 rounded border ${
                  fontStyle === 'italic'
                    ? 'bg-accent text-white border-accent'
                    : 'border-paper-200 dark:border-paper-700'
                }`}
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTextDecoration(textDecoration === 'underline' ? 'none' : 'underline')}
                className={`p-1.5 rounded border ${
                  textDecoration === 'underline'
                    ? 'bg-accent text-white border-accent'
                    : 'border-paper-200 dark:border-paper-700'
                }`}
                title="Underline"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
                  { id: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
                  { id: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
                ] as const
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setTextAlign(a.id)}
                  className={`p-1.5 rounded border ${
                    textAlign === a.id
                      ? 'bg-accent text-white border-accent'
                      : 'border-paper-200 dark:border-paper-700'
                  }`}
                  title={`Align ${a.id}`}
                >
                  {a.icon}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[10px] text-paper-500">
            Click page to drop a text box. Double-click any text box to type directly on page.
          </p>
        </div>
      )}

      {/* Ink / Stroke Color */}
      <div className="space-y-2 p-3 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-paper-700 dark:text-paper-300">
            Ink / Text Color
          </span>
          <input
            type="color"
            value={strokeColor}
            onChange={(e) => handleColorPick(e.target.value)}
            className="w-6 h-5 p-0 border-0 rounded cursor-pointer bg-transparent"
            aria-label="Custom ink color"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {palette.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => handleColorPick(c)}
              className={`w-6 h-6 rounded-full border ${
                strokeColor.toLowerCase() === c.toLowerCase()
                  ? 'scale-110 ring-2 ring-accent border-paper-400'
                  : 'border-paper-300 dark:border-paper-700'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
      </div>

      {/* Fill Color & Border Style for Shapes / Text Box */}
      {showShapeControls && (
        <div className="space-y-2.5 p-3 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-paper-700 dark:text-paper-300">
              Background Fill
            </span>
            <button
              type="button"
              onClick={() => setFillColor('transparent')}
              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                fillColor === 'transparent'
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-paper-300 dark:border-paper-700 text-paper-500'
              }`}
            >
              None
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {['#ffffff', '#fef08a', '#dbeafe', '#dcfce7', '#fee2e2', '#111827'].map((fc) => (
              <button
                key={fc}
                type="button"
                onClick={() => setFillColor(fc)}
                className={`w-5 h-5 rounded border ${
                  fillColor.toLowerCase() === fc.toLowerCase()
                    ? 'ring-2 ring-accent border-paper-400'
                    : 'border-paper-300 dark:border-paper-700'
                }`}
                style={{ backgroundColor: fc }}
                aria-label={`Fill color ${fc}`}
              />
            ))}
          </div>

          {annotationSubTool !== 'text' && (
            <div className="pt-1 border-t border-paper-200 dark:border-paper-800 space-y-1">
              <span className="block text-[11px] font-semibold text-paper-600 dark:text-paper-400">
                Border Style
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['solid', 'dashed', 'dotted'] as const).map((ls) => (
                  <button
                    key={ls}
                    type="button"
                    onClick={() => setLineStyle(ls)}
                    className={`py-1 rounded border text-[10px] font-semibold ${
                      lineStyle === ls
                        ? 'bg-accent text-white border-accent'
                        : 'border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    {ls.charAt(0).toUpperCase() + ls.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stroke Width & Opacity */}
      <div className="space-y-3 p-3 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800">
        <label className="block space-y-1">
          <div className="flex justify-between text-[11px] font-semibold text-paper-600 dark:text-paper-400">
            <span>Stroke Thickness</span>
            <span>{strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={16}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="w-full accent-accent"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px] font-semibold text-paper-600 dark:text-paper-400">
            <span>Opacity</span>
            <span>{Math.round(opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={Math.round(opacity * 100)}
            onChange={(e) => setOpacity(Number(e.target.value) / 100)}
            className="w-full accent-accent"
          />
        </label>
      </div>

      {/* Alignment & Export Options */}
      <div className="space-y-2 pt-1 border-t border-paper-200 dark:border-paper-800">
        <label className="flex items-center justify-between cursor-pointer text-[11px] text-paper-700 dark:text-paper-300 font-semibold">
          <span className="flex items-center gap-1.5">
            <Grid className="w-3.5 h-3.5 text-accent" />
            <span>Snap Objects to Grid</span>
          </span>
          <input
            type="checkbox"
            checked={snapToGrid}
            onChange={(e) => setSnapToGrid(e.target.checked)}
            className="rounded border-paper-300 accent-accent"
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer text-[11px] text-paper-700 dark:text-paper-300 font-semibold">
          <span>Flatten Markups on Export</span>
          <input
            type="checkbox"
            checked={flattenAnnotationsOnExport}
            onChange={(e) => setFlattenAnnotationsOnExport(e.target.checked)}
            className="rounded border-paper-300 accent-accent"
          />
        </label>
      </div>
    </div>
  );
};
