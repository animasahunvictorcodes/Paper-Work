import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  FileSpreadsheet,
  Scissors,
  Minimize2,
  Edit3,
  PenTool,
  RotateCw,
  Crop,
  ShieldAlert,
  Stamp,
  ListOrdered,
  Unlock,
  Image as ImageIcon,
  FileImage,
  LayoutGrid,
  Layers,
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
  ShieldCheck,
  Compass,
  ArrowRight,
  Search,
  X,
  History,
  Table,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useMascot } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { useModalHistory } from '../../services/modalHistory';
import { useActiveShell } from '../../hooks/useActiveShell';

export interface QuickActionItem {
  id: string;
  title: string;
  description: string;
  synonyms: string[];
  category: 'Tools' | 'Document' | 'Navigation' | 'Settings';
  icon: React.ComponentType<{ className?: string }>;
  shortcut?: string;
  editorTool?: EditorTool;
  route?: string;
  run?: (helpers: ActionHelpers) => void;
}

export interface ActionHelpers {
  navigate: (path: string) => void;
  toggleTheme: () => void;
  toggleHushClip: () => void;
  hushClip: boolean;
  openEditorWithTool: (tool: EditorTool) => void;
  openSample: () => Promise<void>;
  triggerExport: () => void;
  openShortcuts: () => void;
  startTour: () => void;
  toggleExplainMode: () => void;
  clearLocalData: () => void;
}

