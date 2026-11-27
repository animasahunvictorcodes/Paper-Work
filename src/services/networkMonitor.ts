/**
 * Truthful Network Egress Monitor
 * Intercepts window.fetch, XMLHttpRequest, and navigator.sendBeacon to measure real outgoing bytes.
 * Since Paper Work runs entirely client-side, this counter stays at 0 B unless network requests occur.
 */

type Listener = (bytes: number) => void;

class NetworkMonitor {
  private bytesSent = 0;
  private listeners: Set<Listener> = new Set();
  private initialized = false;

  constructor() {
    this.init();
  }

  public init() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    const self = this;

    // 1. Intercept window.fetch
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
      try {
        const input = args[0];
        const init = args[1];
        let bytes = 0;

        if (init?.body) {
          bytes += self.measurePayloadSize(init.body);
        } else if (input instanceof Request && (input as any).body) {
          // If body is already attached to Request
          try {
            const clone = input.clone();
            const buffer = await clone.arrayBuffer();
            bytes += buffer.byteLength;
          } catch {
            // Stream might already be used
          }
        }

        if (bytes > 0) {
          self.addBytes(bytes);
        }
      } catch (err) {
        console.warn('NetworkMonitor fetch error:', err);
      }

      return originalFetch.apply(this, args);
    };

    // 2. Intercept XMLHttpRequest
    const originalXhrOpen = XMLHttpRequest.prototype.open;
    const originalXhrSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (...args: any[]) {
      return originalXhrOpen.apply(this, args as any);
    };

    XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
      if (body) {
        const bytes = self.measurePayloadSize(body);
        if (bytes > 0) {
          self.addBytes(bytes);
        }
      }
      return originalXhrSend.apply(this, arguments as any);
    };

    // 3. Intercept navigator.sendBeacon
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const originalSendBeacon = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = function (url: string | URL, data?: BodyInit | null) {
        if (data) {
          const bytes = self.measurePayloadSize(data);
          if (bytes > 0) {
            self.addBytes(bytes);
          }
        }
        return originalSendBeacon(url, data);
      };
    }
  }

  private measurePayloadSize(payload: any): number {
    if (!payload) return 0;
    if (typeof payload === 'string') {
      return new Blob([payload]).size;
    }
    if (payload instanceof Blob) {
      return payload.size;
    }
    if (payload instanceof ArrayBuffer) {
      return payload.byteLength;
    }
    if (ArrayBuffer.isView(payload)) {
      return payload.byteLength;
    }
    if (typeof FormData !== 'undefined' && payload instanceof FormData) {
      // Approximate FormData size
      let size = 0;
      payload.forEach((value) => {
        if (typeof value === 'string') {
          size += new Blob([value]).size;
        } else if (value instanceof Blob) {
          size += value.size;
        }
      });
      return size;
    }
    if (typeof URLSearchParams !== 'undefined' && payload instanceof URLSearchParams) {
      return new Blob([payload.toString()]).size;
    }
    return 0;
  }

  public addBytes(bytes: number) {
    if (bytes <= 0) return;
    this.bytesSent += bytes;
    this.notify();
  }

  public getBytesSent(): number {
    return this.bytesSent;
  }

  public formatBytes(): string {
    if (this.bytesSent === 0) return '0 B';
    if (this.bytesSent < 1024) return `${this.bytesSent} B`;
    if (this.bytesSent < 1024 * 1024) return `${(this.bytesSent / 1024).toFixed(1)} KB`;
    return `${(this.bytesSent / (1024 * 1024)).toFixed(2)} MB`;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.bytesSent);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) {
      listener(this.bytesSent);
    }
  }

  public reset() {
    this.bytesSent = 0;
    this.notify();
  }
}

export const networkMonitor = new NetworkMonitor();
