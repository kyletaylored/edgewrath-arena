/**
 * Breakable arena props: crates, barrels and pots that pop open for gold, XP or
 * a snack, rare treasure chests that burst with gold, gold veins and crystal
 * clusters that take longer but pay out more, and stone pillars that work as cover until they crumble.
 *
 * Game.tsx owns the simulation and calls in at a few points:
 * - `resetBreakables(arenaR, stageLevel)` lays out a fresh set when a stage starts.
 * - `hitBreakableAt`, `hitBreakablesInArc` and `hitBreakablesInRadius` apply
 *   shots, melee sweeps and area effects to props.
 * - `pushOutOfBreakables(body, radius)` keeps the hero, ally and enemies from
 *   walking through props.
 * - `takeBrokenProps()` hands over the props that broke this frame, so Game.tsx
 *   can pay out their rewards and puff out the debris.
 *
 * Every prop is solid until it breaks, then it is gone for the rest of the stage.
 * The renderer lives in breakablesView.tsx.
 */


import {TUNNEL_RADIUS, tunnelSpots} from './tunnels';
import {statProp} from './runStats';

export type BreakableKind = 'crate' | 'barrel' | 'pot' | 'chest' | 'goldVein' | 'crystal' | 'pillar';

export interface BreakableDef {
  hp: number;
  radius: number;
  /** Gold, XP and HP handed out when it breaks. */
  gold: number;
  xp: number;
  heal: number;
  /** Debris colors for the break puff. */
  debris: readonly [string, string];
  /** Whether auto-fire will aim at it when no enemy is in range. Pillars are cover, so no. */
  autoTarget: boolean;
}

export const BREAKABLES: Record<BreakableKind, BreakableDef> = {
  crate: {hp: 30, radius: 0.75, gold: 3, xp: 1, heal: 0, debris: ['#a16207', '#713f12'], autoTarget: true},
  barrel: {hp: 40, radius: 0.65, gold: 2, xp: 3, heal: 0, debris: ['#92400e', '#57534e'], autoTarget: true},
  pot: {hp: 14, radius: 0.55, gold: 4, xp: 0, heal: 12, debris: ['#c2410c', '#fdba74'], autoTarget: true},
  // Rarer and richer than a crate; chestFx.ts adds the coin fountain and the bonus heal or crystal burst.
  chest: {hp: 60, radius: 0.8, gold: 22, xp: 3, heal: 0, debris: ['#8b5a2b', '#fbbf24'], autoTarget: true},
  goldVein: {hp: 150, radius: 1.15, gold: 16, xp: 2, heal: 0, debris: ['#fbbf24', '#78716c'], autoTarget: true},
  crystal: {hp: 120, radius: 1.05, gold: 2, xp: 12, heal: 0, debris: ['#a78bfa', '#60a5fa'], autoTarget: true},
  pillar: {hp: 260, radius: 1.0, gold: 2, xp: 0, heal: 0, debris: ['#b89b78', '#e7d3b1'], autoTarget: false},
};

export interface BreakableProp {
  id: number;
  kind: BreakableKind;
  x: number;
  z: number;
  /** Turn around the vertical axis, for variety. */
  rotY: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  /** Seconds left on the hit wobble and flash. */
  hitFlash: number;
}

const props: BreakableProp[] = [];
const broken: BreakableProp[] = [];
let layoutVersion = 0;

/** Every prop of the current stage, alive or not. Read by the renderer. */
export const breakableProps: ReadonlyArray<Readonly<BreakableProp>> = props;

/** Changes whenever a new layout is made, so the renderer knows to rebuild. */
export function breakablesLayoutVersion() {
  return layoutVersion;
}

/** Small seeded generator, so each stage has its own layout that stays the same run to run. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hero start position, kept clear so the round never opens boxed in. */
const START_X = 0;
const START_Z = 8;

