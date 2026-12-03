/**
 * Survivor loop: auto-fire, XP crystals, level-ups with a choose-1-of-3
 * upgrade card, and continuous horde spawning with a survival timer.
 *
 * Game.tsx owns the simulation; this module hooks into it at a few points:
 * - `withSurvivorStats(stats)` wraps the hero stats object so upgrades can
 *   raise its fields in place for the rest of the stage.
 * - `resetSurvivor(stage)` runs when a stage starts.
 * - `updateSurvivor(sim, dt, arenaR)` runs at the top of every playing frame
 *   and returns true while the level-up card is open (the frame should stop).
 * - `survivorAutoAim(sim, range)` decides whether a hand auto-fires.
 * - `onSurvivorKill(enemy)` drops XP crystals.
 * - `survivorHoldsWaves()` keeps the wave system waiting during the timer.
 * - `survivorDamageScale(enemy)` softens hits from horde-spawned enemies.
 *
 * Upgrade cards live in survivorUpgrades.ts; the crystals and the XP bar,
 * timer and card overlay live in survivorUi.tsx.
 *
 * Upgrades and level reset at the start of every stage.
 */

import {useSyncExternalStore} from 'react';
import {makeOffer, RARITY, UPGRADES, type UpgradeOffer} from './survivorUpgrades';
import {gameAudio} from './utils/helper';

// ============================================================================
// Tuning
// ============================================================================

export const MAX_GEMS = 300;
const BASE_MAGNET_RADIUS = 2.4;
const COLLECT_RADIUS = 0.7;
/** XP needed to go from `level` to `level + 1`. */
const xpToNext = (level: number) => 6 + level * 5;
/** Horde survival timer in seconds for a stage level. */
const surviveSeconds = (level: number) => 47.5 + level * 7.5;
/** Enemies kept alive at most during the horde timer. */
const aliveCap = (level: number) => 24 + level * 8;
/** Horde enemies come in numbers, so each one is much weaker than a hand-placed wave enemy. */
const HORDE_HP_MULT = 0.4;
/** Horde enemies also hit softer, since several are usually in contact at once. */
const HORDE_DAMAGE_MULT = 0.55;
/** XP dropped per kill. Rivals and the dragon drop nothing so duels don't end on a card. */
const XP_BY_KIND: Record<string, number> = {skeleton: 1, goblin: 1, brute: 5};

// ============================================================================
// Types shared with Game.tsx (structural subsets of its runtime objects)
// ============================================================================

export interface SurvivorStats {
  damageMult: number;
  attackSpeedMult: number;
  speed: number;
  critChance: number;
  hpRegen: number;
  specialCooldown: number;
  extraBeeChance: number;
}

export interface SurvivorEnemy {
  id: string;
  kind: 'skeleton' | 'goblin' | 'brute' | 'rival' | 'dragon';
  name: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  attackCd: number;
  telegraphTimer: number;
  telegraphMax: number;
  telegraphX: number;
  telegraphZ: number;
  telegraphRadius: number;
  telegraphKind: 'slam' | 'breath' | 'ranged';
  hitFlash: number;
  stunTimer: number;
  goldValue: number;
  scoreValue: number;
  alive: boolean;
}

export interface SurvivorSim {
  playerPos: {x: number; z: number};
  rotY: number;
  hp: number;
  maxHp: number;
  enemies: SurvivorEnemy[];
  bannerText: string | null;
  bannerAccent: string;
  bannerTimer: number;
}

export interface SurvivorStage {
  level: number;
  mode: string;
  waves: ReadonlyArray<{skeletons: number; goblins: number; brutes: number}>;
}

// ============================================================================
// Module state
// ============================================================================

interface Gem {
  active: boolean;
  x: number;
  z: number;
  value: number;
  /** Seconds since spawn, for the bob and spin. */
  age: number;
  pulled: boolean;
}

const state = {
  base: null as SurvivorStats | null,
  live: null as SurvivorStats | null,
  sim: null as SurvivorSim | null,
  stage: null as SurvivorStage | null,
  level: 1,
  xp: 0,
  pendingLevels: 0,
  magnetMult: 1,
  gems: Array.from({length: MAX_GEMS}, (): Gem => ({active: false, x: 0, z: 0, value: 1, age: 0, pulled: false})),
  nextGem: 0,
  timeLeft: 0,
  elapsed: 0,
  spawnAcc: 0,
  spawnCounter: 0,
  pickupSoundCd: 0,
  uiTimer: 0,
};

/** Crystal pool, read by the renderer in survivorUi.tsx. */
export const survivorGems: ReadonlyArray<Readonly<Gem>> = state.gems;

// ============================================================================
// UI store
// ============================================================================

export interface SurvivorUi {
  level: number;
  xp: number;
  xpNext: number;
  /** Seconds left on the horde timer, or null outside horde stages / after it ends. */
  timeLeft: number | null;
  offer: UpgradeOffer[] | null;
}

let ui: SurvivorUi = {level: 1, xp: 0, xpNext: xpToNext(1), timeLeft: null, offer: null};
const listeners = new Set<() => void>();

