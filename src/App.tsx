import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { LandingPage } from './pages/LandingPage';
import { ToolPage } from './pages/ToolPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { FaqPage } from './pages/FaqPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { SecurityModelPage } from './pages/SecurityModelPage';
import { ThirdPartyLicensesPage } from './pages/ThirdPartyLicensesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { toolsData } from './data/tools';
import { Mascot } from './components/brand/Mascot';
import { CustomCursor } from './components/brand/CustomCursor';
import { MascotProvider } from './context/MascotContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Lazy-load the heavy editor chunk only on /editor
const EditorPage = lazy(() =>
  import('./pages/EditorPage').then(module => ({ default: module.EditorPage }))
);

const ClipLabPage = lazy(() =>
  import('./pages/ClipLabPage').then(module => ({ default: module.ClipLabPage }))
);

const TypeSpecimenPage = lazy(() =>
  import('./pages/TypeSpecimenPage').then(module => ({ default: module.TypeSpecimenPage }))
);

const DiagnosticsPage = lazy(() =>
  import('./pages/DiagnosticsPage').then(module => ({ default: module.DiagnosticsPage }))
);

export const App: React.FC = () => {
  return (
    <MascotProvider>
      <CustomCursor />
      <ErrorBoundary>
        <Routes>
          <Route element={<Layout />}>
            {/* Landing Page */}
            <Route path="/" element={<LandingPage />} />

            {/* Editor (Lazy loaded with smooth loading state) */}
            <Route
              path="/editor"
              element={
                <Suspense
                  fallback={
                    <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-4">
                      <Mascot state="working" size={80} />
                      <div className="text-sm font-sans text-paper-500">
                        Preparing local editor workspace...
                      </div>
                    </div>
                  }
                >
                  <EditorPage />
                </Suspense>
              }
            />

            {/* Tool Pages */}
            {toolsData.map(tool => (
              <Route
                key={tool.slug}
                path={`/${tool.slug}`}
                element={<ToolPage tool={tool} />}
              />
            ))}

            {/* Info Pages */}
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/security-model" element={<SecurityModelPage />} />
            <Route path="/licenses" element={<ThirdPartyLicensesPage />} />
            <Route path="/third-party-licenses" element={<ThirdPartyLicensesPage />} />

            {/* Dev Diagnostic: Clip Lab & Type Specimen (T5) */}
            <Route
              path="/clip-lab"
              element={
                <Suspense fallback={<div className="p-8 text-center font-sans text-sm">Loading Clip Lab...</div>}>
                  <ClipLabPage />
                </Suspense>
              }
            />
            <Route
              path="/type-specimen"
              element={
                <Suspense fallback={<div className="p-8 text-center font-sans text-sm">Loading Type Specimen...</div>}>
                  <TypeSpecimenPage />
                </Suspense>
              }
            />
            <Route
              path="/diagnostics"
              element={
                <Suspense fallback={<div className="p-8 text-center font-sans text-sm">Loading Diagnostics...</div>}>
                  <DiagnosticsPage />
                </Suspense>
              }
            />

            {/* 404 Not Found */}
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </MascotProvider>
  );
};
