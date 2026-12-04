/**
 * Typed client for offloading heavy PDF operations to pdfProcessor.worker.ts
 * with Transferable ArrayBuffers, progress reporting, AbortSignal cancellation,
 * and automatic main-thread fallback when Web Workers are unavailable.
 */

import type { PdfWorkerRequest, PdfWorkerResponse } from '../workers/pdfProcessor.worker';
import type { PasswordProtectOptions } from './passwordProtectService';

interface PendingTask {
  resolve: (bytes: Uint8Array) => void;
  reject: (err: Error) => void;
  onProgress?: (pct: number, message: string) => void;
}

class PdfWorkerClient {
  private worker: Worker | null = null;
  private pending = new Map<string, PendingTask>();
  private seq = 0;

  private canUseWorker(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof Worker !== 'undefined'
    );
  }

  private getWorker(): Worker | null {
    if (!this.canUseWorker()) return null;
    if (this.worker) return this.worker;

    try {
      const w = new Worker(new URL('../workers/pdfProcessor.worker.ts', import.meta.url), {
        type: 'module',
      });
      w.onmessage = (ev: MessageEvent<PdfWorkerResponse>) => {
        const msg = ev.data;
        const task = this.pending.get(msg.id);
        if (!task) return;

        if (msg.type === 'progress') {
          task.onProgress?.(msg.pct, msg.message);
        } else if (msg.type === 'result') {
          this.pending.delete(msg.id);
          task.resolve(new Uint8Array(msg.pdfBytes));
        } else if (msg.type === 'error') {
          this.pending.delete(msg.id);
          task.reject(new Error(msg.message));
        }
      };
      w.onerror = (ev) => {
        const err = new Error(ev.message || 'PDF worker failed');
        for (const [, task] of this.pending) {
          task.reject(err);
        }
        this.pending.clear();
        this.terminateWorker();
      };
      this.worker = w;
      return w;
    } catch {
      return null;
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  private runTask(
    buildReq: (id: string, transferBuf: ArrayBuffer) => PdfWorkerRequest,
    inputBytes: Uint8Array,
    options?: {
      signal?: AbortSignal;
      onProgress?: (pct: number, message: string) => void;
    }
  ): Promise<Uint8Array> | null {
    if (options?.signal?.aborted) {
      return Promise.reject(new Error('Operation cancelled'));
    }

    const w = this.getWorker();
    if (!w) return null;

    const id = `pw-worker-${++this.seq}`;
    const copy = new Uint8Array(new ArrayBuffer(inputBytes.byteLength));
    copy.set(inputBytes);

    return new Promise<Uint8Array>((resolve, reject) => {
      const onAbort = () => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          // Terminate worker to immediately halt CPU-bound loops on cancellation
          this.terminateWorker();
          reject(new Error('Operation cancelled'));
        }
      };

      if (options?.signal) {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      this.pending.set(id, {
        resolve: (bytes) => {
          options?.signal?.removeEventListener('abort', onAbort);
          resolve(bytes);
        },
        reject: (err) => {
          options?.signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
        onProgress: options?.onProgress,
      });

      const req = buildReq(id, copy.buffer);
      w.postMessage(req, [copy.buffer]);
    });
  }

  async encryptPdf(
    pdfBytes: Uint8Array,
    options: PasswordProtectOptions,
    workerOpts?: {
      signal?: AbortSignal;
      onProgress?: (pct: number, message: string) => void;
      fallback: () => Promise<Uint8Array>;
    }
  ): Promise<Uint8Array> {
    const task = this.runTask(
      (id, buf) => ({ id, type: 'encrypt', pdfBytes: buf, options }),
      pdfBytes,
      workerOpts
    );
    if (!task) {
      return workerOpts ? workerOpts.fallback() : Promise.reject(new Error('No fallback'));
    }
    try {
      return await task;
    } catch (err) {
      if (err instanceof Error && err.message === 'Operation cancelled') throw err;
      return workerOpts ? workerOpts.fallback() : Promise.reject(err);
    }
  }

  async unlockPdfVector(
    pdfBytes: Uint8Array,
    password: string,
    workerOpts?: {
      signal?: AbortSignal;
      onProgress?: (pct: number, message: string) => void;
      fallback: () => Promise<Uint8Array>;
    }
  ): Promise<Uint8Array> {
    const task = this.runTask(
      (id, buf) => ({ id, type: 'unlockVector', pdfBytes: buf, password }),
      pdfBytes,
      workerOpts
    );
    if (!task) {
      return workerOpts ? workerOpts.fallback() : Promise.reject(new Error('No fallback'));
    }
    try {
      return await task;
    } catch (err) {
      if (err instanceof Error && err.message === 'Operation cancelled') throw err;
      // Preserve incorrect password errors without falling back unnecessarily
      if (err instanceof Error && err.message === 'Incorrect password') throw err;
      return workerOpts ? workerOpts.fallback() : Promise.reject(err);
    }
  }

  async optimizePdf(
    pdfBytes: Uint8Array,
    opts: {
      recompressImages?: boolean;
      maxDim?: number;
      quality?: number;
      signal?: AbortSignal;
      onProgress?: (pct: number, message: string) => void;
      fallback: () => Promise<Uint8Array>;
    }
  ): Promise<Uint8Array> {
    const task = this.runTask(
      (id, buf) => ({
        id,
        type: 'optimizePdf',
        pdfBytes: buf,
        recompressImages: opts.recompressImages,
        maxDim: opts.maxDim,
        quality: opts.quality,
      }),
      pdfBytes,
      opts
    );
    if (!task) {
      return opts.fallback();
    }
    try {
      return await task;
    } catch (err) {
      if (err instanceof Error && err.message === 'Operation cancelled') throw err;
      return opts.fallback();
    }
  }
}

export const pdfWorkerClient = new PdfWorkerClient();
