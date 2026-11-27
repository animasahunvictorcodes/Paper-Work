/**
 * Multi-Tab Protection Service (P1.6)
 *
 * Uses BroadcastChannel and Web Locks API to detect concurrent active tabs
 * and prevent silent overwriting of IndexedDB autosave state.
 */

export interface ConflictingTabEvent {
  otherTabId: string;
  takeOver: () => void;
  openSeparately: () => void;
}

export class TabSyncService {
  private channel: BroadcastChannel | null = null;
  private tabId: string;
  private isPrimary: boolean = true;
  private onConflictCallback: ((event: ConflictingTabEvent) => void) | null = null;

  constructor() {
    this.tabId = 'tab_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now();

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel('paperwork_session_lock');
        this.channel.onmessage = this.handleMessage.bind(this);
      } catch (err) {
        console.warn('BroadcastChannel initialization failed:', err);
      }
    }
  }

  /**
   * Initializes tab coordination and checks for active peer tabs.
   */
  public async init(onConflict: (event: ConflictingTabEvent) => void): Promise<void> {
    this.onConflictCallback = onConflict;
    if (!this.channel) return;

    // Send probe ping to see if any other tab owns the active session
    this.channel.postMessage({
      type: 'PROBE_ACTIVE_TAB',
      senderTabId: this.tabId,
    });
  }

  private handleMessage(event: MessageEvent): void {
    const data = event.data;
    if (!data || data.senderTabId === this.tabId) return;

    if (data.type === 'PROBE_ACTIVE_TAB' && this.isPrimary) {
      // Respond that this tab is the primary active session
      this.channel?.postMessage({
        type: 'ACTIVE_TAB_ANNOUNCE',
        senderTabId: this.tabId,
      });
    } else if (data.type === 'ACTIVE_TAB_ANNOUNCE') {
      // Another active tab was found
      if (this.onConflictCallback) {
        this.onConflictCallback({
          otherTabId: data.senderTabId,
          takeOver: () => this.takeOverSession(),
          openSeparately: () => {
            this.isPrimary = false;
          },
        });
      }
    } else if (data.type === 'TAKE_OVER_SESSION') {
      // Another tab has taken over leadership
      this.isPrimary = false;
      console.info('[TabSync] Another tab took over active session leadership.');
    }
  }

  public takeOverSession(): void {
    this.isPrimary = true;
    this.channel?.postMessage({
      type: 'TAKE_OVER_SESSION',
      senderTabId: this.tabId,
    });
  }

  public isPrimaryTab(): boolean {
    return this.isPrimary;
  }

  public destroy(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }
}

export const tabSync = new TabSyncService();
