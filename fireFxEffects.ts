/**
 * The fire effects that keep burning for a while (pieces and drawing in fireFx.ts / fireFxView.tsx):
 * a full ring of fire, a strip of fire along a lane, and a flamethrower stream. Each is an emitter
 * from a fixed set that spawns particles every frame until it ends. stepFireFx and clearFireFx here
 * are what the fight loop calls.
 */

import {FIRE, fireDetail, firePalette, type FireShot, FLAME, type Palette, piece, POOL, spark, clearFirePool, watchFireShots} from './fireFx';
import {type FxOwner} from './fxPool';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type EmitKind = 'ring' | 'lane' | 'breath';
interface Emitter {
  live: boolean;
  kind: EmitKind;
  pal: Palette;
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  /** Ring: start and end radius. Lane: length and width. Breath: reach and spread (radians). */
  a: number;
  b: number;
  t: number;
  sec: number;
  acc: number;
  /** Ring: where the next particle goes round the circle, so it fills evenly. */
  turn: number;
  owner: FxOwner | null;
}
const emitters: Emitter[] = Array.from({length: 20}, () => ({live: false, kind: 'ring', pal: FIRE, x: 0, y: 0, z: 0, dx: 0, dz: 1, a: 0, b: 0, t: 0, sec: 1, acc: 0, turn: 0, owner: null}));
const spare: Emitter = {...emitters[0]};

function emitter(kind: EmitKind, palette: Palette, x: number, y: number, z: number, dx: number, dz: number, a: number, b: number, sec: number) {
  firePalette(palette);
  let e = spare;
  for (const q of emitters) {
    if (!q.live) {
      e = q;
      break;
    }
  }
  e.live = e !== spare;
  e.kind = kind;
  e.pal = palette;
  e.x = x;
  e.y = y;
  e.z = z;
  const len = Math.hypot(dx, dz) || 1;
  e.dx = dx / len;
  e.dz = dz / len;
  e.a = a;
  e.b = b;
  e.t = 0;
  e.sec = sec;
  e.acc = 0;
  e.turn = Math.random();
  e.owner = null;
  return e;
}

/**
 * A full circle of flame round (x, z), rolling out from radius r0 to r1 over `sec` seconds.
 * With r0 equal to r1 it's a standing ring of fire that burns in place for `sec`.
 */
export function fireRing(x: number, z: number, r0: number, r1: number, sec = 0.5, palette: Palette = FIRE) {
  emitter('ring', palette, x, 0, z, 0, 1, r0, r1, sec);
  piece(POOL, x, 0.03, z, 0, 0, 0, sec + 0.4, r1 * 1.2, r1 * 2.4, 1, 0.4, 0);
}

/**
 * A strip of fire from (x, z) along (dx, dz), `len` long and `w` wide, burning for `sec` seconds.
 * Given a champion's telegraph, it smoulders low while the warning fills, then flares when the move lands.
 */
export function fireLane(x: number, z: number, dx: number, dz: number, len: number, w: number, sec: number, owner: FxOwner | null = null, palette: Palette = FIRE) {
  emitter('lane', palette, x, 0, z, dx, dz, len, w, sec).owner = owner;
}

/** A flamethrower stream from a mouth or hand at (x, y, z) along (dx, dz), reaching `len` and fanning `spread` radians. */
export function fireBreath(x: number, y: number, z: number, dx: number, dz: number, len: number, spread: number, sec: number, palette: Palette = FIRE) {
  emitter('breath', palette, x, y, z, dx, dz, len, spread, sec);
}

function stepEmitter(e: Emitter, dt: number) {
  e.t += dt;
  const o = e.owner;
  if (o && (!o.alive || o.telegraphTimer <= 0)) {
    // The move has landed: the whole lane flares up for a moment, then dies down.
    e.owner = null;
    e.t = 0;
    e.sec = o.alive ? 0.6 : 0;
  }
  if (!e.owner && e.t >= e.sec) {
    e.live = false;
    return;
  }
  firePalette(e.pal);
  const rate = fireDetail.rate;
  if (e.kind === 'ring') {
    const f = Math.min(1, e.t / e.sec);
    const r = e.a + (e.b - e.a) * (1 - (1 - f) * (1 - f));
    const out = ((e.b - e.a) / e.sec) * 0.3;
    e.acc += dt * rate * (380 + 140 * r);
    for (; e.acc >= 1; e.acc--) {
      // Golden-ratio steps cover the whole circle evenly, with no gaps.
      e.turn = (e.turn + 0.618034) % 1;
      const a = e.turn * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const j = rnd(-0.25, 0.25);
      piece(FLAME, e.x + c * (r + j), rnd(0.05, 0.3), e.z + s * (r + j), c * out, rnd(1.5, 3), s * out, rnd(0.3, 0.55), rnd(0.75, 1.05), 0.1, 1, 0, 5);
      if (Math.random() < 0.08) spark(e.x + c * r, 0.4, e.z + s * r, 1.5);
    }
  } else if (e.kind === 'lane') {
    // Owned by a telegraph: low and dull at first, full flames when the move lands.
    const k = o && o.telegraphMax > 0 ? 0.3 + 0.7 * (1 - o.telegraphTimer / o.telegraphMax) : 1;
    e.acc += dt * rate * e.a * (o ? 10 + 25 * k : 40);
    const sx = -e.dz;
    const sz = e.dx;
    for (; e.acc >= 1; e.acc--) {
      const u = Math.random() * e.a;
      const j = (Math.random() - 0.5) * e.b * 0.9;
      piece(FLAME, e.x + e.dx * u + sx * j, 0.1, e.z + e.dz * u + sz * j, 0, rnd(1, 2.5) * k, 0, rnd(0.35, 0.6), e.b * rnd(0.4, 0.55) * (0.5 + 0.5 * k), 0.08, 0.5 + 0.5 * k, 0, 4.5 * k);
    }
  } else {
    const speed = e.a / 0.5;
    e.acc += dt * rate * 420;
    for (; e.acc >= 1; e.acc--) {
      const a = (Math.random() - 0.5) * e.b;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const sp = speed * rnd(0.7, 1.1);
      const vx = (e.dx * c - e.dz * s) * sp;
      const vz = (e.dx * s + e.dz * c) * sp;
      // Starts small and hot at the nozzle and billows out as it cools.
      piece(FLAME, e.x, e.y, e.z, vx, rnd(-0.4, 0.8), vz, rnd(0.4, 0.55), 0.45, 0.5 + e.a * e.b * 0.15, 1, 0, 3);
      if (Math.random() < 0.05) spark(e.x, e.y, e.z, 2);
    }
  }
}

/** Runs the shots' trails and the lasting effects; called once per frame while the fight runs. */
export function stepFireFx(dt: number, shots: readonly FireShot[]) {
  watchFireShots(dt, shots);
  for (const e of emitters) if (e.live) stepEmitter(e, dt);
}

export function clearFireFx() {
  clearFirePool();
  for (const e of emitters) e.live = false;
}
