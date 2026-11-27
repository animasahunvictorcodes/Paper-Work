import React, { useState } from 'react';
import { Mascot } from '../brand/Mascot';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { ShieldCheck, X, HelpCircle, Sparkles } from 'lucide-react';

const TOOL_TIPS: Record<EditorTool, { title: string; tip: string }> = {
  organize:     { title: 'Organize', tip: 'Drag thumbnails to reorder. Click the rotation arrows to fix sideways pages.' },
  annotate:     { title: 'Annotate', tip: 'Draw, highlight, add shapes. All markup stays local — nothing leaves your browser.' },
  sign:         { title: 'Sign & Fill', tip: 'Draw or type your signature, then drag it onto the page. No printer required.' },
  'edit-text':  { title: 'Edit Text', tip: 'Click any highlighted word to replace it. Increase the Mask Width if any letters remain visible.' },
  crop:         { title: 'Crop', tip: 'Drag the handles to frame the page. Apply to this page or all pages at once.' },
  watermark:    { title: 'Watermark', tip: 'Set your text, opacity, and rotation. Live preview shows exactly what gets printed.' },
  'page-numbers': { title: 'Page Numbers', tip: 'Choose Page 1 of {total} or a custom format. Adjust the starting number freely.' },
  redact:       { title: 'Redact', tip: 'Draw black boxes over sensitive content. Redacted pages become flat images on export — permanently.' },
  compress:     { title: 'Compress', tip: 'Balanced is best for email. Strong mode rasterizes pages for maximum size reduction.' },
  convert:      { title: 'Convert', tip: 'PDF to PNG/JPG at any DPI, or convert JPG/PNG images into a new PDF document.' },
};

interface EditorCompanionProps {
  onStartTour?: () => void;
}

export const EditorCompanion: React.FC<EditorCompanionProps> = ({ onStartTour }) => {
  const { activeTool, pages } = useEditorStore();
  const [isOpen, setIsOpen] = useState(false);
  const info = TOOL_TIPS[activeTool] ?? { title: 'Editor', tip: 'Everything runs locally in your browser. Zero server uploads.' };

  return (
    <div className="fixed bottom-3 left-3 sm:bottom-5 sm:left-5 z-30 flex flex-col items-start gap-2">
      {/* Tip Card (shown above the button when open) */}
      {isOpen && (
        <div className="w-64 sm:w-72 max-w-[calc(100vw-32px)] bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl p-3 sm:p-4 shadow-flat text-xs space-y-3 animate-float-up">
          {/* Header */}
          <div className="flex items-center justify-between">
            <span className="font-black text-sm text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent" />
              {info.title}
            </span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors"
              aria-label="Close tip"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tip */}
          <p className="text-paper-600 dark:text-paper-300 leading-relaxed">
            {info.tip}
          </p>

          {/* Take Tour Button */}
          {onStartTour && (
            <button
              onClick={() => {
                setIsOpen(false);
                onStartTour();
              }}
              className="w-full py-1.5 px-2.5 rounded bg-accent/10 hover:bg-accent/20 text-accent font-bold text-xs font-sans flex items-center justify-center gap-1.5 transition-colors border border-accent/20"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Take tour with Clip</span>
            </button>
          )}

          {/* Footer stats */}
          <div className="pt-1.5 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-[11px] font-sans text-paper-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-accent" />
              Zero uploads
            </span>
            <span>{pages.length} {pages.length === 1 ? 'page' : 'pages'}</span>
          </div>
        </div>
      )}

      {/* Mascot Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative group focus:outline-none"
        aria-label="Toggle Clip's tips"
        title="Clip has tips for you"
      >
        <Mascot state={isOpen ? 'working' : 'idle'} size={48} interactive={false} className="drop-shadow-sm group-hover:scale-110 transition-transform" />
        {/* Notification badge */}
        <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-accent text-white flex items-center justify-center shadow-flat-sm pointer-events-none">
          <HelpCircle className="w-3 h-3" />
        </span>
      </button>
    </div>
  );
};
