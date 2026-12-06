/**
 * The four newer horde kinds and their moves: the Skeleton Archer keeps its
 * distance and looses telegraphed arrows, Bat Imps flit in swarms, the
 * Pumpkin Bomber rushes in and bursts into confetti, and the Shield Bearer's
 * barrel soaks up most of any hit from the front.
 *
 * survivor.ts spawns them from NEW_KIND_STATS; Game.tsx's enemy loop hands each
 * one to updateEnemyKind once it has picked a target, and damageEnemy asks
 * shieldBlocks before applying a hit. The archers' aim lines are drawn by
 * enemyKindsView.tsx from archerAims().
 */

export type NewKind = 'archer' | 'bat' | 'bomber' | 'shield';

export function isNewKind(kind: string): kind is NewKind {
  return kind === 'archer' || kind === 'bat' || kind === 'bomber' || kind === 'shield';
}

export interface NewKindStats {
  name: string;
  /** Health before horde scaling: hp + hpPerLevel * L, as in survivor.ts's createEnemy. */
  hp: number;
  hpPerLevel: number;
  radius: number;
  speed: number;
  gold: number;
  score: number;
  xp: number;
  /** First stage the kind shows up on, and its share of the horde from then on. */
  fromLevel: number;
  share: number;
}

export const NEW_KIND_STATS: Record<NewKind, NewKindStats> = {
  archer: {name: 'Skeleton Archer', hp: 52, hpPerLevel: 10, radius: 0.78, speed: 3.2, gold: 2, score: 60, xp: 2, fromLevel: 3, share: 0.07},
  // Bats come in swarms (see BAT_SWARM), so their share per pick is small.
  bat: {name: 'Bat Imp', hp: 20, hpPerLevel: 4, radius: 0.55, speed: 5.4, gold: 1, score: 25, xp: 1, fromLevel: 4, share: 0.035},
  bomber: {name: 'Pumpkin Bomber', hp: 44, hpPerLevel: 9, radius: 0.8, speed: 3.0, gold: 1, score: 50, xp: 1, fromLevel: 5, share: 0.08},
  shield: {name: 'Shield Bearer', hp: 118, hpPerLevel: 20, radius: 0.95, speed: 2.6, gold: 2, score: 80, xp: 3, fromLevel: 6, share: 0.05},
};

/** Extra bats that follow the first one out of the tunnels: min plus up to range more. */
export const BAT_SWARM = {min: 3, range: 3};

const ARCHER_RANGE = 13;
const ARCHER_KEEP = 8.5;
const ARCHER_TOO_CLOSE = 5;
const ARCHER_DRAW = 0.8;
const ARCHER_COOLDOWN = 3.4;
const ARROW_SPEED = 12.5;
const ARROW_DAMAGE = 16;
const BAT_BITE = 8;
const BOMBER_CHARGE_RANGE = 7;
const BOMBER_LIGHT_RANGE = 2.1;
const BOMBER_FUSE = 0.9;
const BOMBER_RADIUS = 2.6;
const BOMBER_DAMAGE = 26;
/** The burst also knocks nearby foes about, so luring a bomber into the crowd pays off. */
const BOMBER_FOE_DAMAGE = 45;
const SHIELD_TURN = 1.5;
const SHIELD_BASH = 15;
/** Hits arriving within this angle of straight-on (cosine) glance off the barrel, which lets SHIELD_CHIP of them through. */
const SHIELD_COS = 0.42;
export const SHIELD_CHIP = 0.2;

/** The subset of Game.tsx's EnemyRuntime these moves use. */
export interface KindEnemy {
  id: string;
  kind: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  radius: number;
  speed: number;
  attackCd: number;
  hitFlash: number;
  alive: boolean;
  fleeing?: boolean;
}

/** Effects and damage the moves need from Game.tsx, built once per frame. */
export interface KindFx {
  /** Multiplier on telegraph times (the Assist setting lengthens them). */
  telegraph: number;
  /** Speed multiplier (the Assist setting slows foes). */
  speed: number;
  /** The horde's damage scaling for this enemy. */
  scale: (e: KindEnemy) => number;
  /** Hit whoever this enemy targets for `dmg` (already scaled). */
  hitTarget: (dmg: number, toAlly: boolean) => void;
  /** Hit the hero and Sir Bumbles if within `r` of (x, z). */
  blast: (x: number, z: number, r: number, dmg: number) => void;
  /** Hit other foes within `r` of (x, z). */
  hurtFoes: (src: KindEnemy, x: number, z: number, r: number, dmg: number) => void;
  arrow: (x: number, z: number, vx: number, vz: number, dmg: number) => void;
  ring: (x: number, z: number, r: number, color: string, sec: number, danger: boolean) => void;
  puff: (x: number, y: number, z: number, color: string, count: number, speed: number, size: number) => void;
  burstSound: () => void;
  shootSound: () => void;
}

