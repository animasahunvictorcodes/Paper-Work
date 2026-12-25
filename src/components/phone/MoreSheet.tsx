import React, { useState } from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useTheme } from '../../context/ThemeContext';
import { useMascot } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { clearIndexedDBSession, clearAllLocalData } from '../../services/autosave';
import { toastManager } from '../../services/toastManager';
import { PhoneBottomSheet } from './PhoneBottomSheet';
import {
  Minimize2,
  Repeat2,
  Crop,
  Droplet,
  Hash,
  LockOpen,
  Search,
  Settings,
  CircleHelp,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  LogOut,
  AlertTriangle,
  Download,
} from 'lucide-react';

interface MoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (tool: EditorTool) => void;
  onOpenFind: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenUnlock: () => void;
  onExitToSite: () => void;
  onStartTour?: () => void;
}

export const MoreSheet: React.FC<MoreSheetProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onOpenFind,
  onOpenSettings,
  onOpenHelp,
  onOpenUnlock,
  onExitToSite,
  onStartTour,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { activeTool, resetEditor } = useEditorStore();
  const { openClipMenu } = useMascot();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleClearData = async () => {
    try {
      await clearIndexedDBSession();
      await clearAllLocalData();
      localStorage.clear();
      resetEditor();
      toastManager.show({ message: 'All local edits and saved sessions cleared.', type: 'info' });
      setConfirmClearOpen(false);
      onClose();
    } catch {
      toastManager.show({ message: 'Failed to clear local data.', type: 'error' });
    }
  };

  return (
    <>
      <PhoneBottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title="More Tools & Settings"
        isModal={true}
        initialSnap="full"
      >
        <div className="space-y-4 pb-4 font-sans">
          {/* Section: Secondary Tools (M2.4) */}
          <div className="space-y-2">
            <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
              Document Tools
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {/* 1. Compress */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('compress');
                  onClose();
                }}
                className={`min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left ${
                  activeTool === 'compress'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100'
                }`}
              >
                <Minimize2 className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Compress PDF</span>
              </button>

              {/* 2. Convert */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('convert');
                  onClose();
                }}
                className={`min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left ${
                  activeTool === 'convert'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100'
                }`}
              >
                <Repeat2 className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Convert Format</span>
              </button>

              {/* 3. Watermark */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('watermark');
                  onClose();
                }}
                className={`min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left ${
                  activeTool === 'watermark'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100'
                }`}
              >
                <Droplet className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Watermark</span>
              </button>

              {/* 4. Page numbers */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('page-numbers');
                  onClose();
                }}
                className={`min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left ${
                  activeTool === 'page-numbers'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100'
                }`}
              >
                <Hash className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Page Numbers</span>
              </button>

              {/* 5. Crop */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('crop');
                  onClose();
                }}
                className={`min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left ${
                  activeTool === 'crop'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100'
                }`}
              >
                <Crop className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Crop Pages</span>
              </button>

              {/* 6. Unlock */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUnlock();
                }}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
              >
                <LockOpen className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Unlock / Password</span>
              </button>
            </div>
          </div>

          {/* Section: Utilities & App Actions */}
          <div className="space-y-2 pt-2 border-t border-paper-200 dark:border-paper-800">
            <span className="text-[12px] font-sans font-bold text-paper-700 dark:text-paper-300 uppercase tracking-wider px-1">
              Actions & Preferences
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {/* 7. Find */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFind();
                }}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
              >
                <Search className="w-5 h-5 text-paper-700 dark:text-paper-300 shrink-0" />
                <span className="truncate">Find in Document</span>
              </button>

              {/* 8. Settings */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
              >
                <Settings className="w-5 h-5 text-paper-700 dark:text-paper-300 shrink-0" />
                <span className="truncate">Settings</span>
              </button>

              {/* 9. Help and Clip menu */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setTimeout(() => openClipMenu(), 40);
                }}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-accent/10 border-accent/30 text-accent hover:bg-accent/20"
              >
                <Mascot size={22} state="happy" interactive={false} showSpeech={false} />
                <span className="truncate">Help & Clip Menu</span>
              </button>

              {/* Replay Studio Tour */}
              {onStartTour && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartTour();
                  }}
                  className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
                >
                  <Sparkles className="w-5 h-5 text-accent shrink-0" />
                  <span className="truncate">Replay Tour</span>
                </button>
              )}

              {/* 10. Theme */}
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
              >
                {theme === 'dark' ? (
                  <Sun className="w-5 h-5 text-amber-500 shrink-0" />
                ) : (
                  <Moon className="w-5 h-5 text-indigo-500 shrink-0" />
                )}
                <span className="truncate">{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
              </button>

              {/* Install App (PWA) */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.dispatchEvent(new CustomEvent('open-pwa-install'));
                }}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-accent/15 border-accent/40 text-accent hover:bg-accent/25"
              >
                <Download className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Install Paper Work App</span>
              </button>

              {/* 11. Clear local data */}
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-accent hover:bg-accent/15"
              >
                <Trash2 className="w-5 h-5 text-accent shrink-0" />
                <span className="truncate">Clear Local Data</span>
              </button>

              {/* 12. Exit to site */}
              <button
                type="button"
                onClick={onExitToSite}
                className="min-h-[48px] p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all text-left bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700/80 text-paper-900 dark:text-paper-100"
              >
                <LogOut className="w-5 h-5 text-paper-700 dark:text-paper-300 shrink-0" />
                <span className="truncate">Exit to Site</span>
              </button>
            </div>
          </div>
        </div>
      </PhoneBottomSheet>

      {/* Confirmation Dialog for Clearing Local Data */}
      {confirmClearOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm Clear Local Data"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs select-none animate-fade-in"
        >
          <div className="w-full max-w-sm bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-2xl p-5 shadow-2xl space-y-4 animate-float-up font-sans">
            <div className="flex items-center gap-2.5 text-accent font-bold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Clear All Local Data?</span>
            </div>
            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed">
              This will permanently delete your cached document session, annotations, and autosaved state from this device.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-700 text-xs font-bold text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearData}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-bold shadow-flat-sm hover:brightness-110"
              >
                Clear Data
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
