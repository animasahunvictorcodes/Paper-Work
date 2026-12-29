import React, { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';
import { clearIndexedDBSession } from '../../services/autosave';
import { storageManager, OcrLanguageInfo, StorageEstimateInfo } from '../../services/storageManager';
import { pwaShareService, OfflineStatusReport } from '../../services/pwaShareService';
import { deviceTierService, PerformanceModePreference } from '../../services/deviceTier';
import { Mascot } from '../brand/Mascot';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  CursorStyle,
  INK_PALETTES,
  InkAccent,
  PaperTone,
  getCursorStyle,
  getDeviceClass,
  getDeviceScopedItem,
  getInkAccent,
  getPaperGrain,
  getPaperTone,
  setCursorStyle as saveCursorStyle,
  setDeviceScopedItem,
  setInkAccent as saveInkAccent,
  setPaperGrain as savePaperGrain,
  setPaperTone as savePaperTone,
} from '../../services/personalization';
import {
  clearAllClipMemory,
  setClipProactivityPreference,
  useClipSituation,
} from '../../clip/situationStore';
import { getClipMemorySummary } from '../../clip/memory';
import { ProactivityLevel } from '../../clip/types';
import {
  X,
  Settings,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Save,
  Trash2,
  Check,
  ZoomIn,
  Database,
  Sliders,
  HardDrive,
  Clock,
  History,
  Info,
  Activity,
  ExternalLink,
  FileText,
  Smartphone,
  Download,
  Wifi,
  CheckCircle2,
  Cpu,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'general' | 'clip' | 'storage' | 'diagnostics';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, defaultTab = 'general' }) => {
  const { theme, setTheme } = useTheme();
  const { hushClip, toggleHushClip, hapticsEnabled, toggleHaptics, clipSide, setClipSide } = useMascot();
  const clipSituation = useClipSituation();
  const [clipMemoryCleared, setClipMemoryCleared] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<'general' | 'clip' | 'storage' | 'diagnostics'>(defaultTab);
  const [isMobileDevice, setIsMobileDevice] = useState(() => getDeviceClass() === 'mobile');

  useEffect(() => {
    const syncDevice = () => setIsMobileDevice(getDeviceClass() === 'mobile');
    window.addEventListener('resize', syncDevice);
    return () => window.removeEventListener('resize', syncDevice);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(defaultTab);
      setIsMobileDevice(getDeviceClass() === 'mobile');
      setCursorStyleState(getCursorStyle());
      setPaperToneState(getPaperTone());
      setInkAccentState(getInkAccent());
      setPaperGrainState(getPaperGrain());
      setDefaultZoom(getDeviceScopedItem('paperwork_default_zoom') || 'auto');
      setAutosaveEnabled(getDeviceScopedItem('paperwork_autosave_enabled') !== 'false');
      setAskFileNameOnExport(getDeviceScopedItem('paperwork_ask_filename_export') !== 'false');
    }
  }, [isOpen, defaultTab]);

  const [soundEnabled, setSoundEnabled] = useState(() => sounds.isSoundEnabled());
  const [cursorStyle, setCursorStyleState] = useState<CursorStyle>(() => getCursorStyle());
  const [paperTone, setPaperToneState] = useState<PaperTone>(() => getPaperTone());
  const [inkAccent, setInkAccentState] = useState<InkAccent>(() => getInkAccent());
  const [paperGrain, setPaperGrainState] = useState<boolean>(() => getPaperGrain());
  const [defaultZoom, setDefaultZoom] = useState(() => getDeviceScopedItem('paperwork_default_zoom') || 'auto');

  const [autosaveEnabled, setAutosaveEnabled] = useState(
    () => getDeviceScopedItem('paperwork_autosave_enabled') !== 'false'
  );

  const [askFileNameOnExport, setAskFileNameOnExport] = useState(
    () => getDeviceScopedItem('paperwork_ask_filename_export') !== 'false'
  );

  // Storage tab state
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateInfo | null>(null);
  const [ocrLangs, setOcrLangs] = useState<OcrLanguageInfo[]>([]);
  const [recentFilesEnabled, setRecentFilesEnabled] = useState(false);
  const [versionHistoryEnabled, setVersionHistoryEnabled] = useState(false);
  const [isPersistent, setIsPersistent] = useState<boolean | null>(null);

  const [clearingData, setClearingData] = useState(false);
  const [dataCleared, setDataCleared] = useState(false);

  // PWA Install & Offline Readiness (Round 13 Phase 4 & Round 14 UX-001)
  const isStandalone = pwaShareService.isStandalone();
  const [isCachingOffline, setIsCachingOffline] = useState(false);
  const [offlineReadyNote, setOfflineReadyNote] = useState<string | null>(null);
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatusReport | null>(null);
  const [isCheckingOffline, setIsCheckingOffline] = useState(false);

  const refreshOfflineStatus = async () => {
    setIsCheckingOffline(true);
    try {
      const report = await pwaShareService.checkOfflineStatus();
      setOfflineStatus(report);
      return report;
    } finally {
      setIsCheckingOffline(false);
    }
  };

  // Performance & Lite Mode Profile (Round 13 Phase 5)
  const [performanceMode, setPerformanceMode] = useState<PerformanceModePreference>(() =>
    deviceTierService.getPreference()
  );
  const detectedTier = deviceTierService.getProfile().detectedTier;

  const handlePerformanceModeChange = (mode: PerformanceModePreference) => {
    setPerformanceMode(mode);
    deviceTierService.setPreference(mode);
  };

  const handleInstallApp = async () => {
    if (pwaShareService.getInstallStatus() === 'can-install') {
      const accepted = await pwaShareService.promptInstall();
      if (!accepted) {
        window.dispatchEvent(new CustomEvent('open-pwa-install'));
      }
    } else {
      window.dispatchEvent(new CustomEvent('open-pwa-install'));
    }
  };

  const handleMakeEverythingOffline = async () => {
    setIsCachingOffline(true);
    try {
      const res = await pwaShareService.makeEverythingAvailableOffline();
      await refreshOfflineStatus();
      if (res.missing === 0 && res.cached > 0) {
        setOfflineReadyNote(`Offline ready: all ${res.cached} required files verified.`);
      } else {
        setOfflineReadyNote(`Not ready: ${res.missing} files missing (${res.cached}/${res.total} stored).`);
      }
    } catch {
      await refreshOfflineStatus();
      setOfflineReadyNote('Could not verify all offline files.');
    } finally {
      setIsCachingOffline(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    // Load storage settings & verify real cache contents
    setOcrLangs(storageManager.getOcrLanguages());
    setRecentFilesEnabled(storageManager.isRecentFilesEnabled());
    setVersionHistoryEnabled(storageManager.isVersionHistoryEnabled());

    storageManager.getStorageEstimate().then(setStorageEstimate);
    refreshOfflineStatus();

    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      navigator.storage.persisted().then(setIsPersistent).catch(() => setIsPersistent(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSoundToggle = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sounds.setSoundEnabled(next);
    if (next) sounds.playStamp();
  };

  const handleZoomChange = (val: string) => {
    setDefaultZoom(val);
    setDeviceScopedItem('paperwork_default_zoom', val);
  };

  const handleAutosaveToggle = () => {
    const next = !autosaveEnabled;
    setAutosaveEnabled(next);
    setDeviceScopedItem('paperwork_autosave_enabled', String(next));
  };

  const handleToggleAskFileName = () => {
    const next = !askFileNameOnExport;
    setAskFileNameOnExport(next);
    setDeviceScopedItem('paperwork_ask_filename_export', String(next));
  };

  const handleToggleRecentFiles = () => {
    const next = !recentFilesEnabled;
    setRecentFilesEnabled(next);
    storageManager.setRecentFilesEnabled(next);
  };

  const handleToggleVersionHistory = () => {
    const next = !versionHistoryEnabled;
    setVersionHistoryEnabled(next);
    storageManager.setVersionHistoryEnabled(next);
  };

  const handleToggleOcrLang = (code: string, currentInstalled: boolean) => {
    storageManager.setOcrLanguageInstalled(code, !currentInstalled);
    setOcrLangs(storageManager.getOcrLanguages());
  };

  const handleClearLocalData = () => {
    setConfirmClearOpen(true);
  };

  const executeClearLocalData = async () => {
    setConfirmClearOpen(false);
    setClearingData(true);
    try {
      await clearIndexedDBSession();
      // Clear paperwork local storage keys
      const keysToKeep = new Set(['paperwork_theme']);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith('paperwork_') && !keysToKeep.has(key)) {
          localStorage.removeItem(key);
        }
      }
      setDataCleared(true);
      setTimeout(() => setDataCleared(false), 3000);
      storageManager.getStorageEstimate().then(setStorageEstimate);
      setOcrLangs(storageManager.getOcrLanguages());
    } catch (err) {
      console.warn('Failed clearing data:', err);
    } finally {
      setClearingData(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Application Settings"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-5 sm:p-7 shadow-2xl z-10 space-y-5 animate-float-up max-h-[90dvh] overflow-y-auto font-sans">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-paper-200 dark:border-paper-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-accent/10 border border-accent/20 text-accent">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
                Settings
              </h2>
              <p className="text-xs font-sans text-paper-500">
                {isMobileDevice ? 'Mobile settings' : 'Desktop settings'}. Stored 100% locally on this device only.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-paper-200 dark:border-paper-800 pb-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('general')}
            className={`min-h-[44px] px-4 py-2 rounded-lg font-sans text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'general'
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                : 'text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>General</span>
          </button>
          <button
            onClick={() => setActiveTab('clip')}
            className={`min-h-[44px] px-4 py-2 rounded-lg font-sans text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'clip'
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                : 'text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
          >
            <Mascot size={16} interactive={false} showSpeech={false} />
            <span>Clip</span>
          </button>
          <button
            onClick={() => setActiveTab('storage')}
            className={`min-h-[44px] px-4 py-2 rounded-lg font-sans text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'storage'
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                : 'text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Storage &amp; Data</span>
          </button>
          <button
            onClick={() => setActiveTab('diagnostics')}
            className={`min-h-[44px] px-4 py-2 rounded-lg font-sans text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'diagnostics'
                ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 shadow-xs'
                : 'text-paper-600 dark:text-paper-400 hover:bg-paper-200 dark:hover:bg-paper-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Diagnostics</span>
          </button>
        </div>

        {/* Clip Tab (Round 15 Phase 1.3: Proactivity & Local Memory) */}
        {activeTab === 'clip' && (
          <div className="space-y-4 text-xs font-sans">
            <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-2.5">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Proactivity</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Controls how often Clip offers unsolicited one-line hints. Reactions and tap actions always stay active.
                </p>
              </div>
              <div role="radiogroup" aria-label="Clip proactivity level" className="grid grid-cols-3 gap-2">
                {([
                  { id: 'quiet', title: 'Quiet', desc: 'No unsolicited hints' },
                  { id: 'balanced', title: 'Balanced', desc: 'Spaced, calm hints' },
                  { id: 'lively', title: 'Lively', desc: 'Frequent hints (default)' },
                ] as { id: ProactivityLevel; title: string; desc: string }[]).map((opt) => {
                  const selected = clipSituation.proactivity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setClipProactivityPreference(opt.id)}
                      className={`min-h-[44px] p-2.5 rounded-xl border text-left transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                        selected
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800'
                      }`}
                    >
                      <div className="font-bold">{opt.title}</div>
                      <div className={`text-[10px] mt-0.5 ${selected ? 'opacity-90' : 'text-paper-500'}`}>
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Hush Clip</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Mutes all speech bubbles and disables idle character animations.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleHushClip}
                role="switch"
                aria-checked={hushClip}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Hush Clip"
              >
                <div className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${hushClip ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'}`}>
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${hushClip ? 'translate-x-5' : 'translate-x-0'}`} />
                </div>
              </button>
            </div>

            {isMobileDevice && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
                <div>
                  <div className="font-bold text-paper-900 dark:text-paper-100">Clip Haptics</div>
                  <p className="text-[11px] text-paper-500 mt-0.5">
                    Subtle vibration on tap and long-press on supported mobile devices (off by default).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleHaptics}
                  role="switch"
                  aria-checked={hapticsEnabled}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label="Toggle Clip Haptics"
                >
                  <div className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${hapticsEnabled ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'}`}>
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${hapticsEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </div>
                </button>
              </div>
            )}

            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 opacity-65">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Clip Sound Effects</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Silent by default. Companion remarks never play audio.
                </p>
              </div>
              <button
                type="button"
                disabled
                role="switch"
                aria-checked={false}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-not-allowed"
                aria-label="Clip Sound Effects (disabled)"
              >
                <div className="w-11 h-6 rounded-full relative p-0.5 bg-paper-300 dark:bg-paper-700">
                  <div className="w-5 h-5 rounded-full bg-white translate-x-0" />
                </div>
              </button>
            </div>

            {isMobileDevice && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
                <div>
                  <div className="font-bold text-paper-900 dark:text-paper-100">Clip Side</div>
                  <p className="text-[11px] text-paper-500 mt-0.5">
                    Default screen edge for Clip on phones.
                  </p>
                </div>
                <div role="radiogroup" aria-label="Clip screen side" className="flex items-center gap-1 bg-paper-200 dark:bg-paper-900 p-1 rounded-lg">
                  {(['left', 'right'] as const).map((side) => {
                    const active = clipSide === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setClipSide(side)}
                        className={`min-h-[36px] px-3 py-1 rounded text-xs font-bold capitalize transition-colors ${
                          active
                            ? 'bg-white dark:bg-paper-800 text-accent shadow-xs'
                            : 'text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100'
                        }`}
                      >
                        {side}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div className="min-w-0">
                <div className="font-bold text-paper-900 dark:text-paper-100">Clip&apos;s Local Memory</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Tracks shown hints ({getClipMemorySummary().remarksShownTotal}) and dismissed suggestions locally in your browser so Clip doesn&apos;t repeat itself.
                </p>
                {clipMemoryCleared && (
                  <p className="text-[11px] font-semibold text-paper-700 dark:text-paper-300 mt-1">
                    Clip&apos;s local memory cleared.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  clearAllClipMemory();
                  setClipMemoryCleared(true);
                  window.setTimeout(() => setClipMemoryCleared(false), 3000);
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800 font-bold text-xs text-paper-900 dark:text-paper-100 shrink-0 transition-colors"
              >
                Reset Clip&apos;s memory
              </button>
            </div>
          </div>
        )}

        {/* General Tab */}
        {activeTab === 'general' && (
          <div className="space-y-4 text-xs font-sans">
            {/* 1. Theme */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <span>Color Theme</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Paper-neutral light tone or high-contrast dark mode.
                </p>
              </div>
              <div className="flex items-center gap-1 bg-paper-200 dark:bg-paper-900 p-1 rounded-lg">
                <button
                  onClick={() => setTheme('light')}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded flex items-center gap-1 font-bold transition-colors ${
                    theme === 'light'
                      ? 'bg-white dark:bg-paper-800 text-accent shadow-xs'
                      : 'text-paper-600 hover:text-paper-900'
                  }`}
                  title="Light Theme"
                  aria-label="Light Theme"
                >
                  <Sun className="w-4 h-4" />
                  <span className="hidden sm:inline">Light</span>
                </button>
                <button
                  onClick={() => setTheme('dark')}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded flex items-center gap-1 font-bold transition-colors ${
                    theme === 'dark'
                      ? 'bg-white dark:bg-paper-800 text-accent shadow-xs'
                      : 'text-paper-600 hover:text-paper-900'
                  }`}
                  title="Dark Theme"
                  aria-label="Dark Theme"
                >
                  <Moon className="w-4 h-4" />
                  <span className="hidden sm:inline">Dark</span>
                </button>
              </div>
            </div>

            {/* 1b. Paper Surface Tone (Light Mode) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Paper Surface</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Customize workspace paper warmth in light mode.
                </p>
              </div>
              <div role="radiogroup" aria-label="Paper surface tone" className="flex items-center gap-1 bg-paper-200 dark:bg-paper-900 p-1 rounded-lg">
                {([
                  { id: 'warm', label: 'Warm' },
                  { id: 'crisp', label: 'Crisp' },
                  { id: 'sepia', label: 'Sepia' },
                ] as { id: PaperTone; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={paperTone === opt.id}
                    onClick={() => {
                      setPaperToneState(opt.id);
                      savePaperTone(opt.id);
                    }}
                    className={`min-h-[36px] px-2.5 py-1 rounded font-bold transition-colors ${
                      paperTone === opt.id
                        ? 'bg-white dark:bg-paper-800 text-accent shadow-xs'
                        : 'text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 1c. Custom Pointer Cursor (Desktop Mouse Only) */}
            {!isMobileDevice && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
                <div>
                  <div className="font-bold text-paper-900 dark:text-paper-100">Custom Cursor</div>
                  <p className="text-[11px] text-paper-500 mt-0.5">
                    Multi-state pointer companion for desktop mouse.
                  </p>
                </div>
                <div role="radiogroup" aria-label="Custom cursor style" className="flex items-center gap-1 bg-paper-200 dark:bg-paper-900 p-1 rounded-lg">
                  {([
                    { id: 'ring', label: 'Ring' },
                    { id: 'nib', label: 'Nib' },
                    { id: 'system', label: 'System' },
                  ] as { id: CursorStyle; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={cursorStyle === opt.id}
                      onClick={() => {
                        setCursorStyleState(opt.id);
                        saveCursorStyle(opt.id);
                      }}
                      className={`min-h-[36px] px-2.5 py-1 rounded font-bold transition-colors ${
                        cursorStyle === opt.id
                          ? 'bg-white dark:bg-paper-800 text-accent shadow-xs'
                          : 'text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1d. Studio Ink Accent */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Studio Ink Accent</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Personalize buttons, active states, and custom cursor ink.
                </p>
              </div>
              <div role="radiogroup" aria-label="Studio ink accent" className="flex flex-wrap items-center gap-1 bg-paper-200 dark:bg-paper-900 p-1 rounded-lg max-w-full">
                {(Object.keys(INK_PALETTES) as InkAccent[]).map((key) => {
                  const pal = INK_PALETTES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={inkAccent === key}
                      onClick={() => {
                        setInkAccentState(key);
                        saveInkAccent(key);
                      }}
                      className={`min-h-[36px] px-2.5 py-1 rounded font-bold transition-colors flex items-center gap-1.5 ${
                        inkAccent === key
                          ? 'bg-white dark:bg-paper-800 text-paper-900 dark:text-paper-100 shadow-xs'
                          : 'text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: pal.hex }}
                        aria-hidden="true"
                      />
                      <span>{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1e. Drafting Grid Texture */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100">Drafting Paper Grid</div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Subtle studio dot-grid texture behind the document page.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={paperGrain}
                onClick={() => {
                  const next = !paperGrain;
                  setPaperGrainState(next);
                  savePaperGrain(next);
                }}
                className={`min-h-[36px] px-3 py-1 rounded-lg font-bold text-xs transition-colors ${
                  paperGrain
                    ? 'bg-accent text-white shadow-xs'
                    : 'bg-paper-200 dark:bg-paper-900 text-paper-600 dark:text-paper-400'
                }`}
              >
                {paperGrain ? 'On' : 'Off'}
              </button>
            </div>

            {/* 2. Default Zoom */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-accent" />
                  <span>Default Document Zoom</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Initial scale applied when opening any PDF.
                </p>
              </div>
              <select
                value={defaultZoom}
                onChange={(e) => handleZoomChange(e.target.value)}
                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-bold outline-none focus:border-accent text-xs"
                aria-label="Default zoom level"
              >
                <option value="auto">Fit Width (Auto)</option>
                <option value="1.0">100% Actual Size</option>
                <option value="0.75">75% Compact</option>
                <option value="1.25">125% Enlarged</option>
                <option value="1.5">150% Large</option>
              </select>
            </div>

            {/* Performance & Lite Mode Profile (Requirement 5.1) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-accent" />
                  <span>Performance Profile</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  {performanceMode === 'auto'
                    ? `Auto (Detected ${detectedTier === 'low' ? 'Low-End: Lite active' : 'Standard Tier'})`
                    : performanceMode === 'lite'
                    ? 'Lite Mode active: capped DPR, zero blur, maximum battery savings.'
                    : 'Standard Mode active: high-fidelity rendering and full visual effects.'}
                </p>
              </div>
              <select
                value={performanceMode}
                onChange={(e) => handlePerformanceModeChange(e.target.value as PerformanceModePreference)}
                className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 font-bold outline-none focus:border-accent text-xs"
                aria-label="Performance Profile"
              >
                <option value="auto">Auto ({detectedTier === 'low' ? 'Lite' : 'Standard'})</option>
                <option value="standard">Standard</option>
                <option value="lite">Lite Mode</option>
              </select>
            </div>

            {/* 3. Clip Mascot Hush Mode */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <Mascot size={18} interactive={false} showSpeech={false} />
                  <span>Hush Clip</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Mutes speech bubbles and disables idle character animations.
                </p>
              </div>
              <button
                onClick={toggleHushClip}
                role="switch"
                aria-checked={hushClip}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Hush Clip"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    hushClip ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      hushClip ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* 4. Tactile Sound Effects (Default OFF) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-accent" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-paper-400" />
                  )}
                  <span>Sound Effects (Default OFF)</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Subtle paper rustle and tactile clicks.
                </p>
              </div>
              <button
                onClick={handleSoundToggle}
                role="switch"
                aria-checked={soundEnabled}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Sound Effects"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    soundEnabled ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      soundEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* 5. Crash-Safe Autosave */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5 text-accent" />
                  <span>Crash Recovery Autosave</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Saves changes to your browser's private storage so sessions recover after crashes.
                </p>
              </div>
              <button
                onClick={handleAutosaveToggle}
                role="switch"
                aria-checked={autosaveEnabled}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Autosave"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    autosaveEnabled ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      autosaveEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* 6. Ask for a file name before every export (Requirement 3.1) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-accent" />
                  <span>Ask for File Name Before Export</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Prompts to customize and validate document name before compiling export.
                </p>
              </div>
              <button
                onClick={handleToggleAskFileName}
                role="switch"
                aria-checked={askFileNameOnExport}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Ask for File Name Before Export"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    askFileNameOnExport ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      askFileNameOnExport ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* 7. Install Paper Work App (Requirement 4.4: Hidden if already installed) */}
            {!isStandalone && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
                <div>
                  <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-accent" />
                    <span>Install Paper Work App</span>
                  </div>
                  <p className="text-[11px] text-paper-500 mt-0.5">
                    Install on your device for instant offline launch and OS file sharing.
                  </p>
                </div>
                <button
                  onClick={handleInstallApp}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold text-xs flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all shadow-xs"
                  aria-label="Install App"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Storage Tab (Requirement 0.5 & D2 & Round 13 Phase 4) */}
        {activeTab === 'storage' && (
          <div className="space-y-4 text-xs font-sans">
            {/* Offline Readiness Checklist (Real Cache Storage verification - UX-001) */}
            <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-accent" />
                  <span>Offline Readiness</span>
                </div>
                {offlineStatus?.isOfflineReady ? (
                  <span
                    data-testid="offline-status-badge"
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                  >
                    Offline ready
                  </span>
                ) : (
                  <span
                    data-testid="offline-status-badge"
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25"
                  >
                    {isCheckingOffline || !offlineStatus
                      ? 'Checking storage…'
                      : !offlineStatus.hasCacheStorage
                      ? 'Unavailable'
                      : `Not ready: ${offlineStatus.totalMissing} file${offlineStatus.totalMissing === 1 ? '' : 's'} missing`}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-[11px]">
                {[
                  { label: 'App Shell & Editor Core', group: offlineStatus?.groups.appShell },
                  { label: 'PDF.js Engine & Web Worker', group: offlineStatus?.groups.pdfjs },
                  { label: 'Self-Hosted Variable Fonts', group: offlineStatus?.groups.fonts },
                  { label: 'Standard Glyphs & CMaps', group: offlineStatus?.groups.glyphsAndCmaps },
                ].map((row, idx, arr) => {
                  const ready = Boolean(row.group?.ready);
                  const missing = row.group?.missing ?? null;
                  return (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between py-1 ${
                        idx < arr.length - 1 ? 'border-b border-paper-200 dark:border-paper-700/50' : ''
                      }`}
                    >
                      <span className="text-paper-700 dark:text-paper-300">{row.label}</span>
                      {ready ? (
                        <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cached
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-300 font-semibold">
                          {missing === null ? 'Checking…' : `Missing ${missing}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {offlineReadyNote && (
                <p
                  className={`text-[11px] font-medium ${
                    offlineStatus?.isOfflineReady
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {offlineReadyNote}
                </p>
              )}

              <button
                type="button"
                onClick={handleMakeEverythingOffline}
                disabled={isCachingOffline}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-paper-200 dark:bg-paper-700 hover:bg-paper-300 dark:hover:bg-paper-600 text-paper-900 dark:text-paper-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-accent" />
                <span>
                  {isCachingOffline
                    ? 'Downloading for offline…'
                    : offlineStatus?.isOfflineReady
                    ? 'Verify offline files'
                    : 'Download for offline'}
                </span>
              </button>
            </div>
            {/* Storage Usage Summary */}
            <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-accent" />
                  <span>Local Device Storage</span>
                </span>
                <span className="text-paper-600 dark:text-paper-400 font-bold">
                  {storageEstimate ? `${storageManager.formatBytes(storageEstimate.usageBytes)} used` : 'Estimating...'}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-paper-200 dark:bg-paper-700 overflow-hidden">
                <div
                  className="h-full bg-accent transition-all duration-300"
                  style={{ width: `${Math.max(2, storageEstimate?.percentUsed || 1)}%` }}
                />
              </div>
              <p className="text-[11px] text-paper-500">
                Quota: {storageEstimate ? storageManager.formatBytes(storageEstimate.quotaBytes) : 'Device limit'}. All processing runs 100% on this computer/phone.
              </p>
            </div>

            {/* Ephemeral / Persistent storage banner */}
            {isPersistent === false && (
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-start gap-2.5 text-blue-900 dark:text-blue-200">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Device-managed browser storage:</span> Exported files are permanently downloaded to your disk. Browser drafts are retained locally between visits.
                </div>
              </div>
            )}

            {/* Installed OCR Language Models */}
            <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-3">
              <div className="font-bold text-paper-900 dark:text-paper-100">
                Offline OCR Models
              </div>
              <div className="space-y-2">
                {ocrLangs.map((lang) => (
                  <div key={lang.code} className="flex items-center justify-between py-1 border-b border-paper-200 dark:border-paper-700/50 last:border-0">
                    <div>
                      <div className="font-bold text-paper-800 dark:text-paper-200">{lang.name}</div>
                      <div className="text-[10px] text-paper-500">{storageManager.formatBytes(lang.sizeBytes)}</div>
                    </div>
                    {lang.isRemovable ? (
                      <button
                        onClick={() => handleToggleOcrLang(lang.code, lang.isInstalled)}
                        className={`min-h-[36px] px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                          lang.isInstalled
                            ? 'bg-paper-200 dark:bg-paper-700 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                            : 'bg-accent text-white hover:bg-accent-hover'
                        }`}
                      >
                        {lang.isInstalled ? 'Remove' : 'Install'}
                      </button>
                    ) : (
                      <span className="text-[10px] font-sans px-2 py-0.5 rounded bg-paper-200 dark:bg-paper-700 text-paper-600 dark:text-paper-300">
                        Bundled
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Files Toggle (Requirement D2) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-accent" />
                  <span>Recent Files History</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Keep names of recent documents on this browser (OFF by default for privacy).
                </p>
              </div>
              <button
                onClick={handleToggleRecentFiles}
                role="switch"
                aria-checked={recentFilesEnabled}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Recent Files History"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    recentFilesEnabled ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      recentFilesEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* Version History Toggle (Requirement D2) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800">
              <div>
                <div className="font-bold text-paper-900 dark:text-paper-100 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-accent" />
                  <span>Document Version History</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Retain local snapshot checkpoints for instant recovery (OFF by default).
                </p>
              </div>
              <button
                onClick={handleToggleVersionHistory}
                role="switch"
                aria-checked={versionHistoryEnabled}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Toggle Version History"
              >
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    versionHistoryEnabled ? 'bg-accent' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      versionHistoryEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* Clear Local Data (Destructive Confirm) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-red-500/5 dark:bg-red-950/20 border border-red-500/20">
              <div>
                <div className="font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All Local Data</span>
                </div>
                <p className="text-[11px] text-paper-500 mt-0.5">
                  Purges autosaved draft edits, cached models, and stored settings.
                </p>
              </div>
              <button
                onClick={handleClearLocalData}
                disabled={clearingData}
                className="min-h-[44px] px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs transition-colors flex items-center gap-1 shrink-0"
              >
                {dataCleared ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Cleared!</span>
                  </>
                ) : (
                  <span>Clear Data</span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Diagnostics Tab (Requirement 1.1) */}
        {activeTab === 'diagnostics' && (
          <div className="space-y-4 text-xs font-sans">
            <div className="p-4 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 space-y-3">
              <div className="flex items-center gap-2 text-paper-900 dark:text-paper-100 font-bold">
                <Activity className="w-4 h-4 text-accent" />
                <span>On-Device Diagnostics &amp; Self-Test Suite</span>
              </div>
              <p className="text-paper-600 dark:text-paper-400 text-xs leading-relaxed">
                Run an automated verification of your browser environment, WebAssembly &amp; Web Workers, in-memory PDF export, and touch gesture fluidity. No telemetry or server requests.
              </p>
              <div className="pt-1 flex flex-wrap gap-2.5">
                <a
                  href="/diagnostics"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-accent text-white font-bold text-xs flex items-center gap-1.5 shadow-flat-sm hover:bg-accent-hover transition"
                >
                  <Activity className="w-4 h-4" />
                  <span>Run Self-Test Suite</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1" />
                </a>
                <a
                  href="/type-specimen"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 hover:bg-paper-200 text-paper-800 dark:text-paper-200 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <span>View Type Specimen</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-xs font-sans">
          <span className="text-paper-500">Paper Work v1.1 Production</span>
          <button
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold hover:bg-accent hover:text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear local workspace data"
        message="Clear all local workspace data (autosaved drafts, recent actions, and cached previews)? Your exported PDFs will not be affected."
        confirmLabel="Clear data"
        cancelLabel="Cancel"
        destructive
        historyKey="confirmClearSettingsData"
        onConfirm={executeClearLocalData}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
