/**
 * Champion entrance: a cinematic when a rival or the dragon joins the fight. The action freezes, the camera cuts to
 * the landing spot, the champion arrives in its own way, lands, a name card and a taunt come up, and the camera
 * swings back to the hero. It can't be skipped: it's the moment the fight turns.
 *
 * Each champion has a signature arrival (ENTRANCES in bossIntroStyles.ts, picked by name like the move kits):
 * - Sir Grog bursts up through the floor after the ground shakes and cracks.
 * - Lute-Lord Pip slides in under a spotlight on a run of power chords, with sound rings.
 * - Dame Aurelia descends slowly inside a pillar of holy light.
 * - Arch-Vex flickers in through a rune circle, with two decoy flashes first.
 * - Ignis Rex swoops in over the arena with a roar and lands in a ring of fire.
 * - A pair (stage 9) drops in together out of a shadowy swirl.
 *
 * Timeline (seconds): cut and letterbox by 0.4; the arrival until LAND_AT (2.0); name card, then the taunt; the
 * camera returns from RETURN_AT (4.7) and the fight resumes at END_AT (5.3).
 *
 * Game.tsx calls `startBossIntro` from spawnWave and `updateBossIntro` every frame while `bossIntroActive()` is
 * true, instead of running the fight; the overlay is in bossIntroView.tsx. Effects use the round intro's pool in
 * introFx.ts and the special-move pool (fxPool.ts), which is aged here while the fight is frozen.
 */

import {useSyncExternalStore} from 'react';
import {updateIntroFx} from './introFx';
import type {IntroCameraTarget} from './intro';
import {ageFx} from './fxPool';
import {breakableProps} from './breakables';
import {getConfig} from './constants';
import {gameAudio} from './utils/helper';
import {arrive, beats, DEFAULT_ENTRANCE, type Entrance, entranceFor, LAND_AT, land} from './bossIntroStyles';

export {LAND_AT};
export const RETURN_AT = 4.7;
const END_AT = 5.3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface BossIntroUi {
  running: boolean;
  t: number;
  name: string;
  /** Small line over the name, e.g. "The Grumpy Barbarian". */
  title: string;
  taunt: string;
  accent: string;
}

const state = {
  active: false,
  t: 0,
  id: '',
  name: '',
  x: 0,
  z: 0,
  /** Unit vector from the champion toward the hero. The camera sits on the far side, so the champion stands between it and the crowd round the hero. */
  dirX: 0,
  dirZ: 1,
  big: false,
  entrance: DEFAULT_ENTRANCE,
  /** Which side of the champion the camera starts on (radians from straight behind it). */
  side: 0.33,
  shake: 0,
};

let ui: BossIntroUi = {running: false, t: 0, name: '', title: '', taunt: '', accent: '#ef4444'};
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
 * Starts the entrance for champion `id` landing at (x, z), with the hero at (heroX, heroZ). `big` is for the
 * dragon. `title` and `accent` are used when the champion has no entrance of its own.
 */
export function startBossIntro(o: {id: string; name: string; title: string; accent: string; x: number; z: number; heroX: number; heroZ: number; big: boolean}) {
  const dx = o.heroX - o.x;
  const dz = o.heroZ - o.z;
  const d = Math.hypot(dx, dz) || 1;
  const entrance = entranceFor(o.name, o.big, o.title, o.accent);
  Object.assign(state, {active: true, t: 0, shake: 0, id: o.id, name: o.name, x: o.x, z: o.z, dirX: dx / d, dirZ: dz / d, big: o.big, entrance});
  state.side = clearSide(entrance);
  gameAudio.playTone({type: 'sawtooth', freq: 70, freqTo: 40, dur: 1.2, gain: 0.07});
  publish({name: o.name, title: entrance.title, taunt: entrance.taunt, accent: entrance.accent});
}

/** Where the camera sits at side angle `a` and distance `dist`, looking at the landing spot. */
function camAt(a: number, dist: number) {
  const bx = -state.dirX;
  const bz = -state.dirZ;
  return {x: state.x + (bx * Math.cos(a) - bz * Math.sin(a)) * dist, z: state.z + (bx * Math.sin(a) + bz * Math.cos(a)) * dist};
}

