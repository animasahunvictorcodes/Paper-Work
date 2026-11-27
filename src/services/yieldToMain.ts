/**
 * Cooperative scheduling helper for main-thread tasks (Requirement A.8).
 * Ensures long iterations yield to the browser within ~16ms to prevent frame drops.
 */

let channel: MessageChannel | null = null;

export async function yieldToMain(): Promise<void> {
  // 1. Native scheduler.yield() if supported
  if (typeof window !== 'undefined' && 'scheduler' in window && typeof (window as any).scheduler?.yield === 'function') {
    return (window as any).scheduler.yield();
  }

  // 2. High-performance MessageChannel fallback (no 4ms clamp of setTimeout)
  if (typeof MessageChannel !== 'undefined') {
    if (!channel) {
      channel = new MessageChannel();
    }
    return new Promise((resolve) => {
      channel!.port1.onmessage = () => resolve();
      channel!.port2.postMessage(null);
    });
  }

  // 3. Fallback for older environments
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Checks elapsed time against a budget (default 12ms) and yields if exceeded.
 */
export async function yieldIfExceeded(startTime: number, budgetMs = 12): Promise<number> {
  if (performance.now() - startTime >= budgetMs) {
    await yieldToMain();
    return performance.now();
  }
  return startTime;
}
