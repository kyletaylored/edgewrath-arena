/**
 * Debug mode: a player setting (in the pause menu) that shows diagnostic
 * overlays, such as the load status over models converted from code, and the
 * pause menu's test tools (jump to a stage, skip to the champion). It's off by
 * default and remembered between sessions. Tapping the title five times
 * turns it on or off from the title screen.
 *
 * A run that used a test tool is a debug run: its scores stay off the local
 * and global leaderboards and out of the class bests, until a fresh run starts
 * from stage 1.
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
let debugRun = false;
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function debugModeOn() {
  return on;
}

export function setDebugMode(next: boolean) {
  on = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {}
  notify();
}

export function useDebugMode(): boolean {
  return useSyncExternalStore(subscribe, () => on, () => on);
}

/** Marks the current run as a debug run (a stage jump or a champion skip was used). */
export function markDebugRun() {
  debugRun = true;
  notify();
}

/** A fresh run from stage 1 is a normal run again. */
export function clearDebugRun() {
  if (!debugRun) return;
  debugRun = false;
  notify();
}

/** Whether the current run used a test tool, so its scores shouldn't be submitted. */
export function isDebugRun() {
  return debugRun;
}

export function useDebugRun(): boolean {
  return useSyncExternalStore(subscribe, () => debugRun, () => debugRun);
}

const TAPS_TO_TOGGLE = 5;
const TAP_WINDOW_MS = 2500;
let taps: number[] = [];

/** Counts a tap on the title; five within a couple of seconds toggles debug mode. Returns true when it toggled. */
export function tapTitleForDebug() {
  const now = Date.now();
  taps = taps.filter((t) => now - t < TAP_WINDOW_MS);
  taps.push(now);
  if (taps.length < TAPS_TO_TOGGLE) return false;
  taps = [];
  setDebugMode(!on);
  return true;
}
