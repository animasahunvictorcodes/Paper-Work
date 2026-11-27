import React, { useEffect, useState, useRef } from 'react';
import { networkMonitor } from '../../services/networkMonitor';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';
import { useEditorStore } from '../../store/editorStore';
import { ShieldCheck, Volume2, VolumeX, ChevronDown, Check } from 'lucide-react';

interface EditorStatusBarProps {
  fileName?: string;
  pageCount: number;
  fileSizeBytes: number;
  zoom: number;
  currentPageIndex: number;
  viewMode: 'single' | 'continuous';
  onOpenHelp?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const EditorStatusBar: React.FC<EditorStatusBarProps> = ({
  pageCount,
  fileSizeBytes,
  currentPageIndex,
  onOpenHelp,
}) => {
  const [bytesSent, setBytesSent] = useState<number>(networkMonitor.getBytesSent());
  const { hushClip } = useMascot();
  const [isSoundOn, setIsSoundOn] = useState(() => sounds.isSoundEnabled());

  useEffect(() => {
    const unsubscribe = networkMonitor.subscribe((bytes) => {
      setBytesSent(bytes);
    });
    return () => unsubscribe();
  }, []);

  const handleToggleSound = () => {
    const next = !isSoundOn;
    setIsSoundOn(next);
    sounds.setSoundEnabled(next);
  };

  const isMutedByHush = hushClip || !isSoundOn;

  return (
    <footer
      aria-label="Document status bar"
      className="h-7 w-full bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-800 px-3 flex items-center justify-between text-xs font-sans text-paper-700 dark:text-paper-300 select-none shrink-0 z-20"
    >
      {/* Left: Page count, file size, and 0 B egress counter (P2.2: read-only file info) */}
      <div className="flex items-center gap-2.5 truncate">
        <span className="font-semibold text-paper-900 dark:text-paper-100">
          Page {currentPageIndex + 1} of {pageCount}
        </span>
        <span className="text-paper-400">·</span>
        <span>{formatBytes(fileSizeBytes)}</span>
        <span className="text-paper-400 hidden sm:inline">·</span>

        {/* Live Truthful Outgoing Egress Counter */}
        <div className="relative group cursor-help hidden sm:flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/20 text-[11px]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              bytesSent > 0 ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'
            }`}
          />
          <span>{bytesSent === 0 ? '0 B sent (100% private)' : `${formatBytes(bytesSent)} sent`}</span>

          <div className="hidden group-hover:block absolute bottom-full left-0 mb-1.5 w-64 p-2.5 rounded-md bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xl border border-paper-700 text-[11px] leading-relaxed z-50 pointer-events-none">
            <div className="font-bold flex items-center gap-1 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
              <span>Real-Time Egress Monitor</span>
            </div>
            <p>
              Directly measures outgoing requests via fetch, XMLHttpRequest, and sendBeacon. 0 B sent
              verifies that no document bytes or telemetry ever leave your device.
            </p>
          </div>
        </div>

        {/* Large Document Indicator Chip (P2.4) */}
        {pageCount >= 50 && (
          <span
            className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold border border-amber-500/20 text-[10px]"
            title="Large document mode active: optimized virtualization & memory bounding"
          >
            ⚡ Large Doc Mode
          </span>
        )}
      </div>

      {/* Right: audio toggle, shortcuts help button (?) */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Neutral Sound Effects Toggle */}
        <button
          onClick={handleToggleSound}
          aria-pressed={isSoundOn && !hushClip}
          disabled={hushClip}
          className="flex items-center gap-1 p-1 rounded transition-colors text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-paper-400"
          title={
            hushClip
              ? 'Sound effects muted (Clip is hushed)'
              : isSoundOn
              ? 'Sound effects ON. Click to mute.'
              : 'Sound effects OFF. Click to enable tactile audio cues.'
          }
          aria-label={isSoundOn && !hushClip ? 'Sound effects enabled' : 'Sound effects disabled'}
        >
          {isMutedByHush ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>

        {/* Shortcuts Help Button (?) */}
        {onOpenHelp && (
          <button
            onClick={onOpenHelp}
            className="w-5 h-5 flex items-center justify-center rounded text-[11px] font-bold font-sans text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
          >
            ?
          </button>
        )}
      </div>
    </footer>
  );
};