interface KindState {
  facing: number;
  aimX: number;
  aimZ: number;
  drawing: boolean;
  lit: boolean;
  fuse: number;
  weave: number;
}

const states = new WeakMap<KindEnemy, KindState>();
const drawing = new Set<KindEnemy>();

function stateOf(e: KindEnemy): KindState {
  let st = states.get(e);
  if (!st) {
    st = {facing: e.rotY, aimX: 0, aimZ: 0, drawing: false, lit: false, fuse: 0, weave: Math.random() * Math.PI * 2};
    states.set(e, st);
  }
  return st;
}

export interface ArcherAim {
  x: number;
  z: number;
  ax: number;
  az: number;
  /** 0 at the start of the draw, 1 at release. */
  t: number;
}

const _aims: ArcherAim[] = [];

/** Aim lines of archers drawing right now, for enemyKindsView.tsx. The array is reused. */
export function archerAims(): readonly ArcherAim[] {
  let n = 0;
  for (const e of drawing) {
    const st = states.get(e);
    if (!e.alive || e.fleeing || !st?.drawing) {
      drawing.delete(e);
      continue;
    }
    const a = _aims[n] ?? (_aims[n] = {x: 0, z: 0, ax: 0, az: 0, t: 0});
    a.x = e.x;
    a.z = e.z;
    a.ax = st.aimX;
    a.az = st.aimZ;
    a.t = Math.min(1, 1 - e.attackCd / ARCHER_DRAW);
    n++;
  }
  _aims.length = n;
  return _aims;
}

/** Steps toward (or, with a negative `pace`, away from) the target, blended with the crowd separation push. */
function step(e: KindEnemy, dx: number, dz: number, dist: number, sepX: number, sepZ: number, pace: number, dt: number) {
  const top = Math.abs(pace);
  let mx = (dx / dist) * pace + sepX;
  let mz = (dz / dist) * pace + sepZ;
  const m = Math.hypot(mx, mz);
  if (m > top && top > 0) {
    mx *= top / m;
    mz *= top / m;
  }
  e.x += mx * dt;
  e.z += mz * dt;
}

/**
 * Moves and attacks one of the newer kinds toward the target (dx, dz) away. Returns false for other kinds,
 * which keep Game.tsx's own movement and attacks.
 */
