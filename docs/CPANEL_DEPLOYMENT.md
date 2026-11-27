# cPanel Deployment Guide for Paper Work

This guide outlines how to deploy Paper Work to any cPanel, Apache, or LiteSpeed web hosting account using the pre-built `cpanel-paperwork.zip` package.

---

## 1. Overview & Architecture

Paper Work is a **100% client-side web application**. It runs entirely in the user's browser via WebAssembly and Web Workers.
- **Zero backend dependencies**: No Node.js server, Python, PHP, or database required on your host.
- **Pure static hosting**: Runs on standard Apache or LiteSpeed shared hosting, VPS, or dedicated servers.
- **Pre-rendered SEO pages**: 31 landing and tool pages are pre-rendered into static HTML files for instant loading and perfect search engine indexing.
- **cPanel-optimized `.htaccess`**: Pre-configured with:
  - ES module MIME types (`.mjs` for PDF.js workers)
  - WebAssembly MIME types (`.wasm` for local OCR and image filters)
  - Gzip / Deflate compression for ultra-fast asset transfer
  - Immutable 1-year caching for hashed assets, zero caching for Service Worker (`sw.js`)
  - Reverse-proxy-safe HTTPS enforcement (prevents redirect loops behind Cloudflare or cPanel SSL proxies)
  - SPA URL rewrites for `/editor` and clean 404 handling

---

## 2. Package Details

| Property | Value |
|---|---|
| **Archive File** | `cpanel-paperwork.zip` (located in the project root) |
| **Target Directory** | `public_html/` (for root domain) or `public_html/subfolder/` (for subdomains) |
| **Extracted Structure** | Root-level files (`index.html`, `.htaccess`, `sw.js`, `manifest.json`, `assets/`, etc.) |

---

## 3. Step-by-Step Deployment via cPanel File Manager

### Step 1: Generate or Locate the Deployment Archive
To generate the latest deployment package, run:
```bash
npm run build:cpanel
```
This builds the production assets, runs the pre-render pipeline, validates budget compliance, and generates `cpanel-paperwork.zip`.

### Step 2: Enable Hidden Files in cPanel File Manager
1. Log in to your **cPanel dashboard**.
2. Under the **Files** section, click **File Manager**.
3. In the top-right corner of File Manager, click **Settings**.
4. Check the box for **"Show Hidden Files (dotfiles)"** and click **Save**.
   *(This ensures the critical `.htaccess` file is visible after extraction).*

### Step 3: Navigate to Your Document Root
- **For your main domain**: Double-click `public_html`.
  *(If you have old files or an existing "default.html" / "index.php" from your hosting provider, move them to a backup folder or remove them).*
- **For a subdomain or addon domain** (e.g. `pdf.yourdomain.com`): Double-click the document root directory assigned to that domain (typically `public_html/pdf` or similar).

### Step 4: Upload the ZIP Package
1. In the top toolbar of File Manager, click **Upload**.
2. Drag and drop `cpanel-paperwork.zip` (or click **Select File** and choose `cpanel-paperwork.zip`).
3. Wait until the progress bar turns green (100% complete).
4. Click the link at the bottom: **"Go Back to /public_html"**.

### Step 5: Extract the Archive
1. In the file list, select `cpanel-paperwork.zip`.
2. Click **Extract** in the top toolbar (or right-click the file and select **Extract**).
3. In the extraction dialog, ensure the path is set to `/public_html` (or your chosen document root) and click **Extract Files**.
4. Click **Close** when extraction completes.
5. *(Optional)* Select `cpanel-paperwork.zip` and click **Delete** (check "Skip the trash and permanently delete the files") to free up disk space.

### Step 6: Verify Root Files
Verify that the following files appear directly inside your document root:
- `.htaccess` *(critical for routing, MIME types, and security headers)*
- `index.html` *(main landing page)*
- `editor/` *(contains `index.html` for the studio editor)*
- `assets/` *(contains compiled JS, CSS, and worker chunks)*
- `manifest.json` *(PWA manifest)*
- `sw.js` *(PWA service worker)*
- `favicon.svg`
- `robots.txt` and `sitemap.xml`

---

## 4. Alternative: Deploy via FTP / SFTP

If you prefer using an FTP client (such as FileZilla, Cyberduck, or WinSCP):
1. Extract `cpanel-paperwork.zip` locally on your computer.
2. Connect to your server via FTP/SFTP using your cPanel credentials.
3. Open the `public_html/` directory on the remote server.
4. Upload all extracted files and folders directly into `public_html/`.
   *(Ensure hidden files like `.htaccess` are uploaded).*

---

## 5. SSL & HTTPS Verification

Paper Work features offline PWA capabilities, camera scanning, and clipboard integration, all of which **require an active HTTPS connection** in modern browsers.

1. In cPanel, navigate to **Security** -> **SSL/TLS Status**.
2. Ensure your domain has an active SSL certificate (such as cPanel AutoSSL or Let's Encrypt).
3. The included `.htaccess` file automatically redirects all HTTP traffic to HTTPS while avoiding redirect loops behind reverse proxies (like Cloudflare or LiteSpeed cache).

---

## 6. Post-Deployment Verification Checklist

After extracting, open your website in a browser and verify:

1. **Homepage**: Visit `https://yourdomain.com/` — should load instantly with all styles and mascot animations intact.
2. **Editor**: Visit `https://yourdomain.com/editor` — should open the full private editor workspace.
3. **Direct Tool URLs**: Visit `https://yourdomain.com/compress-pdf` or `https://yourdomain.com/sign-pdf` — should load the pre-rendered tool page.
4. **PWA Installation**: In Chrome / Edge / mobile Safari, look for the install icon or banner.
5. **Offline Air-Gap Mode**: Turn on Airplane Mode (or sever network in DevTools Network tab -> "Offline") and refresh `https://yourdomain.com/editor` — the application should remain 100% operational with the `[Offline Mode]` status badge.
6. **Zero-Egress Security**: Open Browser DevTools (<kbd>F12</kbd>) -> **Network** tab, upload and edit a PDF, and confirm that zero outbound network requests transmit document data.
