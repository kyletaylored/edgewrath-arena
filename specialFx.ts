/**
 * Special-move effects: ground shockwaves, fire rings, tornadoes, holy pillars, rune circles
 * and sound waves for the heroes' special moves and the champions' heavy moves (drawn by
 * specialFxView.tsx). A fixed pool of short-lived pieces, each one of a few shapes, so a burst
 * allocates nothing and costs a handful of draw calls only while it plays (pool in fxPool.ts).
 *
 * The champions' moves (championMoves.ts) draw their warnings and strikes with markZone, markLane,
 * markShots, moveBurst and openFx at the end of this file. Champions are also watched from here:
 * an enrage (the champion's speed jumping up) gets a burst of its own, and a move that counts down
 * `telegraphTimer` the old way still gets its warning and strike.
 */

import {ageFx, clearFx, emit, fxDetail, type FxOwner, shadowOf, under} from './fxPool';
import {fireBurst} from './fireFx';
import {fireBreath, fireLane, fireRing} from './fireFxEffects';
import {type HeroClassId} from './types';

export type FxStyle = 'quake' | 'sonic' | 'holy' | 'arcane' | 'shadow' | 'wind' | 'fire';

/**
 * One burst in a style, centred on (x, z) with reach R. Shadow streaks from (x, z) to (x2, z2)
 * when they differ (a blink), otherwise it cuts an X. Wind drifts along (dx, dz).
 */
function burst(style: FxStyle, x: number, z: number, R: number, c1: string, c2: string, dx = 0, dz = 0, x2 = x, z2 = z) {
  fxDetail();
  if (style === 'quake') {
    emit('disk', x, z, 0.25, R * 0.2, R * 0.45, c2, 1.4);
    shadowOf(emit('wave', x, z, 0.45, 0.5, R, c1, 2), '#7c2d12', 0.6);
    emit('ring', x, z, 0.7, 0.8, R * 1.12, '#d6b38a', 0.8);
    // Cracks in the floor.
    under('star', x, z, 0.9, R * 0.45, R * 0.55, '#451a03', 0.7).fadeIn = 0.05;
    const w = emit('column', x, z, 0.4, 0.5, R, c2, 1.1, true);
    w.h0 = 1.2;
    w.h1 = 0.15;
  } else if (style === 'sonic') {
    for (let i = 0; i < 3; i++) shadowOf(emit('ring', x, z, 0.5, 0.5, R * 1.05, i === 1 ? c2 : c1, 2), '#9d174d', 0.45).delay = i * 0.12;
    emit('wave', x, z, 0.6, 0.5, R, c1, 0.9);
    emit('star', x, z, 0.5, 1, 2, c2, 1.2, true).spin = 4;
  } else if (style === 'holy') {
    const pillar = emit('column', x, z, 0.75, 1.2, 0.5, c2, 1.8);
    pillar.h0 = 7;
    pillar.h1 = 7;
    pillar.fadeIn = 0.08;
    emit('star', x, z, 0.6, 1, R * 0.55, c1, 1.6).spin = 0.8;
    shadowOf(emit('wave', x, z, 0.5, 0.6, R, c1, 1.6), '#ca8a04', 0.4);
    emit('ring', x, z, 0.5, 0.5, R * 1.05, '#ffffff', 1, true).delay = 0.1;
    emit('disk', x, z, 0.7, R * 0.35, R * 0.35, c2, 0.6, true);
  } else if (style === 'arcane') {
    const rune = emit('rune', x, z, 0.9, R * 0.5, R * 0.6, c1, 1.6);
    rune.spin = 1.6;
    rune.fadeIn = 0.15;
    shadowOf(rune, '#581c87', 0.6);
    emit('wave', x, z, 0.5, 0.6, R * 1.05, c2, 1.6);
    emit('ring', x, z, 0.45, 0.5, R, c1, 1.2).delay = 0.08;
    const flare = emit('column', x, z, 0.5, 0.9, 0.9, c1, 1.2, true);
    flare.h0 = 0;
    flare.h1 = 2.6;
  } else if (style === 'shadow') {
    const blink = Math.hypot(x2 - x, z2 - z) > 0.5;
    const wisp = emit('swirl', x, z, 0.5, 0.8, 1.3, c1, 2.2);
    wisp.h0 = 1.8;
    wisp.h1 = 2.2;
    wisp.spin = -10;
    shadowOf(wisp, '#064e3b', 0.6);
    if (blink) {
      const s = emit('streak', x, z, 0.4, 1.5, 0.6, c1, 2.2);
      s.rotY = Math.atan2(x2 - x, z2 - z);
      s.h0 = s.h1 = Math.hypot(x2 - x, z2 - z);
      shadowOf(s, '#064e3b', 0.6);
      shadowOf(emit('ring', x2, z2, 0.4, 0.3, R, c1, 1.8), '#065f46', 0.5);
      emit('disk', x2, z2, 0.25, 0.6, 1.2, c2, 1, true);
    } else {
      // Two crossed cuts across the spot.
      for (let k = 0; k < 2; k++) {
        const a = k * Math.PI * 0.5 + Math.PI * 0.25;
        const s = emit('streak', x - Math.sin(a) * R, z - Math.cos(a) * R, 0.35, 1.2, 0.4, k ? c2 : c1, 1.5);
        s.rotY = a;
        s.h0 = R * 1.2;
        s.h1 = R * 2;
        s.delay = k * 0.07;
        shadowOf(s, '#064e3b', 0.6);
      }
      emit('ring', x, z, 0.45, 0.5, R, c1, 1.4);
    }
  } else if (style === 'wind') {
    const t = emit('swirl', x, z, 0.85, 1.1, 2.1, c1, 3);
    t.h0 = 3.6;
    t.h1 = 4.4;
    t.spin = 14;
    t.fadeIn = 0.12;
    t.vx = dx * 8;
    t.vz = dz * 8;
    // Dust caught up in it.
    shadowOf(t, '#57290b', 1).rotY += 1;
    const core = emit('swirl', x, z, 0.75, 0.6, 1.2, c2, 2, true);
    core.h0 = 3;
    core.h1 = 3.4;
    core.spin = 20;
    core.vx = dx * 8;
    core.vz = dz * 8;
    shadowOf(emit('wave', x, z, 0.45, 0.5, R, c1, 1.2), '#9a3412', 0.4);
    for (let i = 1; i < 3; i++) emit('ring', x, z, 0.5, 0.5, R * 0.9, c2, 1.2, true).delay = i * 0.1;
  } else {
    // Fire: a wall of flame that rolls outwards (fireFx.ts), with a scorch left behind.
    fireRing(x, z, 0.5, R, 0.55);
    fireBurst(x, 0.6, z, Math.min(1.6, R * 0.3), 12);
    emit('wave', x, z, 0.5, 0.5, R * 1.05, c1, 1.6);
    emit('disk', x, z, 0.8, R * 0.9, R, c1, 0.5).flicker = true;
    // Scorched floor left behind.
    under('disk', x, z, 1.1, R * 0.8, R, '#431407', 0.6);
    emit('ring', x, z, 0.7, 0.8, R * 1.12, '#d6b38a', 0.6, true);
  }
}