function publish(patch: Partial<SurvivorUi>) {
  ui = {...ui, ...patch};
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSurvivorUi(): SurvivorUi {
  return useSyncExternalStore(subscribe, () => ui, () => ui);
}

function hordeActive() {
  return state.stage?.mode === 'horde' && state.timeLeft > 0;
}

function publishProgress() {
  publish({
    level: state.level,
    xp: state.xp,
    xpNext: xpToNext(state.level),
    timeLeft: hordeActive() ? state.timeLeft : null,
  });
}

// ============================================================================
// Hooks called from Game.tsx
// ============================================================================

/** Registers the stats object upgrades will modify; returns it unchanged. */
export function withSurvivorStats<T extends SurvivorStats>(stats: T): T {
  state.base = {...stats};
  state.live = stats;
  return stats;
}

export function resetSurvivor(stage: SurvivorStage) {
  if (state.base && state.live) Object.assign(state.live, state.base);
  state.stage = stage;
  state.level = 1;
  state.xp = 0;
  state.pendingLevels = 0;
  state.magnetMult = 1;
  for (const g of state.gems) g.active = false;
  state.timeLeft = stage.mode === 'horde' ? surviveSeconds(stage.level) : 0;
  state.elapsed = 0;
  state.spawnAcc = 0;
  publish({offer: null});
  publishProgress();
}

export function survivorHoldsWaves() {
  return hordeActive();
}

/** Multiplier for damage an enemy deals to the hero. */
export function survivorDamageScale(e: {id: string}) {
  return e.id.startsWith('sv-') ? HORDE_DAMAGE_MULT : 1;
}

export function onSurvivorKill(e: {kind: string; x: number; z: number}) {
  let xp = XP_BY_KIND[e.kind] ?? 0;
  // Bigger kills drop a few crystals in a little burst.
  const drops = xp >= 5 ? 3 : 1;
  for (let i = 0; i < drops && xp > 0; i++) {
    const value = i === drops - 1 ? xp : Math.floor(xp / drops);
    xp -= value;
    const g = state.gems[state.nextGem];
    state.nextGem = (state.nextGem + 1) % MAX_GEMS;
    const a = Math.random() * Math.PI * 2;
    const r = drops > 1 ? 0.4 + Math.random() * 0.5 : 0;
    g.active = true;
    g.x = e.x + Math.cos(a) * r;
    g.z = e.z + Math.sin(a) * r;
    g.value = value;
    g.age = 0;
    g.pulled = false;
  }
}

/**
 * Turns the hero toward the nearest enemy within `range` and returns true if
 * there is one, meaning the hand should fire.
 */
export function survivorAutoAim(sim: SurvivorSim, range: number): boolean {
  let best: SurvivorEnemy | null = null;
  let bestDist = Infinity;
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - sim.playerPos.x, e.z - sim.playerPos.z) - e.radius;
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  if (!best || bestDist > range) return false;
  sim.rotY = Math.atan2(best.x - sim.playerPos.x, best.z - sim.playerPos.z) + Math.PI;
  return true;
}

/** Advances crystals, XP and spawning. Returns true while the upgrade card is open. */
export function updateSurvivor(sim: SurvivorSim, dt: number, arenaR: number): boolean {
  state.sim = sim;
  if (ui.offer) return true;
  const stage = state.stage;
  if (!stage) return false;

  updateGems(sim, dt);
  if (stage.mode === 'horde') updateSpawner(sim, stage, dt, arenaR);

  if (state.pendingLevels > 0) {
    state.pendingLevels--;
    gameAudio.playLevelUpStinger();
    publish({offer: makeOffer()});
    publishProgress();
    return true;
  }

  state.uiTimer += dt;
  if (state.uiTimer >= 0.1) {
    state.uiTimer = 0;
    publishProgress();
  }
  return false;
}

/** Applies the chosen upgrade card and resumes play. */
export function chooseUpgrade(index: number) {
  const offer = ui.offer?.[index];
  const def = offer && UPGRADES.find((u) => u.id === offer.id);
  if (!offer || !def || !state.live || !state.sim) return;
  def.apply(def.base * RARITY[offer.rarity].mult, state.live, state.sim, state);
  gameAudio.playConfirmSelect();
  publish({offer: null});
}

function updateGems(sim: SurvivorSim, dt: number) {
  state.pickupSoundCd = Math.max(0, state.pickupSoundCd - dt);
  const magnet = BASE_MAGNET_RADIUS * state.magnetMult;
  const px = sim.playerPos.x;
  const pz = sim.playerPos.z;
  for (const g of state.gems) {
    if (!g.active) continue;
    g.age += dt;
    const dx = px - g.x;
    const dz = pz - g.z;
    const dist = Math.hypot(dx, dz);
    if (dist < magnet) g.pulled = true;
    if (g.pulled) {
      // Accelerates in so pickups feel snappy rather than floaty.
      const speed = 6 + g.age * 4 + (magnet - Math.min(dist, magnet)) * 4;
      const step = Math.min(dist, speed * dt);
      g.x += (dx / (dist || 1)) * step;
      g.z += (dz / (dist || 1)) * step;
    }
    if (dist < COLLECT_RADIUS) {
      g.active = false;
      addXp(g.value);
      if (state.pickupSoundCd <= 0) {
        gameAudio.playCrispClick();
        state.pickupSoundCd = 0.07;
      }
    }
  }
}