const STATIC_ACTIONS: QuickActionItem[] = [
  // Tools
  {
    id: 'tool-merge',
    title: 'Merge PDF',
    description: 'Combine multiple PDF documents into one single file',
    synonyms: ['merge', 'combine', 'join', 'unite', 'append', 'stitch', 'together'],
    category: 'Tools',
    icon: FileSpreadsheet,
    editorTool: 'organize',
    route: '/merge-pdf',
  },
  {
    id: 'tool-compress',
    title: 'Compress PDF',
    description: 'Reduce file size while keeping high visual quality',
    synonyms: ['compress', 'smaller', 'reduce', 'shrink', 'optimize', 'size', 'lightweight'],
    category: 'Tools',
    icon: Minimize2,
    editorTool: 'compress',
    route: '/compress-pdf',
  },
  {
    id: 'tool-sign',
    title: 'Sign & Fill',
    description: 'Draw or type your signature and fill interactive PDF forms',
    synonyms: ['sign', 'signature', 'fill', 'form', 'acroform', 'stamp', 'initials', 'date'],
    category: 'Tools',
    icon: PenTool,
    editorTool: 'sign',
    route: '/sign-pdf',
  },
  {
    id: 'tool-edit-text',
    title: 'Edit Text',
    description: 'Click and edit detected text lines directly on document pages',
    synonyms: ['edit', 'text', 'modify', 'typo', 'words', 'change text', 'correct'],
    category: 'Tools',
    icon: Edit3,
    editorTool: 'edit-text',
    route: '/edit-pdf',
  },
  {
    id: 'tool-redact',
    title: 'Redact PDF',
    description: 'Permanently remove and rasterize sensitive text and numbers',
    synonyms: ['redact', 'hide', 'blur', 'black out', 'sanitize', 'mask', 'censor', 'remove'],
    category: 'Tools',
    icon: ShieldAlert,
    editorTool: 'redact',
    route: '/redact-pdf',
  },
  {
    id: 'tool-split',
    title: 'Split PDF',
    description: 'Extract custom page ranges or split into individual single pages',
    synonyms: ['split', 'separate', 'extract', 'divide', 'range', 'cut pages'],
    category: 'Tools',
    icon: Scissors,
    editorTool: 'organize',
    route: '/split-pdf',
  },
  {
    id: 'tool-watermark',
    title: 'Watermark PDF',
    description: 'Add custom text or image watermarks at any opacity and angle',
    synonyms: ['watermark', 'stamp', 'logo', 'confidential', 'draft', 'overlay'],
    category: 'Tools',
    icon: Stamp,
    editorTool: 'watermark',
    route: '/watermark-pdf',
  },
  {
    id: 'tool-page-numbers',
    title: 'Add Page Numbers',
    description: 'Insert formatted page numbers with customizable position and font',
    synonyms: ['page numbers', 'numbers', 'pagination', 'header', 'footer', 'numbering'],
    category: 'Tools',
    icon: ListOrdered,
    editorTool: 'page-numbers',
    route: '/add-page-numbers',
  },
  {
    id: 'tool-rotate',
    title: 'Rotate PDF',
    description: 'Rotate individual pages or the entire document by 90 degrees',
    synonyms: ['rotate', 'turn', 'orientation', 'upside down', 'landscape', 'portrait'],
    category: 'Tools',
    icon: RotateCw,
    editorTool: 'organize',
    route: '/rotate-pdf',
  },
  {
    id: 'tool-crop',
    title: 'Crop PDF',
    description: 'Trim margins or crop specific areas on current or all pages',
    synonyms: ['crop', 'trim', 'margins', 'cut', 'box', 'dimensions'],
    category: 'Tools',
    icon: Crop,
    editorTool: 'crop',
    route: '/crop-pdf',
  },
  {
    id: 'tool-unlock',
    title: 'Unlock PDF',
    description: 'Remove password restrictions and export an unprotected copy',
    synonyms: ['unlock', 'password', 'decrypt', 'remove password', 'open protected'],
    category: 'Tools',
    icon: Unlock,
    editorTool: 'organize',
    route: '/unlock-pdf',
  },
  {
    id: 'tool-protect',
    title: 'Protect PDF',
    description: 'Encrypt your document with password protection locally',
    synonyms: ['protect', 'password', 'encrypt', 'lock', 'secure'],
    category: 'Tools',
    icon: Lock,
    editorTool: 'organize',
    route: '/protect-pdf',
  },
  {
    id: 'tool-image-to-pdf',
    title: 'Image to PDF',
    description: 'Convert JPG, PNG, and WebP images into a single clean PDF',
    synonyms: ['image to pdf', 'jpg to pdf', 'png to pdf', 'photos', 'convert image'],
    category: 'Tools',
    icon: ImageIcon,
    editorTool: 'convert',
    route: '/image-to-pdf',
  },
  {
    id: 'tool-pdf-to-image',
    title: 'PDF to Images',
    description: 'Export pages as crisp PNG or JPG images with custom resolution',
    synonyms: ['pdf to image', 'pdf to png', 'pdf to jpg', 'export images', 'pictures'],
    category: 'Tools',
    icon: FileImage,
    editorTool: 'convert',
    route: '/pdf-to-image',
  },
  {
    id: 'tool-organize',
    title: 'Organize Pages',
    description: 'Drag and drop thumbnails to reorder, duplicate, or delete pages',
    synonyms: ['organize', 'reorder', 'sort', 'arrange', 'thumbnails'],
    category: 'Tools',
    icon: LayoutGrid,
    editorTool: 'organize',
    route: '/organize-pdf',
  },
  {
    id: 'tool-flatten',
    title: 'Flatten PDF',
    description: 'Bake annotations and form fields permanently into page content',
    synonyms: ['flatten', 'rasterize', 'bake', 'solidify', 'print ready'],
    category: 'Tools',
    icon: Layers,
    editorTool: 'convert',
    route: '/flatten-pdf',
    run: ({ navigate, openEditorWithTool }) => {
      openEditorWithTool('convert');
      navigate('/editor?tool=convert&mode=flatten');
    },
  },
  {
    id: 'tool-csv',
    title: 'CSV to PDF Table',
    description: 'Convert spreadsheet data into a styled vector PDF table',
    synonyms: ['csv', 'spreadsheet', 'table', 'data to pdf', 'excel to pdf', 'sheet', 'convert csv'],
    category: 'Tools',
    icon: Table,
    editorTool: 'convert',
    route: '/editor?tool=convert&mode=csv',
    run: ({ navigate, openEditorWithTool }) => {
      openEditorWithTool('convert');
      navigate('/editor?tool=convert&mode=csv');
    },
  },

  // Document Operations
  {
    id: 'doc-open-editor',
    title: 'Open Studio Editor',
    description: 'Launch the all-in-one PDF workspace',
    synonyms: ['editor', 'studio', 'workspace', 'open editor', 'canvas'],
    category: 'Document',
    icon: FileText,
    route: '/editor',
  },
  {
    id: 'doc-sample',
    title: 'Open Sample Contract',
    description: 'Generate and load a private sample document for testing',
    synonyms: ['sample', 'demo', 'example', 'test pdf', 'contract'],
    category: 'Document',
    icon: Sparkles,
    run: async ({ openSample }) => {
      await openSample();
    },
  },
  {
    id: 'doc-export',
    title: 'Export Document',
    description: 'Download the modified PDF compiled 100% on this device',
    synonyms: ['export', 'download', 'save', 'compile', 'get pdf'],
    category: 'Document',
    icon: Download,
    shortcut: 'Ctrl+S',
    run: ({ triggerExport }) => {
      triggerExport();
    },
  },
  {
    id: 'doc-clear-data',
    title: 'Clear Local Workspace',
    description: 'Wipe all cached sessions and IndexedDB document data',
    synonyms: ['clear local data', 'wipe', 'reset', 'delete session', 'clean cache'],
    category: 'Document',
    icon: Trash2,
    run: ({ clearLocalData }) => {
      clearLocalData();
    },
  },

  // Settings & Assistant
  {
    id: 'settings-theme',
    title: 'Toggle Theme',
    description: 'Switch between light and dark high-contrast themes',
    synonyms: ['dark', 'light', 'theme', 'mode', 'night', 'day', 'toggle theme'],
    category: 'Settings',
    icon: Moon,
    run: ({ toggleTheme }) => {
      toggleTheme();
    },
  },
  {
    id: 'settings-hush-clip',
    title: 'Toggle Hush Clip',
    description: 'Silence mascot jokes and ambient motion while keeping helpers active',
    synonyms: ['hush', 'mute', 'quiet', 'clip', 'mascot', 'silence', 'toggle hush'],
    category: 'Settings',
    icon: VolumeX,
    run: ({ toggleHushClip }) => {
      toggleHushClip();
    },
  },
  {
    id: 'settings-shortcuts',
    title: 'Keyboard Shortcuts',
    description: 'View full cheat sheet of editor and navigation keybindings',
    synonyms: ['shortcuts', 'hotkeys', 'cheat sheet', 'keys', 'help'],
    category: 'Settings',
    icon: HelpCircle,
    shortcut: '?',
    run: ({ openShortcuts }) => {
      openShortcuts();
    },
  },
  {
    id: 'settings-explain',
    title: 'Explain Mode ("What\'s this?")',
    description: 'Activate help cursor to inspect any UI control with one click',
    synonyms: ['explain', 'what is this', 'inspect', 'help mode', 'tooltip'],
    category: 'Settings',
    icon: Compass,
    run: ({ toggleExplainMode }) => {
      toggleExplainMode();
    },
  },
  {
    id: 'settings-tour',
    title: 'Replay Spotlight Tour',
    description: 'Step through the guided introduction to Paper Work tools',
    synonyms: ['tour', 'walkthrough', 'onboarding', 'intro', 'guided'],
    category: 'Settings',
    icon: Sparkles,
    run: ({ startTour }) => {
      startTour();
    },
  },

  // Navigation
  {
    id: 'nav-how-it-works',
    title: 'How It Works',
    description: 'Explore the 3-step in-browser zero-network execution pipeline',
    synonyms: ['how it works', 'guide', 'learn', 'pipeline', 'wasm'],
    category: 'Navigation',
    icon: ArrowRight,
    route: '/how-it-works',
  },
  {
    id: 'nav-security-model',
    title: 'Security Model & Trust',
    description: 'Read the architectural guarantees of 0 B egress and isolation',
    synonyms: ['security', 'privacy', 'security model', 'zero network', 'architecture'],
    category: 'Navigation',
    icon: ShieldCheck,
    route: '/security-model',
  },
  {
    id: 'nav-faq',
    title: 'Frequently Asked Questions',
    description: 'Read answers about limits, offline usage, and file safety',
    synonyms: ['faq', 'questions', 'answers', 'help', 'info'],
    category: 'Navigation',
    icon: HelpCircle,
    route: '/faq',
  },
  {
    id: 'nav-about',
    title: 'About Paper Work',
    description: 'Our mission for private, independent, tracker-free software',
    synonyms: ['about', 'story', 'mission', 'creator'],
    category: 'Navigation',
    icon: FileText,
    route: '/about',
  },
  {
    id: 'nav-contact',
    title: 'Contact & Support',
    description: 'Send feedback or report an issue directly',
    synonyms: ['contact', 'feedback', 'support', 'email'],
    category: 'Navigation',
    icon: ArrowRight,
    route: '/contact',
  },
];

