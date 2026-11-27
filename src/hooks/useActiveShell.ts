import { useSyncExternalStore } from 'react';

/**
 * Requirement M1.1: Shell selection by matchMedia, not user-agent:
 * - Phone shell when width < 768px, OR when pointer is coarse AND height < 500px (landscape phone).
 * - Tablets (768px to 1180px) and desktops use the desktop shell.
 */
export const PHONE_MEDIA_QUERY = '(max-width: 767px), ((pointer: coarse) and (max-height: 500px))';

export function getActiveShell(): 'phone' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  try {
    return window.matchMedia(PHONE_MEDIA_QUERY).matches ? 'phone' : 'desktop';
  } catch {
    return window.innerWidth < 768 ? 'phone' : 'desktop';
  }
}

function subscribeShell(callback: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {};
  }
  const mql = window.matchMedia(PHONE_MEDIA_QUERY);
  if (mql.addEventListener) {
    mql.addEventListener('change', callback);
    return () => mql.removeEventListener('change', callback);
  }
  mql.addListener(callback);
  return () => mql.removeListener(callback);
}

function getServerShell(): 'phone' | 'desktop' {
  return 'desktop';
}

export function useActiveShell(): 'phone' | 'desktop' {
  return useSyncExternalStore(subscribeShell, getActiveShell, getServerShell);
}
