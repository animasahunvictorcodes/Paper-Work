import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\HP\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('http://localhost:4173/');
  const items = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')).map(el => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        tag: el.tagName,
        id: el.id,
        cls: typeof el.className === 'string' ? el.className.slice(0, 50) : '',
        text: el.innerText ? el.innerText.trim().slice(0, 30) : '',
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        disp: style.display,
        vis: style.visibility
      };
    }).filter(i => (i.w < 44 || i.h < 44) && i.w > 0 && i.h > 0 && i.disp !== 'none' && i.vis !== 'hidden');
  });
  console.log(JSON.stringify(items, null, 2));
  await browser.close();
}

main().catch(console.error);
