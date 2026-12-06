/**
 * Champion entrance: a short cinematic when a rival or the dragon joins the
 * fight. The action freezes, the camera cuts to a low shot of the landing
 * spot, the champion drops in from above and lands with a shockwave, a big
 * name card slams in, and the camera swings back to the hero.
 *
 * Timeline (seconds):
 * - 0 to 0.35: cut to the landing spot, letterbox in, rumble.
 * - 0.35 to 1.0: the champion falls from the sky; it lands at 1.0 (shake, dust, ring).
 * - 1.0 to 2.45: name card; the camera pushes in slowly.
 * - 2.45 to 3.0: the camera returns to the hero and the fight resumes.
 *
 * Tapping or pressing a key skips to the return. Game.tsx calls
 * `startBossIntro` from spawnWave and `updateBossIntro` every frame while
 * `bossIntroActive()` is true, instead of running the fight; the overlay is
 * in bossIntroView.tsx. Effects reuse the round intro's pool in introFx.ts.
 */

import {useSyncExternalStore} from 'react';
import {burst, ring, updateIntroFx} from './introFx';
import type {IntroCameraTarget} from './intro';
import {gameAudio} from './utils/helper';

const CUT_END = 0.35;
const LAND_AT = 1.0;
export const RETURN_AT = 2.45;
const END_AT = 3.0;
const DROP_HEIGHT = 9;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface BossIntroUi {
  running: boolean;
  t: number;
  name: string;
  /** Small line over the name, e.g. "Rival Champion". */
  title: string;
  accent: string;
}

const state = {
  active: false,
  t: 0,
  id: '',
  x: 0,
  z: 0,
  /** Unit vector from the champion toward the hero. The camera sits on the far side, so the champion stands between it and the crowd round the hero. */
  dirX: 0,
  dirZ: 1,
  big: false,
  shake: 0,
};

let ui: BossIntroUi = {running: false, t: 0, name: '', title: '', accent: '#ef4444'};
const listeners = new Set<() => void>();
function publish(patch: Partial<BossIntroUi>) {
  ui = {...ui, ...patch, running: state.active, t: state.t};
  for (const l of listeners) l();
}

export function useBossIntroUi(): BossIntroUi {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ui,
    () => ui,
  );
}

/** Whether an entrance is playing; only changes at the start and end, so it's cheap to subscribe to. */
export function useBossIntroRunning(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state.active,
    () => state.active,
  );
}

export function bossIntroActive() {
  return state.active;
}

/** The enemy id of the champion making its entrance. */
export function bossIntroTargetId() {
  return state.id;
}

/**
 * Starts the entrance for champion `id` landing at (x, z), with the hero at
 * (heroX, heroZ). `big` is for the dragon: a wider shot and a heavier landing.
 */
export function startBossIntro(o: {id: string; name: string; title: string; accent: string; x: number; z: number; heroX: number; heroZ: number; big: boolean}) {
  const dx = o.heroX - o.x;
  const dz = o.heroZ - o.z;
  const d = Math.hypot(dx, dz) || 1;
  Object.assign(state, {active: true, t: 0, id: o.id, x: o.x, z: o.z, dirX: dx / d, dirZ: dz / d, big: o.big, shake: 0});
  gameAudio.playTone({type: 'sawtooth', freq: 70, freqTo: 40, dur: 0.9, gain: 0.07});
  publish({name: o.name, title: o.title, accent: o.accent});
}

/** Jumps to the camera's return. Ignored in the first moment, so a tap already under way doesn't skip it. */
export function skipBossIntro() {
  if (!state.active || state.t < 0.4 || state.t >= RETURN_AT) return;
  if (state.t < LAND_AT) land();
  state.t = RETURN_AT;
  publish({});
}

/** Ends the entrance at once, for example when the stage is left. */
export function stopBossIntro() {
  state.active = false;
  publish({});
}

function land() {
  const s = state.big ? 1.6 : 1;
  burst(state.x, 0.3, state.z, '#d6b98c', Math.round(34 * s), 7 * s, 0.22 * s);
  burst(state.x, 0.8, state.z, '#f97316', Math.round(14 * s), 5 * s, 0.16 * s);
  ring(state.x, state.z, 6 * s, '#ef4444', 0.6);
  state.shake = 0.45;
  gameAudio.playChiptuneExplosion();
}

