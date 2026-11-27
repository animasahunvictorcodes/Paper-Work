/**
 * Browser Capabilities & Feature Detection Engine (Requirement P4.2 & 0.6)
 *
 * Supported Browser Matrix:
 * - Desktop: Chrome (latest 2), Edge (latest 2), Firefox (latest 2), Safari (latest 2)
 * - Mobile: iOS Safari (16.0+) and Android Chrome (latest)
 *
 * Graceful Degradation Matrix for Optional Capabilities (0.6):
 * 1. WebGPU / Built-in AI
 * 2. Camera
 * 3. WebAssembly
 * 4. Web Worker
 * 5. Persistent Storage
 * 6. Web Share
 * 7. Clipboard API
 * 8. Screen Orientation Lock
 * 9. Fullscreen API
 * 10. PWA Install Prompt
 * 11. WakeLock API
 */

export interface DegradationCapability {
  id: string;
  name: string;
  isAvailable: boolean;
  fallbackDescription: string;
  userMessage: string;
}

export interface BrowserCapabilities {
  wasm: boolean;
  offscreenCanvas: boolean;
  createImageBitmap: boolean;
  webWorkers: boolean;
  indexedDB: boolean;
  webLocks: boolean;
  fileSystemAccess: boolean;
  webGpuOrAi: boolean;
  camera: boolean;
  webShare: boolean;
  clipboard: boolean;
  screenOrientationLock: boolean;
  fullscreen: boolean;
  wakeLock: boolean;
  deviceMemory: number | undefined;
  hardwareConcurrency: number;
  maxCanvasPixels: number;
  isIOS: boolean;
  isSafari: boolean;
  isMobile: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  inAppBrowserName: string | null;
}