export const QuickActionsPalette: React.FC = () => {
  const {
    isQuickActionsOpen,
    closeQuickActions,
    hushClip,
    toggleHushClip,
    openClipMenu,
    toggleExplainMode,
    isTourActive,
    setIsTourActive,
    replayTour,
  } = useMascot();

  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const isEditor = location.pathname.startsWith('/editor');
  const activeShell = useActiveShell();
  const isPhoneEditor = isEditor && activeShell === 'phone';

  const { setActiveTool, setDocument, resetEditor } = useEditorStore();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const listboxId = useId();

  // Back gesture dismisses quick actions (defer to PhoneQuickActionsSheet inside phone editor)
  useModalHistory(isQuickActionsOpen && !isPhoneEditor, closeQuickActions, 'quickActions');

  // Load recents on open
  useEffect(() => {
    if (isQuickActionsOpen && !isPhoneEditor) {
      setQuery('');
      setSelectedIndex(0);
      try {
        const saved = localStorage.getItem('paperwork_quick_recents');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setRecents(parsed.filter((id) => typeof id === 'string').slice(0, 5));
          }
        }
      } catch {
        // ignore
      }
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isQuickActionsOpen, isPhoneEditor]);

  const saveRecent = useCallback((id: string) => {
    try {
      const updated = [id, ...recents.filter((r) => r !== id)].slice(0, 5);
      setRecents(updated);
      localStorage.setItem('paperwork_quick_recents', JSON.stringify(updated));
    } catch {
      // ignore
    }
  }, [recents]);

  // Filter actions based on query
  const filteredActions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // If empty query, show recents first, then suggested top actions
      const recentItems = recents
        .map((rId) => STATIC_ACTIONS.find((a) => a.id === rId))
        .filter((item): item is QuickActionItem => Boolean(item));

      const suggestedIds = ['tool-merge', 'tool-compress', 'tool-sign', 'settings-theme', 'doc-open-editor'];
      const suggestedItems = suggestedIds
        .filter((id) => !recents.includes(id))
        .map((id) => STATIC_ACTIONS.find((a) => a.id === id))
        .filter((item): item is QuickActionItem => Boolean(item));

      return [...recentItems, ...suggestedItems];
    }

    return STATIC_ACTIONS.filter((action) => {
      const matchTitle = action.title.toLowerCase().includes(q);
      const matchDesc = action.description.toLowerCase().includes(q);
      const matchSynonyms = action.synonyms.some((syn) => syn.toLowerCase().includes(q));
      return matchTitle || matchDesc || matchSynonyms;
    });
  }, [query, recents]);

  // Keep selected index in range
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current && listRef.current.children[selectedIndex]) {
      const child = listRef.current.children[selectedIndex] as HTMLElement;
      child.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const executeAction = useCallback(
    (action: QuickActionItem) => {
      saveRecent(action.id);
      closeQuickActions();

      const helpers: ActionHelpers = {
        navigate: (path: string) => navigate(path),
        toggleTheme,
        toggleHushClip,
        hushClip,
        openEditorWithTool: (tool: EditorTool) => {
          if (isEditor) {
            setActiveTool(tool);
          } else {
            navigate(`/editor?tool=${tool}`);
          }
        },
        openSample: async () => {
          try {
            resetEditor();
            const { generateSamplePdf } = await import('../../services/sampleDoc');
            const sample = await generateSamplePdf();
            setDocument(sample.fileName, sample.bytes, sample.pageCount);
            navigate('/editor');
          } catch {
            navigate('/editor');
          }
        },
        triggerExport: () => {
          if (isEditor) {
            const exportBtn = document.getElementById('btn-export-pdf');
            if (exportBtn) exportBtn.click();
          } else {
            navigate('/editor');
          }
        },
        openShortcuts: () => {
          const btn = document.getElementById('btn-shortcuts-dialog');
          if (btn) btn.click();
        },
        startTour: () => {
          replayTour();
        },
        toggleExplainMode,
        clearLocalData: () => {
          const clearBtn = document.getElementById('btn-clear-local-data');
          if (clearBtn) {
            clearBtn.click();
          } else {
            setConfirmClearOpen(true);
          }
        },
      };

      if (action.run) {
        action.run(helpers);
      } else if (action.editorTool) {
        helpers.openEditorWithTool(action.editorTool);
      } else if (action.route) {
        navigate(action.route);
      }
    },
    [
      saveRecent,
      closeQuickActions,
      navigate,
      toggleTheme,
      toggleHushClip,
      hushClip,
      isEditor,
      setActiveTool,
      resetEditor,
      setDocument,
      replayTour,
      toggleExplainMode,
    ]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredActions.length ? (prev + 1) % filteredActions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredActions.length ? (prev - 1 + filteredActions.length) % filteredActions.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredActions[selectedIndex]) {
        executeAction(filteredActions[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeQuickActions();
    }
  };

  if (!isQuickActionsOpen || isPhoneEditor) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-actions-title"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-paper-950/60 backdrop-blur-xs select-none"
      onClick={closeQuickActions}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-flat overflow-hidden flex flex-col max-h-[80vh] transition-all"
      >
        {/* Header and Search Input */}
        <div className="p-3 border-b-2 border-paper-300 dark:border-paper-800 flex items-center gap-3 bg-paper-100 dark:bg-paper-950">
          <Search className="w-5 h-5 text-accent shrink-0 ml-1" />
          <div className="flex-1 min-w-0">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              role="combobox"
              aria-expanded="true"
              aria-haspopup="listbox"
              aria-autocomplete="list"
              aria-controls={listboxId}
              aria-activedescendant={
                filteredActions[selectedIndex] ? `action-item-${filteredActions[selectedIndex].id}` : undefined
              }
              placeholder="Search tools, commands, or pages... (e.g. merge, compress, dark)"
              className="w-full bg-transparent border-0 outline-none text-base font-sans font-medium text-paper-900 dark:text-paper-100 placeholder:text-paper-400 placeholder:text-sm"
            />
          </div>
          <button
            onClick={closeQuickActions}
            aria-label="Close quick actions dialog"
            className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Local privacy tagline - strictly NO AI claims */}
        <div className="px-4 py-1.5 bg-paper-200/60 dark:bg-paper-950/60 border-b border-paper-200 dark:border-paper-800 flex items-center justify-between text-[11px] font-sans text-paper-600 dark:text-paper-400">
          <span id="quick-actions-title">
            <strong className="text-paper-800 dark:text-paper-200">Quick actions</strong> &bull; Local search. Nothing leaves your device.
          </span>
          <span className="hidden sm:inline">Use &uarr;&darr; to navigate, Enter to run</span>
        </div>

        {/* Screen Reader Result Count Announcer */}
        <div role="status" aria-live="polite" className="sr-only">
          {filteredActions.length} actions available
        </div>

        {/* Results List */}
        <ul
          id={listboxId}
          ref={listRef}
          role="listbox"
          aria-label="Quick action choices"
          className="overflow-y-auto p-2 divide-y divide-paper-200 dark:divide-paper-800/60 flex-1 max-h-[420px]"
        >
          {filteredActions.length > 0 ? (
            filteredActions.map((action, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = action.icon;
              const isRecent = !query && recents.includes(action.id);

              return (
                <li
                  key={action.id}
                  id={`action-item-${action.id}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => executeAction(action)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-2.5 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-paper-200 dark:bg-paper-800 text-paper-950 dark:text-paper-50 ring-1 ring-accent'
                      : 'hover:bg-paper-100 dark:hover:bg-paper-800/50 text-paper-700 dark:text-paper-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'bg-accent text-white border-accent'
                          : 'bg-paper-100 dark:bg-paper-800 border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-paper-900 dark:text-paper-100 truncate">
                          {action.title}
                        </span>
                        {isRecent && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-sans px-1.5 py-0.5 rounded bg-paper-300 dark:bg-paper-700 text-paper-700 dark:text-paper-300">
                            <History className="w-2.5 h-2.5" /> Recent
                          </span>
                        )}
                        <span className="text-[10px] font-sans text-paper-400 uppercase tracking-wider">
                          {action.category}
                        </span>
                      </div>
                      <p className="text-xs text-paper-500 dark:text-paper-400 truncate max-w-md">
                        {action.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {action.shortcut && (
                      <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-sans font-bold bg-paper-200 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 rounded text-paper-600 dark:text-paper-300">
                        {action.shortcut}
                      </kbd>
                    )}
                    <ArrowRight className={`w-4 h-4 transition-transform ${isSelected ? 'translate-x-0.5 text-accent' : 'opacity-20'}`} />
                  </div>
                </li>
              );
            })
          ) : (
            <li className="py-8 px-4 text-center space-y-3">
              <div className="flex justify-center">
                <Mascot state="confused" size={54} interactive={false} showSpeech={false} />
              </div>
              <p className="text-sm font-semibold text-paper-800 dark:text-paper-200">
                No match. Try merge, sign or compress.
              </p>
              <p className="text-xs text-paper-500 font-sans">
                Search is instant and 100% on your device.
              </p>
            </li>
          )}
        </ul>

        {/* Footer info */}
        <div className="px-4 py-2 border-t border-paper-200 dark:border-paper-800 bg-paper-100 dark:bg-paper-950 flex items-center justify-between text-xs font-sans text-paper-500">
          <div className="flex items-center gap-3">
            <span>Esc to close</span>
            <span>&bull;</span>
            <span>Ctrl+K to open anywhere</span>
          </div>
          <button
            onClick={() => {
              closeQuickActions();
              openClipMenu();
            }}
            className="hover:text-accent underline decoration-dotted transition-colors"
          >
            Open Clip menu (?)
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear local saved data"
        message="Clear all local saved documents and cache? This cannot be undone."
        confirmLabel="Clear data"
        cancelLabel="Cancel"
        destructive
        historyKey="confirmClearQuickActionsData"
        onConfirm={() => {
          setConfirmClearOpen(false);
          localStorage.clear();
          indexedDB.deleteDatabase('PaperWork_DB');
          window.location.reload();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
