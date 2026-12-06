/**
 * The champions' signature arrivals for the entrance in bossIntro.ts: the ENTRANCES table (style, title, taunt,
 * camera), the effects and sounds at set moments of each arrival (`beats`), the landing (`land`) and where the
 * champion is on its way in (`arrive`).
 */

import {burst, ring} from './introFx';
import {emit, shadowOf} from './fxPool';
import {moveBurst} from './specialFx';
import {gameAudio} from './utils/helper';

export const CUT_END = 0.4;
export const LAND_AT = 2.0;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v));
const easeOut = (v: number) => 1 - (1 - v) * (1 - v) * (1 - v);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** The entrance being shot: the landing spot, the direction to the hero, and the camera shake it sets. */
export interface Shot {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  name: string;
  big: boolean;
  entrance: Entrance;
  shake: number;
}

/** The parts of the champion's pose an arrival sets. */
export interface Pose {
  bossY: number;
  dx: number;
  dz: number;
  spin: number;
  lean: number;
}

export type Style = 'burrow' | 'slide' | 'descend' | 'blink' | 'swoop' | 'pair' | 'drop';

export interface Entrance {
  style: Style;
  /** Small line over the name. */
  title: string;
  taunt: string;
  accent: string;
  /** Camera: distance at the start and end of the shot, height, how far it orbits (radians). */
  dist0: number;
  dist1: number;
  height: number;
  orbit: number;
}

const ENTRANCES: Array<[string, Entrance]> = [
  ['&', {style: 'pair', title: 'Rival Champions', taunt: '"Two champions. One very short match."', accent: '#34d399', dist0: 10, dist1: 8, height: 1.6, orbit: 0.5}],
  ['grog', {style: 'burrow', title: 'The Grumpy Barbarian', taunt: '"You\'re standing in GROG\'S arena!"', accent: '#ef4444', dist0: 8, dist1: 5.5, height: 0.7, orbit: 0.25}],
  ['pip', {style: 'slide', title: 'Bard of the Encore', taunt: '"One more song, and you\'re the closing act!"', accent: '#f472b6', dist0: 7.5, dist1: 6.5, height: 1.5, orbit: 0.9}],
  ['aurelia', {style: 'descend', title: 'The Gleaming Paladin', taunt: '"Kneel, and you may leave with your dignity."', accent: '#facc15', dist0: 8, dist1: 6, height: 0.8, orbit: 0.2}],
  ['vex', {style: 'blink', title: 'Gun-Mage of the Rune Circle', taunt: '"Every step you take, I have already traced."', accent: '#c084fc', dist0: 8, dist1: 6.5, height: 1.4, orbit: -0.7}],
  ['ignis', {style: 'swoop', title: 'The Final Boss', taunt: '"The crowd came to see a dragon. Let us not disappoint them."', accent: '#f97316', dist0: 14, dist1: 11, height: 2.6, orbit: 0.4}],
];
export const DEFAULT_ENTRANCE: Entrance = {style: 'drop', title: 'Rival Champion', taunt: '"Let the duel begin!"', accent: '#ef4444', dist0: 7, dist1: 5.6, height: 1.4, orbit: 0.2};

export function entranceFor(name: string, big: boolean, title: string, accent: string): Entrance {
  const n = name.toLowerCase();
  for (const [id, en] of ENTRANCES) if (n.includes(id)) return en;
  return {...DEFAULT_ENTRANCE, title, accent, style: big ? 'swoop' : 'drop'};
}

/** The champion as a mover for the special-move effects, so they come out in its colours. */
const mover = (st: Shot) => ({kind: st.big ? 'dragon' : 'rival', name: st.name});

function tone(freq: number, dur = 0.35, type: OscillatorType = 'sawtooth', gain = 0.06) {
  gameAudio.playTone({type, freq, freqTo: freq * 0.98, dur, gain});
}

