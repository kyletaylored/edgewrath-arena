/**
 * Particle fire (and frost) for the whole game, drawn by fireFxView.tsx in a single draw call.
 * Like classic additive particle fire: hundreds of soft round sprites rise, drift in the wind and
 * fade, each tinted a little differently, and where they pile up they add up to a hot bright core.
 * The palette picks fire (yellow core, orange, red edges), frost (white core, cyan, deep blue) or
 * smoke (soft greys, with no bright core).
 *
 * - Fire shots (the Wizard's fireballs, the Pocket Dragon Cannon, the dragon's breath) are found by
 *   colour, so the fight code needs no extra fields: each one streams particles behind it as it
 *   flies and bursts where it lands. Shots in FROST_BLUE do the same in frost.
 * - fireBurst and fireSparks are here; fireRing (a full circle of flame), fireLane and fireBreath
 *   (a flamethrower stream) are in fireFxEffects.ts. Pieces come from a fixed pool: nothing is
 *   allocated while the fight runs.
 * - Steady flames (braziers, torches) are <FireFlame /> in fireFxView.tsx.
 */

import {getQuality} from './quality';

/** The colour the game gives fire: shots and sparks in it are drawn as flames. */
export const FIRE_ORANGE = '#f97316';
/** Shots in this colour are drawn as frost. */
export const FROST_BLUE = '#a5f3fc';
/** The Pocket Dragon Cannon's shot colour (an exploding shot from the hero). */
const CANNON_RED = '#ef4444';

export const FIRE = 0;
export const FROST = 1;
export const SMOKE = 2;
export type Palette = typeof FIRE | typeof FROST | typeof SMOKE;

export interface FireShot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  scale: number;
  color: string;
  explosive: boolean;
}

/** Which palette a shot burns in, or -1 if it isn't a fire or frost shot. */
export function shotPalette(p: FireShot): number {
  if (p.color === FIRE_ORANGE || (p.explosive && p.fromPlayer && p.color === CANNON_RED)) return FIRE;
  return p.color === FROST_BLUE ? FROST : -1;
}

export function isFireShot(p: FireShot) {
  return shotPalette(p) >= 0;
}

// Kinds of sprite: a soft flame particle, a small bright spark, a glow on the ground, a halo.
export const FLAME = 0;
export const EMBER = 1;
export const POOL = 2;
export const HALO = 3;

// One record per pooled piece, `STRIDE` floats each.
export const STRIDE = 16;
export const PX = 0;
export const PY = 1;
export const PZ = 2;
export const VX = 3;
export const VY = 4;
export const VZ = 5;
export const AGE = 6;
export const LIFE = 7;
export const W0 = 8;
export const W1 = 9;
export const PAL = 10;
export const HEAT0 = 11;
export const HEAT1 = 12;
export const KIND = 13;
export const DELAY = 14;
export const RISE = 15;
export const PIECES = 1600;
export const pieces = new Float32Array(PIECES * STRIDE);
let cursor = 0;
let live = 0;
let pal: number = FIRE;

/** Share of the usual particles to spawn: lower on the Potato tier. */
export const fireDetail = {rate: 1, high: true};

export function readFireDetail() {
  const potato = getQuality().tier === 'potato';
  fireDetail.rate = potato ? 0.4 : 1;
  fireDetail.high = !potato;
}

