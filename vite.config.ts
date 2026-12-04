import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import basicSsl from '@vitejs/plugin-basic-ssl';

const isMobileHttps = process.env.VITE_MOBILE_HTTPS === '1' || process.argv.includes('--https');

/**
 * Resolve clean directory URLs in `vite preview` (e.g. /about -> /about/index.html,
 * /editor -> /editor/index.html) before Vite's SPA fallback rewrites them to /index.html.
 */
function previewCleanRoutesPlugin(): Plugin {
  return {
    name: 'preview-clean-routes',
    configurePreviewServer(server) {
      const distDir = path.resolve(__dirname, 'dist');
      server.middlewares.use((req, _res, next) => {
        if ((req.method === 'GET' || req.method === 'HEAD') && req.url) {
          const [rawPath, query] = req.url.split('?');
          const cleanPath = rawPath.replace(/\/+$/, '') || '/';
          if (cleanPath !== '/' && !path.extname(cleanPath)) {
            const candidate = path.join(distDir, cleanPath.slice(1), 'index.html');
            if (fs.existsSync(candidate)) {
              req.url = `${cleanPath}/index.html${query ? `?${query}` : ''}`;
            }
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    previewCleanRoutesPlugin(),
    ...(isMobileHttps ? [basicSsl()] : []),
  ],
  server: {
    host: isMobileHttps ? '0.0.0.0' : undefined,
  },
  preview: {
    host: isMobileHttps ? '0.0.0.0' : undefined,
  },
  test: {
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    cssTarget: 'es2022',
    outDir: 'dist',
    manifest: true,
    sourcemap: false,
    cssMinify: 'lightningcss',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('pdfjs-dist')) {
            return 'pdfjs';
          }
          if (id.includes('pdf-lib')) {
            return 'pdf-lib';
          }
          if (id.includes('lucide-react')) {
            return 'lucide';
          }
          if (id.includes('jszip')) {
            return 'jszip';
          }
          if (id.includes('react-router') || id.includes('@remix-run')) {
            return 'router';
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: ['pdfjs-dist', 'pdf-lib', 'jszip', 'idb-keyval'],
  },
});
