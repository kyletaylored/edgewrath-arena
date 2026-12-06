/**
 * The pool behind the special-move effects (specialFx.ts builds the effects, specialFxView.tsx
 * draws them): a fixed set of short-lived pieces, each one of a few shapes, that grow, turn,
 * drift and fade. Spawning reuses a free piece, so a burst allocates nothing.
 */

import * as THREE from 'three';
import {getQuality} from './quality';

export const FX_KINDS = ['ring', 'wave', 'disk', 'column', 'swirl', 'star', 'rune', 'streak'] as const;
export type FxKind = (typeof FX_KINDS)[number];
/** Most pieces of one shape on screen at once. */
export const FX_KIND_CAP = 24;
const POOL = 96;
// Height of each flat shape above the floor, so overlapping pieces don't flicker.
const KIND_Y: Record<FxKind, number> = {ring: 0.1, wave: 0.09, disk: 0.07, column: 0, swirl: 0, star: 0.11, rune: 0.12, streak: 0.13};

/** A champion's telegraph state, read each frame while its warning shows. */
export interface FxOwner {
  alive: boolean;
  telegraphTimer: number;
  telegraphMax: number;
}

export interface FxPiece {
  live: boolean;
  kind: FxKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** Turn rate around the vertical axis, radians per second. */
  spin: number;
  vx: number;
  vz: number;
  age: number;
  delay: number;
  life: number;
  /** Share of the life spent fading in. */
  fadeIn: number;
  /** Radius (or a streak's width) from start to end. */
  r0: number;
  r1: number;
  /** Height (or a streak's length) from start to end. */
  h0: number;
  h1: number;
  r: number;
  g: number;
  b: number;
  peak: number;
  flicker: boolean;
  /** Set for a champion's warning: it grows with the telegraph and ends when the move lands. */
  owner: FxOwner | null;
  /** Darkens what's under it towards the colour, instead of glowing. */
  tint: boolean;
}

const blank = (): FxPiece => ({
  live: false, kind: 'ring', x: 0, y: 0, z: 0, rotY: 0, spin: 0, vx: 0, vz: 0, age: 0, delay: 0, life: 1,
  fadeIn: 0, r0: 0, r1: 1, h0: 1, h1: 1, r: 1, g: 1, b: 1, peak: 1, flicker: false, owner: null, tint: false,
});

export const fxPieces: FxPiece[] = Array.from({length: POOL}, blank);
// Takes the writes for pieces skipped on the Potato tier or when the pool is full.
const sink = blank();
let liveCount = 0;
let lowDetail = false;
const col = new THREE.Color();

export function fxLive() {
  return liveCount;
}

export function emit(kind: FxKind, x: number, z: number, life: number, r0: number, r1: number, color: string, peak: number, detail = false): FxPiece {
  if (detail && lowDetail) return sink;
  let p: FxPiece | null = null;
  for (const q of fxPieces) {
    if (!q.live) {
      p = q;
      break;
    }
  }
  if (!p) return sink;
  liveCount++;
  col.set(color);
  p.live = true;
  p.kind = kind;
  p.x = x;
  p.y = KIND_Y[kind];
  p.z = z;
  p.rotY = Math.random() * Math.PI * 2;
  p.spin = 0;
  p.vx = 0;
  p.vz = 0;
  p.age = 0;
  p.delay = 0;
  p.life = life;
  p.fadeIn = 0;
  p.r0 = r0;
  p.r1 = r1;
  p.h0 = 1;
  p.h1 = 1;
  p.r = col.r;
  p.g = col.g;
  p.b = col.b;
  p.peak = peak;
  p.flicker = false;
  p.owner = null;
  p.tint = false;
  return p;
}

/** A tinted underlay (strength 0 to 1), so the effect reads on bright ground too. */
export function under(kind: FxKind, x: number, z: number, life: number, r0: number, r1: number, color: string, strength: number, detail = false) {
  const p = emit(kind, x, z, life, r0, r1, color, strength, detail);
  p.tint = true;
  p.y -= 0.004;
  return p;
}

/** A tinted copy of a piece, turning and drifting with it. */
export function shadowOf(p: FxPiece, color: string, strength: number) {
  if (!p.live) return sink;
  const u = under(p.kind, p.x, p.z, p.life, p.r0, p.r1, color, strength);
  u.rotY = p.rotY;
  u.spin = p.spin;
  u.vx = p.vx;
  u.vz = p.vz;
  u.h0 = p.h0;
  u.h1 = p.h1;
  u.delay = p.delay;
  u.fadeIn = p.fadeIn;
  u.owner = p.owner;
  return u;
}

/** Size and brightness of a piece right now, written by poseFx. */
export const fxPose = {radius: 0, height: 0, glow: 0};

export function poseFx(p: FxPiece) {
  let grow: number;
  let glow: number;
  if (p.owner) {
    const o = p.owner;
    grow = o.telegraphMax > 0 ? 1 - Math.max(0, o.telegraphTimer) / o.telegraphMax : 1;
    // Pulses faster as the move gets close.
    glow = p.peak * (0.45 + 0.55 * grow) * (0.8 + 0.2 * Math.sin(p.age * (8 + 22 * grow)));
  } else {
    const t = Math.min(1, (p.age - p.delay) / p.life);
    grow = 1 - (1 - t) * (1 - t) * (1 - t);
    if (t < p.fadeIn) glow = p.peak * (t / p.fadeIn);
    else {
      const f = 1 - (t - p.fadeIn) / (1 - p.fadeIn);
      glow = p.peak * f * (0.5 + 0.5 * f);
    }
  }
  if (p.flicker) glow *= 0.78 + 0.22 * Math.sin(p.age * 37 + p.x * 3.1);
  fxPose.radius = p.r0 + (p.r1 - p.r0) * grow;
  fxPose.height = p.h0 + (p.h1 - p.h0) * grow;
  fxPose.glow = glow;
}

/** Reads the quality tier: on Potato, pieces marked as detail are skipped. */
export function fxDetail() {
  lowDetail = getQuality().tier === 'potato';
}

/** Ages every piece and drops the finished ones. */
export function ageFx(dt: number) {
  if (liveCount === 0) return;
  let count = 0;
  for (const p of fxPieces) {
    if (!p.live) continue;
    p.age += dt;
    if (p.owner) {
      if (!p.owner.alive || p.owner.telegraphTimer <= 0) p.live = false;
    } else if (p.age >= p.delay + p.life) p.live = false;
    if (!p.live) continue;
    if (p.age >= p.delay) {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
    }
    count++;
  }
  liveCount = count;
}

export function clearFx() {
  for (const p of fxPieces) p.live = false;
  liveCount = 0;
}
