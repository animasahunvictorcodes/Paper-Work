/**
 * Frame Sampler & Fluidity Harness (Requirements 1.3 & F8)
 *
 * Samples requestAnimationFrame intervals and PerformanceObserver longtasks
 * to measure real-time interaction fluidity:
 * - p50 and p95 frame durations (ms)
 * - Dropped frame count and percentage (< 5% target)
 * - Longest main-thread task (<= 50ms target)
 * - Fluidity Rating: Smooth, OK, or Choppy
 */

export interface FluidityMetrics {
  sessionName: string;
  durationMs: number;
  totalFrames: number;
  fps: number;
  p50Ms: number;
  p95Ms: number;
  droppedFrames: number;
  droppedFramePct: number;
  longestTaskMs: number;
  longTaskCount: number;
  rating: 'Smooth' | 'OK' | 'Choppy';
}

const requestAnimFrame =
  typeof requestAnimationFrame !== 'undefined'
    ? requestAnimationFrame
    : (cb: FrameRequestCallback) => (setTimeout(() => cb(performance.now()), 16) as unknown as number);

const cancelAnimFrame =
  typeof cancelAnimationFrame !== 'undefined'
    ? cancelAnimationFrame
    : (id: number) => clearTimeout(id);

class FrameSampler {
  private isSampling = false;
  private sessionName = 'default';
  private frameTimestamps: number[] = [];
  private frameDurations: number[] = [];
  private longTasks: number[] = [];
  private rafId: number | null = null;
  private startTime = 0;
  private longTaskObserver: PerformanceObserver | null = null;

  constructor() {
    this.initLongTaskObserver();
  }

  private initLongTaskObserver(): void {
    if (typeof window !== 'undefined' && 'PerformanceObserver' in window) {
      try {
        this.longTaskObserver = new PerformanceObserver((entryList) => {
          if (!this.isSampling) return;
          for (const entry of entryList.getEntries()) {
            this.longTasks.push(entry.duration);
          }
        });
        this.longTaskObserver.observe({ entryTypes: ['longtask'] });
      } catch {
        // PerformanceObserver for longtask not supported (e.g. Safari / Firefox)
      }
    }
  }

  public startSampling(sessionName = 'session'): void {
    this.reset();
    this.sessionName = sessionName;
    this.isSampling = true;
    this.startTime = performance.now();

    let lastTimestamp = performance.now();

    const loop = (timestamp: number) => {
      if (!this.isSampling) return;

      const delta = timestamp - lastTimestamp;
      lastTimestamp = timestamp;

      this.frameTimestamps.push(timestamp);
      this.frameDurations.push(delta);

      this.rafId = requestAnimFrame(loop);
    };

    this.rafId = requestAnimFrame(loop);
  }

  public stopSampling(): FluidityMetrics {
    this.isSampling = false;
    if (this.rafId !== null) {
      cancelAnimFrame(this.rafId);
      this.rafId = null;
    }
    return this.getMetrics();
  }

  public getMetrics(): FluidityMetrics {
    const totalFrames = this.frameDurations.length;
    const durationMs = Math.round(performance.now() - this.startTime);

    if (totalFrames === 0) {
      return {
        sessionName: this.sessionName,
        durationMs: 0,
        totalFrames: 0,
        fps: 0,
        p50Ms: 0,
        p95Ms: 0,
        droppedFrames: 0,
        droppedFramePct: 0,
        longestTaskMs: 0,
        longTaskCount: 0,
        rating: 'OK',
      };
    }

    // Sort durations to compute percentiles
    const sorted = [...this.frameDurations].sort((a, b) => a - b);
    const p50Index = Math.floor(sorted.length * 0.5);
    const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));

    const p50Ms = Math.round(sorted[p50Index] * 10) / 10;
    const p95Ms = Math.round(sorted[p95Index] * 10) / 10;

    // Dropped frames: frame interval exceeding 20ms (aiming for 60Hz / 16.6ms)
    const droppedFrames = this.frameDurations.filter((d) => d > 20).length;
    const droppedFramePct = Math.round((droppedFrames / totalFrames) * 1000) / 10;

    const fps = durationMs > 0 ? Math.round((totalFrames / (durationMs / 1000)) * 10) / 10 : 0;
    const longestTaskMs = this.longTasks.length > 0 ? Math.round(Math.max(...this.longTasks)) : 0;

    // Fluidity Rating contract (Smooth: >= 55 FPS and <= 5% dropped; OK: >= 30 FPS; Choppy: < 30 FPS)
    let rating: 'Smooth' | 'OK' | 'Choppy' = 'Smooth';
    if (fps < 30 || droppedFramePct >= 15 || p95Ms > 33) {
      rating = 'Choppy';
    } else if (fps < 55 || droppedFramePct > 5 || p95Ms > 20) {
      rating = 'OK';
    }

    return {
      sessionName: this.sessionName,
      durationMs,
      totalFrames,
      fps,
      p50Ms,
      p95Ms,
      droppedFrames,
      droppedFramePct,
      longestTaskMs,
      longTaskCount: this.longTasks.length,
      rating,
    };
  }

  public reset(): void {
    if (this.rafId !== null) {
      cancelAnimFrame(this.rafId);
      this.rafId = null;
    }
    this.isSampling = false;
    this.frameTimestamps = [];
    this.frameDurations = [];
    this.longTasks = [];
    this.startTime = performance.now();
  }
}

export const frameSampler = new FrameSampler();