/** Lays out a fresh set of props for a stage. */
export function resetBreakables(arenaR: number, stageLevel: number) {
  props.length = 0;
  broken.length = 0;
  layoutVersion++;
  const rng = seeded(1013 + stageLevel * 7919);
  const maxR = arenaR - 4;

  const fits = (x: number, z: number, r: number) => {
    const d = Math.hypot(x, z);
    if (d < 6 || d > maxR - r) return false;
    if (Math.hypot(x - START_X, z - START_Z) < 5 + r) return false;
    // Keep the tunnel mouths clear so the horde can get out.
    for (const t of tunnelSpots(arenaR)) if (Math.hypot(t.x - x, t.z - z) < TUNNEL_RADIUS + r + 1.6) return false;
    for (const p of props) {
      // Leave room for a crowd to squeeze between props.
      if (Math.hypot(p.x - x, p.z - z) < p.radius + r + 1.4) return false;
    }
    return true;
  };
  const add = (kind: BreakableKind, x: number, z: number) => {
    const def = BREAKABLES[kind];
    props.push({
      id: props.length,
      kind,
      x,
      z,
      rotY: rng() * Math.PI * 2,
      hp: def.hp,
      maxHp: def.hp,
      radius: def.radius,
      alive: true,
      hitFlash: 0,
    });
  };
  /** Tries random spots in a ring band until one fits. */
  const place = (kind: BreakableKind, minFrac: number, maxFrac: number, angle?: number) => {
    const r = BREAKABLES[kind].radius;
    for (let tries = 0; tries < 40; tries++) {
      const a = angle !== undefined && tries < 10 ? angle + (rng() - 0.5) * 0.4 : rng() * Math.PI * 2;
      const d = maxR * (minFrac + rng() * (maxFrac - minFrac));
      const x = Math.sin(a) * d;
      const z = Math.cos(a) * d;
      if (fits(x, z, r)) {
        add(kind, x, z);
        return {x, z};
      }
    }
    return null;
  };

  // Pillars first, spread round the arena as cover.
  const pillars = 6;
  const turn = rng() * Math.PI * 2;
  for (let i = 0; i < pillars; i++) place('pillar', 0.4, 0.62, turn + (i / pillars) * Math.PI * 2);
  for (let i = 0; i < 4; i++) place('goldVein', 0.45, 0.95);
  for (let i = 0; i < 4; i++) place('crystal', 0.3, 0.9);

  // Small props come in little clusters, like a supply drop.
  const clusterKinds: BreakableKind[] = ['crate', 'barrel', 'pot'];
  for (let c = 0; c < 11; c++) {
    const centre = place(clusterKinds[c % 3], 0.2, 0.95);
    if (!centre) continue;
    const extra = 1 + Math.floor(rng() * 2);
    for (let k = 0; k < extra; k++) {
      const kind = clusterKinds[Math.floor(rng() * 3)];
      const r = BREAKABLES[kind].radius;
      for (let tries = 0; tries < 12; tries++) {
        const a = rng() * Math.PI * 2;
        const x = centre.x + Math.sin(a) * (2.2 + rng());
        const z = centre.z + Math.cos(a) * (2.2 + rng());
        if (fits(x, z, r)) {
          add(kind, x, z);
          break;
        }
      }
    }
  }

  // One to three treasure chests, out in the open band away from the middle.
  const chests = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < chests; i++) place('chest', 0.35, 0.9);
}

/** Damages one prop; queues it for its rewards if this breaks it. */
function damageProp(p: BreakableProp, dmg: number) {
  if (!p.alive) return;
  p.hp -= dmg;
  p.hitFlash = 0.18;
  if (p.hp <= 0) {
    p.hp = 0;
    p.alive = false;
    broken.push(p);
    statProp();
  }
}

/** A shot of radius `r` at (x, z): damages the first prop it touches and returns true if it hit one. */
export function hitBreakableAt(x: number, z: number, r: number, dmg: number): boolean {
  for (const p of props) {
    if (p.alive && Math.hypot(p.x - x, p.z - z) <= p.radius + r) {
      damageProp(p, dmg);
      return true;
    }
  }
  return false;
}

/** A melee sweep from (x, z) facing (dirX, dirZ): damages every prop in front within `range`. */
export function hitBreakablesInArc(x: number, z: number, dirX: number, dirZ: number, range: number, dmg: number) {
  for (const p of props) {
    if (!p.alive) continue;
    const dx = p.x - x;
    const dz = p.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > range + p.radius) continue;
    const dot = dist > 0.01 ? (dx * dirX + dz * dirZ) / dist : 1;
    if (dot > -0.15 || dist < 1.8 + p.radius) damageProp(p, dmg);
  }
}

/** An area effect centred on (x, z): damages every prop within `radius`. */
export function hitBreakablesInRadius(x: number, z: number, radius: number, dmg: number) {
  for (const p of props) {
    if (p.alive && Math.hypot(p.x - x, p.z - z) <= radius + p.radius) damageProp(p, dmg);
  }
}

/** Whether a shot of radius `r` at (x, z) is stopped by a prop (enemy shots use this to hit cover). */
export function breakableBlocks(x: number, z: number, r: number, dmg: number): boolean {
  return hitBreakableAt(x, z, r, dmg * 0.5);
}

/** The closest prop auto-fire may aim at within `range` of (x, z), or null. */
export function nearestBreakable(x: number, z: number, range: number): BreakableProp | null {
  let best: BreakableProp | null = null;
  let bestDist = range;
  for (const p of props) {
    if (!p.alive || !BREAKABLES[p.kind].autoTarget) continue;
    const d = Math.hypot(p.x - x, p.z - z) - p.radius;
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/**
 * Pushes a round body of `radius` out of any prop it overlaps. Returns true if
 * it moved, so callers with a physics body know to move that too.
 */
export function pushOutOfBreakables(body: {x: number; z: number}, radius: number): boolean {
  let moved = false;
  // It's called for every foe every frame with differently shaped objects, so reading
  // body.x inside the loop made a new number object per prop. Read it once instead,
  // and use an index loop (a for-of loop allocated an iterator result per prop).
  let x = body.x;
  let z = body.z;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!p.alive) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const min = p.radius + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2);
    if (d < 0.001) {
      x = p.x + min;
    } else {
      x = p.x + (dx / d) * min;
      z = p.z + (dz / d) * min;
    }
    moved = true;
  }
  if (moved) {
    body.x = x;
    body.z = z;
  }
  return moved;
}

/** Ticks the hit wobble timers. */
export function updateBreakables(dt: number) {
  for (const p of props) if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
}

const NONE_BROKEN: BreakableProp[] = [];

/** Props that broke since the last call; the list is emptied each time. */
export function takeBrokenProps(): BreakableProp[] {
  if (broken.length === 0) return NONE_BROKEN;
  const out = broken.slice();
  broken.length = 0;
  return out;
}