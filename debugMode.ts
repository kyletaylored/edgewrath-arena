/**
 * Debug mode: a player setting (in the pause menu) that shows diagnostic
 * overlays, such as the load status over models converted from code. It's
 * off by default and remembered between sessions.
 */

import {useSyncExternalStore} from 'react';

const STORAGE_KEY = 'edgewrath_debug_mode_v1';

let on = (() => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();
const listeners = new Set<() => void>();

export function debugModeOn() {
  return on;
}

export function setDebugMode(next: boolean) {
  on = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {}
  for (const l of listeners) l();
}

export function useDebugMode(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => on,
    () => on,
  );
}