export interface BossIntroFrame {
  /** Height of the champion above its landing spot. */
  bossY: number;
  /** Squash on landing: 1 is normal, lower is shorter and wider. */
  squash: number;
  /** Extra turn in radians on top of facing the camera: one full spin that unwinds as it lands. */
  spin: number;
  /** Forward lean in radians while falling and on impact. */
  lean: number;
  /** 0 while it faces the camera, easing to 1 as it turns to face the hero for the fight. */
  faceHero: number;
}

const frame: BossIntroFrame = {bossY: 0, squash: 1, spin: 0, lean: 0, faceHero: 0};

/**
 * Advances the entrance. Writes the camera into `camOut` (`game` is where the
 * gameplay camera wants to be) and returns the champion's pose, or null on
 * the frame the fight resumes.
 */
export function updateBossIntro(dt: number, game: IntroCameraTarget, camOut: IntroCameraTarget): BossIntroFrame | null {
  if (!state.active) return null;
  const prev = state.t;
  state.t += dt;
  const t = state.t;
  if (prev < LAND_AT && t >= LAND_AT) land();
  updateIntroFx(dt);

  // The champion: hidden high above until the cut, then a fast fall and a squash on landing.
  const fall = clamp01((t - CUT_END) / (LAND_AT - CUT_END));
  frame.bossY = t < LAND_AT ? DROP_HEIGHT * (1 - fall * fall) : 0;
  const sinceLand = t - LAND_AT;
  // A deep crouch on impact, a small stretch as it springs up, then settles.
  frame.squash =
    sinceLand < 0 ? 1 + 0.08 * fall
    : sinceLand < 0.22 ? 1 - 0.34 * Math.sin((sinceLand / 0.22) * Math.PI * 0.5)
    : sinceLand < 0.6 ? 0.66 + 0.4 * easeInOut((sinceLand - 0.22) / 0.38)
    : sinceLand < 0.85 ? 1.06 - 0.06 * easeInOut((sinceLand - 0.6) / 0.25)
    : 1;
  frame.spin = t < LAND_AT ? (1 - fall) * (1 - fall) * Math.PI * 2 : 0;
  frame.lean =
    sinceLand < 0 ? -0.18 * Math.sin(fall * Math.PI)
    : sinceLand < 0.6 ? 0.3 * Math.sin((sinceLand / 0.6) * Math.PI)
    : 0;
  frame.faceHero = easeInOut(clamp01((t - RETURN_AT) / (END_AT - RETURN_AT)));

  // Low shot from the far side of the champion (the hero and the horde behind it), looking up at it, pushing in slowly.
  const k = clamp01(t / RETURN_AT);
  const dist = (state.big ? 11 : 7) * lerp(1, 0.8, k);
  const sideX = -state.dirZ;
  const sideZ = state.dirX;
  const shotX = state.x - state.dirX * dist + sideX * dist * 0.35;
  const shotZ = state.z - state.dirZ * dist + sideZ * dist * 0.35;
  const shotY = state.big ? 2.4 : 1.4;
  const lookY = (state.big ? 3.2 : 1.7) + (t < LAND_AT ? frame.bossY * 0.6 : 0);
  if (t < RETURN_AT) {
    camOut.pos.x = shotX;
    camOut.pos.y = shotY;
    camOut.pos.z = shotZ;
    camOut.look.x = state.x;
    camOut.look.y = lookY;
    camOut.look.z = state.z;
  } else {
    const b = easeInOut(clamp01((t - RETURN_AT) / (END_AT - RETURN_AT)));
    camOut.pos.x = lerp(shotX, game.pos.x, b);
    camOut.pos.y = lerp(shotY, game.pos.y, b);
    camOut.pos.z = lerp(shotZ, game.pos.z, b);
    camOut.look.x = lerp(state.x, game.look.x, b);
    camOut.look.y = lerp(lookY, game.look.y, b);
    camOut.look.z = lerp(state.z, game.look.z, b);
  }
  if (state.shake > 0) {
    state.shake -= dt;
    camOut.pos.x += (Math.random() - 0.5) * 0.4;
    camOut.pos.y += (Math.random() - 0.5) * 0.4;
  }

  if (t >= END_AT) {
    state.active = false;
    publish({});
    return null;
  }
  publish({});
  return frame;
}