const HEROES: Record<HeroClassId, [FxStyle, string, string, number]> = {
  barbarian: ['quake', '#ef4444', '#fb923c', 6.8],
  wizard: ['arcane', '#c084fc', '#f97316', 4.5],
  bard: ['sonic', '#f472b6', '#fde047', 7],
  paladin: ['holy', '#facc15', '#fef3c7', 6.2],
  rogue: ['shadow', '#34d399', '#a7f3d0', 2.4],
  monk: ['wind', '#fb923c', '#fde68a', 6.8],
};

/** The hero's special move: from (x, z), ending at (x2, z2) after a blink, aimed along aimRotY. */
export function heroSpecialFx(cls: HeroClassId, x: number, z: number, x2: number, z2: number, aimRotY: number) {
  const [style, c1, c2, R] = HEROES[cls];
  burst(style, x, z, R, c1, c2, -Math.sin(aimRotY), -Math.cos(aimRotY), x2, z2);
  if (cls === 'wizard') {
    // The nova's ring of flame rolling out behind its fireballs.
    fireRing(x, z, 0.8, R, 0.45);
  } else if (cls === 'bard') {
    // The encore's healing glow rising round the hero.
    const heal = emit('column', x, z, 0.8, 0.9, 1.1, '#fde047', 1, true);
    heal.h0 = 0.4;
    heal.h1 = 2.4;
    heal.fadeIn = 0.2;
  }
}

// --- Champions ---

interface Champ extends FxOwner {
  kind: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  telegraphKind: string;
  telegraphX: number;
  telegraphZ: number;
  telegraphRadius: number;
}

type Look = [FxStyle, string, string];
const LOOKS: Array<[string, Look]> = [
  ['grog', ['quake', '#ef4444', '#fb923c']],
  ['pip', ['sonic', '#f472b6', '#fde047']],
  ['aurelia', ['holy', '#facc15', '#fef3c7']],
  ['vex', ['arcane', '#c084fc', '#4ade80']],
  ['zane', ['shadow', '#34d399', '#a3e635']],
];
const DRAGON_LOOK: Look = ['fire', '#f97316', '#facc15'];
const DEFAULT_LOOK: Look = ['quake', '#ef4444', '#f97316'];

