import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  FileSpreadsheet,
  Scissors,
  Minimize2,
  Edit2,
  Edit3,
  PenTool,
  RotateCw,
  Crop,
  ShieldAlert,
  ShieldCheck,
  Stamp,
  ListOrdered,
  Unlock,
  Image as ImageIcon,
  LayoutGrid,
  Trash2,
  Lock,
  Moon,
  Sun,
  VolumeX,
  Volume2,
  FileText,
  Download,
  HelpCircle,
  Sparkles,
  ArrowRight,
  Search,
  X,
  History,
  Highlighter,
  PenLine,
  TextCursorInput,
  EyeOff,
  ScanText,
  Ellipsis,
  Maximize2,
  Undo2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Settings,
  Compass,
  Camera,
  GitCompare,
  CheckSquare,
  Hash,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useMascot, MascotExpression } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { useModalHistory } from '../../services/modalHistory';

interface PhoneQuickActionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMoreTools?: () => void;
  onOpenSettings?: () => void;
  onOpenHelp?: () => void;
  onCloseDocument?: () => void;
}

interface QuickActionItem {
  id: string;
  title: string;
  description: string;
  synonyms: string[];
  icon: React.ComponentType<{ className?: string }>;
  tool?: EditorTool;
  action?: () => void;
}

