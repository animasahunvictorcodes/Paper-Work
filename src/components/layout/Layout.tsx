import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { QuickActionsPalette } from '../mascot/QuickActionsPalette';
import { ClipMenu } from '../mascot/ClipMenu';
import { ClipContextBubble } from '../mascot/ClipContextBubble';
import { ClipRouteSync } from '../mascot/ClipRouteSync';
import { ScrollCompanionClip } from '../brand/ScrollCompanionClip';
import { ExplainModeController } from '../mascot/ExplainModeController';
import { ShowMePointer } from '../mascot/ShowMePointer';
import { PwaInstallBanner } from '../common/PwaInstallBanner';
import { InAppBrowserBanner } from '../common/InAppBrowserBanner';

const LazySettingsModal = React.lazy(() =>
  import('../editor/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

const LazyPrivacyInspectorModal = React.lazy(() =>
  import('../brand/PrivacyInspectorModal').then((m) => ({ default: m.PrivacyInspectorModal }))
);

export const Layout: React.FC = () => {
  const location = useLocation();
  const isEditor = location.pathname.startsWith('/editor');
  const isClipLab = location.pathname.startsWith('/clip-lab');
  const [globalSettingsOpen, setGlobalSettingsOpen] = useState(false);
  const [globalSettingsTab, setGlobalSettingsTab] = useState<'general' | 'clip' | 'storage' | 'diagnostics'>('general');
  const [privacyInspectorOpen, setPrivacyInspectorOpen] = useState(false);

  useEffect(() => {
    const onOpenPrivacy = () => setPrivacyInspectorOpen(true);
    window.addEventListener('open-privacy-inspector', onOpenPrivacy);
    return () => window.removeEventListener('open-privacy-inspector', onOpenPrivacy);
  }, []);

  useEffect(() => {
    if (isEditor) {
      setGlobalSettingsOpen(false);
      return;
    }
    const onOpenSettings = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: 'general' | 'clip' | 'storage' | 'diagnostics' }>).detail?.tab || 'general';
      setGlobalSettingsTab(tab);
      setGlobalSettingsOpen(true);
    };
    window.addEventListener('open-settings-modal', onOpenSettings);
    return () => window.removeEventListener('open-settings-modal', onOpenSettings);
  }, [isEditor]);

  return (
    <div
      className={`flex flex-col bg-paper-50 dark:bg-paper-950 text-paper-900 dark:text-paper-100 transition-colors ${
        isEditor ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-accent focus:text-white focus:font-sans focus:text-xs focus:rounded focus:shadow-flat"
      >
        Skip to main content
      </a>

      <InAppBrowserBanner />

      {!isEditor && <Header />}

      <main
        id="main-content"
        className={`flex-1 flex flex-col min-h-0 ${isEditor ? 'h-full overflow-hidden' : ''}`}
      >
        <Outlet />
      </main>

      {!isEditor && <Footer />}

      {/* Global Interactive Clip Overlays */}
      <ClipRouteSync />
      {!isEditor && !isClipLab && <ScrollCompanionClip />}
      <ClipContextBubble />
      <QuickActionsPalette />
      <ClipMenu />
      <ExplainModeController />
      <ShowMePointer />
      <PwaInstallBanner />
      {!isEditor && globalSettingsOpen && (
        <React.Suspense fallback={null}>
          <LazySettingsModal
            isOpen={globalSettingsOpen}
            onClose={() => setGlobalSettingsOpen(false)}
            defaultTab={globalSettingsTab}
          />
        </React.Suspense>
      )}
      {privacyInspectorOpen && (
        <React.Suspense fallback={null}>
          <LazyPrivacyInspectorModal
            isOpen={privacyInspectorOpen}
            onClose={() => setPrivacyInspectorOpen(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
};
