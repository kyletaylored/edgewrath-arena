/**
 * Round intro: a short cinematic before every stage, then a 3-2-1 countdown.
 *
 * Timeline (seconds):
 * - 0 to 1.3: establishing crane shot over the arena, the horde waiting.
 * - 1.3 to 2.9: hard cut to a low-angle close-up; the hero makes a class entrance.
 * - 2.9 to 3.6: the camera pulls back to the gameplay view while the countdown runs.
 * - 4.4: GO. Control, spawning and the timer start.
 *
 * Tapping or pressing a key skips straight to the countdown.
 *
 * Game.tsx calls `startIntro` when a stage starts and `updateIntro` every frame
 * while `introActive()` is true, instead of running the fight. The intro moves
 * the camera itself and returns the hero's pose for Game.tsx to apply. The
 * class entrances are in introEntrances.ts, their effects pool in introFx.ts,
 * and the letterbox, title card and countdown in introView.tsx.
 */

import {useSyncExternalStore} from 'react';
import {entrance, ENTRANCE_LENGTH, type HeroPose, resetPose} from './introEntrances';
import {introBeam, introParticles, introRings, updateIntroFx} from './introFx';
import type {HeroClassId} from './types';
import {gameAudio} from './utils/helper';

const ESTABLISH_END = 1.3;
const ENTRANCE_START = ESTABLISH_END;
export const COUNT_START = ENTRANCE_START + ENTRANCE_LENGTH;
const PULLBACK_END = 3.6;
/** When each countdown number shows, then GO. */
const COUNT_STEP = 0.5;
export const GO_AT = COUNT_START + COUNT_STEP * 3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v));

// ============================================================================
// State and the overlay store
// ============================================================================

export interface IntroUi {
  /** Whether the overlay shows: while the intro runs and while GO fades out. */
  visible: boolean;
  /** Whether the intro is still running (before GO); HUD and controls stay hidden meanwhile. */
  running: boolean;
  /** Seconds since the intro started; keeps counting a little past GO for the fade. */
  t: number;
  classId: HeroClassId;
}

const state = {
  active: false,
  t: 0,
  classId: 'barbarian' as HeroClassId,
  x: 0,
  z: 0,
  /** Seconds of camera shake left, and how hard. */
  shake: 0,
  shakeAmp: 0,
  /** Seconds since GO, so the overlay can fade the GO out. */
  afterGo: 99,
};

let ui: IntroUi = {visible: false, running: false, t: 0, classId: 'barbarian'};
const listeners = new Set<() => void>();
function publish() {
  ui = {
    visible: state.active || state.afterGo < 0.7,
    running: state.active,
    t: state.active ? state.t : GO_AT + state.afterGo,
    classId: state.classId,
  };
  for (const l of listeners) l();
}

/** The overlay's view of the intro. */
export function useIntroUi(): IntroUi {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ui,
    () => ui,
  );
}

export function introActive() {
  return state.active;
}

/** Starts the intro for a hero standing at (x, z). */
export function startIntro(classId: HeroClassId, x: number, z: number) {
  state.active = true;
  state.t = 0;
  state.classId = classId;
  state.x = x;
  state.z = z;
  state.shake = 0;
  state.afterGo = 99;
  for (const p of introParticles) p.active = false;
  for (const r of introRings) r.active = false;
  introBeam.strength = 0;
  gameAudio.playTone({type: 'sine', freq: 180, freqTo: 420, dur: 0.6, gain: 0.08});
  publish();
}

/** Jumps to the countdown. Ignored in the first moment so the starting tap doesn't skip it. */
export function skipIntro() {
  if (!state.active || state.t < 0.4 || state.t >= COUNT_START) return;
  state.t = COUNT_START;
  for (const p of introParticles) p.active = false;
  introBeam.strength = 0;
  publish();
}

/** Ends the intro at once, for example when the stage is left mid-intro. */
export function stopIntro() {
  state.active = false;
  state.afterGo = 99;
  publish();
}

// ============================================================================
// Camera
// ============================================================================

