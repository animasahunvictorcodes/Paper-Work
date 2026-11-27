import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.resolve(rootDir, 'public');

const localAppData = process.env.LOCALAPPDATA || '';
const installedChromium = path.join(
  localAppData,
  'ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe'
);

const launchOptions = { headless: true };
if (fs.existsSync(installedChromium)) {
  launchOptions.executablePath = installedChromium;
}

const svgContent = fs.readFileSync(path.join(publicDir, 'favicon.svg'), 'utf8');

async function generateIcons() {
  console.log('Generating PWA Icons...');
  const browser = await chromium.launch(launchOptions);

  const targets = [
    { name: 'icon-192.png', size: 192, padding: 16, bg: '#faf9f6', radius: 32 },
    { name: 'icon-512.png', size: 512, padding: 48, bg: '#faf9f6', radius: 88 },
    { name: 'icon-maskable-512.png', size: 512, padding: 96, bg: '#faf9f6', radius: 0 },
    { name: 'apple-touch-icon.png', size: 180, padding: 20, bg: '#faf9f6', radius: 0 },
  ];

  for (const target of targets) {
    const page = await browser.newPage({
      viewport: { width: target.size, height: target.size },
      deviceScaleFactor: 1,
    });

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              width: ${target.size}px;
              height: ${target.size}px;
              display: flex;
              align-items: center;
              justify-content: center;
              background-color: ${target.bg};
              border-radius: ${target.radius}px;
              overflow: hidden;
            }
            .mascot-container {
              width: ${target.size - target.padding * 2}px;
              height: ${target.size - target.padding * 2}px;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            svg {
              width: 100%;
              height: 100%;
            }
          </style>
        </head>
        <body>
          <div class="mascot-container">
            ${svgContent}
          </div>
        </body>
      </html>
    `;

    await page.setContent(html);
    const dest = path.join(publicDir, target.name);
    await page.screenshot({ path: dest, omitBackground: target.radius > 0 });
    console.log(`✓ Generated ${target.name} (${target.size}x${target.size})`);
    await page.close();
  }

  await browser.close();
  console.log('All PWA icons generated successfully.');
}

generateIcons().catch((err) => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
