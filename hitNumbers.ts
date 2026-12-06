/**
 * Floating hit numbers: a fixed pool of small numbers that pop up over an enemy
 * when it takes a hit, drift upwards and fade (drawn by damageNumbersView.tsx).
 * Rapid hits on the same target merge into one number, hits off screen are
 * skipped, and when the pool is full the oldest number is reused. Players can
 * turn them off in the pause menu; the choice is remembered between sessions.
 */

import {useSyncExternalStore} from 'react';
import * as THREE from 'three';

/** How a number is drawn: a normal hit, a critical hit, a bee sting or a hit from Sir Bumbles. */
export type HitNumberStyle = 'hit' | 'crit' | 'bee' | 'ally';

export const HIT_NUMBER_CAP = 48;
/** Hits on the same target within this many seconds add onto one number. */
const MERGE_WINDOW = 0.12;

export interface HitNumber {
  live: boolean;
  x: number;
  y: number;
  z: number;
  amount: number;
  style: HitNumberStyle;
  targetId: string;
  age: number;
  life: number;
  /** Sideways offset in screen pixels, so numbers from one crowd don't stack exactly. */
  jitter: number;
  /** Seconds since the last merged hit, used for a small re-pop. */
  bump: number;
}

export const hitNumbers: HitNumber[] = Array.from({length: HIT_NUMBER_CAP}, () => ({
  live: false,
  x: 0,
  y: 0,
  z: 0,
  amount: 0,
  style: 'hit' as HitNumberStyle,
  targetId: '',
  age: 0,
  life: 1,
  jitter: 0,
  bump: 1,
}));

let liveCount = 0;
export function hitNumbersLive() {
  return liveCount;
}

// The view hands over the camera each frame so spawning can skip targets that are off screen.
let viewCamera: THREE.Camera | null = null;
const tmp = new THREE.Vector3();
export function setHitNumberCamera(camera: THREE.Camera | null) {
  viewCamera = camera;
}

function onScreen(x: number, y: number, z: number) {
  if (!viewCamera) return true;
  tmp.set(x, y, z).project(viewCamera);
  return tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
}

/** Shows a number over a target that just took a hit. Cheap: no allocation, no React state. */
export function pushHitNumber(
  x: number,
  y: number,
  z: number,
  amount: number,
  style: HitNumberStyle,
  targetId: string,
) {
  if (!enabled || amount <= 0) return;
  if (!onScreen(x, y, z)) return;

  // Merge into a fresh number already showing over this target.
  for (const n of hitNumbers) {
    if (n.live && n.targetId === targetId && n.age < MERGE_WINDOW && (n.style === style || style !== 'crit')) {
      n.amount += amount;
      n.x = x;
      n.z = z;
      n.bump = 0;
      return;
    }
  }

  let slot: HitNumber | null = null;
  let oldest: HitNumber = hitNumbers[0];
  for (const n of hitNumbers) {
    if (!n.live) {
      slot = n;
      break;
    }
    if (n.age / n.life > oldest.age / oldest.life) oldest = n;
  }
  if (!slot) slot = oldest;
  else liveCount++;

  slot.live = true;
  slot.x = x;
  slot.y = y;
  slot.z = z;
  slot.amount = amount;
  slot.style = style;
  slot.targetId = targetId;
  slot.age = 0;
  slot.life = style === 'crit' ? 1.05 : 0.8;
  slot.jitter = (Math.random() - 0.5) * 26;
  slot.bump = 1;
}

/** Ages every number; called once per frame by the view while the round runs. */
export function stepHitNumbers(dt: number) {
  if (liveCount === 0) return;
  let count = 0;
  for (const n of hitNumbers) {
    if (!n.live) continue;
    n.age += dt;
    n.bump += dt;
    if (n.age >= n.life) n.live = false;
    else count++;
  }
  liveCount = count;
}

export function clearHitNumbers() {
  for (const n of hitNumbers) n.live = false;
  liveCount = 0;
}

// --- Player setting: show hit numbers (on by default) ---

const STORAGE_KEY = 'edgewrath_hit_numbers_v1';

let enabled = (() => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
})();
const listeners = new Set<() => void>();

export function hitNumbersOn() {
  return enabled;
}

export function setHitNumbersOn(next: boolean) {
  enabled = next;
  if (!next) clearHitNumbers();
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {}
  for (const l of listeners) l();
}

export function useHitNumbersOn(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => enabled,
    () => enabled,
  );
}