/** Effects and sounds at set moments of each arrival. `at(s)` is true on the frame the timeline passes s. */
export function beats(st: Shot, style: Style, at: (s: number) => boolean) {
  const x = st.x;
  const z = st.z;
  const sideX = -st.dirZ;
  const sideZ = st.dirX;
  const accent = st.entrance.accent;
  if (style === 'burrow') {
    // The floor shakes and cracks three times, then he bursts out.
    for (const s of [0.5, 0.9, 1.25]) {
      if (!at(s)) continue;
      st.shake = 0.35;
      tone(55, 0.4);
      const crack = emit('star', x, z, 1.8, 1 + s, 1.6 + s, '#451a03', 0.8);
      crack.tint = true;
      emit('ring', x, z, 0.6, 0.5, 2 + s * 2, '#d6b38a', 0.9);
      burst(x, 0.2, z, '#a8a29e', 10, 3, 0.18);
    }
    if (at(1.55)) {
      st.shake = 0.8;
      burst(x, 0.4, z, '#78350f', 36, 8, 0.26);
      burst(x, 0.8, z, '#d6b98c', 20, 6, 0.22);
      gameAudio.playChiptuneExplosion();
    }
  } else if (style === 'slide') {
    if (at(0.42)) {
      // Spotlight on the landing spot.
      const spot = emit('column', x, z, 4.4, 1.3, 1.6, accent, 0.45);
      spot.h0 = spot.h1 = 9;
      spot.fadeIn = 0.06;
      emit('disk', x, z, 4.4, 1.6, 1.8, '#fde047', 0.5).fadeIn = 0.06;
    }
    for (const [s, f] of [[0.7, 110], [1.1, 147], [1.5, 196]] as Array<[number, number]>) {
      if (!at(s)) continue;
      const k = easeOut(clamp01((s - CUT_END) / 1.4));
      const px = x + sideX * 10 * (1 - k);
      const pz = z + sideZ * 10 * (1 - k);
      tone(f, 0.45);
      tone(f * 1.5, 0.45);
      for (let i = 0; i < 2; i++) shadowOf(emit('ring', px, pz, 0.6, 0.5, 3.2, i ? '#fde047' : accent, 1.8), '#9d174d', 0.4).delay = i * 0.12;
    }
  } else if (style === 'descend') {
    if (at(0.42)) {
      const pillar = emit('column', x, z, 2.2, 1.1, 1.4, '#fef3c7', 1.1);
      pillar.h0 = pillar.h1 = 10;
      pillar.fadeIn = 0.15;
      emit('star', x, z, 2.2, 1.6, 2.4, '#facc15', 1.2).spin = 0.6;
      tone(523, 1.2, 'triangle', 0.05);
      tone(659, 1.2, 'triangle', 0.04);
    }
    for (const s of [1.0, 1.5]) if (at(s)) emit('ring', x, z, 0.7, 0.5, 3.5, '#facc15', 1.2);
  } else if (style === 'blink') {
    if (at(0.45)) {
      const rune = emit('rune', x, z, 1.9, 2.2, 3, accent, 1.8);
      rune.spin = 1.4;
      rune.fadeIn = 0.2;
      shadowOf(rune, '#581c87', 0.6);
    }
    // Two decoy flickers either side, then the real one.
    if (at(0.9)) {
      moveBurst(mover(st), x + sideX * 3, z + sideZ * 3, 1.4);
      gameAudio.playArcadeLaser();
    }
    if (at(1.3)) {
      moveBurst(mover(st), x - sideX * 3, z - sideZ * 3, 1.4);
      gameAudio.playArcadeLaser();
    }
    if (at(1.7)) {
      moveBurst(mover(st), x, z, 3);
      gameAudio.playArcadeLaser();
      st.shake = 0.3;
    }
  } else if (style === 'swoop') {
    if (at(0.9)) {
      // The roar as it passes overhead.
      tone(90, 0.9);
      tone(60, 1.1, 'square', 0.04);
      st.shake = 0.4;
    }
  } else if (style === 'pair') {
    if (at(0.45)) {
      const wisp = emit('swirl', x, z, 1.6, 1.5, 3.5, accent, 2);
      wisp.h0 = 2;
      wisp.h1 = 3;
      wisp.spin = -8;
      shadowOf(wisp, '#064e3b', 0.6);
      tone(98, 1, 'square', 0.04);
    }
  }
}

export function land(st: Shot) {
  const s = st.big ? 1.6 : 1;
  const sty = st.entrance.style;
  burst(st.x, 0.3, st.z, '#d6b98c', Math.round(34 * s), 7 * s, 0.22 * s);
  burst(st.x, 0.8, st.z, st.entrance.accent, Math.round(14 * s), 5 * s, 0.16 * s);
  ring(st.x, st.z, 6 * s, st.entrance.accent, 0.6);
  moveBurst(mover(st), st.x, st.z, sty === 'swoop' ? 7 : sty === 'slide' ? 5 : 4);
  st.shake = sty === 'swoop' || sty === 'burrow' ? 1 : 0.6;
  gameAudio.playChiptuneExplosion();
  if (sty === 'slide') {
    tone(147, 0.8);
    tone(220, 0.8);
    tone(294, 0.8);
  }
  if (sty === 'swoop') tone(70, 1.2);
}

/** Where the champion is during its arrival. */
export function arrive(st: Shot, f: Pose, style: Style, t: number) {
  const k = clamp01((t - CUT_END) / (LAND_AT - CUT_END));
  const sideX = -st.dirZ;
  const sideZ = st.dirX;
  f.dx = 0;
  f.dz = 0;
  f.spin = 0;
  f.lean = 0;
  if (style === 'burrow') {
    const r = clamp01((t - 1.55) / (LAND_AT - 1.55));
    f.bossY = t < 1.55 ? -3 : r < 0.55 ? lerp(-3, 2.2, easeOut(r / 0.55)) : 2.2 * (1 - ((r - 0.55) / 0.45) ** 2);
    f.lean = t > 1.55 ? -0.25 * Math.sin(r * Math.PI) : 0;
  } else if (style === 'slide') {
    const m = easeOut(clamp01((t - CUT_END) / 1.4));
    f.dx = sideX * 10 * (1 - m);
    f.dz = sideZ * 10 * (1 - m);
    f.lean = -0.35 * (1 - m);
    const hop = clamp01((t - 1.8) / (LAND_AT - 1.8));
    f.bossY = t < 1.8 ? 0 : 0.9 * Math.sin(hop * Math.PI);
    f.spin = (1 - m) * Math.PI;
  } else if (style === 'descend') {
    f.bossY = 7 * (1 - easeInOut(k));
    f.spin = (1 - k) * Math.PI;
  } else if (style === 'blink') {
    const r = clamp01((t - 1.7) / (LAND_AT - 1.7));
    f.bossY = t < 1.7 ? -30 : 0.7 * (1 - r * r);
  } else if (style === 'swoop') {
    const m = easeOut(k);
    f.dx = sideX * 24 * (1 - m) - st.dirX * 6 * (1 - m);
    f.dz = sideZ * 24 * (1 - m) - st.dirZ * 6 * (1 - m);
    f.bossY = 9 * (1 - m);
    f.lean = -0.3 * (1 - m);
  } else {
    // Drop (and the pair): out of shot high above until 1.2, then a fast spinning fall.
    const fall = clamp01((t - 1.2) / (LAND_AT - 1.2));
    f.bossY = t < 1.2 ? 40 : 9 * (1 - fall * fall);
    f.spin = (1 - fall) * (1 - fall) * Math.PI * 2;
    f.lean = -0.18 * Math.sin(fall * Math.PI);
  }
}
