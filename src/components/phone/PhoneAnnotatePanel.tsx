import React, { useRef } from 'react';
import { useEditorStore, AnnotationSubTool } from '../../store/editorStore';
import {
  Highlighter,
  Underline,
  PenTool,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Type,
  StickyNote,
  Stamp,
  Image as ImageIcon,
  Eraser,
  MousePointer2,
} from 'lucide-react';

interface PhoneAnnotatePanelProps {
  onClose?: () => void;
}

export const PhoneAnnotatePanel: React.FC<PhoneAnnotatePanelProps> = ({ onClose }) => {
  const {
    annotationSubTool,
    setAnnotationSubTool,
    strokeColor,
    setStrokeColor,
    strokeWidth,
    setStrokeWidth,
    touchMode,
    setTouchMode,
    addAnnotation,
    currentPageIndex,
  } = useEditorStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const toolsRow1: { id: AnnotationSubTool; label: string; icon: React.ReactNode }[] = [
    { id: 'draw', label: 'Pen', icon: <PenTool className="w-5 h-5 shrink-0" /> },
    { id: 'highlight', label: 'Highlight', icon: <Highlighter className="w-5 h-5 shrink-0" /> },
    { id: 'underline', label: 'Underline', icon: <Underline className="w-5 h-5 shrink-0" /> },
    { id: 'rect', label: 'Shapes', icon: <Square className="w-5 h-5 shrink-0" /> },
  ];

  const toolsRow2: { id: AnnotationSubTool; label: string; icon: React.ReactNode }[] = [
    { id: 'text', label: 'Text Box', icon: <Type className="w-5 h-5 shrink-0" /> },
    { id: 'sticky-note', label: 'Note', icon: <StickyNote className="w-5 h-5 shrink-0" /> },
    { id: 'stamp', label: 'Stamp', icon: <Stamp className="w-5 h-5 shrink-0" /> },
    { id: 'image', label: 'Image', icon: <ImageIcon className="w-5 h-5 shrink-0" /> },
  ];

  const handleSelectSubTool = (subTool: AnnotationSubTool) => {
    setAnnotationSubTool(subTool);
    if (subTool === 'select') {
      setTouchMode('pan');
    } else {
      setTouchMode('draw');
    }
    if (subTool === 'image') {
      fileInputRef.current?.click();
    } else {
      if (onClose) onClose();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      addAnnotation({
        type: 'image',
        pageIndex: currentPageIndex,
        x: 0.35,
        y: 0.4,
        width: 0.3,
        height: 0.2,
        color: '#000000',
        strokeWidth: 1,
        imageDataUrl: url,
      });
      if (onClose) onClose();
    };
    reader.readAsDataURL(file);
  };

  const colors = ['#18181b', '#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#9333ea'];
  const strokeWidths = [1, 2, 4, 8];

  return (
    <div className="space-y-4 font-sans text-paper-900 dark:text-paper-100 select-none pb-2">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageUpload}
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
      />

      {/* Select / Move & Eraser Quick Mode Switch */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { id: 'select' as AnnotationSubTool, label: 'Select / Move', icon: <MousePointer2 className="w-4 h-4 shrink-0" /> },
          { id: 'eraser' as AnnotationSubTool, label: 'Eraser', icon: <Eraser className="w-4 h-4 shrink-0" /> },
        ].map((mode) => {
          const isActive = annotationSubTool === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => handleSelectSubTool(mode.id)}
              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-sans transition-all ${
                isActive
                  ? 'bg-accent/15 border-accent text-accent font-bold ring-1 ring-accent'
                  : 'bg-paper-50 dark:bg-paper-800 border-paper-200 dark:border-paper-700 text-paper-800 dark:text-paper-200'
              }`}
            >
              {mode.icon}
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Row 1: Pen, Highlight, Underline, Shapes (Reachable without scrollbar) */}
      <div className="space-y-1.5">
        <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
          Drawing & Markup
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {toolsRow1.map((tool) => {
            const isActive = annotationSubTool === tool.id || (tool.id === 'rect' && ['rect', 'circle', 'line', 'arrow'].includes(annotationSubTool));
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelectSubTool(tool.id)}
                className={`min-h-[48px] min-w-0 p-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                  isActive
                    ? 'bg-accent/15 border-accent text-accent font-bold ring-1 ring-accent'
                    : 'bg-paper-50 dark:bg-paper-800 border-paper-200 dark:border-paper-700 text-paper-800 dark:text-paper-200'
                }`}
              >
                {tool.icon}
                <span className="text-[11px] leading-tight font-sans truncate max-w-full">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Text Box, Note, Stamp, Image (Reachable without scrollbar) */}
      <div className="space-y-1.5">
        <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
          Objects & Media
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {toolsRow2.map((tool) => {
            const isActive = annotationSubTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelectSubTool(tool.id)}
                className={`min-h-[48px] min-w-0 p-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                  isActive
                    ? 'bg-accent/15 border-accent text-accent font-bold ring-1 ring-accent'
                    : 'bg-paper-50 dark:bg-paper-800 border-paper-200 dark:border-paper-700 text-paper-800 dark:text-paper-200'
                }`}
              >
                {tool.icon}
                <span className="text-[11px] leading-tight font-sans truncate max-w-full">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shape Sub-selector if shape tool is active */}
      {['rect', 'circle', 'line', 'arrow'].includes(annotationSubTool) && (
        <div className="p-2.5 rounded-xl bg-paper-50 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700 space-y-1.5">
          <span className="text-[11px] font-sans uppercase text-paper-500 font-bold">Shape Type</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'rect' as AnnotationSubTool, icon: <Square className="w-4 h-4 shrink-0" />, label: 'Box' },
              { id: 'circle' as AnnotationSubTool, icon: <Circle className="w-4 h-4 shrink-0" />, label: 'Oval' },
              { id: 'line' as AnnotationSubTool, icon: <Minus className="w-4 h-4 shrink-0" />, label: 'Line' },
              { id: 'arrow' as AnnotationSubTool, icon: <ArrowRight className="w-4 h-4 shrink-0" />, label: 'Arrow' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setAnnotationSubTool(s.id)}
                className={`min-h-[44px] min-w-0 px-2 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-sans ${
                  annotationSubTool === s.id
                    ? 'bg-accent text-accent-contrast border-accent font-bold'
                    : 'bg-paper-100 dark:bg-paper-700 border-paper-300 dark:border-paper-600'
                }`}
              >
                {s.icon}
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Color Palette */}
      <div className="space-y-1.5">
        <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
          Color
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setStrokeColor(c)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-paper-200 dark:hover:bg-paper-800"
              aria-label={`Color ${c}`}
            >
              <span
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  strokeColor === c ? 'border-accent scale-125 shadow-sm' : 'border-paper-300 dark:border-paper-600'
                }`}
                style={{ backgroundColor: c }}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Stroke Width Selector */}
      <div className="space-y-1.5">
        <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
          Stroke Thickness
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {strokeWidths.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setStrokeWidth(w)}
              className={`min-h-[44px] min-w-0 flex items-center justify-center rounded-xl border text-xs font-sans font-bold ${
                strokeWidth === w
                  ? 'bg-accent text-accent-contrast border-accent shadow-flat-sm'
                  : 'bg-paper-50 dark:bg-paper-800 border-paper-200 dark:border-paper-700 text-paper-800 dark:text-paper-200'
              }`}
            >
              {w}px
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
