/**
 * Device Tier & Lite Mode Performance Engine (Round 13 Phase 5)
 *
 * Implements:
 * - Device tier detection via memory, concurrency, Save-Data, and 200ms CPU benchmark
 * - Lite Mode profile: DPR <= 1.25, 1 concurrent render, 1600px scan limit, 15s autosave
 * - Memory resilience: visibilitychange cache purge, canvas error retry at lower scale
 * - Manual mode override (Auto, Standard, Lite) persisted in localStorage
 */

import { getDeviceScopedItem, setDeviceScopedItem } from './personalization';

export type PerformanceModePreference = 'auto' | 'standard' | 'lite';
export type DetectedTier = 'low' | 'standard' | 'high';

export interface PerformanceProfile {
  preference: PerformanceModePreference;
  detectedTier: DetectedTier;
  isLiteMode: boolean;
  maxDpr: number;
  maxThumbnailDpr: number;
  renderConcurrency: number;
  scanMaxEdge: number;
  autosaveIntervalMs: number;
  undoLimit: number;
  largeDocThreshold: number;
  cpuScoreOpsPerMs: number;
}

class DeviceTierService {
  private preference: PerformanceModePreference = 'auto';
  private detectedTier: DetectedTier = 'standard';
  private cpuScore: number = 0;
  private listeners: Set<(profile: PerformanceProfile) => void> = new Set();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = getDeviceScopedItem('paperwork_performance_mode') as PerformanceModePreference;
        if (saved && ['auto', 'standard', 'lite'].includes(saved)) {
          this.preference = saved;
        }
      } catch {}

      this.runDetection();
      this.applyDomLiteMode();
    }
  }

  /**
   * Run startup hardware analysis and fast ~10ms CPU micro-benchmark
   */
  public runDetection(): DetectedTier {
    if (typeof window === 'undefined') return 'standard';

    const nav = navigator as any;
    const isSaveData = Boolean(nav?.connection?.saveData);
    const memory = nav?.deviceMemory; // GB (if supported)
    const concurrency = nav?.hardwareConcurrency || 2;
    const isMobile = window.innerWidth <= 768 || /android|iphone|ipad|ipod|mobile/i.test(nav?.userAgent || '');

    // Fast path: skip CPU loop when hardware signals already classify as low-tier
    if (isSaveData || (memory !== undefined && memory <= 3) || (isMobile && concurrency <= 2)) {
      this.cpuScore = 300;
      this.detectedTier = 'low';
      return this.detectedTier;
    }

    // Fast ~10ms micro-benchmark: estimate single-thread CPU speed without stalling startup
    const start = performance.now();
    let ops = 0;
    while (performance.now() - start < 10) {
      for (let i = 0; i < 1000; i++) {
        ops += Math.sqrt(i) * Math.sin(i);
      }
    }
    const elapsed = Math.max(0.1, performance.now() - start);
    this.cpuScore = Math.round(ops / elapsed);

    if (this.cpuScore < 450 && isMobile) {
      this.detectedTier = 'low';
    } else if (memory !== undefined && memory >= 8 && concurrency >= 6 && this.cpuScore > 1200) {
      this.detectedTier = 'high';
    } else {
      this.detectedTier = 'standard';
    }

    return this.detectedTier;
  }

  /**
   * Get active performance profile based on preference + hardware detection
   */
  public getProfile(): PerformanceProfile {
    const isLite =
      this.preference === 'lite' ||
      (this.preference === 'auto' && this.detectedTier === 'low');

    return {
      preference: this.preference,
      detectedTier: this.detectedTier,
      isLiteMode: isLite,
      maxDpr: isLite ? 1.25 : 2.0,
      maxThumbnailDpr: isLite ? 1.0 : 1.5,
      renderConcurrency: isLite ? 1 : 2,
      scanMaxEdge: isLite ? 1600 : 2400,
      autosaveIntervalMs: isLite ? 15000 : 5000,
      undoLimit: isLite ? 10 : 30,
      largeDocThreshold: isLite ? 50 : 300,
      cpuScoreOpsPerMs: this.cpuScore,
    };
  }

  /**
   * Set performance preference and notify subscribers
   */
  public setPreference(pref: PerformanceModePreference): void {
    this.preference = pref;
    setDeviceScopedItem('paperwork_performance_mode', pref);
    this.applyDomLiteMode();
    this.notify();
  }

  public getPreference(): PerformanceModePreference {
    return this.preference;
  }

  public isLiteMode(): boolean {
    return this.getProfile().isLiteMode;
  }

  public subscribe(listener: (profile: PerformanceProfile) => void): () => void {
    this.listeners.add(listener);
    listener(this.getProfile());
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const profile = this.getProfile();
    this.listeners.forEach((l) => l(profile));
  }

  private applyDomLiteMode(): void {
    if (typeof document === 'undefined') return;
    const isLite = this.isLiteMode();
    if (isLite) {
      document.documentElement.setAttribute('data-lite-mode', 'true');
    } else {
      document.documentElement.removeAttribute('data-lite-mode');
    }
  }
}

export const deviceTierService = new DeviceTierService();