function lookFor(e: {kind: string; name: string}): Look {
  if (e.kind === 'dragon') return DRAGON_LOOK;
  const n = e.name.toLowerCase();
  for (const [id, look] of LOOKS) if (n.includes(id)) return look;
  return DEFAULT_LOOK;
}

function telegraphFx(e: Champ, [, c1, c2]: Look) {
  fxDetail();
  if (e.telegraphKind === 'slam') {
    // Fills in from the middle; when it reaches the rim, the move lands.
    const fill = emit('disk', e.telegraphX, e.telegraphZ, 1, e.telegraphRadius * 0.15, e.telegraphRadius, c1, 0.6);
    fill.owner = e;
    shadowOf(fill, c1, 0.6);
    emit('ring', e.telegraphX, e.telegraphZ, 1, e.telegraphRadius, e.telegraphRadius, c1, 1.6).owner = e;
  } else if (e.telegraphKind === 'breath') {
    // Five fire lanes reach out where the breath will go.
    for (let k = -2; k <= 2; k++) {
      const a = e.rotY + k * 0.22;
      const s = emit('streak', e.x - Math.sin(a) * 2.5, e.z - Math.cos(a) * 2.5, 1, 1.3, 1.3, c1, 0.8, k % 2 !== 0);
      s.rotY = a + Math.PI;
      s.h0 = 1;
      s.h1 = 18;
      s.owner = e;
      if (k % 2 === 0) shadowOf(s, c1, 0.5);
    }
  } else {
    // Gathering power: a swirl that tightens round the champion.
    const charge = emit('swirl', e.x, e.z, 1, 1.5, 0.6, c1, 1.1);
    charge.h0 = 2.4;
    charge.h1 = 1.8;
    charge.spin = 10;
    charge.owner = e;
    shadowOf(charge, c1, 0.35);
    emit('ring', e.x, e.z, 1, 2.4, 0.6, c2, 1, true).owner = e;
  }
}

function strikeFx(e: Champ, look: Look) {
  const [style, c1, c2] = look;
  if (e.telegraphKind === 'slam') burst(style, e.telegraphX, e.telegraphZ, e.telegraphRadius, c1, c2);
  else if (e.telegraphKind === 'breath') {
    fxDetail();
    for (let k = -2; k <= 2; k++) {
      const a = e.rotY + k * 0.22;
      const s = emit('streak', e.x - Math.sin(a) * 2.5, e.z - Math.cos(a) * 2.5, 0.45, 1.6, 0.6, c2, 1.5, k % 2 !== 0);
      s.rotY = a + Math.PI;
      s.h0 = 18;
      s.h1 = 18;
    }
    fireBreath(e.x - Math.sin(e.rotY) * 2.5, 1.5, e.z - Math.cos(e.rotY) * 2.5, -Math.sin(e.rotY), -Math.cos(e.rotY), 13, 0.9, 0.45);
    emit('wave', e.x - Math.sin(e.rotY) * 2.5, e.z - Math.cos(e.rotY) * 2.5, 0.4, 0.5, 3, c1, 1.3);
  } else {
    fxDetail();
    emit('ring', e.x, e.z, 0.3, 0.3, 2.2, c1, 1.4);
    emit('star', e.x, e.z, 0.3, 0.6, 1.6, c2, 1.4, true);
  }
}

function enrageFx(e: Champ, [, c1, c2]: Look) {
  fxDetail();
  const s = e.kind === 'dragon' ? 1.8 : 1;
  const t = emit('swirl', e.x, e.z, 1.4, 1.4 * s, 2.4 * s, c1, 1.4);
  t.h0 = 3.6 * s;
  t.h1 = 4.2 * s;
  t.spin = 9;
  t.fadeIn = 0.1;
  shadowOf(t, c1, 0.4);
  const aura = emit('column', e.x, e.z, 1, 1.6 * s, 2 * s, c2, 1.2);
  aura.h0 = 0;
  aura.h1 = 4.5 * s;
  shadowOf(emit('wave', e.x, e.z, 0.6, 0.6, 7 * s, c1, 1.8), c1, 0.5);
  emit('ring', e.x, e.z, 0.6, 0.5, 7.5 * s, c2, 1, true).delay = 0.15;
  emit('star', e.x, e.z, 0.8, 1.5 * s, 3 * s, c1, 1.1, true).spin = 2;
}

interface Watch {
  e: Champ | null;
  tele: number;
  speed: number;
  look: Look;
  seen: boolean;
}
const watched: Watch[] = Array.from({length: 4}, () => ({e: null, tele: 0, speed: 0, look: DEFAULT_LOOK, seen: false}));