export const PhoneQuickActionsSheet: React.FC<PhoneQuickActionsSheetProps> = ({
  isOpen,
  onClose,
  onOpenMoreTools,
  onOpenSettings,
  onOpenHelp,
  onCloseDocument,
}) => {
  const {
    isQuickActionsOpen,
    closeQuickActions,
    emit,
    triggerHaptic,
    hushClip,
    replayTour,
  } = useMascot();

  const { theme, toggleTheme } = useTheme();

  const { activeTool, setActiveTool, undo, pages } = useEditorStore();

  const [query, setQuery] = useState('');
  const [dangerZoneOpen, setDangerZoneOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [pokeCount, setPokeCount] = useState(0);
  const [pokeSpeech, setPokeSpeech] = useState<string | null>(null);
  const [headerClipExpr, setHeaderClipExpr] = useState<MascotExpression>('happy');

  const inputRef = useRef<HTMLInputElement>(null);
  const pokeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listboxId = useId();

  // Back gesture dismisses the sheet
  useModalHistory(isOpen, onClose, 'phoneQuickActions');

  // Load recents on open (action IDs only, never file names - Requirement A6)
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setPokeCount(0);
      setPokeSpeech(null);
      setHeaderClipExpr('happy');
      try {
        const saved = localStorage.getItem('paperwork_phone_recents');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setRecents(parsed.filter((id) => typeof id === 'string').slice(0, 4));
          }
        }
      } catch {}
    }
  }, [isOpen]);

  const saveRecent = useCallback((id: string) => {
    try {
      const updated = [id, ...recents.filter((r) => r !== id)].slice(0, 4);
      setRecents(updated);
      localStorage.setItem('paperwork_phone_recents', JSON.stringify(updated));
    } catch {}
  }, [recents]);

  // Requirement A5: Poke reactions for 64px Clip in header
  const handleClipPoke = () => {
    triggerHaptic(15);
    const reactions: MascotExpression[] = ['happy', 'curious', 'delighted', 'thinking', 'proud'];
    const nextExpr = reactions[(pokeCount + 1) % reactions.length];
    setHeaderClipExpr(nextExpr);

    const newCount = pokeCount + 1;
    setPokeCount(newCount);

    if (pokeTimerRef.current) clearTimeout(pokeTimerRef.current);

    if (newCount >= 5) {
      setPokeSpeech("Okay, I'm awake.");
      setHeaderClipExpr('delighted');
      pokeTimerRef.current = setTimeout(() => {
        setPokeSpeech(null);
        setPokeCount(0);
      }, 3000);
    } else {
      pokeTimerRef.current = setTimeout(() => {
        setPokeSpeech(null);
      }, 2000);
    }
  };

  // Search input typing and focus behavior (Requirement A5: looks at field, thinks while typing, nods on results)
  const handleSearchFocus = () => {
    setHeaderClipExpr('curious');
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setHeaderClipExpr('thinking');
    if (val.trim()) {
      setTimeout(() => {
        setHeaderClipExpr('happy');
      }, 250);
    }
  };

  // 2x3 Grid of Primary Tools (Requirement A6: Pages, Annotate, Sign, Edit, Redact, More tools >= 56px)
  const PRIMARY_TILES: { id: EditorTool | 'more'; title: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'organize', title: 'Pages', icon: LayoutGrid },
    { id: 'annotate', title: 'Annotate', icon: Highlighter },
    { id: 'sign', title: 'Sign', icon: PenLine },
    { id: 'edit-text', title: 'Edit', icon: TextCursorInput },
    { id: 'redact', title: 'Redact', icon: EyeOff },
    { id: 'more', title: 'More tools', icon: Ellipsis },
  ];

  // Static Action Catalog for Search & Recents
  const ALL_ACTIONS: QuickActionItem[] = [
    {
      id: 'tool-pages',
      title: 'Organize Pages',
      description: 'Reorder, rotate, split, or delete pages',
      synonyms: ['pages', 'organize', 'reorder', 'rotate', 'split', 'thumbnails', 'grid'],
      icon: LayoutGrid,
      tool: 'organize',
    },
    {
      id: 'tool-annotate',
      title: 'Annotate & Draw',
      description: 'Highlight, pen, underline, shapes, and notes',
      synonyms: ['annotate', 'highlight', 'pen', 'draw', 'shapes', 'note', 'draw'],
      icon: Highlighter,
      tool: 'annotate',
    },
    {
      id: 'tool-sign',
      title: 'Sign & Fill',
      description: 'Draw or type signature and stamp onto document',
      synonyms: ['sign', 'signature', 'stamp', 'initials', 'date', 'fill'],
      icon: PenLine,
      tool: 'sign',
    },
    {
      id: 'tool-edit',
      title: 'Edit Text',
      description: 'Tap any sentence to modify text directly in-place',
      synonyms: ['edit', 'modify', 'replace', 'text', 'type', 'words'],
      icon: TextCursorInput,
      tool: 'edit-text',
    },
    {
      id: 'tool-redact',
      title: 'Redact (Blackout)',
      description: 'Permanently remove and rasterize sensitive details',
      synonyms: ['redact', 'blackout', 'hide', 'censor', 'remove', 'privacy', 'secret'],
      icon: EyeOff,
      tool: 'redact',
    },
    {
      id: 'tool-compress',
      title: 'Compress PDF',
      description: 'Shrink file size for easy sharing without quality loss',
      synonyms: ['compress', 'smaller', 'shrink', 'reduce', 'size', 'optimize'],
      icon: Minimize2,
      tool: 'compress',
    },
    {
      id: 'tool-convert',
      title: 'Convert Document',
      description: 'Convert PDF pages to image or images to PDF',
      synonyms: ['convert', 'image', 'png', 'jpg', 'export-images', 'format'],
      icon: ImageIcon,
      tool: 'convert',
    },
    {
      id: 'tool-crop',
      title: 'Crop Margins',
      description: 'Trim page margins across individual or all pages',
      synonyms: ['crop', 'margins', 'trim', 'cut', 'box'],
      icon: Crop,
      tool: 'crop',
    },
    {
      id: 'tool-watermark',
      title: 'Watermark',
      description: 'Stamp custom text or logos across pages',
      synonyms: ['watermark', 'stamp', 'confidential', 'draft', 'overlay'],
      icon: Stamp,
      tool: 'watermark',
    },
    {
      id: 'tool-numbers',
      title: 'Page Numbers',
      description: 'Add clean numbered headers or footers',
      synonyms: ['numbers', 'page numbers', 'header', 'footer', 'paginate'],
      icon: ListOrdered,
      tool: 'page-numbers',
    },
    {
      id: 'act-ask-clip',
      title: 'Find in Document (Smart Search)',
      description: 'Search, summarize key sections, and extract passages locally',
      synonyms: ['find', 'search', 'clip', 'question', 'summarize', 'terms', 'document'],
      icon: Sparkles,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-ask-clip'));
      },
    },
    {
      id: 'act-rename-doc',
      title: 'Rename Document',
      description: 'Change file name for export, downloads, and autosaves',
      synonyms: ['rename', 'name', 'filename', 'title', 'save as', 'file'],
      icon: Edit2,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-rename-file'));
      },
    },
    {
      id: 'act-install-pwa',
      title: 'Install Paper Work App',
      description: 'Add to home screen for 100% offline access without an app store',
      synonyms: ['install', 'pwa', 'offline', 'download', 'app', 'homescreen'],
      icon: Download,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-pwa-install'));
      },
    },
    {
      id: 'act-scan-doc',
      title: 'Scan Document (Camera)',
      description: 'Capture physical page with perspective correction & B&W enhancement',
      synonyms: ['scan', 'camera', 'photo', 'capture', 'perspective', 'receipt', 'invoice'],
      icon: Camera,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-document-scanner'));
      },
    },
    {
      id: 'act-smart-redact',
      title: 'Smart Redact (Patterns)',
      description: 'Auto-detect emails, phone numbers, SSNs, and dates for blackout',
      synonyms: ['smart redact', 'pattern', 'email', 'phone', 'ssn', 'tax', 'batch redact', 'regex'],
      icon: ShieldAlert,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-smart-redact'));
      },
    },
    {
      id: 'act-target-compress',
      title: 'Compress to Target Size',
      description: 'Shrink document to exact size limit like 500 KB or 1 MB',
      synonyms: ['target compress', 'shrink target', '500kb', '1mb', 'specific size', 'mb limit'],
      icon: Minimize2,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-target-compress'));
      },
    },
    {
      id: 'act-clean-doc',
      title: 'Clean Document (Sanitize)',
      description: 'Remove hidden XMP metadata, tracking scripts, and author info',
      synonyms: ['clean', 'sanitize', 'metadata', 'strip', 'privacy', 'xmp', 'scrub', 'author'],
      icon: ShieldCheck,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-clean-doc'));
      },
    },
    {
      id: 'act-ocr',
      title: 'OCR (Searchable PDF)',
      description: 'Extract optical text and make scanned documents searchable',
      synonyms: ['ocr', 'searchable', 'text recognition', 'extract text', 'scanned text', 'copyable'],
      icon: ScanText,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-ocr'));
      },
    },
    {
      id: 'act-compare',
      title: 'Compare PDFs',
      description: 'Visual side-by-side & text difference comparison between two files',
      synonyms: ['compare', 'diff', 'difference', 'delta', 'revision', 'changes', 'side by side'],
      icon: GitCompare,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-compare'));
      },
    },
    {
      id: 'act-forms',
      title: 'Make Fillable (Form Builder)',
      description: 'Add interactive inputs, checkboxes, radio buttons, and dropdowns',
      synonyms: ['form', 'fillable', 'acroform', 'inputs', 'checkbox', 'radio', 'dropdown', 'make fillable'],
      icon: CheckSquare,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-forms'));
      },
    },
    {
      id: 'act-bates',
      title: 'Bates Numbering',
      description: 'Legal discovery sequential pagination and compliance stamping',
      synonyms: ['bates', 'legal numbering', 'prefix', 'stamp sequence', 'discovery', 'page numbers legal'],
      icon: Hash,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-bates'));
      },
    },
    {
      id: 'act-protect',
      title: 'Password Protect',
      description: 'Encrypt PDF with standard security and set viewing/editing permissions',
      synonyms: ['protect', 'password', 'encrypt', 'lock', 'secure', 'permissions', 'aes'],
      icon: Lock,
      action: () => {
        closeQuickActions();
        window.dispatchEvent(new CustomEvent('open-protect'));
      },
    },
    {
      id: 'act-fit',
      title: 'Fit Page Width',
      description: 'Reset view to fit the current page width',
      synonyms: ['fit', 'zoom', 'reset', 'width', 'center'],
      icon: Maximize2,
      action: () => {
        const fitBtn = document.querySelector('[aria-label="Fit page to width"]') as HTMLButtonElement;
        if (fitBtn) fitBtn.click();
      },
    },
    {
      id: 'act-undo',
      title: 'Undo Last Action',
      description: 'Revert the most recent change',
      synonyms: ['undo', 'revert', 'back'],
      icon: Undo2,
      action: () => undo(),
    },
    {
      id: 'act-theme',
      title: 'Toggle Theme',
      description: 'Switch between light and dark visual mode',
      synonyms: ['theme', 'dark', 'light', 'mode', 'night'],
      icon: theme === 'dark' ? Sun : Moon,
      action: () => toggleTheme(),
    },
    {
      id: 'act-tour',
      title: 'Replay Tour',
      description: 'Start the step-by-step mobile feature tour',
      synonyms: ['tour', 'guide', 'tutorial', 'help'],
      icon: Compass,
      action: () => replayTour(),
    },
    {
      id: 'act-recent',
      title: 'Recent Files & Storage',
      description: 'Manage 7-day local file history and device storage quota',
      synonyms: ['recent', 'history', 'storage', 'quota', 'files', 'versions', 'cache'],
      icon: History,
      action: () => {
        window.dispatchEvent(new CustomEvent('open-recent'));
      },
    },
    {
      id: 'act-settings',
      title: 'Settings',
      description: 'Configure preferences and local cache',
      synonyms: ['settings', 'preferences', 'options', 'cache'],
      icon: Settings,
      action: () => {
        if (onOpenSettings) onOpenSettings();
      },
    },
    {
      id: 'act-help',
      title: 'Help & Shortcuts',
      description: 'View instructions and shortcuts',
      synonyms: ['help', 'shortcuts', 'manual', 'keys'],
      icon: HelpCircle,
      action: () => {
        if (onOpenHelp) onOpenHelp();
      },
    },
  ];

  // Synonym search (Requirement A6: smaller, hide, sign, merge, dark)
  const filteredResults = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ALL_ACTIONS.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.synonyms.some((s) => s.toLowerCase().includes(q))
    );
  }, [query]);

  const handleSelectAction = (actionItem: QuickActionItem) => {
    saveRecent(actionItem.id);
    onClose();
    if (actionItem.tool) {
      setActiveTool(actionItem.tool);
      emit('tool-switch', { prop: actionItem.tool as any });
    } else if (actionItem.action) {
      actionItem.action();
    }
  };

  const handleTileClick = (tileId: EditorTool | 'more') => {
    if (tileId === 'more') {
      onClose();
      if (onOpenMoreTools) {
        onOpenMoreTools();
      } else {
        window.dispatchEvent(new CustomEvent('open-all-tools'));
      }
      return;
    }
    saveRecent(`tool-${tileId}`);
    onClose();
    setActiveTool(tileId);
    emit('tool-switch', { prop: tileId as any });
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-quick-actions-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs select-none p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxHeight: 'calc(var(--visual-viewport-height, 100dvh) * 0.72)',
          height: '65dvh', // Requirement A6 note: height: '65vh'
        }}
        className="w-full max-w-md bg-paper-50 dark:bg-paper-900 border-t-2 sm:border-2 border-paper-900 dark:border-paper-700 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col font-sans animate-float-up overflow-hidden"
      >
        {/* Drag Handle & Close */}
        <div className="flex items-center justify-between px-4 pt-2.5 pb-1">
          <div className="w-10 h-1 bg-paper-300 dark:bg-paper-700 rounded-full mx-auto" />
          <button
            type="button"
            onClick={onClose}
            className="p-1 -mr-1 rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close quick actions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Header: 64px interactive Clip with poke reactions + "What do you need?" (Requirement A5, A6) */}
        <div className="px-4 pb-3 flex items-center gap-3 border-b border-paper-200 dark:border-paper-800">
          <button
            type="button"
            onClick={handleClipPoke}
            className="w-16 h-16 min-w-[64px] min-h-[64px] rounded-2xl bg-paper-100 dark:bg-paper-800 border-2 border-paper-900/30 dark:border-paper-100/40 shadow-sm flex items-center justify-center overflow-hidden active:scale-95 transition-transform"
            title="Tap Clip to poke"
            aria-label="Interactive Clip Mascot. Tap to poke."
          >
            <Mascot size={56} state={headerClipExpr} interactive={false} showSpeech={false} />
          </button>
          <div className="flex-1 min-w-0">
            <h2
              id="phone-quick-actions-title"
              className="text-sm font-heading font-bold uppercase tracking-wider text-paper-900 dark:text-paper-100 flex items-center gap-1.5"
            >
              <span>Quick Actions</span>
              <Sparkles className="w-3.5 h-3.5 text-accent" />
            </h2>
            <p className="text-xs font-sans text-paper-600 dark:text-paper-400 truncate">
              {pokeSpeech || 'What do you need?'}
            </p>
          </div>
        </div>

        {/* Search Input (Requirement A6: 16px font, NOT auto-focused to avoid hiding tiles) */}
        <div className="p-3 bg-paper-100 dark:bg-paper-950 border-b border-paper-200 dark:border-paper-800">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-paper-400 absolute left-3 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleSearchChange}
              onFocus={handleSearchFocus}
              role="combobox"
              aria-expanded="true"
              aria-controls={listboxId}
              placeholder="Type a tool or action"
              className="w-full pl-9 pr-8 py-2.5 bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-xl text-base font-sans font-medium text-paper-900 dark:text-paper-100 placeholder:text-paper-400 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 p-1 text-paper-400 hover:text-paper-700"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {/* If Search Query Entered: Show filtered list */}
          {query.trim().length > 0 ? (
            <div id={listboxId} role="listbox" className="space-y-1.5">
              <div role="status" aria-live="polite" className="sr-only">
                {filteredResults.length} matches found
              </div>
              {filteredResults.length > 0 ? (
                filteredResults.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => handleSelectAction(action)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center gap-3 text-left transition-colors"
                    >
                      <Icon className="w-5 h-5 text-accent shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-sans font-bold text-paper-900 dark:text-paper-100">
                          {action.title}
                        </div>
                        <div className="text-[11px] font-sans text-paper-500 truncate">
                          {action.description}
                        </div>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-6 text-center space-y-1 text-xs font-sans text-paper-500">
                  <p>No match.</p>
                  <p className="text-[11px] text-paper-400">Try merge, sign or compress.</p>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* "Jump to tool": 2x3 Grid of Large Tiles (Requirement A6: >= 56px high) */}
              <div>
                <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-paper-500 mb-2">
                  Jump to tool
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PRIMARY_TILES.map((tile) => {
                    const Icon = tile.icon;
                    const isActive = activeTool === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => handleTileClick(tile.id)}
                        className={`min-h-[56px] h-14 p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                          isActive
                            ? 'bg-accent/10 border-accent text-accent font-bold ring-1 ring-accent'
                            : 'bg-paper-100 dark:bg-paper-800 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100 hover:bg-paper-200'
                        }`}
                        aria-label={`Switch to ${tile.title}`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="text-[11px] font-sans leading-none truncate max-w-full">
                          {tile.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Suggested Row (Requirement A6: based on context) */}
              <div>
                <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-paper-500 mb-2">
                  Suggested
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      const exp = document.getElementById('btn-export-pdf');
                      if (exp) exp.click();
                    }}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-accent text-accent-contrast text-xs font-sans font-bold flex items-center gap-1.5 shrink-0 shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setActiveTool('sign');
                    }}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 text-xs font-sans font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <PenLine className="w-3.5 h-3.5 text-accent" />
                    <span>Place signature</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      const fitBtn = document.querySelector('[aria-label="Fit page to width"]') as HTMLButtonElement;
                      if (fitBtn) fitBtn.click();
                    }}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-paper-200 dark:bg-paper-800 text-paper-900 dark:text-paper-100 text-xs font-sans font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-accent" />
                    <span>Fit page</span>
                  </button>
                </div>
              </div>

              {/* Recent & Actions (Requirement A6: >= 48px high) */}
              <div>
                <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-paper-500 mb-2">
                  Actions
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      undo();
                    }}
                    className="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-sans text-xs font-bold text-paper-900 dark:text-paper-100 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Undo2 className="w-4 h-4 text-accent" />
                      <span>Undo Last Change</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      toggleTheme();
                    }}
                    className="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-sans text-xs font-bold text-paper-900 dark:text-paper-100 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      {theme === 'dark' ? <Sun className="w-4 h-4 text-accent" /> : <Moon className="w-4 h-4 text-accent" />}
                      <span>Toggle Theme</span>
                    </div>
                    <span className="text-[11px] text-paper-400 capitalize">{theme}</span>
                  </button>

                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-sans text-xs font-bold text-paper-900 dark:text-paper-100 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Settings className="w-4 h-4 text-accent" />
                        <span>Settings</span>
                      </div>
                    </button>
                  )}

                  {onOpenHelp && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenHelp();
                      }}
                      className="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-sans text-xs font-bold text-paper-900 dark:text-paper-100 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <HelpCircle className="w-4 h-4 text-accent" />
                        <span>Help &amp; Shortcuts</span>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      replayTour();
                    }}
                    className="w-full min-h-[48px] px-3 py-2.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-sans text-xs font-bold text-paper-900 dark:text-paper-100 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Compass className="w-4 h-4 text-accent" />
                      <span>Replay Tour</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Collapsed "Danger Zone" (Requirement A6: Close document & Clear local data with confirms) */}
              <div className="pt-2 border-t border-paper-200 dark:border-paper-800">
                <button
                  type="button"
                  onClick={() => setDangerZoneOpen(!dangerZoneOpen)}
                  className="w-full flex items-center justify-between py-2 text-xs font-sans font-bold text-paper-500 hover:text-paper-900 dark:hover:text-paper-100"
                >
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Danger Zone</span>
                  </div>
                  {dangerZoneOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {dangerZoneOpen && (
                  <div className="space-y-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfirmClearOpen(true)}
                      className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 font-sans text-xs font-bold flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Clear Local Data</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear local saved data"
        message="Clear all local saved data and caches? This cannot be undone."
        confirmLabel="Clear data"
        cancelLabel="Cancel"
        destructive
        historyKey="confirmClearPhoneData"
        onConfirm={() => {
          setConfirmClearOpen(false);
          localStorage.clear();
          sessionStorage.clear();
          indexedDB.deleteDatabase('PaperWork_DB');
          window.location.reload();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
