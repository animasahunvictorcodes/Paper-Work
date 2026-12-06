import React, { useState, useEffect } from 'react';
import { pwaShareService, PwaInstallStatus } from '../../services/pwaShareService';
import { Download, X, WifiOff, Share, PlusSquare, Smartphone, Check } from 'lucide-react';
import { Row } from '../ui';

export const PwaInstallBanner: React.FC = () => {
  const [canInstall, setCanInstall] = useState(false);
  const [installStatus, setInstallStatus] = useState<PwaInstallStatus>('browser-only');
  const [isOnline, setIsOnline] = useState(true);
  const [offlineDismissed, setOfflineDismissed] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);

  useEffect(() => {
    setInstallStatus(pwaShareService.getInstallStatus());
    setCanInstall(pwaShareService.canShowInstallPrompt());
    setIsOnline(pwaShareService.isOnline());

    const unsubInstall = pwaShareService.subscribeInstallStatus((status) => {
      setInstallStatus(status);
      setCanInstall(pwaShareService.canShowInstallPrompt());
    });

    const unsubOnline = pwaShareService.subscribeOnlineStatus((online) => {
      setIsOnline(online);
      if (!online) {
        setOfflineDismissed(false);
      }
    });

    const handleOpenInstallEvent = async () => {
      const currentStatus = pwaShareService.getInstallStatus();
      if (currentStatus === 'installed') return;
      if (currentStatus === 'can-install') {
        const accepted = await pwaShareService.promptInstall();
        if (!accepted) {
          setShowManualGuide(true);
        } else {
          setCanInstall(false);
          setShowManualGuide(false);
        }
      } else {
        setShowManualGuide(true);
      }
    };

    window.addEventListener('open-pwa-install', handleOpenInstallEvent);

    return () => {
      unsubInstall();
      unsubOnline();
      window.removeEventListener('open-pwa-install', handleOpenInstallEvent);
    };
  }, []);

  const handleInstall = async () => {
    const accepted = await pwaShareService.promptInstall();
    if (accepted) {
      setCanInstall(false);
      setShowManualGuide(false);
      setInstallStatus('installed');
    } else {
      setShowManualGuide(true);
    }
  };

  const handleDismiss = () => {
    pwaShareService.dismissInstallPrompt();
    setCanInstall(false);
  };

  const isIosDevice = pwaShareService.isIos();

  return (
    <>
      {/* Offline Status Badge */}
      {!isOnline && !offlineDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-4 z-40 bg-paper-900/95 text-paper-100 text-xs px-3 py-1.5 rounded-full shadow-lg backdrop-blur-sm border border-paper-700 flex items-center gap-2 transition-opacity"
        >
          <WifiOff className="w-3.5 h-3.5 text-paper-300 flex-shrink-0" />
          <span className="font-medium">Offline Mode</span>
          <span className="opacity-75 text-[11px] hidden sm:inline">• Files stay on device</span>
          <button
            type="button"
            onClick={() => setOfflineDismissed(true)}
            className="text-paper-400 hover:text-white p-1 rounded-full flex items-center justify-center"
            aria-label="Dismiss offline mode notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Gentle Install Prompt Banner (Only after 2 successful exports or when eligible) */}
      {canInstall && installStatus !== 'installed' && (
        <aside
          role="region"
          aria-label="Install Paper Work PWA"
          className="fixed bottom-16 sm:bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-96 z-40 bg-white dark:bg-paper-800 p-3.5 rounded-xl border border-paper-200 dark:border-paper-700 shadow-xl transition-all duration-200"
        >
          <Row justify="between" align="start" className="gap-2">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-paper-100 dark:bg-paper-700 flex items-center justify-center flex-shrink-0 text-paper-700 dark:text-paper-300">
                <Download className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-paper-900 dark:text-paper-100">
                  Install Paper Work
                </p>
                <p className="text-[11px] text-paper-500 dark:text-paper-400 mt-0.5 leading-snug">
                  Work offline with zero app store installs. Opens directly from your home screen.
                </p>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="text-paper-400 hover:text-paper-600 dark:hover:text-paper-200 p-1 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Dismiss install prompt"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </Row>

          <Row justify="end" gap="2" className="mt-3">
            <button
              onClick={handleDismiss}
              className="text-xs text-paper-600 dark:text-paper-400 px-3 py-2 rounded-lg hover:bg-paper-100 dark:hover:bg-paper-700 min-h-[44px] flex items-center justify-center"
            >
              Not Now
            </button>
            <button
              onClick={handleInstall}
              className="text-xs font-medium text-white bg-paper-900 hover:bg-black dark:bg-paper-100 dark:hover:bg-white dark:text-paper-900 px-4 py-2 rounded-lg min-h-[44px] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          </Row>
        </aside>
      )}

      {/* Manual Installation Guide Dialog (iOS & Android home-screen instructions) */}
      {showManualGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install Paper Work on your device"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none"
          onClick={() => setShowManualGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-5 shadow-2xl space-y-4 font-sans animate-float-up pb-[calc(env(safe-area-inset-bottom,16px)+12px)]"
          >
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-accent" />
                <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-paper-900 dark:text-paper-100">
                  Install Paper Work
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="p-1 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed font-sans">
              Paper Work runs 100% offline directly on your device. Add it to your home screen for quick one-tap access without an app store:
            </p>

            {isIosDevice ? (
              <div className="space-y-2.5 text-xs font-sans text-paper-800 dark:text-paper-200">
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    1
                  </div>
                  <span>Tap the <strong>Share</strong> button in Safari toolbar below</span>
                </div>
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    2
                  </div>
                  <span>Scroll down and select <strong>Add to Home Screen</strong></span>
                </div>
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    3
                  </div>
                  <span>Tap <strong>Add</strong> in the top right corner</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs font-sans text-paper-800 dark:text-paper-200">
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    1
                  </div>
                  <span>Tap the <strong>Menu (⋮)</strong> in your browser top-right</span>
                </div>
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    2
                  </div>
                  <span>Select <strong>Install app</strong> or <strong>Add to Home Screen</strong></span>
                </div>
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-paper-100 dark:bg-paper-800">
                  <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center shrink-0 font-bold font-sans text-xs">
                    3
                  </div>
                  <span>Confirm by tapping <strong>Install</strong></span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowManualGuide(false)}
              className="w-full min-h-[44px] px-4 py-2 bg-accent text-white rounded-xl font-bold font-sans text-xs hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-2 shadow-flat-sm"
            >
              <Check className="w-4 h-4" />
              <span>Got it</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
