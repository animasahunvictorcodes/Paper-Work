/**
 * Centralized Render Scheduler (Requirement A.2).
 * Implements priority queuing, concurrency limits (2 desktop / 1 mobile),
 * cancelation (RenderTask.cancel()), and scroll calm debouncing (~100ms).
 */

export type TaskPriority = 'high' | 'normal' | 'low';

export interface ScheduledTask<T> {
  id: string;
  priority: TaskPriority;
  execute: (signal: AbortSignal) => Promise<T>;
  onSuccess?: (result: T) => void;
  onError?: (err: any) => void;
  abortController: AbortController;
  cancelled: boolean;
  queuedAt: number;
}

class RenderScheduler {
  private queue: ScheduledTask<any>[] = [];
  private activeTasks = new Map<string, ScheduledTask<any>>();
  private activeCount = 0;
  private maxConcurrency: number;
  private isScrollingFast = false;
  private scrollCalmTimer: any = null;

  constructor() {
    const isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    const isLowMem =
      typeof navigator !== 'undefined' &&
      'deviceMemory' in navigator &&
      (navigator as any).deviceMemory <= 4;

    this.maxConcurrency = isMobile || isLowMem ? 1 : 2;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.processQueue();
        }
      });
    }
  }

  public setConcurrency(limit: number) {
    this.maxConcurrency = Math.max(1, limit);
    this.processQueue();
  }

  public getConcurrency(): number {
    return this.maxConcurrency;
  }

  public getQueueLength(): number {
    return this.queue.length;
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  /**
   * Notifies the scheduler of active scrolling.
   * Pauses non-essential thumbnail tasks during fast scrolling and resumes ~100ms after calm.
   */
  public notifyScroll(): void {
    this.isScrollingFast = true;
    if (this.scrollCalmTimer) {
      clearTimeout(this.scrollCalmTimer);
    }
    this.scrollCalmTimer = setTimeout(() => {
      this.isScrollingFast = false;
      this.scrollCalmTimer = null;
      this.processQueue();
    }, 100);
  }

  public isCalm(): boolean {
    return !this.isScrollingFast;
  }

  /**
   * Schedules an asynchronous render task.
   */
  public schedule<T>(
    id: string,
    priority: TaskPriority,
    execute: (signal: AbortSignal) => Promise<T>,
    onSuccess?: (res: T) => void,
    onError?: (err: any) => void
  ): () => void {
    // If a task with this id already exists, cancel it first
    this.cancel(id);

    const abortController = new AbortController();
    const task: ScheduledTask<T> = {
      id,
      priority,
      execute,
      onSuccess,
      onError,
      abortController,
      cancelled: false,
      queuedAt: performance.now(),
    };

    // Insert task into priority queue
    // High priority always sits before Normal, Normal before Low
    if (priority === 'high') {
      const firstNonHigh = this.queue.findIndex((t) => t.priority !== 'high');
      if (firstNonHigh === -1) {
        this.queue.push(task);
      } else {
        this.queue.splice(firstNonHigh, 0, task);
      }
    } else if (priority === 'normal') {
      const firstLow = this.queue.findIndex((t) => t.priority === 'low');
      if (firstLow === -1) {
        this.queue.push(task);
      } else {
        this.queue.splice(firstLow, 0, task);
      }
    } else {
      this.queue.push(task);
    }

    this.processQueue();

    // Return cancel function
    return () => this.cancel(id);
  }

  /**
   * Cancels a queued or active task by id.
   */
  public cancel(id: string): void {
    // 1. Remove from pending queue
    const idx = this.queue.findIndex((t) => t.id === id);
    if (idx !== -1) {
      const [removed] = this.queue.splice(idx, 1);
      removed.cancelled = true;
      try {
        removed.abortController.abort();
      } catch {}
      return;
    }

    // 2. Cancel matching active task if in-flight
    const active = this.activeTasks.get(id);
    if (active) {
      active.cancelled = true;
      try {
        active.abortController.abort();
      } catch {}
    }
  }

  /**
   * Cancels all tasks matching a prefix (e.g. 'thumb_')
   */
  public cancelTasksByPrefix(prefix: string): void {
    this.queue = this.queue.filter((t) => {
      if (t.id.startsWith(prefix)) {
        t.cancelled = true;
        try {
          t.abortController.abort();
        } catch {}
        return false;
      }
      return true;
    });

    for (const [id, active] of this.activeTasks) {
      if (id.startsWith(prefix)) {
        active.cancelled = true;
        try {
          active.abortController.abort();
        } catch {}
      }
    }
  }

  public clearQueue(): void {
    for (const t of this.queue) {
      t.cancelled = true;
      try {
        t.abortController.abort();
      } catch {}
    }
    this.queue = [];
  }

  private processQueue(): void {
    // Pause queue processing when tab is hidden to save battery & thermal (P4.4)
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    if (this.activeCount >= this.maxConcurrency || this.queue.length === 0) {
      return;
    }

    // If scrolling fast, only allow high priority (main page canvas) tasks
    if (this.isScrollingFast) {
      const highIdx = this.queue.findIndex((t) => t.priority === 'high');
      if (highIdx === -1) return;
      const [task] = this.queue.splice(highIdx, 1);
      this.runTask(task);
      return;
    }

    const task = this.queue.shift();
    if (!task) return;

    if (task.cancelled) {
      this.processQueue();
      return;
    }

    this.runTask(task);
  }

  private async runTask(task: ScheduledTask<any>): Promise<void> {
    this.activeCount++;
    this.activeTasks.set(task.id, task);
    try {
      if (!task.cancelled) {
        const result = await task.execute(task.abortController.signal);
        if (!task.cancelled && task.onSuccess) {
          task.onSuccess(result);
        }
      }
    } catch (err: any) {
      if (!task.cancelled && err?.name !== 'AbortError' && err?.name !== 'RenderingCancelledException') {
        if (task.onError) task.onError(err);
      }
    } finally {
      this.activeTasks.delete(task.id);
      this.activeCount--;
      this.processQueue();
    }
  }
}

export const renderScheduler = new RenderScheduler();