export function updateEnemyKind(
  e: KindEnemy,
  dx: number,
  dz: number,
  dist: number,
  sepX: number,
  sepZ: number,
  toAlly: boolean,
  fx: KindFx,
  dt: number,
): boolean {
  if (!isNewKind(e.kind)) return false;
  const st = stateOf(e);
  const pace = e.speed * fx.speed;
  const face = Math.atan2(dx, dz) + Math.PI;

  if (e.kind === 'archer') {
    const draw = ARCHER_DRAW * fx.telegraph;
    if (st.drawing) {
      // Stand and hold the aim locked at the start of the draw; the hero sees the line and can step aside.
      e.x += sepX * dt * 0.3;
      e.z += sepZ * dt * 0.3;
      e.rotY = Math.atan2(st.aimX - e.x, st.aimZ - e.z) + Math.PI;
      if (e.attackCd <= 0) {
        st.drawing = false;
        drawing.delete(e);
        const ax = st.aimX - e.x;
        const az = st.aimZ - e.z;
        const len = Math.hypot(ax, az) || 1;
        fx.arrow(e.x + (ax / len) * 0.8, e.z + (az / len) * 0.8, (ax / len) * ARROW_SPEED, (az / len) * ARROW_SPEED, ARROW_DAMAGE * fx.scale(e));
        if (soundCueDue()) fx.shootSound();
        e.attackCd = ARCHER_COOLDOWN + Math.random() * 0.8;
      }
      return true;
    }
    e.rotY = face;
    // Keep a firing distance: close in from afar, back off when crowded.
    if (dist > ARCHER_KEEP + 1) step(e, dx, dz, dist, sepX, sepZ, pace, dt);
    else if (dist < ARCHER_TOO_CLOSE) step(e, dx, dz, dist, sepX, sepZ, -pace * 0.75, dt);
    else {
      e.x += sepX * dt;
      e.z += sepZ * dt;
    }
    if (e.attackCd <= draw) {
      if (dist < ARCHER_RANGE) {
        st.drawing = true;
        st.aimX = e.x + dx;
        st.aimZ = e.z + dz;
        drawing.add(e);
        e.attackCd = draw;
      } else e.attackCd = draw + 0.05;
    }
    return true;
  }

  if (e.kind === 'bat') {
    // Flit in toward the target on a weaving path; after each bite, dart back out.
    st.weave += dt * 6;
    const w = Math.sin(st.weave) * 0.55;
    const ux = dx / dist;
    const uz = dz / dist;
    e.rotY = face;
    if (dist > e.radius + 0.7) step(e, dx - uz * w * dist * 0.4, dz + ux * w * dist * 0.4, dist, sepX, sepZ, pace, dt);
    else {
      e.x += sepX * dt;
      e.z += sepZ * dt;
    }
    if (e.attackCd <= 0 && dist <= e.radius + 1.2) {
      fx.hitTarget(BAT_BITE * fx.scale(e), toAlly);
      e.attackCd = 0.9 + Math.random() * 0.3;
      e.vx -= ux * 6;
      e.vz -= uz * 6;
    }
    return true;
  }

  if (e.kind === 'bomber') {
    e.rotY = face;
    if (!st.lit) {
      // Waddle in, then sprint the last few metres.
      step(e, dx, dz, dist, sepX, sepZ, dist < BOMBER_CHARGE_RANGE ? pace * 1.7 : pace, dt);
      // Hold the action timer high so the crowd only plays the wind-up once the fuse is lit.
      e.attackCd = 5;
      if (dist < BOMBER_LIGHT_RANGE) {
        st.lit = true;
        st.fuse = BOMBER_FUSE * fx.telegraph;
        e.attackCd = st.fuse;
        fx.ring(e.x, e.z, BOMBER_RADIUS, '#f97316', st.fuse, true);
      }
      return true;
    }
    // Fuse burning: stand still and shiver (the hit flash reads as a flicker), then burst.
    st.fuse -= dt;
    e.attackCd = Math.max(0.01, st.fuse);
    if (Math.floor(st.fuse * 7) !== Math.floor((st.fuse + dt) * 7)) e.hitFlash = 0.1;
    if (st.fuse <= 0) {
      e.alive = false;
      fx.burstSound();
      fx.ring(e.x, e.z, BOMBER_RADIUS, '#fde047', 0.35, false);
      // Confetti, sparks and pumpkin bits.
      for (const c of ['#ef4444', '#3b82f6', '#22c55e', '#facc15']) fx.puff(e.x, 1.3, e.z, c, 6, 7, 0.14);
      fx.puff(e.x, 1.4, e.z, '#ef6a1a', 8, 5.5, 0.2);
      fx.puff(e.x, 1.6, e.z, '#fff3b0', 6, 8, 0.1);
      fx.blast(e.x, e.z, BOMBER_RADIUS, BOMBER_DAMAGE * fx.scale(e));
      fx.hurtFoes(e, e.x, e.z, BOMBER_RADIUS, BOMBER_FOE_DAMAGE);
    }
    return true;
  }

  // Shield Bearer: turns slowly, so circling round it gets behind the barrel.
  let turn = face - st.facing;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  st.facing += Math.max(-SHIELD_TURN * dt, Math.min(SHIELD_TURN * dt, turn));
  e.rotY = st.facing;
  if (dist > e.radius + 0.95) step(e, dx, dz, dist, sepX, sepZ, pace, dt);
  else {
    e.x += sepX * dt;
    e.z += sepZ * dt;
  }
  if (e.attackCd <= 0 && dist <= e.radius + 1.45 && Math.abs(turn) < 0.9) {
    fx.hitTarget(SHIELD_BASH * fx.scale(e), toAlly);
    e.attackCd = 1.6;
  }
  return true;
}

let lastCue = 0;

/** True at most every 0.12 s, so a stream of blocked shots or arrows doesn't stack up the same sound. */
export function soundCueDue(now = performance.now()) {
  if (now - lastCue < 120) return false;
  lastCue = now;
  return true;
}

/**
 * True when a hit travelling along (kx, kz) strikes a Shield Bearer's barrel head-on. Called by damageEnemy
 * for the hero's hits; its knockback direction points from the source toward the enemy.
 */
export function shieldBlocks(e: {kind: string; rotY: number}, kx: number, kz: number): boolean {
  if (e.kind !== 'shield') return false;
  const len = Math.hypot(kx, kz);
  if (len < 1e-4) return false;
  // Facing is -Z in model space: (-sin, -cos). A head-on hit travels against it.
  const dot = (kx * Math.sin(e.rotY) + kz * Math.cos(e.rotY)) / len;
  return dot > SHIELD_COS;
}