/** Picks the side whose whole camera move stays inside the arena with the fewest props in the shot. */
function clearSide(en: Entrance) {
  const arenaR = getConfig('arenaRadius');
  const dist = Math.max(en.dist0, en.dist1);
  let best = 0.33;
  let bestScore = Infinity;
  for (const a of [0.33, -0.33, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2]) {
    let score = Math.abs(a - 0.33) * 0.5;
    for (const k of [-0.5, 0, 0.5]) {
      const c = camAt(a + en.orbit * k, dist);
      if (Math.hypot(c.x, c.z) > arenaR - 1.5) score += 100;
      for (const p of breakableProps) {
        if (!p.alive) continue;
        // Distance from the prop to the line of sight, ignoring the last metre round the champion.
        const sx = c.x - state.x;
        const sz = c.z - state.z;
        const along = ((p.x - state.x) * sx + (p.z - state.z) * sz) / (dist * dist);
        if (along < 0.1 || along > 1.05) continue;
        const off = Math.hypot(p.x - state.x - sx * along, p.z - state.z - sz * along);
        if (off < p.radius + 1.3) score += p.kind === 'crystal' || p.kind === 'pillar' ? 5 : 3;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

/** Ends the entrance at once, for example when the stage is left. */
export function stopBossIntro() {
  state.active = false;
  publish({});
}

export interface BossIntroFrame {
  /** Height of the champion above its landing spot (below 0 is under the floor). */
  bossY: number;
  /** Offset from the landing spot while it slides or flies in. */
  dx: number;
  dz: number;
  /** Squash on landing: 1 is normal, lower is shorter and wider. */
  squash: number;
  /** Extra turn in radians on top of facing the camera. */
  spin: number;
  /** Forward lean in radians while arriving and on impact. */
  lean: number;
  /** 0 while it faces the camera, easing to 1 as it turns to face the hero for the fight. */
  faceHero: number;
}

const frame: BossIntroFrame = {bossY: 0, dx: 0, dz: 0, squash: 1, spin: 0, lean: 0, faceHero: 0};

/**
 * Advances the entrance. Writes the camera into `camOut` (`game` is where the gameplay camera wants to be) and
 * returns the champion's pose, or null on the frame the fight resumes.
 */
export function updateBossIntro(dt: number, game: IntroCameraTarget, camOut: IntroCameraTarget): BossIntroFrame | null {
  if (!state.active) return null;
  const prev = state.t;
  state.t += dt;
  const t = state.t;
  const en = state.entrance;
  beats(state, en.style, (s) => prev < s && t >= s);
  if (prev < LAND_AT && t >= LAND_AT) land(state);
  updateIntroFx(dt);
  ageFx(dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);

  if (t < LAND_AT) arrive(state, frame, en.style, t);
  else {
    frame.bossY = 0;
    frame.dx = 0;
    frame.dz = 0;
    frame.spin = 0;
  }
  const sinceLand = t - LAND_AT;
  // A deep crouch on impact, a small stretch as it springs up, then settles.
  frame.squash =
    sinceLand < 0 ? 1
    : sinceLand < 0.22 ? 1 - 0.34 * Math.sin((sinceLand / 0.22) * Math.PI * 0.5)
    : sinceLand < 0.6 ? 0.66 + 0.4 * easeInOut((sinceLand - 0.22) / 0.38)
    : sinceLand < 0.85 ? 1.06 - 0.06 * easeInOut((sinceLand - 0.6) / 0.25)
    : 1;
  if (sinceLand >= 0) frame.lean = sinceLand < 0.6 ? 0.3 * Math.sin((sinceLand / 0.6) * Math.PI) : 0;
  frame.faceHero = easeInOut(clamp01((t - RETURN_AT) / (END_AT - RETURN_AT)));

  // The shot: from the far side of the champion, orbiting and pushing in over the entrance.
  const k = clamp01(t / RETURN_AT);
  const dist = lerp(en.dist0, en.dist1, easeInOut(k));
  const a = state.side + en.orbit * (easeInOut(k) - 0.5);
  const bx = -state.dirX;
  const bz = -state.dirZ;
  const camDirX = bx * Math.cos(a) - bz * Math.sin(a);
  const camDirZ = bx * Math.sin(a) + bz * Math.cos(a);
  // The camera follows a champion that's still on its way in, then settles on the landing spot.
  const follow = t < LAND_AT ? 0.6 : 0;
  const lookX = state.x + frame.dx * follow;
  const lookZ = state.z + frame.dz * follow;
  const lookY = (state.big ? 3.2 : 1.7) + Math.min(9, Math.max(0, frame.bossY)) * (t < LAND_AT ? 0.6 : 0);
  const jx = (Math.random() - 0.5) * state.shake * 0.25;
  const jy = (Math.random() - 0.5) * state.shake * 0.25;
  const shotX = lookX + camDirX * dist + jx;
  const shotZ = lookZ + camDirZ * dist;
  const shotY = en.height + (state.big ? 1 : 0) + jy;
  if (t < RETURN_AT) {
    camOut.pos.x = shotX;
    camOut.pos.y = shotY;
    camOut.pos.z = shotZ;
    camOut.look.x = lookX;
    camOut.look.y = lookY;
    camOut.look.z = lookZ;
  } else {
    const b = easeInOut(clamp01((t - RETURN_AT) / (END_AT - RETURN_AT)));
    camOut.pos.x = lerp(shotX, game.pos.x, b);
    camOut.pos.y = lerp(shotY, game.pos.y, b);
    camOut.pos.z = lerp(shotZ, game.pos.z, b);
    camOut.look.x = lerp(lookX, game.look.x, b);
    camOut.look.y = lerp(lookY, game.look.y, b);
    camOut.look.z = lerp(lookZ, game.look.z, b);
  }
  if (t >= END_AT) {
    state.active = false;
    publish({});
    return null;
  }
  publish({});
  return frame;
}
