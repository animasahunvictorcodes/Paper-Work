/**
 * Toast Notification & Queue Manager (Requirement M0.4)
 *
 * Enforces:
 * - Transient messages sit fixed above the bottom nav (bottom-[calc(4rem+env(safe-area-inset-bottom,0px))])
 * - Never push or shift page/canvas layout
 * - Auto-dismiss after 5 seconds by default
 * - Clean queuing and dismissal
 */

export interface ToastAction {
  label: string;
  onClick: () => void;
  accent?: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  durationMs?: number; // Defaults to 5000ms
  action?: ToastAction;
  dismissible?: boolean;
  createdAt: number;
}

type ToastListener = (toasts: ToastItem[]) => void;

class ToastManager {
  private toasts: ToastItem[] = [];
  private listeners: Set<ToastListener> = new Set();
  private timers: Map<string, any> = new Map();

  public getToasts(): ToastItem[] {
    return [...this.toasts];
  }

  public subscribe(listener: ToastListener): () => void {
    this.listeners.add(listener);
    listener(this.getToasts());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const current = this.getToasts();
    for (const listener of this.listeners) {
      try {
        listener(current);
      } catch (err) {
        console.error('Error notifying toast listener:', err);
      }
    }
  }

  public show(
    optionsOrMessage: string | (Omit<ToastItem, 'createdAt' | 'id'> & { id?: string }),
    type?: ToastItem['type']
  ): string {
    const options = typeof optionsOrMessage === 'string'
      ? { message: optionsOrMessage, type: type || 'info' }
      : optionsOrMessage;

    const id = options.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const durationMs = options.durationMs !== undefined ? options.durationMs : 5000;
    const dismissible = options.dismissible !== undefined ? options.dismissible : true;

    // Clear existing timer if replacing
    if (this.timers.has(id)) {
      clearTimeout(this.timers.get(id));
      this.timers.delete(id);
    }

    const item: ToastItem = {
      ...options,
      id,
      durationMs,
      dismissible,
      createdAt: Date.now(),
    };

    // Keep up to 3 toasts visible at a time to prevent viewport occlusion
    const existingIndex = this.toasts.findIndex((t) => t.id === id);
    if (existingIndex >= 0) {
      this.toasts[existingIndex] = item;
    } else {
      this.toasts.push(item);
      if (this.toasts.length > 3) {
        const oldest = this.toasts.shift();
        if (oldest && this.timers.has(oldest.id)) {
          clearTimeout(this.timers.get(oldest.id));
          this.timers.delete(oldest.id);
        }
      }
    }

    // Schedule auto-dismiss (default 5000ms)
    if (durationMs > 0) {
      const timer = setTimeout(() => {
        this.dismiss(id);
      }, durationMs);
      this.timers.set(id, timer);
    }

    this.notify();
    return id;
  }

  public info(message: string, durationMs?: number): string {
    return this.show({ message, type: 'info', durationMs });
  }

  public success(message: string, durationMs?: number): string {
    return this.show({ message, type: 'success', durationMs });
  }

  public error(message: string, durationMs?: number): string {
    return this.show({ message, type: 'error', durationMs });
  }

  public dismiss(id: string): void {
    if (this.timers.has(id)) {
      clearTimeout(this.timers.get(id));
      this.timers.delete(id);
    }
    const prevLen = this.toasts.length;
    this.toasts = this.toasts.filter((t) => t.id !== id);
    if (this.toasts.length !== prevLen) {
      this.notify();
    }
  }

  public clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.toasts = [];
    this.notify();
  }
}

export const toastManager = new ToastManager();