export function detectInAppBrowser(ua: string): { isInApp: boolean; name: string | null } {
  if (!ua) return { isInApp: false, name: null };
  if (/FBAV|FBAN|FB_IAB/i.test(ua)) return { isInApp: true, name: 'Facebook' };
  if (/Instagram/i.test(ua)) return { isInApp: true, name: 'Instagram' };
  if (/musical_ly|ByteLocale|TikTok/i.test(ua)) return { isInApp: true, name: 'TikTok' };
  if (/Snapchat/i.test(ua)) return { isInApp: true, name: 'Snapchat' };
  if (/Line\//i.test(ua)) return { isInApp: true, name: 'Line' };
  if (/MicroMessenger/i.test(ua)) return { isInApp: true, name: 'WeChat' };
  if (/Twitter|X-IAB/i.test(ua)) return { isInApp: true, name: 'Twitter' };
  return { isInApp: false, name: null };
}

export interface CompatibilityReport {
  isFullySupported: boolean;
  isPartiallySupported: boolean;
  criticalErrors: string[];
  warnings: string[];
  capabilities: BrowserCapabilities;
  degradationMatrix: DegradationCapability[];
}

export class BrowserFeatureDetector {
  private static cachedReport: CompatibilityReport | null = null;

  public static getCapabilities(): BrowserCapabilities {
    const isClient = typeof window !== 'undefined';
    const nav = isClient ? window.navigator : undefined;
    const ua = nav?.userAgent || '';

    const isIOS = isClient && (/iPad|iPhone|iPod/.test(ua) || (nav?.platform === 'MacIntel' && nav?.maxTouchPoints > 1));
    const isSafari = isClient && (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua));
    const isCoarse = isClient && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
    const isMobile = isClient && (isCoarse || (window.innerWidth ? window.innerWidth < 768 : false) || isIOS);

    const wasm = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
    const offscreenCanvas = typeof OffscreenCanvas !== 'undefined';
    const createImageBitmapSupported = typeof createImageBitmap === 'function';
    const webWorkers = typeof Worker !== 'undefined';
    let idbSupported = false;
    try {
      idbSupported = typeof indexedDB !== 'undefined' && indexedDB !== null;
    } catch {
      idbSupported = false;
    }
    const webLocks = typeof navigator !== 'undefined' && 'locks' in navigator;
    const fileSystemAccess = typeof window !== 'undefined' && 'showOpenFilePicker' in window;
    const webGpuOrAi = typeof window !== 'undefined' && ('ai' in window || Boolean(nav && 'gpu' in nav));
    const camera = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
    const webShare = typeof navigator !== 'undefined' && 'share' in navigator;
    const clipboard = typeof navigator !== 'undefined' && 'clipboard' in navigator;
    const screenOrientationLock = typeof screen !== 'undefined' && 'orientation' in screen && 'lock' in (screen.orientation as any);
    const fullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled || (document as any).webkitFullscreenEnabled);
    const wakeLock = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

    const deviceMemory = typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? (navigator as any).deviceMemory
      : undefined;
    const hardwareConcurrency = typeof navigator !== 'undefined' && 'hardwareConcurrency' in navigator
      ? navigator.hardwareConcurrency || 2
      : 2;

    // Standard iOS Safari limit is 16,777,216 pixels (~4096 x 4096)
    const maxCanvasPixels = isIOS ? 16_000_000 : 32_000_000;

    const isAndroid = isClient && /Android/i.test(ua);
    const inApp = detectInAppBrowser(ua);

    return {
      wasm,
      offscreenCanvas,
      createImageBitmap: createImageBitmapSupported,
      webWorkers,
      indexedDB: idbSupported,
      webLocks,
      fileSystemAccess,
      webGpuOrAi,
      camera,
      webShare,
      clipboard,
      screenOrientationLock,
      fullscreen,
      wakeLock,
      deviceMemory,
      hardwareConcurrency,
      maxCanvasPixels,
      isIOS,
      isSafari,
      isMobile,
      isAndroid,
      isInAppBrowser: inApp.isInApp,
      inAppBrowserName: inApp.name,
    };
  }

  public static getDegradationMatrix(): DegradationCapability[] {
    const caps = this.getCapabilities();

    return [
      {
        id: 'webgpu_ai',
        name: 'WebGPU / Chrome Built-in AI',
        isAvailable: caps.webGpuOrAi,
        fallbackDescription: 'Local ONNX/WASM lightweight regex text search fallback',
        userMessage: 'Using lightweight offline processing for instant document queries.',
      },
      {
        id: 'camera',
        name: 'Device Camera Scanner',
        isAvailable: caps.camera,
        fallbackDescription: 'File picker fallback with image input capture',
        userMessage: 'Camera access unavailable. Select an existing photo from your device.',
      },
      {
        id: 'wasm',
        name: 'WebAssembly (WASM)',
        isAvailable: caps.wasm,
        fallbackDescription: 'Pure-JS PDF structure decoder fallback',
        userMessage: 'Standard JavaScript engine active for document operations.',
      },
      {
        id: 'worker',
        name: 'Web Workers',
        isAvailable: caps.webWorkers,
        fallbackDescription: 'Main-thread chunked time-sliced execution',
        userMessage: 'Background processing disabled; tasks run directly in current tab.',
      },
      {
        id: 'persistent_storage',
        name: 'Persistent Storage',
        isAvailable: typeof navigator !== 'undefined' && 'storage' in navigator,
        fallbackDescription: 'Temporary IndexedDB session persistence with export reminders',
        userMessage: 'Browser storage active. Export your documents when done to save them permanently.',
      },
      {
        id: 'web_share',
        name: 'Web Share API',
        isAvailable: caps.webShare,
        fallbackDescription: 'Direct browser download fallback and link copy',
        userMessage: 'Share sheet unavailable. Document will download directly to your device.',
      },
      {
        id: 'clipboard',
        name: 'Clipboard API',
        isAvailable: caps.clipboard,
        fallbackDescription: 'Hidden textarea copy selection fallback',
        userMessage: 'Direct clipboard blocked. Please use standard Ctrl+C / Cmd+C shortcuts.',
      },
      {
        id: 'orientation_lock',
        name: 'Screen Orientation Lock',
        isAvailable: caps.screenOrientationLock,
        fallbackDescription: 'Fluid CSS media query responsive adaptation',
        userMessage: 'Orientation lock not supported; layout adapts fluidly to your screen.',
      },
      {
        id: 'fullscreen',
        name: 'Fullscreen API',
        isAvailable: caps.fullscreen,
        fallbackDescription: 'Maximize document canvas to 100dvh dynamic viewport',
        userMessage: 'Fullscreen unavailable; viewing area expanded to maximum browser size.',
      },
      {
        id: 'pwa_install',
        name: 'PWA Install Prompt',
        isAvailable: typeof window !== 'undefined' && 'BeforeInstallPromptEvent' in window,
        fallbackDescription: 'Manual browser menu "Add to Home Screen" instructions',
        userMessage: 'To install Paper Work, tap your browser menu and choose "Add to Home Screen".',
      },
      {
        id: 'wake_lock',
        name: 'Screen WakeLock',
        isAvailable: caps.wakeLock,
        fallbackDescription: 'Graceful silent degradation with standard system screen timeout',
        userMessage: 'Screen wake lock unavailable; display will sleep normally.',
      },
    ];
  }

  public static audit(): CompatibilityReport {
    if (this.cachedReport) return this.cachedReport;

    const capabilities = this.getCapabilities();
    const degradationMatrix = this.getDegradationMatrix();
    const criticalErrors: string[] = [];
    const warnings: string[] = [];

    // Critical requirements
    if (!capabilities.wasm) {
      criticalErrors.push('Your browser cannot run local PDF operations. Please update to a modern browser.');
    }
    if (!capabilities.webWorkers) {
      criticalErrors.push('Background processing is disabled in this browser. Please check browser settings.');
    }

    // Secure context check (Requirement M0.2)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      const hostname = window.location?.hostname || '';
      const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
      if (!isLocalhost) {
        warnings.push("This page isn't using HTTPS, so offline mode, camera and session protection are turned off.");
      }
    }

    const report: CompatibilityReport = {
      isFullySupported: criticalErrors.length === 0 && warnings.length === 0,
      isPartiallySupported: criticalErrors.length === 0 && warnings.length > 0,
      criticalErrors,
      warnings,
      capabilities,
      degradationMatrix,
    };

    this.cachedReport = report;
    return report;
  }
}
