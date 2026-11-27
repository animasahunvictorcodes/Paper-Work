/**
 * Modal & Sheet History Stack Coordinator (Requirement P4.1)
 *
 * Ensures that pressing the Android system Back button or performing
 * the iOS Safari swipe-back gesture closes the topmost open modal or bottom
 * sheet instead of navigating away from the web application or losing unsaved edits.
 */

import { useEffect, useRef } from 'react';

type CloseCallback = () => void;

interface ModalStackEntry {
  id: string;
  close: CloseCallback;
}

class ModalHistoryCoordinator {
  private stack: ModalStackEntry[] = [];
  private isHandlingPop = false;
  private programmaticPops = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', this.onPopState);
    }
  }

  private onPopState = (event: PopStateEvent) => {
    // If this popstate was triggered by a programmatic dismiss() call, ignore it so it doesn't pop new modals
    if (this.programmaticPops > 0) {
      this.programmaticPops--;
      return;
    }

    // If we have open modals on the stack (hardware back gesture)
    if (this.stack.length > 0) {
      this.isHandlingPop = true;
      const topModal = this.stack.pop();
      if (topModal) {
        try {
          topModal.close();
        } catch (err) {
          console.error('[ModalHistory] Error closing top modal:', err);
        }
      }
      // Reset popping flag after current call stack drains
      setTimeout(() => {
        this.isHandlingPop = false;
      }, 50);
    }
  };

  /**
   * Pushes a modal or sheet onto the history stack.
   * Also pushes a history entry into browser history so back button can intercept.
   */
  public push(id: string, close: CloseCallback): void {
    if (typeof window === 'undefined') return;

    // Filter out if already registered to avoid duplicates
    this.stack = this.stack.filter((item) => item.id !== id);
    this.stack.push({ id, close });

    // Push dummy history entry
    window.history.pushState(
      {
        paperwork_modal: id,
        timestamp: Date.now(),
      },
      ''
    );
  }

  /**
   * Called when a modal is closed by UI button, backdrop click, or ESC key.
   * Cleans up the stack and removes the corresponding history entry if not already popped.
   */
  public dismiss(id: string): void {
    if (typeof window === 'undefined') return;

    const index = this.stack.findIndex((item) => item.id === id);
    if (index !== -1) {
      this.stack.splice(index, 1);

      // If dismissed by UI action rather than hardware back button popstate
      if (!this.isHandlingPop) {
        try {
          this.programmaticPops++;
          window.history.back();
        } catch {
          this.programmaticPops = Math.max(0, this.programmaticPops - 1);
        }
      }
    }
  }

  public getDepth(): number {
    return this.stack.length;
  }

  public clear(): void {
    this.stack = [];
    this.isHandlingPop = false;
    this.programmaticPops = 0;
  }
}

export const modalHistory = new ModalHistoryCoordinator();

/**
 * React hook to bind an active modal/sheet state to browser history back button.
 */
export function useModalHistory(isOpen: boolean, onClose: () => void, modalId: string) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      modalHistory.push(modalId, () => {
        onCloseRef.current();
      });

      return () => {
        modalHistory.dismiss(modalId);
      };
    }
  }, [isOpen, modalId]);
}