export interface IntroCameraTarget {
  pos: {x: number; y: number; z: number};
  look: {x: number; y: number; z: number};
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Camera for time `t`; `game` is where the gameplay camera will sit once the fight starts. */
function cameraAt(t: number, game: IntroCameraTarget, out: IntroCameraTarget) {
  const X = state.x;
  const Z = state.z;
  if (t < ESTABLISH_END) {
    // Slow crane round the arena, looking toward the hero's side of it.
    const k = t / ESTABLISH_END;
    const a = Math.PI * 0.8 - k * 0.5;
    out.pos.x = Math.sin(a) * 26;
    out.pos.y = 16 - k * 3;
    out.pos.z = Math.cos(a) * 26;
    out.look.x = X * 0.4;
    out.look.y = 0.5;
    out.look.z = Z * 0.4 - 3;
    return;
  }
  // Low-angle close-up in front of the hero (the hero faces -z), dollying in.
  const k = clamp01((t - ESTABLISH_END) / (COUNT_START - ESTABLISH_END));
  const cx = X + lerp(1.8, -0.9, k);
  const cy = lerp(1.0, 1.35, k);
  const cz = Z - lerp(5.6, 4.4, k);
  const lx = X;
  const ly = 1.15;
  const lz = Z;
  if (t < COUNT_START) {
    out.pos.x = cx;
    out.pos.y = cy;
    out.pos.z = cz;
    out.look.x = lx;
    out.look.y = ly;
    out.look.z = lz;
    return;
  }
  // Pull back to the gameplay camera while the countdown runs, swinging round the
  // hero's side (the close-up is in front, the gameplay camera behind) instead of
  // passing through the hero.
  const b = easeInOut(clamp01((t - COUNT_START) / (PULLBACK_END - COUNT_START)));
  const a0 = Math.atan2(cx - X, cz - Z);
  let a1 = Math.atan2(game.pos.x - X, game.pos.z - Z);
  // Always swing the same way, past the hero's right-hand side (+x).
  if (a1 > a0) a1 -= Math.PI * 2;
  const r0 = Math.hypot(cx - X, cz - Z);
  const r1 = Math.hypot(game.pos.x - X, game.pos.z - Z);
  const a = lerp(a0, a1, b);
  const r = lerp(r0, r1, b);
  out.pos.x = X + Math.sin(a) * r;
  out.pos.y = lerp(cy, game.pos.y, b);
  out.pos.z = Z + Math.cos(a) * r;
  out.look.x = lerp(lx, game.look.x, b);
  out.look.y = lerp(ly, game.look.y, b);
  out.look.z = lerp(lz, game.look.z, b);
}

// ============================================================================
// Per-frame update
// ============================================================================

/**
 * Advances the intro. Writes the camera into `camOut` and returns the hero's
 * pose; returns null on the frame the fight starts (GO).
 */
export function updateIntro(dt: number, game: IntroCameraTarget, camOut: IntroCameraTarget): HeroPose | null {
  if (!state.active) {
    if (state.afterGo < 0.7) {
      state.afterGo += dt;
      updateIntroFx(dt);
      publish();
    }
    return null;
  }
  const prev = state.t;
  state.t += dt;
  const t = state.t;

  const pose = entrance(state.classId, t - ENTRANCE_START, prev - ENTRANCE_START, state.x, state.z);
  if (pose.shake > 0) {
    state.shake = pose.shake;
    state.shakeAmp = 0.35;
  }
  pose.allyVisible = t < ESTABLISH_END || t >= COUNT_START + 0.5;

  // Countdown ticks, then GO.
  for (let i = 0; i < 3; i++) {
    const at = COUNT_START + i * COUNT_STEP;
    if (prev < at && t >= at) {
      gameAudio.playTone({type: 'square', freq: 440, dur: 0.12, gain: 0.06});
    }
  }
  updateIntroFx(dt);

  cameraAt(t, game, camOut);
  if (state.shake > 0) {
    state.shake -= dt;
    camOut.pos.x += (Math.random() - 0.5) * state.shakeAmp;
    camOut.pos.y += (Math.random() - 0.5) * state.shakeAmp;
  }

  if (t >= GO_AT) {
    state.active = false;
    state.afterGo = 0;
    gameAudio.playLevelUpStinger();
    resetPose();
    publish();
    return null;
  }
  publish();
  return pose;
}
