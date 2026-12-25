import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid,
  PenLine,
  PenTool,
  Edit3,
  ShieldAlert,
  Minimize2,
  FileImage,
  Crop,
  Stamp,
  ListOrdered,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  X,
  FileText,
  ScrollText,
  Square,
  HelpCircle,
  MoreHorizontal,
  ChevronDown,
  Sparkles,
  ExternalLink,
  Volume2,
  VolumeX,
  Pencil,
  Check,
  Search,
  Info,
  PanelRight,
  AlertCircle,
  Settings,
  ListChecks,
} from 'lucide-react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { Logo } from '../brand/Logo';
import { Mascot } from '../brand/Mascot';
import { sanitizeFileName } from '../../utils/sanitizeFileName';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';
import { DocumentPropertiesModal } from './DocumentPropertiesModal';
import { AppIcon, IconKey } from '../common/iconMap';
import { ChangesPanel, getSessionChanges } from './ChangesPanel';
import { useI18n } from '../../services/i18n';
const SettingsModal = React.lazy(() =>
  import('./SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

interface EditorToolbarProps {
  onExport: () => void;
  onOpenNewFile?: (files: FileList) => void;
  onToggleThumbnails?: () => void;
  thumbnailsOpen?: boolean;
  onToggleDesktopThumbnails?: () => void;
  desktopThumbnailsOpen?: boolean;
  onToggleRightPanel?: () => void;
  rightPanelOpen?: boolean;
  onStartTour?: () => void;
  onOpenHelp?: () => void;
  onCloseDocument?: () => void;
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  onExport,
  onOpenNewFile,
  onToggleThumbnails,
  thumbnailsOpen,
  onToggleDesktopThumbnails,
  desktopThumbnailsOpen = true,
  onToggleRightPanel,
  rightPanelOpen = true,
  onStartTour,
  onOpenHelp,
  onCloseDocument,
}) => {
  const {
    activeTool,
    setActiveTool,
    zoom,
    setZoom,
    viewMode,
    setViewMode,
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    undo,
    redo,
    historyPast,
    historyFuture,
    isExporting,
    fileName,
    setFileName,
    resetEditor,
    annotations,
    redactions,
    watermark,
    pageNumbers,
    isSearchOpen,
    setIsSearchOpen,
    isGridOrganizerOpen,
    setIsGridOrganizerOpen,
  } = useEditorStore();

  const { hushClip, toggleHushClip, emit, openClipMenu } = useMascot();
  const { t } = useI18n();

  const toolbarContainerRef = useRef<HTMLDivElement>(null);
  const [toolbarWidth, setToolbarWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const el = toolbarContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setToolbarWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exitMenuOpen, setExitMenuOpen] = useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [propertiesModalOpen, setPropertiesModalOpen] = useState(false);
  const [changesModalOpen, setChangesModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsDefaultTab, setSettingsDefaultTab] = useState<'general' | 'clip' | 'storage' | 'diagnostics'>('general');

  useEffect(() => {
    const onOpenSettings = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: 'general' | 'clip' | 'storage' | 'diagnostics' }>).detail?.tab || 'general';
      setSettingsDefaultTab(tab);
      setSettingsModalOpen(true);
    };
    const onOpenChanges = () => setChangesModalOpen(true);
    window.addEventListener('open-settings-modal', onOpenSettings);
    window.addEventListener('open-changes-modal', onOpenChanges);
    return () => {
      window.removeEventListener('open-settings-modal', onOpenSettings);
      window.removeEventListener('open-changes-modal', onOpenChanges);
    };
  }, []);
  const [fileChipMenuOpen, setFileChipMenuOpen] = useState(false);
  const [showCloseConfirmModal, setShowCloseConfirmModal] = useState(false);
  const [mobileOverflowOpen, setMobileOverflowOpen] = useState(false);
  const exitMenuRef = useRef<HTMLDivElement>(null);
  const moreToolsRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const fileChipMenuRef = useRef<HTMLDivElement>(null);
  const mobileOverflowRef = useRef<HTMLDivElement>(null);

  // Compute live session changes for the Changes badge (P2.7)
  const sessionChanges = useMemo(
    () => getSessionChanges(pages, annotations, redactions, watermark, pageNumbers),
    [pages, annotations, redactions, watermark, pageNumbers]
  );

  // Quick Jump to Page state (Ctrl+G)
  const [isJumpingPage, setIsJumpingPage] = useState(false);
  const [jumpPageVal, setJumpPageVal] = useState('');
  const pageJumpInputRef = useRef<HTMLInputElement>(null);

  // File Renaming state
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  // File Tab Resizing state
  const [tabWidth, setTabWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('paperwork_file_tab_width');
      if (saved) return Math.min(360, Math.max(90, parseInt(saved, 10)));
    } catch {}
    return 180;
  });
  const [isResizingTab, setIsResizingTab] = useState(false);

  const startTabResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizingTab(true);
    const startX = e.clientX;
    const startW = tabWidth;

    const onMove = (ev: PointerEvent) => {
      const newW = Math.min(360, Math.max(90, startW + (ev.clientX - startX)));
      setTabWidth(newW);
      try {
        localStorage.setItem('paperwork_file_tab_width', String(newW));
      } catch {}
    };

    const onUp = () => {
      setIsResizingTab(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleStartRename = () => {
    const base = fileName.replace(/\.pdf$/i, '');
    setRenameValue(base);
    setIsRenaming(true);
  };

  useEffect(() => {
    if (isRenaming && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [isRenaming]);

  // Requirement 3.1: F2 shortcut & open-rename-file event support on desktop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !(e.target as HTMLElement)?.isContentEditable) {
          e.preventDefault();
          handleStartRename();
        }
      }
    };
    const handleCustomRenameEvent = () => handleStartRename();
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-rename-file', handleCustomRenameEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-rename-file', handleCustomRenameEvent);
    };
  }, [fileName]);

  const handleCommitRename = () => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      const { sanitized: finalName } = sanitizeFileName(trimmed);
      if (finalName !== fileName) {
        setFileName(finalName);
        sounds.playPaperRustle();
        emit('hint', {
          expression: 'delighted',
          speech: `Renamed to ${finalName.length > 18 ? finalName.slice(0, 15) + '...' : finalName}`,
          priority: 'hint',
          duration: 3000,
        });
      }
    }
    setIsRenaming(false);
  };

  const handleCancelRename = () => {
    setIsRenaming(false);
  };

  const handleRenameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCommitRename();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancelRename();
    }
  };

  const totalPages = pages.length;

  const handleCommitPageJump = () => {
    const parsed = parseInt(jumpPageVal, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
      const targetIdx = parsed - 1;
      if (targetIdx !== currentPageIndex) {
        setCurrentPageIndex(targetIdx);
        sounds.playPaperRustle();
      }
    }
    setIsJumpingPage(false);
  };

  useEffect(() => {
    const handleJumpKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA'].includes(tag)) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        setJumpPageVal(String(currentPageIndex + 1));
        setIsJumpingPage(true);
      }
    };
    window.addEventListener('keydown', handleJumpKey);
    return () => window.removeEventListener('keydown', handleJumpKey);
  }, [currentPageIndex]);

  useEffect(() => {
    if (isJumpingPage && pageJumpInputRef.current) {
      pageJumpInputRef.current.focus();
      pageJumpInputRef.current.select();
    }
  }, [isJumpingPage]);

  // Fit to Width and Fit to Page handlers
  const handleFitToWidth = () => {
    const sidebarWidth = desktopThumbnailsOpen ? 240 : 40;
    const availWidth = window.innerWidth - sidebarWidth - 64;
    if (availWidth > 200) {
      const target = Math.max(0.45, Math.min(2.5, availWidth / 918));
      setZoom(parseFloat(target.toFixed(2)));
    }
    setZoomMenuOpen(false);
  };

  const handleFitToPage = () => {
    const sidebarWidth = desktopThumbnailsOpen ? 240 : 40;
    const availWidth = window.innerWidth - sidebarWidth - 64;
    const availHeight = window.innerHeight - 48 - 32 - 48; // toolbar + status bar + padding
    if (availWidth > 200 && availHeight > 200) {
      const target = Math.max(0.4, Math.min(2.0, Math.min(availWidth / 918, availHeight / 1188)));
      setZoom(parseFloat(target.toFixed(2)));
    }
    setZoomMenuOpen(false);
  };

  // Close dropdowns on outside pointer / tap
  useEffect(() => {
    const handleOutside = (e: Event) => {
      const target = e.target as Node;
      if (exitMenuRef.current && !exitMenuRef.current.contains(target)) {
        setExitMenuOpen(false);
      }
      if (moreToolsRef.current && !moreToolsRef.current.contains(target)) {
        setMoreToolsOpen(false);
      }
      if (zoomMenuRef.current && !zoomMenuRef.current.contains(target)) {
        setZoomMenuOpen(false);
      }
      if (fileChipMenuRef.current && !fileChipMenuRef.current.contains(target)) {
        setFileChipMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  // Priority collapse flags under ResizeObserver (Round 14 UX-003):
  // Export NEVER collapses (min width preserved) & Changes remains visible.
  // Collapse priority order: view toggles -> search -> help -> zoom -> page nav -> undo/redo -> tool tabs icon-only -> trailing tool tabs into More menu
  const showViewToggles = toolbarWidth >= 1460;
  const showSearchButton = toolbarWidth >= 1390;
  const showHelpButton = toolbarWidth >= 1320;
  const showZoomControls = toolbarWidth >= 1220;
  const showPageNav = toolbarWidth >= 1110;
  const showHistory = toolbarWidth >= 1000;
  const showActiveToolLabel = toolbarWidth >= 1420;
  const showRightActionLabels = toolbarWidth >= 1420;
  const showAllToolLabels = toolbarWidth >= 1620;
  const visiblePrimaryToolCount =
    toolbarWidth >= 920 ? 7 : toolbarWidth >= 840 ? 5 : 3;

  // Primary 7 tools with unified semantic iconMap (P2.3)
  const allPrimaryTools: { id: EditorTool; label: string; iconKey: IconKey }[] = [
    { id: 'organize', label: 'Organize', iconKey: 'organize' },
    { id: 'annotate', label: 'Annotate', iconKey: 'annotate' },
    { id: 'sign', label: 'Sign & Fill', iconKey: 'sign' },
    { id: 'edit-text', label: 'Edit Text', iconKey: 'editText' },
    { id: 'redact', label: 'Redact', iconKey: 'redact' },
    { id: 'compress', label: 'Compress', iconKey: 'compress' },
    { id: 'convert', label: 'Convert', iconKey: 'convert' },
  ];
  const primaryTools = allPrimaryTools.slice(0, visiblePrimaryToolCount);
  const collapsedPrimaryTools = allPrimaryTools.slice(visiblePrimaryToolCount);

  // Secondary tools in "More"
  const secondaryTools: { id: EditorTool; label: string; iconKey: IconKey }[] = [
    { id: 'crop', label: 'Crop Pages', iconKey: 'crop' },
    { id: 'watermark', label: 'Watermark', iconKey: 'watermark' },
    { id: 'page-numbers', label: 'Page Numbers', iconKey: 'pageNumbers' },
  ];

  const isSecondaryActive =
    secondaryTools.some((t) => t.id === activeTool) ||
    collapsedPrimaryTools.some((t) => t.id === activeTool);

  return (
    <div
      ref={toolbarContainerRef}
      className="w-full h-12 bg-paper-100 dark:bg-paper-900 border-b border-paper-300 dark:border-paper-800 px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2 z-40 select-none shrink-0 overflow-visible relative pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]"
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0 && onOpenNewFile) {
            onOpenNewFile(e.target.files);
          }
        }}
      />

      {/* ─── LEFT: Logo Mark, Exit Menu, File Chip ─── */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink">
        {/* Logo mark linking to home or toggle exit menu */}
        <div className="relative" ref={exitMenuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExitMenuOpen((prev) => !prev);
              setMoreToolsOpen(false);
              setZoomMenuOpen(false);
            }}
            className="flex items-center gap-1 p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            title="Exit to site"
            aria-label="Exit to site navigation"
            aria-expanded={exitMenuOpen}
          >
            <Logo variant="mark" size="sm" interactive={false} />
            <ChevronDown className={`w-3.5 h-3.5 text-paper-500 transition-transform ${exitMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Exit Dropdown Menu */}
          {exitMenuOpen && (
            <div
              role="menu"
              className="absolute top-full left-0 mt-1.5 w-56 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-lg shadow-2xl p-2 z-50 text-xs space-y-1 animate-float-up"
            >
              <div className="px-2.5 py-1 text-[11px] font-heading font-bold uppercase tracking-wider text-paper-400 border-b border-paper-200 dark:border-paper-800 mb-1">
                Paper Work Menu
              </div>
              <Link
                to="/"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200 font-medium"
              >
                <span>Landing Page</span>
                <ExternalLink className="w-3 h-3 text-paper-400" />
              </Link>
              <Link
                to="/how-it-works"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>How It Works</span>
              </Link>
              <Link
                to="/faq"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>FAQ</span>
              </Link>
              <Link
                to="/about"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>About</span>
              </Link>
              <Link
                to="/security-model"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>Security Model</span>
              </Link>
              <Link
                to="/privacy"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>Privacy Policy</span>
              </Link>
              <Link
                to="/terms"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>Terms of Use</span>
              </Link>
              <Link
                to="/licenses"
                className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-800 dark:text-paper-200"
              >
                <span>Third-Party Licenses</span>
              </Link>
              <div className="border-t border-paper-200 dark:border-paper-800 my-1" />
              <button
                onClick={() => {
                  setExitMenuOpen(false);
                  setSettingsModalOpen(true);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-accent font-bold text-left"
              >
                <span>Editor Settings</span>
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* File Chip / Inline Rename */}
        {fileName ? (
          isRenaming ? (
            <div className="flex items-center gap-1 px-2 py-0.5 bg-white dark:bg-paper-950 border-2 border-accent rounded text-xs font-sans shadow-sm">
              <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
              <input
                ref={renameInputRef}
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={handleRenameKeyDown}
                onBlur={handleCommitRename}
                className="w-24 sm:w-36 md:w-44 bg-transparent text-paper-900 dark:text-paper-100 font-semibold text-xs outline-none px-0.5 border-b border-accent/40 focus:border-accent"
                placeholder="Document name"
                aria-label="Rename document"
              />
              <span className="text-[11px] text-paper-400 select-none">.pdf</span>
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleCommitRename();
                }}
                className="p-0.5 text-emerald-600 hover:text-emerald-700 rounded hover:bg-paper-200 dark:hover:bg-paper-800"
                title="Save name (Enter)"
                aria-label="Save name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleCancelRename();
                }}
                className="p-0.5 text-paper-400 hover:text-paper-600 rounded hover:bg-paper-200 dark:hover:bg-paper-800"
                title="Cancel (Esc)"
                aria-label="Cancel rename"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="relative" ref={fileChipMenuRef}>
              <div
                onClick={() => setFileChipMenuOpen((prev) => !prev)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleStartRename();
                }}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 bg-white dark:bg-paper-950 border rounded text-xs font-sans group transition-colors cursor-pointer select-none max-w-[120px] xs:max-w-[160px] sm:max-w-none min-w-0 ${
                  fileChipMenuOpen || isResizingTab
                    ? 'border-accent ring-1 ring-accent'
                    : 'border-paper-300 dark:border-paper-700 hover:border-paper-400'
                }`}
                style={{
                  width:
                    toolbarWidth < 640
                      ? undefined
                      : `${Math.min(tabWidth, toolbarWidth < 960 ? 124 : toolbarWidth < 1160 ? 150 : tabWidth)}px`,
                }}
                title={`Click for document menu: "${fileName}"`}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFileChipMenuOpen((prev) => !prev);
                  }
                }}
              >
                <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="truncate font-semibold text-paper-900 dark:text-paper-100 flex-1 min-w-0">
                  {fileName}
                </span>
                <span className="text-[11px] text-paper-400 shrink-0 hidden md:inline">({totalPages}p)</span>
                <ChevronDown className={`w-3 h-3 text-paper-400 transition-transform ${fileChipMenuOpen ? 'rotate-180' : ''}`} />

                {/* Draggable Tab Resize Handle */}
                <div
                  onPointerDown={startTabResize}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setTabWidth(180);
                  }}
                  className="w-2 h-full -mr-2 sm:-mr-2.5 flex items-center justify-center cursor-col-resize hover:bg-accent/20 rounded-r opacity-30 group-hover:opacity-100 transition-opacity"
                  title="Drag to resize tab (double click to reset)"
                >
                  <div className="w-0.5 h-3 bg-paper-400 group-hover:bg-accent rounded-full" />
                </div>
              </div>

              {/* Requirement B.14: File Chip Menu */}
              {fileChipMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-full left-0 mt-1.5 w-52 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-lg shadow-2xl p-1.5 z-50 text-xs space-y-1 animate-float-up font-sans"
                >
                  <button
                    onClick={() => {
                      setFileChipMenuOpen(false);
                      handleStartRename();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
                  >
                    <Pencil className="w-3.5 h-3.5 text-paper-500" />
                    <span>Rename document</span>
                  </button>
                  <button
                    onClick={() => {
                      setFileChipMenuOpen(false);
                      setPropertiesModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
                  >
                    <Info className="w-3.5 h-3.5 text-paper-500" />
                    <span>Document properties</span>
                  </button>
                  <button
                    onClick={() => {
                      setFileChipMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-paper-500" />
                    <span>Open different file</span>
                  </button>
                  <div className="border-t border-paper-200 dark:border-paper-800 my-1" />
                  <button
                    onClick={() => {
                      setFileChipMenuOpen(false);
                      const hasEdits =
                        historyPast.length > 0 ||
                        Object.values(annotations).some((list) => list && list.length > 0) ||
                        Object.values(redactions).some((list) => list && list.length > 0);
                      if (hasEdits) {
                        setShowCloseConfirmModal(true);
                      } else {
                        if (onCloseDocument) onCloseDocument();
                        else resetEditor();
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/60 text-left text-red-600 font-bold"
                  >
                    <X className="w-3.5 h-3.5 text-red-600" />
                    <span>Close document</span>
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 rounded text-xs font-sans font-bold text-paper-800 dark:text-paper-200 border border-paper-300 dark:border-paper-700 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-paper-600 dark:text-paper-400" />
            <span>Open PDF</span>
          </button>
        )}

        {/* Desktop Sidebar Toggle Button (P2.4: matching other icon buttons, PanelLeft icon) */}
        {onToggleDesktopThumbnails && (
          <button
            onClick={onToggleDesktopThumbnails}
            className={`hidden md:flex items-center justify-center p-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs font-sans transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              desktopThumbnailsOpen
                ? 'bg-paper-200 dark:bg-paper-800 text-accent font-bold'
                : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
            }`}
            title={desktopThumbnailsOpen ? "Collapse thumbnails panel" : "Show thumbnails panel"}
            aria-label="Thumbnails panel"
          >
            <AppIcon name="thumbnailsPanel" className="w-4 h-4" />
          </button>
        )}

        {/* Desktop Right Tool Panel Toggle Button (P2.4: matching other icon buttons, PanelRight icon) */}
        {onToggleRightPanel && (
          <button
            onClick={onToggleRightPanel}
            className={`hidden md:flex items-center justify-center p-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs font-sans transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              rightPanelOpen
                ? 'bg-paper-200 dark:bg-paper-800 text-accent font-bold'
                : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
            }`}
            title={rightPanelOpen ? "Collapse properties panel" : "Show properties panel"}
            aria-label="Properties panel"
          >
            <AppIcon name="propertiesPanel" className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ─── CENTER: 7 Tool Tabs (Priority Collapse: icon-only <1380px, active label >=1380px, all >=1600px) ─── */}
      <nav
        aria-label="Editor Tools"
        className="hidden md:flex items-center gap-0.5 sm:gap-1 bg-paper-200/60 dark:bg-paper-950/60 p-0.5 rounded-lg border border-paper-300 dark:border-paper-800 shrink-0"
      >
        {primaryTools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => setActiveTool(tool.id)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-all whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent ${
                isActive
                  ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-sm font-bold border-b-2 border-accent'
                  : 'text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800 hover:text-paper-950 dark:hover:text-white font-medium'
              }`}
              title={tool.label}
              aria-label={tool.label}
              aria-pressed={isActive}
            >
              <AppIcon name={tool.iconKey} className="w-4 h-4" />
              {/* Show active tool label on >=1380px, and all labels on >=1600px */}
              <span className={isActive ? (showActiveToolLabel ? 'inline' : 'hidden') : (showAllToolLabels ? 'inline' : 'hidden')}>
                {tool.label}
              </span>
            </button>
          );
        })}

        {/* More Tools Overflow Dropdown */}
        <div className="relative" ref={moreToolsRef}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMoreToolsOpen((prev) => !prev);
              setExitMenuOpen(false);
              setZoomMenuOpen(false);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              isSecondaryActive || moreToolsOpen
                ? 'bg-accent/15 text-accent font-bold'
                : 'text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
            title="More PDF tools"
            aria-label="More tools menu"
            aria-expanded={moreToolsOpen}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className={isSecondaryActive ? (showActiveToolLabel ? 'inline' : 'hidden') : (showAllToolLabels ? 'inline' : 'hidden')}>
              More
            </span>
          </button>

          {moreToolsOpen && (
            <div
              role="menu"
              className="absolute top-full right-0 mt-1.5 w-52 max-w-[calc(100vw-1rem)] max-h-[min(75dvh,480px)] overflow-y-auto bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-lg shadow-2xl p-1.5 z-50 space-y-1 animate-float-up text-xs"
            >
              {collapsedPrimaryTools.length > 0 && (
                <>
                  {collapsedPrimaryTools.map((tool) => {
                    const isActive = activeTool === tool.id;
                    return (
                      <button
                        key={tool.id}
                        onClick={() => {
                          setActiveTool(tool.id);
                          setMoreToolsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left transition-colors ${
                          isActive
                            ? 'bg-accent text-white font-bold'
                            : 'text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800'
                        }`}
                      >
                        <AppIcon name={tool.iconKey} className="w-4 h-4" />
                        <span>{tool.label}</span>
                      </button>
                    );
                  })}
                  <div className="border-t border-paper-200 dark:border-paper-800 my-1" />
                </>
              )}
              {secondaryTools.map((tool) => {
                const isActive = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => {
                      setActiveTool(tool.id);
                      setMoreToolsOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left transition-colors ${
                      isActive
                        ? 'bg-accent text-white font-bold'
                        : 'text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800'
                    }`}
                  >
                    <AppIcon name={tool.iconKey} className="w-4 h-4" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
              <div className="border-t border-paper-200 dark:border-paper-800 my-1 pt-1 space-y-0.5">
                {!showHistory && (
                  <div className="flex items-center gap-1 px-1 pb-1">
                    <button
                      onClick={undo}
                      disabled={historyPast.length === 0}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded border border-paper-300 dark:border-paper-700 disabled:opacity-35 text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 text-xs"
                      aria-label="Undo"
                    >
                      <AppIcon name="undo" className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>
                    <button
                      onClick={redo}
                      disabled={historyFuture.length === 0}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded border border-paper-300 dark:border-paper-700 disabled:opacity-35 text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 text-xs"
                      aria-label="Redo"
                    >
                      <AppIcon name="redo" className="w-3.5 h-3.5" />
                      <span>Redo</span>
                    </button>
                  </div>
                )}
                {!showPageNav && totalPages > 0 && (
                  <div className="flex items-center justify-between px-2 py-1 rounded bg-paper-100 dark:bg-paper-800 text-xs">
                    <button
                      onClick={() => setCurrentPageIndex(currentPageIndex - 1)}
                      disabled={currentPageIndex <= 0}
                      className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-700 disabled:opacity-35"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-bold">Page {currentPageIndex + 1}/{totalPages}</span>
                    <button
                      onClick={() => setCurrentPageIndex(currentPageIndex + 1)}
                      disabled={currentPageIndex >= totalPages - 1}
                      className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-700 disabled:opacity-35"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {!showZoomControls && (
                  <div className="flex items-center justify-between px-2 py-1 rounded bg-paper-100 dark:bg-paper-800 text-xs">
                    <button
                      onClick={() => setZoom(Math.max(0.4, parseFloat((zoom - 0.15).toFixed(2))))}
                      className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-700"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-bold">{Math.round(zoom * 100)}%</span>
                    <button
                      onClick={() => setZoom(Math.min(3.0, parseFloat((zoom + 0.15).toFixed(2))))}
                      className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-700"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {!showSearchButton && (
                  <button
                    onClick={() => {
                      setMoreToolsOpen(false);
                      setIsSearchOpen(!isSearchOpen);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                  >
                    <AppIcon name="search" className="w-4 h-4 text-accent" />
                    <span>Find in PDF...</span>
                  </button>
                )}
                {!showViewToggles && (
                  <button
                    onClick={() => {
                      setMoreToolsOpen(false);
                      setViewMode(viewMode === 'single' ? 'continuous' : 'single');
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                  >
                    <span>View: {viewMode === 'single' ? 'Single' : 'Continuous'}</span>
                  </button>
                )}
                {!showHelpButton && (
                  <button
                    onClick={() => {
                      setMoreToolsOpen(false);
                      if (onOpenHelp) onOpenHelp();
                      else if (onStartTour) onStartTour();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                  >
                    <AppIcon name="help" className="w-4 h-4 text-accent" />
                    <span>Help &amp; Shortcuts</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-compare'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="compare" className="w-4 h-4 text-accent" />
                  <span>Compare PDFs...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-forms'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="form" className="w-4 h-4 text-accent" />
                  <span>Make Fillable (Form Builder)...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-bates'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="bates" className="w-4 h-4 text-accent" />
                  <span>Bates Numbering...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-protect'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="lock" className="w-4 h-4 text-accent" />
                  <span>Password Protect...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-ocr'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="ocr" className="w-4 h-4 text-accent" />
                  <span>OCR (Searchable PDF)</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-document-scanner'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="scan" className="w-4 h-4 text-accent" />
                  <span>Scan with Camera...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-recent'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium text-xs"
                >
                  <AppIcon name="history" className="w-4 h-4 text-accent" />
                  <span>Recent Files &amp; Storage...</span>
                </button>
                <button
                  onClick={() => {
                    setMoreToolsOpen(false);
                    window.dispatchEvent(new CustomEvent('open-all-tools'));
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-bold text-xs"
                >
                  <AppIcon name="organize" className="w-4 h-4 text-accent" />
                  <span>All Tools...</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('open-all-tools'))}
          className="hidden xl:flex items-center gap-1 px-2 py-1 rounded text-xs font-bold text-accent bg-accent/10 hover:bg-accent/20 transition-colors focus-visible:ring-2 focus-visible:ring-accent whitespace-nowrap"
          title="Browse all 26 PDF studio tools"
          aria-label="Open all tools directory"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>All Tools</span>
        </button>
      </nav>

      {/* ─── RIGHT: History, Page Nav, Zoom, Help, Export ─── */}
      {/* ─── RIGHT: History, Page Nav, Zoom, Help, Changes, Export (P2.1 Priority Collapse) ─── */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Undo / Redo (collapsed if <950px) */}
        {showHistory && (
          <div className="hidden sm:flex items-center gap-0.5 border-r border-paper-300 dark:border-paper-700 pr-1.5">
            <button
              onClick={undo}
              disabled={historyPast.length === 0}
              data-clip-target="undo-btn"
              data-clip-explain="Undo the last document modification (Ctrl+Z)"
              className="p-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-30 text-paper-700 dark:text-paper-300 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <AppIcon name="undo" className="w-4 h-4" />
            </button>
            <button
              onClick={redo}
              disabled={historyFuture.length === 0}
              data-clip-target="redo-btn"
              data-clip-explain="Redo the last undone modification (Ctrl+Y)"
              className="p-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-30 text-paper-700 dark:text-paper-300 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <AppIcon name="redo" className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Page Nav & Inline Jump (Ctrl+G) (collapsed if <1050px) */}
        {showPageNav && (
          <div className="flex items-center gap-0.5 border-r border-paper-300 dark:border-paper-700 pr-1.5 text-xs font-sans">
            <button
              onClick={() => setCurrentPageIndex(currentPageIndex - 1)}
              disabled={currentPageIndex <= 0}
              className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {isJumpingPage ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCommitPageJump();
                }}
                className="flex items-center gap-0.5"
              >
                <input
                  ref={pageJumpInputRef}
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpPageVal}
                  onChange={(e) => setJumpPageVal(e.target.value)}
                  onBlur={handleCommitPageJump}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setIsJumpingPage(false);
                    }
                  }}
                  className="w-9 px-1 py-0.5 text-[11px] font-bold font-sans text-center bg-white dark:bg-paper-950 text-accent border border-accent rounded outline-none"
                  autoFocus
                />
                <span className="text-[11px] text-paper-400">/{totalPages}</span>
              </form>
            ) : (
              <button
                onClick={() => {
                  setJumpPageVal(String(currentPageIndex + 1));
                  setIsJumpingPage(true);
                }}
                className="px-1 py-0.5 rounded text-[11px] font-bold text-paper-800 dark:text-paper-200 hover:text-accent hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors cursor-pointer"
                title="Click to jump to page (Ctrl+G)"
                aria-label={`Current page ${currentPageIndex + 1} of ${totalPages}. Click to jump to page`}
              >
                {totalPages > 0 ? `${currentPageIndex + 1}/${totalPages}` : '0/0'}
              </button>
            )}

            <button
              onClick={() => setCurrentPageIndex(currentPageIndex + 1)}
              disabled={currentPageIndex >= totalPages - 1}
              className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* In-Document Search Toggle (Ctrl+F) (collapsed if <1360px) */}
        {showSearchButton && (
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className={`hidden lg:flex p-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              isSearchOpen
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold'
                : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
            }`}
            title="Find in document (Ctrl+F)"
            aria-label="Find in document"
            aria-pressed={isSearchOpen}
          >
            <AppIcon name="search" className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Visual Grid Organizer Toggle (collapsed if <1440px) */}
        {showViewToggles && (
          <button
            onClick={() => setIsGridOrganizerOpen(!isGridOrganizerOpen)}
            className={`hidden lg:flex p-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              isGridOrganizerOpen
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold'
                : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
            }`}
            title="Visual Grid Organizer (Lightroom for Pages)"
            aria-label="Toggle visual grid organizer"
            aria-pressed={isGridOrganizerOpen}
          >
            <AppIcon name="organize" className="w-3.5 h-3.5" />
          </button>
        )}

        {/* View Mode Toggle (Single vs Continuous Scroll) */}
        <button
          onClick={() => setViewMode(viewMode === 'single' ? 'continuous' : 'single')}
          className={`hidden md:flex p-1.5 rounded border border-paper-300 dark:border-paper-700 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
            viewMode === 'continuous'
              ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold'
              : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
          }`}
          title={viewMode === 'single' ? 'Switch to Continuous Scroll View' : 'Switch to Single Page View'}
          aria-label="Toggle view mode"
        >
          {viewMode === 'continuous' ? <ScrollText className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
        </button>

        {/* Zoom Popover with Fit to Width / Fit to Page & Presets (collapsed if <1200px) */}
        {showZoomControls && (
          <div
            data-clip-target="zoom-controls"
            data-clip-explain="Adjust zoom percentage, fit to page width, or fit full page."
            className="hidden sm:flex relative items-center border-r border-paper-300 dark:border-paper-700 pr-1 sm:pr-1.5"
            ref={zoomMenuRef}
          >
            <button
              onClick={() => setZoom(Math.max(0.4, parseFloat((zoom - 0.15).toFixed(2))))}
              className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 focus-visible:ring-2 focus-visible:ring-accent"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                setZoomMenuOpen((prev) => !prev);
                setExitMenuOpen(false);
                setMoreToolsOpen(false);
              }}
              className="flex items-center gap-0.5 sm:gap-1 px-1.5 py-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-[11px] font-sans font-bold text-paper-800 dark:text-paper-200 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              title="Zoom options"
              aria-label="Zoom options menu"
              aria-expanded={zoomMenuOpen}
            >
              <span>{Math.round(zoom * 100)}%</span>
              <ChevronDown className={`w-3 h-3 text-paper-500 transition-transform ${zoomMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            <button
              onClick={() => setZoom(Math.min(3.0, parseFloat((zoom + 0.15).toFixed(2))))}
              className="p-1 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 focus-visible:ring-2 focus-visible:ring-accent"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            {/* Zoom Popover Dropdown */}
            {zoomMenuOpen && (
              <div
                role="menu"
                className="absolute top-full right-0 mt-1.5 w-44 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-lg shadow-2xl p-1.5 z-50 space-y-1 animate-float-up text-xs font-sans"
              >
                <div className="px-2 py-1 text-[10px] uppercase font-bold text-paper-400 border-b border-paper-200 dark:border-paper-800">
                  View &amp; Zoom
                </div>
                <button
                  onClick={handleFitToWidth}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
                >
                  <span>Fit to Width</span>
                  <span className="text-[10px] text-accent font-bold">Auto</span>
                </button>
                <button
                  onClick={handleFitToPage}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
                >
                  <span>Fit to Page</span>
                  <span className="text-[10px] text-accent font-bold">100%</span>
                </button>
                <div className="border-t border-paper-200 dark:border-paper-800 my-1" />
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => {
                      setZoom(preset);
                      setZoomMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded transition-colors ${
                      Math.abs(zoom - preset) < 0.05
                        ? 'bg-accent text-white font-bold'
                        : 'hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    <span>{Math.round(preset * 100)}%</span>
                    {Math.abs(zoom - preset) < 0.05 && <Check className="w-3 h-3" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Help / Shortcuts Button (collapsed if <1320px) */}
        {showHelpButton && (
          <button
            id="btn-shortcuts-dialog"
            onClick={onOpenHelp || onStartTour}
            data-clip-explain="Open full keyboard shortcuts sheet (?)"
            className="hidden md:flex p-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            title="Help & Shortcuts (?)"
            aria-label="Help and Shortcuts"
          >
            <AppIcon name="help" className="w-4 h-4 text-paper-700 dark:text-paper-300" />
          </button>
        )}

        {/* Local Document Finder Button */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('open-ask-clip'))}
          className="flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 rounded border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800 text-xs font-sans font-bold text-paper-800 dark:text-paper-200 transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-accent"
          title="Find in Document (100% On-Device Search)"
          aria-label="Find in Document"
        >
          <AppIcon name="search" className="w-3.5 h-3.5 text-paper-700 dark:text-paper-300" />
          <span className={showRightActionLabels ? 'inline' : 'hidden'}>{t('editor.findInDoc')}</span>
        </button>

        {/* Changes Badge Button (P2.7) */}
        <button
          onClick={() => setChangesModalOpen(true)}
          className="flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 rounded border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800 text-xs font-sans font-bold text-paper-800 dark:text-paper-200 transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-accent"
          title="View all session changes"
          aria-label={`View session changes (${sessionChanges.length})`}
        >
          <AppIcon name="changes" className="w-3.5 h-3.5 text-accent" />
          <span className={showRightActionLabels ? 'inline' : 'hidden'}>{t('editor.changes')}</span>
          {sessionChanges.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-accent text-white text-[10px] font-bold">
              {sessionChanges.length}
            </span>
          )}
        </button>

        {/* Primary Export Button - Fixed Minimum Width Guaranteed (P2.1) */}
        <button
          id="btn-export-pdf"
          data-clip-target="export-btn"
          data-clip-explain="Compile and download your final PDF. Processed 100% locally."
          onClick={onExport}
          disabled={isExporting || totalPages === 0}
          className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded bg-accent hover:bg-accent-hover text-white font-bold text-xs shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-50 transition-all shrink-0 min-w-[96px] sm:min-w-[110px] justify-center focus-visible:ring-2 focus-visible:ring-white z-10"
          title="Export finalized PDF"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t('editor.exporting')}</span>
            </>
          ) : (
            <>
              <AppIcon name="export" className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('btn.export')}</span>
              <span className="sm:hidden">{t('btn.export')}</span>
            </>
          )}
        </button>

        {/* Mobile Overflow Menu Button (Item 24) */}
        <div className="relative md:hidden shrink-0" ref={mobileOverflowRef}>
          <button
            onClick={() => setMobileOverflowOpen(!mobileOverflowOpen)}
            className="p-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-paper-700 dark:text-paper-300 focus-visible:ring-2 focus-visible:ring-accent"
            title="More options"
            aria-label="More options"
            aria-expanded={mobileOverflowOpen}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {mobileOverflowOpen && (
            <div
              role="menu"
              className="absolute top-full right-0 mt-1.5 w-52 bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl shadow-2xl p-1.5 z-50 text-xs font-sans space-y-1 animate-float-up"
            >
              {/* Clip menu Trigger */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  openClipMenu();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-paper-200/60 dark:bg-paper-800/60 hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-900 dark:text-paper-100 font-bold"
              >
                <Mascot size={24} showSpeech={false} />
                <span>Clip menu</span>
              </button>

              {/* All Tools Launcher */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  window.dispatchEvent(new CustomEvent('open-all-tools'));
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-accent/10 hover:bg-accent/20 text-left text-accent font-bold"
              >
                <AppIcon name="organize" className="w-4 h-4 text-accent" />
                <span>All Studio Tools...</span>
              </button>

              <div className="border-t border-paper-200 dark:border-paper-800 my-1" />

              {/* View Changes */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setChangesModalOpen(true);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200 font-bold"
              >
                <span className="flex items-center gap-2">
                  <AppIcon name="changes" className="w-3.5 h-3.5 text-accent" />
                  <span>Document Changes</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-accent text-white">
                  {sessionChanges.length}
                </span>
              </button>

              {/* View Mode Toggle */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setViewMode(viewMode === 'single' ? 'continuous' : 'single');
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <span>View mode</span>
                <span className="font-bold text-accent">{viewMode === 'single' ? 'Single' : 'Continuous'}</span>
              </button>

              {/* Find in PDF */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setIsSearchOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <Search className="w-3.5 h-3.5 text-paper-500" />
                <span>Find in PDF</span>
              </button>

              {/* Grid Organizer */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setIsGridOrganizerOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-paper-500" />
                <span>Grid organizer</span>
              </button>

              {/* Document properties */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setPropertiesModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <Info className="w-3.5 h-3.5 text-paper-500" />
                <span>Document properties</span>
              </button>

              {/* Settings */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  setSettingsModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <Settings className="w-3.5 h-3.5 text-paper-500" />
                <span>Settings</span>
              </button>

              {/* Help & Shortcuts */}
              <button
                onClick={() => {
                  setMobileOverflowOpen(false);
                  if (onOpenHelp) onOpenHelp();
                  else if (onStartTour) onStartTour();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-paper-200 dark:hover:bg-paper-800 text-left text-paper-800 dark:text-paper-200"
              >
                <HelpCircle className="w-3.5 h-3.5 text-paper-500" />
                <span>Help &amp; shortcuts</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Document Properties & Metadata Modal */}
      <DocumentPropertiesModal
        isOpen={propertiesModalOpen}
        onClose={() => setPropertiesModalOpen(false)}
      />

      {/* Document Changes Panel (P2.7) */}
      <ChangesPanel
        isOpen={changesModalOpen}
        onClose={() => setChangesModalOpen(false)}
      />

      {/* Application Settings Modal (P2.8) */}
      <React.Suspense fallback={null}>
        <SettingsModal
          isOpen={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          defaultTab={settingsDefaultTab}
        />
      </React.Suspense>

      {/* Unsaved Edits Close Confirmation Modal (Requirement B.14) */}
      {showCloseConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl p-5 max-w-sm w-full shadow-2xl space-y-4 font-sans animate-float-up">
            <div className="flex items-center gap-2 font-bold text-sm text-paper-900 dark:text-paper-100">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span>Unsaved Edits</span>
            </div>
            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed">
              You have unsaved edits in this document. Closing will discard them.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
              <button
                onClick={() => setShowCloseConfirmModal(false)}
                className="px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-semibold text-paper-700 dark:text-paper-300 hover:bg-paper-200"
              >
                Keep editing
              </button>
              <button
                onClick={() => {
                  setShowCloseConfirmModal(false);
                  if (onCloseDocument) onCloseDocument();
                  else resetEditor();
                }}
                className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-sm"
              >
                Close without saving
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
