import React from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import {
  HelpCircle,
  ChevronRight,
  LayoutGrid,
  PenTool,
  PenLine,
  Edit3,
  ShieldAlert,
  Minimize2,
  FileImage,
  Crop,
  Stamp,
  ListOrdered,
} from 'lucide-react';

interface EditorPanelHeaderProps {
  onOpenHelp?: () => void;
  onCollapse?: () => void;
}

const TOOL_ICONS: Record<EditorTool, React.ReactNode> = {
  organize: <LayoutGrid className="w-4 h-4 text-accent" />,
  annotate: <PenTool className="w-4 h-4 text-accent" />,
  sign: <PenLine className="w-4 h-4 text-accent" />,
  'edit-text': <Edit3 className="w-4 h-4 text-accent" />,
  crop: <Crop className="w-4 h-4 text-accent" />,
  watermark: <Stamp className="w-4 h-4 text-accent" />,
  'page-numbers': <ListOrdered className="w-4 h-4 text-accent" />,
  redact: <ShieldAlert className="w-4 h-4 text-accent" />,
  compress: <Minimize2 className="w-4 h-4 text-accent" />,
  convert: <FileImage className="w-4 h-4 text-accent" />,
};

const TOOL_DATA: Record<EditorTool, { title: string; tip: string }> = {
  organize: {
    title: 'Organize Pages',
    tip: 'Drag thumbnails to reorder. Use checkboxes to batch rotate or extract.',
  },
  annotate: {
    title: 'Annotate',
    tip: 'Draw, highlight, or place shapes. Highlighting uses real ink multiply blending.',
  },
  sign: {
    title: 'Sign & Fill',
    tip: 'Draw, type, or scan paper ink via webcam. Drag your signature onto the page.',
  },
  'edit-text': {
    title: 'Edit Text',
    tip: 'Click any word to edit in place. Canvas sampling auto-detects original font color.',
  },
  redact: {
    title: 'Permanent Redaction',
    tip: 'Draw boxes over what to hide. Export permanently rasterizes those pages to images.',
  },
  compress: {
    title: 'Compress PDF',
    tip: 'Balanced is best for email. Strong mode rasterizes pages for maximum size reduction.',
  },
  convert: {
    title: 'Convert Formats',
    tip: 'Export pages as PNG/JPG, convert spreadsheets, or combine images into a fresh PDF.',
  },
  crop: {
    title: 'Crop Pages',
    tip: 'Frame the area to keep. Apply crop to the current page or across all pages.',
  },
  watermark: {
    title: 'Watermark',
    tip: 'Set text, opacity, and angle. Preview shows exact print placement in real time.',
  },
  'page-numbers': {
    title: 'Page Numbers',
    tip: 'Choose Page 1 of {total} or custom style. Position at top or bottom corners.',
  },
};

export const EditorPanelHeader: React.FC<EditorPanelHeaderProps> = ({ onOpenHelp, onCollapse }) => {
  const { activeTool } = useEditorStore();
  const info = TOOL_DATA[activeTool] || {
    title: 'Tool Controls',
    tip: 'Everything processes client-side in your browser.',
  };
  const icon = TOOL_ICONS[activeTool] || <PenTool className="w-4 h-4 text-accent" />;

  return (
    <div className="p-3 border-b border-paper-300 dark:border-paper-800 bg-paper-100/70 dark:bg-paper-800/60 select-none shrink-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded bg-accent/10 dark:bg-accent/20 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-paper-900 dark:text-paper-100 truncate">
            {info.title}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenHelp && (
            <button
              onClick={onOpenHelp}
              className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors shrink-0"
              title="Shortcuts and Help (?)"
              aria-label="Shortcuts and Help"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {onCollapse && (
            <button
              onClick={onCollapse}
              className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors shrink-0"
              title="Collapse tools panel (])"
              aria-label="Collapse tools panel"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <p className="text-[11px] font-sans text-paper-600 dark:text-paper-400 leading-snug">
        {info.tip}
      </p>
    </div>
  );
};
