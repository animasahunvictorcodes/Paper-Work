# Paper Work — Production Deployment & Rollback Runbook (cPanel / Apache)

**Version**: 1.1.0  
**Target Environment**: cPanel Shared / VPS Hosting, Apache 2.4+  
**Architecture**: Fully Static Client-Side Application (HTML5, WebAssembly, Web Workers, SSG Pre-rendered Routes)

---

## 1. Pre-Deployment Verification

Before uploading any build to production, run the unified verification command locally:

```bash
# Runs TypeScript typecheck, Vitest test suite (60 tests), production SSG build, and bundle budget check
npm run verify
```

Ensure output ends with:
`✓ All assets and pre-rendered routes are strictly within performance budgets.`

---

## 2. Production Build Output Contents

Running `npm run build` generates the `dist/` directory containing:

```
dist/
├── index.html                   # Static pre-rendered landing page (SSG)
├── 404.html                     # Custom 404 error page
├── sitemap.xml                  # Canonical sitemap listing all routes
├── robots.txt                   # Standard crawler directives
├── .htaccess                    # Hardened Apache / cPanel server configuration
├── manifest.json                # PWA Web App Manifest
├── sw.js                        # Offline service worker cache script
├── favicon.svg                  # Vector application icon
├── [tool-slug]/index.html       # 14 static pre-rendered tool pages (e.g. merge-pdf/)
├── editor/index.html            # Pre-rendered client-side editor shell
├── assets/
│   ├── index-[hash].js          # Marketing route entry bundle (<= 480 KB)
│   ├── EditorPage-[hash].js     # Lazy-loaded editor chunk (<= 480 KB)
│   ├── pdfjs-[hash].js          # Lazy-loaded PDF engine chunk
│   ├── pdf-lib-[hash].js        # Lazy-loaded PDF manipulation chunk
│   ├── pdf.worker.min-[hash].mjs# PDF.js Web Worker script
│   └── index-[hash].css         # Main stylesheet (<= 100 KB)
└── .well-known/
    └── security.txt             # RFC 9116 security contact declaration
```

---

## 3. Step-by-Step cPanel Deployment Guide

### Method A: cPanel File Manager (Recommended)
1. In your local terminal, package the `dist/` folder into a ZIP archive:
   ```bash
   cd dist && zip -r ../paperwork-v1.1.0.zip . && cd ..
   ```
2. Log into your **cPanel Dashboard** and open **File Manager**.
3. Navigate to your document root (typically `public_html/` or your subdomain folder).
4. **Create a Backup for One-Step Rollback**:
   - If a previous version is already deployed, select all existing files and move them into a backup directory named `public_html_backup/` (or rename `public_html` to `public_html.bak`).
5. Click **Upload** in the cPanel toolbar and upload `paperwork-v1.1.0.zip`.
6. Select the uploaded ZIP file in File Manager and click **Extract**.
7. Confirm that the hidden files (specifically `.htaccess` and `.well-known/security.txt`) were extracted:
   - In cPanel File Manager, click **Settings** (top right) $\to$ check **Show Hidden Files (dotfiles)** $\to$ Save.
8. Delete `paperwork-v1.1.0.zip` to save storage.

### Method B: SFTP / rsync Direct Deployment
```bash
# Deploy via rsync with remote backup
ssh user@your-cpanel-server.com "cp -r public_html public_html_bak"
rsync -avz --delete dist/ user@your-cpanel-server.com:public_html/
```

---

## 4. One-Step Rollback Procedure

If any issue is detected after deployment:

### In cPanel File Manager:
1. Delete or rename the broken `public_html/` directory.
2. Rename `public_html_bak` (or `public_html_backup/`) back to `public_html/`.
3. Clear your browser cache and reload. Rollback is instant.

### Via SSH CLI:
```bash
mv public_html public_html_failed && mv public_html_bak public_html
```

---

## 5. Post-Deployment Smoke Verification

Run the automated smoke testing script against your deployed domain:

```bash
# Execute health checks against live site
node scripts/smoke-test.mjs https://paperwork.app
```

The script verifies:
1. `GET /`: Pre-rendered HTML loads with status 200 and `viewport-fit=cover`.
2. `GET /editor`: Editor shell returns status 200.
3. `GET /merge-pdf`: Pre-rendered tool page returns status 200.
4. `GET /nonexistent-route-xyz`: Returns genuine HTTP 404 (via `.htaccess` `ErrorDocument 404`).
5. `GET /sitemap.xml`: Accessible and valid XML.
6. `GET /robots.txt`: Accessible with `User-agent: *` and `Sitemap:`.
7. `GET /manifest.json`: Accessible with `theme_color: #c53a27`.
8. `GET /sw.js`: Accessible with `no-cache` response header.
9. `GET /.well-known/security.txt`: RFC 9116 security declaration present.