export function fireLive() {
  return live;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * One piece in the current palette: w0 to w1 across and heat h0 to h1 over its life, rising at
 * `rise` (frost sinks a little instead). The palette slot also carries a random tint.
 */
export function piece(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, w0: number, w1: number, h0: number, h1: number, rise = 2) {
  if (live >= PIECES) return -1;
  let i = -1;
  for (let n = 0; n < PIECES; n++) {
    const k = (cursor + n) % PIECES;
    if (pieces[k * STRIDE + LIFE] <= 0) {
      i = k;
      break;
    }
  }
  if (i < 0) return -1;
  cursor = (i + 1) % PIECES;
  live++;
  const o = i * STRIDE;
  pieces[o + PX] = x;
  pieces[o + PY] = y;
  pieces[o + PZ] = z;
  pieces[o + VX] = vx;
  pieces[o + VY] = vy;
  pieces[o + VZ] = vz;
  pieces[o + AGE] = 0;
  pieces[o + LIFE] = life;
  pieces[o + W0] = w0;
  pieces[o + W1] = w1;
  pieces[o + PAL] = pal + Math.random() * 0.98;
  pieces[o + HEAT0] = h0;
  pieces[o + HEAT1] = h1;
  pieces[o + KIND] = kind;
  pieces[o + DELAY] = 0;
  pieces[o + RISE] = pal === FROST ? rise * -0.25 : rise;
  return o;
}

export function spark(x: number, y: number, z: number, speed: number) {
  const a = Math.random() * Math.PI * 2;
  const s = speed * rnd(0.3, 1);
  piece(EMBER, x, y, z, Math.cos(a) * s, rnd(1.5, 4.5), Math.sin(a) * s, rnd(0.4, 0.9), rnd(0.07, 0.12), 0.03, 1, 0.4, -1.5);
}

/** Sets the palette for the pieces spawned next (the view's steady flames use it too). */
export function firePalette(palette: Palette) {
  readFireDetail();
  pal = palette;
}

/** A ball of flame bursting out from (x, y, z) to about `r` away, with sparks and a flash on the ground. */
export function fireBurst(x: number, y: number, z: number, r: number, count = 10, palette: Palette = FIRE) {
  firePalette(palette);
  const n = Math.max(6, Math.round(count * 4 * fireDetail.rate));
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = r * rnd(0.6, 3);
    piece(FLAME, x, y * rnd(0.5, 1), z, Math.cos(a) * s, rnd(0.5, 3.5), Math.sin(a) * s, rnd(0.3, 0.6), 0.35 + r * rnd(0.35, 0.55), 0.08, 1, 0, 4);
  }
  for (let k = 0; k < n / 3; k++) spark(x, y, z, 2 + r * 2.5);
  piece(POOL, x, 0.03, z, 0, 0, 0, 0.5, r * 2.2, r * 3, 1, 0.3, 0);
  if (fireDetail.high) piece(HALO, x, y, z, 0, 0, 0, 0.25, r * 1.6, r * 2.6, 1, 0.5, 0);
}

/** A puff of grey smoke billowing out from (x, y, z) to about `r` away and drifting up as it fades. */
export function smokePuff(x: number, y: number, z: number, r: number, count = 10) {
  firePalette(SMOKE);
  const n = Math.max(6, Math.round(count * 3 * fireDetail.rate));
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = r * rnd(0.5, 1.6);
    piece(FLAME, x + Math.cos(a) * 0.3, y * rnd(0.3, 1.1), z + Math.sin(a) * 0.3, Math.cos(a) * s, rnd(0.2, 1.4), Math.sin(a) * s, rnd(0.55, 0.95), 0.5 + r * rnd(0.2, 0.35), 0.9 + r * rnd(0.3, 0.5), 1, 0, 0.8);
  }
}

/** A puff of flame and sparks in place of the old fire-coloured spark cubes. */
export function fireSparks(x: number, y: number, z: number, count: number, speed: number, size: number, palette: Palette = FIRE) {
  firePalette(palette);
  const n = Math.max(2, Math.round(count * 1.5 * fireDetail.rate));
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * rnd(0.1, 0.5);
    piece(FLAME, x, y, z, Math.cos(a) * s, rnd(1, 2.5), Math.sin(a) * s, rnd(0.25, 0.45), size * rnd(2.5, 4), size * 0.3, 1, 0, 4);
  }
  for (let k = 0; k < n / 2; k++) spark(x, y, z, speed * 0.6);
}

// --- Fire shots ---

/** The shots being drawn: set each frame by stepFireFx, read by the view. */
export const fireShots: {list: readonly FireShot[]} = {list: []};
const MAX_WATCH = 256;
const wasPal = new Int8Array(MAX_WATCH).fill(-1);
const last = new Float32Array(MAX_WATCH * 4);
const trailAcc = new Float32Array(MAX_WATCH);
let lastStep = 0;