function addXp(amount: number) {
  state.xp += amount;
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    state.pendingLevels++;
  }
}

function updateSpawner(sim: SurvivorSim, stage: SurvivorStage, dt: number, arenaR: number) {
  if (state.timeLeft <= 0) return;
  state.elapsed += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft === 0) {
    sim.bannerText = 'SURVIVED! CLEAR THE ARENA!';
    sim.bannerAccent = '#34d399';
    sim.bannerTimer = 2.4;
    gameAudio.playPowerupChime();
    return;
  }

  const progress = state.elapsed / surviveSeconds(stage.level);
  const rate = (0.9 + stage.level * 0.12) * (1 + 1.2 * progress);
  state.spawnAcc += rate * dt;

  let alive = 0;
  for (const e of sim.enemies) if (e.alive) alive++;
  const cap = aliveCap(stage.level);

  // Spawn in small clumps from one edge so groups arrive together.
  while (state.spawnAcc >= 1 && alive < cap) {
    const clump = Math.min(cap - alive, Math.floor(state.spawnAcc), 2 + Math.floor(Math.random() * 3));
    state.spawnAcc -= clump;
    const angle = pickSpawnAngle(sim, arenaR);
    for (let i = 0; i < clump; i++) {
      sim.enemies.push(createEnemy(stage, progress, angle + (Math.random() - 0.5) * 0.35, arenaR));
      alive++;
    }
  }
  if (alive >= cap) state.spawnAcc = Math.min(state.spawnAcc, 1);

  // Drop dead horde entries now and then so the array doesn't grow all stage.
  if (sim.enemies.length > alive * 2 + 40) {
    const keep = sim.enemies.filter((e) => e.alive || e.kind === 'rival' || e.kind === 'dragon');
    sim.enemies.length = 0;
    sim.enemies.push(...keep);
  }
}

/** A spawn angle on the arena edge at least ~9 m from the player. */
function pickSpawnAngle(sim: SurvivorSim, arenaR: number) {
  const r = arenaR - 2.2;
  let angle = 0;
  for (let tries = 0; tries < 8; tries++) {
    angle = Math.random() * Math.PI * 2;
    if (Math.hypot(Math.sin(angle) * r - sim.playerPos.x, Math.cos(angle) * r - sim.playerPos.z) > 9) break;
  }
  return angle;
}

function pickKind(stage: SurvivorStage, progress: number): 'skeleton' | 'goblin' | 'brute' {
  let skeletons = 0;
  let goblins = 0;
  let brutes = 0;
  for (const w of stage.waves) {
    skeletons += w.skeletons;
    goblins += w.goblins;
    brutes += w.brutes;
  }
  // Brutes get more common as the timer runs down.
  const bruteWeight = brutes * (0.5 + progress);
  const r = Math.random() * (skeletons + goblins + bruteWeight || 1);
  if (r < skeletons) return 'skeleton';
  if (r < skeletons + goblins) return 'goblin';
  return brutes > 0 ? 'brute' : 'skeleton';
}

/** Matches the per-kind numbers in Game.tsx's spawnWave, with lower gold and score per kill. */
function createEnemy(stage: SurvivorStage, progress: number, angle: number, arenaR: number): SurvivorEnemy {
  const kind = pickKind(stage, progress);
  const L = stage.level;
  const hpScale = HORDE_HP_MULT * (1 + 0.6 * progress);
  const hp = Math.round(
    (kind === 'brute' ? 165 + L * 26 : kind === 'goblin' ? 58 + L * 12 : 78 + L * 15) * hpScale,
  );
  const r = arenaR - 2.2 - Math.random() * 1.5;
  const x = Math.sin(angle) * r;
  const z = Math.cos(angle) * r;
  return {
    id: `sv-${state.spawnCounter++}`,
    kind,
    name: kind === 'brute' ? 'Goblin Bruiser' : kind === 'goblin' ? 'Sneaky Goblin' : 'Rattlebone Skeleton',
    x,
    z,
    vx: 0,
    vz: 0,
    rotY: 0,
    hp,
    maxHp: hp,
    radius: kind === 'brute' ? 1.15 : 0.78,
    speed: kind === 'goblin' ? 4.4 : kind === 'brute' ? 2.9 : 3.3,
    attackCd: 1.0 + Math.random() * 0.9,
    telegraphTimer: 0,
    telegraphMax: 0.78,
    telegraphX: x,
    telegraphZ: z,
    telegraphRadius: 2.3,
    telegraphKind: 'slam',
    hitFlash: 0,
    stunTimer: 0,
    goldValue: kind === 'brute' ? 3 : 1,
    scoreValue: kind === 'brute' ? 120 : 40,
    alive: true,
  };
}