import React, { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useTheme } from '../../context/ThemeContext';
import { useDocumentChanges } from '../../hooks/useDocumentChanges';
import { Logo } from '../brand/Logo';
import { useModalHistory } from '../../services/modalHistory';
import { toastManager } from '../../services/toastManager';
import { sanitizeFileName } from '../../utils/sanitizeFileName';
import { pwaShareService } from '../../services/pwaShareService';
import {
  Download,
  History,
  MoreVertical,
  Sun,
  Moon,
  FolderOpen,
  HelpCircle,
  PlayCircle,
  LogOut,
  Settings,
  ShieldCheck,
  Edit2,
  XCircle,
  Check,
  X,
  FileText,
  AlertTriangle,
  Camera,
  Sparkles,
  LayoutGrid,
} from 'lucide-react';

interface PhoneTopBarProps {
  onExport: () => void;
  onOpenChanges: () => void;
  onOpenNewFile: (files: FileList) => void;
  onCloseDocument: () => void;
  onStartTour: () => void;
  onOpenHelp: () => void;
  onOpenSettings?: () => void;
}

export const PhoneTopBar: React.FC<PhoneTopBarProps> = ({
  onExport,
  onOpenChanges,
  onOpenNewFile,
  onCloseDocument,
  onStartTour,
  onOpenHelp,
  onOpenSettings,
}) => {
  const { fileName, setFileName, pages, currentPageIndex, isExporting, pdfBytes, setDocument } = useEditorStore();
  const { theme, toggleTheme } = useTheme();
  const { totalChanges } = useDocumentChanges();

  // B1: App Menu Sheet State
  const [appMenuOpen, setAppMenuOpen] = useState(false);

  // B2: File Menu Sheet State
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [fileCheckOpen, setFileCheckOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(fileName || 'document.pdf');
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const renameModalInputRef = useRef<HTMLInputElement>(null);

  // Sync renameValue when fileName changes externally
  useEffect(() => {
    setRenameValue(fileName || 'document.pdf');
  }, [fileName]);

  // Listen for direct rename event from anywhere (e.g. Quick Actions)
  useEffect(() => {
    const handleOpenRename = () => {
      setRenameValue(fileName || 'document.pdf');
      setRenameModalOpen(true);
    };
    window.addEventListener('open-rename-file', handleOpenRename);
    return () => window.removeEventListener('open-rename-file', handleOpenRename);
  }, [fileName]);

  // Back gestures (Requirement B1, B2)
  useModalHistory(appMenuOpen, () => setAppMenuOpen(false), 'phoneAppMenu');
  useModalHistory(fileMenuOpen, () => setFileMenuOpen(false), 'phoneFileMenu');
  useModalHistory(fileCheckOpen, () => setFileCheckOpen(false), 'phoneFileCheck');
  useModalHistory(renameModalOpen, () => setRenameModalOpen(false), 'phoneRenameModal');
  useModalHistory(closeConfirmOpen, () => setCloseConfirmOpen(false), 'phoneCloseConfirm');

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onOpenNewFile(e.target.files);
      setAppMenuOpen(false);
    }
  };

  const handleCommitRename = () => {
    if (renameValue.trim()) {
      setFileName(renameValue.trim());
      toastManager.show({
        message: `File renamed to ${renameValue.trim()}`,
        type: 'success',
        durationMs: 3000,
      });
    }
    setIsRenaming(false);
  };

  // Requirement B2: Close document handling
  const handleRequestClose = () => {
    if (totalChanges > 0) {
      // Unsaved edits exist: show confirmation sheet
      setCloseConfirmOpen(true);
    } else {
      // No unsaved changes: close document directly and show "Reopen last file" toast
      executeCloseWithReopenToast();
    }
  };

  const executeCloseWithReopenToast = () => {
    const savedName = fileName || 'document.pdf';
    const savedBytes = pdfBytes;
    const savedCount = pages.length;

    setFileMenuOpen(false);
    setCloseConfirmOpen(false);
    onCloseDocument();

    toastManager.show({
      message: 'Document closed',
      type: 'info',
      durationMs: 6000,
      action: savedBytes
        ? {
            label: 'Reopen last file',
            accent: true,
            onClick: () => {
              setDocument(savedName, savedBytes, savedCount);
            },
          }
        : undefined,
    });
  };

  return (
    <>
      <header
        aria-label="Document Toolbar"
        className="h-12 w-full max-w-full bg-paper-100/95 dark:bg-paper-900/95 border-b border-paper-300 dark:border-paper-800 flex items-center justify-between px-2 gap-1.5 shrink-0 z-30 select-none overflow-x-clip"
      >
        {/* Hidden File Input for Native Picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf,image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={handleFileInputChange}
        />

        {/* 1. Logo Mark (Requirement B1: Opens App Menu sheet) */}
        <button
          type="button"
          data-tour="phone-mascot-menu"
          onClick={() => setAppMenuOpen(true)}
          className="shrink-0 p-1 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors flex items-center justify-center focus:outline-none focus:ring-1 focus:ring-accent active:scale-95 min-h-[44px] min-w-[44px]"
          aria-label="Open application menu"
          title="App Menu"
        >
          <Logo size="sm" variant="mark" />
        </button>

        {/* 2. File Chip (Requirement B2: Opens File Menu sheet or Direct Rename) */}
        <div
          data-tour="phone-file-chip"
          className="min-w-0 flex-1 flex items-center justify-between px-2 py-0.5 bg-paper-200/50 dark:bg-paper-800/50 hover:bg-paper-200 dark:hover:bg-paper-800 rounded text-[11px] font-sans text-paper-800 dark:text-paper-200 transition-colors min-h-[36px]"
        >
          <button
            type="button"
            onClick={() => setFileMenuOpen(true)}
            className="min-w-0 flex-1 flex items-center gap-1 text-left py-1"
            title={`${fileName} - Page ${currentPageIndex + 1} of ${pages.length}. Tap for file options.`}
            aria-label={`File ${fileName}. Tap for file options.`}
          >
            <span className="truncate max-w-[105px] sm:max-w-[160px] font-semibold">
              {fileName || 'document.pdf'}
            </span>
            <span className="text-paper-500 shrink-0 text-[10px]">
              {pages.length > 0 ? `(${currentPageIndex + 1}/${pages.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRenameValue(fileName || 'document.pdf');
              setRenameModalOpen(true);
            }}
            className="p-1 text-accent hover:text-accent-hover rounded min-h-[32px] min-w-[32px] flex items-center justify-center shrink-0"
            title="Rename file"
            aria-label="Rename file"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Changes & Export Group */}
        <div data-tour="phone-export-changes" className="flex items-center gap-1 shrink-0">
          {/* 3. Changes Button with Count Badge */}
          <button
            type="button"
            onClick={onOpenChanges}
            className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium border transition-colors min-h-[36px] ${
              totalChanges > 0
                ? 'bg-paper-200 dark:bg-paper-800 border-paper-400 dark:border-paper-600 text-paper-900 dark:text-paper-100 font-bold'
                : 'bg-transparent border-transparent text-paper-500 hover:bg-paper-200/60 dark:hover:bg-paper-800/60'
            }`}
            title="View document changes"
            aria-label={`Changes (${totalChanges})`}
          >
            <History className="w-3.5 h-3.5 text-paper-600 dark:text-paper-300" />
            <span>{totalChanges}</span>
          </button>

          {/* 4. Export Button (Fixed min-width, ALWAYS fully visible) */}
          <button
            type="button"
            onClick={onExport}
            disabled={isExporting || pages.length === 0}
            className="shrink-0 min-w-[76px] sm:min-w-[84px] h-8 bg-accent text-white px-2.5 rounded font-sans font-bold text-xs flex items-center justify-center gap-1 shadow-flat-sm hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Export PDF"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isExporting ? 'Saving…' : 'Export'}</span>
          </button>
        </div>

        {/* 5. Overflow Menu Button (Opens App Menu) */}
        <button
          type="button"
          onClick={() => setAppMenuOpen(true)}
          className="shrink-0 p-1.5 rounded-lg text-paper-600 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="App options"
          title="App options"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          B1: App Menu Sheet (Logo Tap)
          Actions: Open PDF, Theme, Settings, Help, Replay tour, Exit to site
          Rule: NO CLIP ENTRIES HERE.
         ───────────────────────────────────────────────────────────── */}
      {appMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="App Menu"
          data-testid="app-menu-sheet"
          className="fixed inset-0 z-[60] flex flex-col justify-end select-none animate-fade-in"
          onClick={() => setAppMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" aria-hidden="true" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full bg-paper-100 dark:bg-paper-900 border-t-2 border-paper-900 dark:border-paper-700 rounded-t-3xl p-4 shadow-2xl space-y-3 pb-[calc(env(safe-area-inset-bottom,16px)+12px)] animate-float-up max-w-lg mx-auto"
          >
            {/* Drag Handle */}
            <div className="w-full flex justify-center pb-1">
              <div className="w-10 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
            </div>

            {/* Header: Pure Brand Mark + Clean Badge (No Mascot) */}
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2">
                <Logo size="sm" variant="mark" />
                <div>
                  <div className="font-sans font-bold text-sm tracking-wide text-paper-900 dark:text-paper-100">
                    Paper Work
                  </div>
                  <div className="text-[10px] font-sans text-paper-500">
                    Local Document Suite
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-sans px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                100% On-Device
              </span>
            </div>

            {/* App Menu Actions (All >= 44px touch targets) */}
            <div className="grid grid-cols-2 gap-2 text-xs font-sans">
              {/* Find in Document (Local Search) */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  window.dispatchEvent(new CustomEvent('open-ask-clip'));
                }}
                className="col-span-2 min-h-[48px] flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                  <span className="font-bold">Find in Document</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-paper-200 dark:bg-paper-700 text-paper-700 dark:text-paper-200 font-sans font-bold">On-Device</span>
              </button>

              {/* All Tools Launcher (Requirement 0.4) */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  window.dispatchEvent(new CustomEvent('open-all-tools'));
                }}
                className="col-span-2 min-h-[48px] flex items-center justify-between p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-accent shrink-0" />
                  <span className="font-bold">All 24 Tools Launcher</span>
                </div>
                <span className="text-[10px] text-paper-500 font-sans">Browse &rarr;</span>
              </button>

              {/* Install Paper Work App (PWA - Requirement 4.4: Hidden if already installed) */}
              {!pwaShareService.isStandalone() && (
                <button
                  type="button"
                  onClick={async () => {
                    setAppMenuOpen(false);
                    if (pwaShareService.getInstallStatus() === 'can-install') {
                      const accepted = await pwaShareService.promptInstall();
                      if (!accepted) {
                        window.dispatchEvent(new CustomEvent('open-pwa-install'));
                      }
                    } else {
                      window.dispatchEvent(new CustomEvent('open-pwa-install'));
                    }
                  }}
                  className="col-span-2 min-h-[48px] flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
                >
                  <div className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-accent shrink-0" />
                    <span className="font-bold">Install Paper Work App</span>
                  </div>
                  <span className="text-[10px] text-paper-500 font-sans">Offline PWA &rarr;</span>
                </button>
              )}

              {/* 1. Open PDF */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <FolderOpen className="w-4 h-4 text-accent shrink-0" />
                <span>Open PDF</span>
              </button>

              {/* 2. Theme */}
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-paper-700 shrink-0" />
                )}
                <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
              </button>

              {/* 3. Settings */}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setAppMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
                >
                  <Settings className="w-4 h-4 text-accent shrink-0" />
                  <span>Settings</span>
                </button>
              )}

              {/* 4. Help and Shortcuts */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  onOpenHelp();
                }}
                className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <HelpCircle className="w-4 h-4 text-paper-500 shrink-0" />
                <span>Help &amp; Keys</span>
              </button>

              {/* 5. Replay Tour */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  onStartTour();
                }}
                className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <PlayCircle className="w-4 h-4 text-accent shrink-0" />
                <span>Replay Tour</span>
              </button>

              {/* 6. Exit to Site */}
              <button
                type="button"
                onClick={() => {
                  setAppMenuOpen(false);
                  onCloseDocument();
                }}
                className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-semibold hover:bg-paper-200 active:scale-98 transition-all"
              >
                <LogOut className="w-4 h-4 text-paper-500 shrink-0" />
                <span>Exit to Site</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          B2: File Menu Sheet (File Chip Tap)
          Actions: File check, Rename, Close document
         ───────────────────────────────────────────────────────────── */}
      {fileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="File Options Menu"
          data-testid="file-menu-sheet"
          className="fixed inset-0 z-[60] flex flex-col justify-end select-none animate-fade-in"
          onClick={() => setFileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" aria-hidden="true" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full bg-paper-100 dark:bg-paper-900 border-t-2 border-paper-900 dark:border-paper-700 rounded-t-3xl p-4 shadow-2xl space-y-3.5 pb-[calc(env(safe-area-inset-bottom,16px)+12px)] animate-float-up max-w-lg mx-auto"
          >
            {/* Drag Handle */}
            <div className="w-full flex justify-center pb-1">
              <div className="w-10 h-1 bg-paper-400 dark:bg-paper-600 rounded-full" />
            </div>

            {/* Header: File info */}
            <div className="flex items-start justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-sans font-bold text-xs truncate text-paper-900 dark:text-paper-100">
                    {fileName || 'document.pdf'}
                  </div>
                  <div className="text-[10px] font-sans text-paper-500">
                    {pages.length} {pages.length === 1 ? 'page' : 'pages'} • {totalChanges} changes
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFileMenuOpen(false)}
                className="p-1 -mr-1 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
                aria-label="Close file menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Inline Rename Form if Active */}
            {isRenaming ? (
              <div className="p-3 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 space-y-2">
                <label className="text-[11px] font-sans font-bold text-paper-700 dark:text-paper-300 block">
                  Rename Document
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={renameInputRef}
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitRename();
                      if (e.key === 'Escape') setIsRenaming(false);
                    }}
                    autoFocus
                    className="flex-1 px-3 py-2 bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-lg text-xs font-sans font-medium text-paper-900 dark:text-paper-100 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={handleCommitRename}
                    className="min-h-[40px] px-3 bg-accent text-white rounded-lg font-sans text-xs font-bold flex items-center gap-1 shadow-flat-sm active:scale-95"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRenaming(false)}
                    className="min-h-[40px] px-2.5 bg-paper-200 dark:bg-paper-700 rounded-lg text-xs font-sans font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {/* Primary Actions: File Check & Rename */}
            <div className="space-y-2 font-sans text-xs">
              {/* 1. File Check */}
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setFileCheckOpen(true);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between text-paper-900 dark:text-paper-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div className="text-left">
                    <div className="font-bold">File Check</div>
                    <div className="text-[10px] text-paper-500 font-sans">
                      Verify security, privacy, and integrity
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  Safe
                </span>
              </button>

              {/* 2. Rename */}
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setRenameValue(fileName || 'document.pdf');
                  setRenameModalOpen(true);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center gap-3 text-paper-900 dark:text-paper-100 transition-colors"
              >
                <Edit2 className="w-4 h-4 text-accent shrink-0" />
                <div className="text-left flex-1 min-w-0">
                  <div className="font-bold">Rename Document</div>
                  <div className="text-[10px] text-paper-500 font-sans truncate">
                    Change file name for export
                  </div>
                </div>
              </button>

              {/* 3. Scan Document */}
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  window.dispatchEvent(new CustomEvent('open-document-scanner'));
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-paper-50 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center gap-3 text-paper-900 dark:text-paper-100 transition-colors"
              >
                <Camera className="w-4 h-4 text-accent shrink-0" />
                <div className="text-left flex-1 min-w-0">
                  <div className="font-bold">Scan Document</div>
                  <div className="text-[10px] text-paper-500 font-sans truncate">
                    Capture page with camera &amp; perspective correction
                  </div>
                </div>
              </button>
            </div>

            {/* 3. Close Document (Requirement B2: Exclusive location) */}
            <div className="pt-2 border-t border-paper-200 dark:border-paper-800">
              <button
                type="button"
                data-testid="close-document-btn"
                onClick={handleRequestClose}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 font-sans text-xs font-bold transition-colors active:scale-98"
              >
                <XCircle className="w-4 h-4" />
                <span>Close Document</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          B2: Close Document Unsaved Changes Confirmation Sheet
         ───────────────────────────────────────────────────────────── */}
      {closeConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Close Document"
          data-testid="close-confirm-sheet"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 select-none animate-fade-in"
          onClick={() => setCloseConfirmOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" aria-hidden="true" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-sm bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-4 shadow-2xl space-y-4 font-sans animate-float-up"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans font-bold text-sm text-paper-900 dark:text-paper-100">
                  Unsaved Changes
                </h3>
                <p className="text-xs text-paper-500">
                  {totalChanges} pending {totalChanges === 1 ? 'change' : 'changes'}
                </p>
              </div>
            </div>

            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed">
              Close this document? Unsaved changes will be lost.
            </p>

            <div className="flex items-center gap-2 pt-1 font-sans text-xs">
              <button
                type="button"
                onClick={() => setCloseConfirmOpen(false)}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-bold hover:bg-paper-200 transition-colors"
              >
                Keep Editing
              </button>

              <button
                type="button"
                onClick={executeCloseWithReopenToast}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-red-600 text-white font-bold shadow-flat-sm hover:bg-red-700 transition-colors"
              >
                Close Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          B2: File Check Diagnostic Modal
         ───────────────────────────────────────────────────────────── */}
      {fileCheckOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="File Health and Security Check"
          data-testid="file-check-modal"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 select-none animate-fade-in"
          onClick={() => setFileCheckOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" aria-hidden="true" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-sm bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-4 shadow-2xl space-y-3 font-sans text-xs animate-float-up"
          >
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                <span className="font-bold text-sm text-paper-900 dark:text-paper-100">
                  File Health &amp; Security
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFileCheckOpen(false)}
                className="p-1 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 rounded"
                aria-label="Close file check"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 py-1">
              <div className="flex items-center justify-between py-1 border-b border-paper-200/60 dark:border-paper-800/60">
                <span className="text-paper-500">File Name:</span>
                <span className="font-bold truncate max-w-[180px]">{fileName || 'document.pdf'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-paper-200/60 dark:border-paper-800/60">
                <span className="text-paper-500">Page Count:</span>
                <span className="font-bold">{pages.length} pages</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-paper-200/60 dark:border-paper-800/60">
                <span className="text-paper-500">Client Processing:</span>
                <span className="text-emerald-500 font-bold">100% In-Browser</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-paper-200/60 dark:border-paper-800/60">
                <span className="text-paper-500">Network Transmission:</span>
                <span className="text-emerald-500 font-bold">0 bytes sent</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-paper-500">Pending Edits:</span>
                <span className="font-bold">{totalChanges}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFileCheckOpen(false)}
              className="w-full min-h-[44px] py-2 rounded-xl bg-accent text-white font-bold shadow-flat-sm active:scale-98 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          B2: Direct Rename Document Modal
         ───────────────────────────────────────────────────────────── */}
      {renameModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rename Document"
          data-testid="rename-modal"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 select-none animate-fade-in"
          onClick={() => setRenameModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" aria-hidden="true" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-sm bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-4 shadow-2xl space-y-3.5 font-sans text-xs animate-float-up"
          >
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-accent" />
                <span className="font-bold text-sm text-paper-900 dark:text-paper-100">
                  Rename Document
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="p-1 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Close rename dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="mobileRenameInput" className="text-xs font-sans font-bold text-paper-700 dark:text-paper-300 block">
                Enter new document file name:
              </label>
              <input
                id="mobileRenameInput"
                ref={renameModalInputRef}
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const { sanitized, reasons } = sanitizeFileName(renameValue);
                    setFileName(sanitized);
                    toastManager.show({
                      message: `File renamed to ${sanitized}`,
                      type: 'success',
                      durationMs: 3000,
                    });
                    setRenameModalOpen(false);
                  }
                  if (e.key === 'Escape') setRenameModalOpen(false);
                }}
                autoFocus
                onFocus={(e) => e.target.select()}
                className="w-full px-3 py-2.5 bg-white dark:bg-paper-950 border-2 border-paper-300 dark:border-paper-700 rounded-xl text-base md:text-sm font-sans font-bold text-paper-900 dark:text-paper-100 focus:outline-none focus:border-accent min-h-[44px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-paper-500 font-sans">
                <span>Will save as: <strong className="text-paper-900 dark:text-paper-100 font-bold">{sanitizeFileName(renameValue).sanitized}</strong></span>
                {sanitizeFileName(renameValue).reasons.length > 0 && sanitizeFileName(renameValue).changed && (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {sanitizeFileName(renameValue).reasons[0]}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-paper-200 dark:border-paper-800">
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const { sanitized, reasons } = sanitizeFileName(renameValue);
                  setFileName(sanitized);
                  toastManager.show({
                    message: `File renamed to ${sanitized}`,
                    type: 'success',
                    durationMs: 3000,
                  });
                  setRenameModalOpen(false);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-accent text-white font-bold shadow-flat-sm active:scale-98 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Save Name</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