/** Streams each fire shot's trail and bursts it where it lands (fireFxEffects.ts calls this each frame). */
export function watchFireShots(dt: number, shots: readonly FireShot[]) {
  readFireDetail();
  fireShots.list = shots;
  // After a pause in the fight (the round intro clears every shot), forget what was flying.
  const now = performance.now();
  const fresh = now - lastStep > 250;
  lastStep = now;
  const n = Math.min(shots.length, MAX_WATCH);
  for (let i = 0; i < n; i++) {
    const p = shots[i];
    const sp = p.active ? shotPalette(p) : -1;
    const was = wasPal[i];
    if (was >= 0 && sp < 0 && !fresh) {
      const big = last[i * 4 + 3] < 0;
      const life = Math.abs(last[i * 4 + 3]);
      // A shot that stopped with life left hit something; one that ran out just fizzles.
      if (life > 0.05) fireBurst(last[i * 4], last[i * 4 + 1], last[i * 4 + 2], big ? 3.6 : 0.9, big ? 24 : 8, was as Palette);
      else fireBurst(last[i * 4], last[i * 4 + 1], last[i * 4 + 2], 0.4, 3, was as Palette);
    }
    wasPal[i] = sp;
    if (sp < 0) continue;
    last[i * 4] = p.x;
    last[i * 4 + 1] = p.y;
    last[i * 4 + 2] = p.z;
    last[i * 4 + 3] = p.explosive ? -p.life : p.life;
    // The trail: particles shed from the head that hang in the air, rise and cool as it flies on.
    pal = sp;
    const s = p.scale;
    trailAcc[i] += dt * 240 * fireDetail.rate * (live > PIECES * 0.8 ? 0.3 : 1);
    for (; trailAcc[i] >= 1; trailAcc[i]--) {
      const a = Math.random() * Math.PI * 2;
      const j = s * rnd(0, 0.6);
      piece(FLAME, p.x + Math.cos(a) * j, p.y + rnd(-0.5, 0.5) * s, p.z + Math.sin(a) * j, p.vx * 0.08 + rnd(-0.4, 0.4), rnd(0.3, 1.2), p.vz * 0.08 + rnd(-0.4, 0.4), rnd(0.22, 0.4), s * rnd(1.8, 2.6), s * 0.2, 1, 0, 4);
    }
    if (Math.random() < dt * 10 * fireDetail.rate) spark(p.x, p.y, p.z, 1.5);
  }
}


let gust = 0;

/** Moves and ages every piece; the view calls this each frame, so fire keeps burning in menus too. */
export function ageFireFx(dt: number) {
  if (live === 0) return;
  gust += dt;
  let count = 0;
  const drag = Math.max(0, 1 - 2.2 * dt);
  for (let i = 0; i < PIECES; i++) {
    const o = i * STRIDE;
    if (pieces[o + LIFE] <= 0) continue;
    pieces[o + AGE] += dt;
    if (pieces[o + AGE] >= pieces[o + DELAY] + pieces[o + LIFE]) {
      pieces[o + LIFE] = 0;
      continue;
    }
    count++;
    if (pieces[o + AGE] < pieces[o + DELAY]) continue;
    const y = pieces[o + PY];
    // A little wind that wanders with height and time, so the flames flicker and lick.
    const seed = pieces[o + PAL];
    pieces[o + VX] = pieces[o + VX] * drag + Math.sin(y * 2.3 + gust * 3.1 + seed * 6) * 2.2 * dt;
    pieces[o + VZ] = pieces[o + VZ] * drag + Math.cos(y * 1.9 + gust * 2.7 + seed * 4) * 2.2 * dt;
    pieces[o + VY] += pieces[o + RISE] * dt;
    pieces[o + PX] += pieces[o + VX] * dt;
    pieces[o + PY] = Math.max(0.03, y + pieces[o + VY] * dt);
    pieces[o + PZ] += pieces[o + VZ] * dt;
  }
  live = count;
}

export function clearFirePool() {
  for (let i = 0; i < PIECES; i++) pieces[i * STRIDE + LIFE] = 0;
  wasPal.fill(-1);
  trailAcc.fill(0);
  fireShots.list = [];
  live = 0;
}