import React from 'react';
import { Mascot } from '../brand/Mascot';
import { useMascot } from '../../context/MascotContext';
import { X, Sparkles, Volume2, VolumeX, Keyboard } from 'lucide-react';

interface ShortcutsHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour: () => void;
}

export const ShortcutsHelpModal: React.FC<ShortcutsHelpModalProps> = ({
  isOpen,
  onClose,
  onStartTour,
}) => {
  const { hushClip, toggleHushClip } = useMascot();

  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Navigation & View',
      items: [
        { key: 'Ctrl + F / ⌘F', desc: 'Find in document' },
        { key: 'Ctrl + G / ⌘G', desc: 'Jump to page number' },
        { key: '← / PageUp', desc: 'Previous page' },
        { key: '→ / PageDown', desc: 'Next page' },
        { key: 'Home / End', desc: 'First / Last page' },
        { key: 'Ctrl + / Ctrl -', desc: 'Zoom in / out' },
        { key: 'Ctrl + 0', desc: 'Reset zoom (100%)' },
        { key: 'M', desc: 'Toggle Continuous / Single view' },
      ],
    },
    {
      title: 'Document & Tools',
      items: [
        { key: 'Ctrl + S / ⌘S', desc: 'Export finalized PDF' },
        { key: 'Ctrl + Z / ⌘Z', desc: 'Undo last action' },
        { key: 'Ctrl + Y / ⌘Y', desc: 'Redo action' },
        { key: '[ / ]', desc: 'Rotate page 90° CCW / CW' },
        { key: '1 – 7', desc: 'Switch tool (Organize, Sign, etc.)' },
        { key: '? / Esc', desc: 'Shortcuts sheet / Close modal' },
      ],
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts and Help"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-6 sm:p-7 shadow-2xl z-10 space-y-5 animate-float-up max-h-[90vh] overflow-y-auto">
        {/* Header with Clip */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Mascot state="working" size={44} interactive={false} />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-accent">
                <Keyboard className="w-3.5 h-3.5" />
                <span>KEYBOARD CONTROLS</span>
              </div>
              <h2 className="text-xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
                Editor Shortcuts
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Close shortcuts"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Categorized shortcuts grid */}
        <div className="space-y-4">
          {shortcutGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-2">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-accent">
                {group.title}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {group.items.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800"
                  >
                    <span className="text-paper-700 dark:text-paper-300 font-medium">{s.desc}</span>
                    <kbd className="px-2 py-0.5 font-mono font-bold rounded bg-paper-200 dark:bg-paper-950 text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 shadow-xs shrink-0 ml-2">
                      {s.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Mobile & Offline Guidance */}
        <div className="p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-1 text-[11px] font-sans text-paper-700 dark:text-paper-300">
          <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5 text-xs">
            <span>Mobile &amp; Offline Notes</span>
          </div>
          <p>• <strong>iPhone:</strong> Use &quot;Open PDF&quot; to pick documents from the Files app. iOS isolates installed Home Screen storage from Safari tabs.</p>
          <p>• <strong>Android:</strong> Install via Chrome to enable Web Share Target Level 2 for direct file sharing from other apps.</p>
          <p>• <strong>Offline:</strong> All core editing, sign, redact, and export functions run 100% on-device in Airplane Mode.</p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-paper-200 dark:border-paper-800">
          <button
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent font-bold text-xs font-mono border border-accent/30 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Replay Tour</span>
          </button>

          <button
            onClick={toggleHushClip}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-800 dark:text-paper-200 text-xs font-mono transition-colors border border-paper-300 dark:border-paper-700"
          >
            {hushClip ? <VolumeX className="w-4 h-4 text-accent" /> : <Volume2 className="w-4 h-4" />}
            <span>{hushClip ? 'Hush Companion: ON' : 'Hush Companion: OFF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
