import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';

// P1.6: Global error and unhandled rejection telemetry & boundaries
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    console.error('[Paper Work Global Error]:', event.error || event.message);
  });

  window.addEventListener('unhandledrejection', (event) => {
    console.error('[Paper Work Unhandled Rejection]:', event.reason);
  });
}

// Dev/Review hooks: enabled with VITE_REVIEW=1 or ?review=1 in dev
if (
  import.meta.env.VITE_REVIEW === '1' ||
  (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('review=1'))
) {
  import('./services/reviewHooks').then((m) => m.initReviewHooks());
}

// P1.6: Service worker registration with safe update notification flow (never auto-reload mid-edit)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        if (!registration || typeof registration.addEventListener !== 'function') return;
        registration.update().catch(() => {});
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // Show non-intrusive update notification using safe DOM APIs
                const toast = document.createElement('div');
                toast.id = 'pw-sw-update-toast';
                toast.className =
                  'fixed bottom-4 right-4 z-[200] bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 px-4 py-3 rounded-xl shadow-2xl border border-paper-700 flex items-center gap-3 text-xs font-sans select-none animate-float-up';

                const msg = document.createElement('span');
                msg.textContent = 'New version available. Reload when ready.';

                const reloadBtn = document.createElement('button');
                reloadBtn.id = 'pw-sw-reload-btn';
                reloadBtn.type = 'button';
                reloadBtn.className = 'px-2.5 py-1 rounded bg-accent text-white font-bold hover:brightness-110';
                reloadBtn.textContent = 'Reload';
                reloadBtn.addEventListener('click', () => window.location.reload());

                const dismissBtn = document.createElement('button');
                dismissBtn.id = 'pw-sw-dismiss-btn';
                dismissBtn.type = 'button';
                dismissBtn.className = 'text-gray-400 hover:text-white dark:hover:text-black';
                dismissBtn.setAttribute('aria-label', 'Dismiss update notice');
                dismissBtn.textContent = '✕';
                dismissBtn.addEventListener('click', () => toast.remove());

                toast.append(msg, reloadBtn, dismissBtn);
                document.body.appendChild(toast);
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  });
}

const rootElement = document.getElementById('root');

if (rootElement) {
  // If static HTML was pre-rendered, hydrate; otherwise render
  if (rootElement.hasChildNodes()) {
    ReactDOM.hydrateRoot(
      rootElement,
      <React.StrictMode>
        <ThemeProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ThemeProvider>
      </React.StrictMode>
    );
  } else {
    ReactDOM.createRoot(rootElement).render(
      <React.StrictMode>
        <ThemeProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ThemeProvider>
      </React.StrictMode>
    );
  }
}