function watchChampions(enemies: readonly Champ[]) {
  for (const w of watched) w.seen = false;
  for (const e of enemies) {
    if (!e.alive || (e.kind !== 'rival' && e.kind !== 'dragon')) continue;
    let w: Watch | null = null;
    for (const c of watched) if (c.e === e) w = c;
    if (!w) {
      for (const c of watched) {
        if (!c.e) {
          w = c;
          break;
        }
      }
      if (!w) continue;
      w.e = e;
      w.tele = 0;
      w.speed = e.speed;
      w.look = lookFor(e);
    }
    w.seen = true;
    if (e.telegraphTimer > 0 && w.tele <= 0) telegraphFx(e, w.look);
    else if (e.telegraphTimer <= 0 && w.tele > 0) strikeFx(e, w.look);
    if (e.speed > w.speed * 1.1) enrageFx(e, w.look);
    w.tele = e.telegraphTimer;
    w.speed = e.speed;
  }
  for (const w of watched) if (!w.seen) w.e = null;
}

/** Watches the champions and ages every piece; called once per frame while the fight runs. */
export function stepSpecialFx(dt: number, enemies: readonly Champ[]) {
  watchChampions(enemies);
  ageFx(dt);
}

export function clearSpecialFx() {
  clearFx();
  for (const w of watched) w.e = null;
}
// --- Champion moves (championMoves.ts) ---

/** Who a move belongs to: its look comes from the champion's name and kind. */
interface Mover {
  kind: string;
  name: string;
}

/** A marked circle that fills in until the move lands on it. */
export function markZone(o: FxOwner, m: Mover, x: number, z: number, r: number) {
  fxDetail();
  const [, c1] = lookFor(m);
  const fill = emit('disk', x, z, 1, r * 0.15, r, c1, 0.6);
  fill.owner = o;
  shadowOf(fill, c1, 0.6);
  emit('ring', x, z, 1, r, r, c1, 1.6).owner = o;
}

/** A lane from (x, z) along (dx, dz), `w` wide: a charge or a swoop will run down it. */
export function markLane(o: FxOwner, m: Mover, x: number, z: number, dx: number, dz: number, len: number, w: number) {
  fxDetail();
  const [, c1, c2] = lookFor(m);
  const rot = Math.atan2(dx, dz);
  const lane = emit('streak', x, z, 1, w * 0.6, w, c1, 1.4);
  lane.rotY = rot;
  lane.h0 = lane.h1 = len * 1.25;
  lane.owner = o;
  shadowOf(lane, c1, 0.9);
  const core = emit('streak', x, z, 1, w * 0.15, w * 0.45, c2, 1.5, true);
  core.rotY = rot;
  core.h0 = core.h1 = len * 1.25;
  core.owner = o;
  emit('ring', x + dx * len, z + dz * len, 1, w * 0.5, w * 0.5, c1, 1.4).owner = o;
  // Ignis Rex's lanes smoulder with real flames and flare up when the move lands (fireFxEffects.ts).
  if (m.kind === 'dragon') fireLane(x, z, dx, dz, len, w, 0, o);
}

/** One thin line per shot about to fly from (x, z), so the gaps between them show. */
export function markShots(o: FxOwner, m: Mover, x: number, z: number, angles: readonly number[], len: number, w = 0.55) {
  fxDetail();
  const [, c1, c2] = lookFor(m);
  for (const a of angles) {
    const s = emit('streak', x, z, 1, w * 0.55, w, c1, 1.1);
    s.rotY = a;
    s.h0 = len * 0.5;
    s.h1 = len;
    s.owner = o;
  }
  const charge = emit('swirl', x, z, 1, 1.5, 0.6, c2, 1);
  charge.h0 = 2.4;
  charge.h1 = 1.8;
  charge.spin = 10;
  charge.owner = o;
}

/** The strike itself, in the champion's style. A blink streaks from (x, z) to (x2, z2). */
export function moveBurst(m: Mover, x: number, z: number, r: number, x2 = x, z2 = z) {
  const [style, c1, c2] = lookFor(m);
  if (x2 !== x || z2 !== z) burst('shadow', x, z, r, c1, c2, 0, 0, x2, z2);
  else burst(style, x, z, r, c1, c2);
}

/** Dazed after a missed charge or leap: stars turning at its feet while it's open. */
export function openFx(m: Mover, x: number, z: number, sec: number) {
  fxDetail();
  const [, c1, c2] = lookFor(m);
  const big = m.kind === 'dragon' ? 2 : 1;
  emit('star', x, z, sec, 1.1 * big, 1.3 * big, '#fde047', 1.4).spin = 5;
  emit('ring', x, z, sec, 1.5 * big, 1.6 * big, c2, 1, true);
  shadowOf(emit('wave', x, z, 0.5, 0.5, 2.6 * big, c1, 1), c1, 0.4);
}
