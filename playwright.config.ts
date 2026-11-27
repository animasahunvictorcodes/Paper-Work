import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E Multi-Viewport Configuration (Requirement P5.1)
 *
 * Matrix:
 * - Mobile: 320 (iPhone SE min), 360 (Android low), 390 (iPhone 14/15), 430 (iPhone Pro Max)
 * - Tablet: 768 (iPad Mini / Portrait tablet), 1024 (iPad Landscape)
 * - Desktop: 1280 (Small laptop), 1310 (Critical toolbar collapse boundary), 1440 (Standard desktop), 1920 (Full HD)
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Desktop Viewports
    {
      name: 'desktop-1920-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'desktop-1440-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'desktop-1310-chromium-collapse-boundary',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1310, height: 800 } },
    },
    {
      name: 'desktop-1280-firefox',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'desktop-1024-safari',
      use: { ...devices['Desktop Safari'], viewport: { width: 1024, height: 768 } },
    },

    // Tablet Viewports
    {
      name: 'tablet-768-portrait',
      use: { ...devices['iPad Mini'], viewport: { width: 768, height: 1024 } },
    },

    // Mobile Viewports & Emulation
    {
      name: 'mobile-430-iphone-pro-max',
      use: { ...devices['iPhone 14 Pro Max'], viewport: { width: 430, height: 932 } },
    },
    {
      name: 'mobile-390-iphone-14',
      use: { ...devices['iPhone 14'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'mobile-360-pixel',
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 780 } },
    },
    {
      name: 'mobile-320-compact',
      use: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
