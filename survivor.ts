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
 * - `survivorWaveDue(index, count)` says when Game.tsx should spawn its next
 *   hand-placed wave. The last wave is the finale, carrying the stage's rival
 *   or dragon when it has one.
 * - `survivorHoldsWaves()` keeps the stage from ending during the timer and
 *   while a boss is still up.
 * - `survivorDamageScale(enemy)` softens hits from horde-spawned enemies.
 *
 * Upgrade cards live in survivorUpgrades.ts; the crystals and the XP bar,
 * timer and card overlay live in survivorUi.tsx.
 *
 * Every stage is a horde fight, the way Deep Rock Galactic: Survivor runs
 * them. The finale wave (and its rival or dragon) enters near the end of the
 * timer or once enough foes have fallen, whichever comes first. A boss stops
 * the timer and scatters the horde, which trickles back until the boss falls;
 * then the rest scatter too. Without a boss the horde scatters when the timer runs out. Bosses
 * enrage at HP thresholds, getting faster and calling in a pack of adds.
 *
 * Upgrades and level reset at the start of every stage.
 */


import {useSyncExternalStore} from 'react';
import {nearestBreakable} from './breakables';
import {BAT_SWARM, isNewKind, NEW_KIND_STATS, type NewKind} from './enemyKinds';
import {makeOffer, RARITY, UPGRADES, type UpgradeOffer} from './survivorUpgrades';
import {nearestTunnel, pickTunnels, tunnelExit} from './tunnels';
import {gameAudio} from './utils/helper';
import {statCard, statCrystal, statKnockout, statLevelUp, statTick} from './runStats';




// ============================================================================
// Tuning
// ============================================================================

export const MAX_GEMS = 300;
const BASE_MAGNET_RADIUS = 3.2;
const COLLECT_RADIUS = 0.7;
/** XP needed to go from `level` to `level + 1`; later stages drop more XP, so they ask for more. */
const xpToNext = (level: number) => Math.round((16 + level * 11) * (1 + 0.12 * ((state.stage?.level ?? 1) - 1)));
/** Horde survival timer in seconds for a stage level. */
const surviveSeconds = (level: number) => 72 + level * 4;
/** Enemies kept alive at most during the horde timer. */
const aliveCap = (level: number) => 60 + level * 6;
/** Horde spawns per second at the start of the timer; it climbs as the timer runs. */
const spawnRate = (level: number) => 1.4 + level * 0.09;
/** How much faster the horde spawns by the end of the timer than at the start (1 = twice as fast). */
const SPAWN_RAMP = 1.8;
/** Horde enemies spawned at once when a stage starts, so the fight opens busy. */
const OPENING_SPAWN = 2;
/** Seconds between rushes that pour out of several tunnels at once, and when the first one comes. */
const RING_EVERY = 24;
const RING_FIRST = 25;
/** Enemies in each rush, and how many tunnels they come out of. */
const ringSize = (level: number) => 10 + level;
const RUSH_TUNNELS = 4;
/** Fraction of the timer after which the finale wave (and its boss) enters. */
const FINALE_AT = 0.65;
/** Kills that bring the finale in early. */
const finaleKills = (level: number) => 140 + level * 20;
/** While a boss is up the horde keeps coming, much thinner than during the timer, so it can't screen the boss. */
const BOSS_SPAWN_MULT = 0.25;
/** Boss HP fractions where it enrages. Early rivals get one enrage, later bosses two. */
const enrageAt = (level: number) => (level <= 3 ? [0.5] : [0.66, 0.33]);
/** Horde enemies come in numbers, so each one is much weaker than a hand-placed wave enemy. */
const HORDE_HP_MULT = 0.32;
/** How much tougher horde enemies are by the end of the timer than at the start. */
const HORDE_HP_RAMP = 0.7;
/** Horde enemies also hit softer, since several are usually in contact at once; from stage 5 they hit a little harder each stage, so a fully geared hero still feels late stages. */
const hordeDamageMult = (level: number) => 0.3 + Math.max(0, level - 4) * 0.03;
/** How close a prop must be for auto-fire to take it over an enemy, and how far that enemy must be. */
const PROP_REACH = 3.5;
const PROP_ENEMY_CLEAR = 5;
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
  /** Armory power-ups (shopUpgrades.ts): extra crystal pickup radius and an XP multiplier. */
  magnetBonus?: number;
  xpMult?: number;
}

export interface SurvivorEnemy {
  id: string;
  kind: 'skeleton' | 'goblin' | 'brute' | 'rival' | 'dragon' | NewKind;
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
  /** Set when the horde scatters: the enemy runs back to the tunnel at (exitX, exitZ) and leaves the arena there. */
  fleeing?: boolean;
  exitX?: number;
  exitZ?: number;
  fleeTimer?: number;
}


export interface SurvivorSim {
  playerPos: {x: number; z: number};
  rotY: number;
  /** Facing the hero eases toward after a shot, and how long it holds it (see Game.tsx). */
  aimRotY: number;
  aimHold: number;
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
  /** Seconds since the magnet caught it, for the pull's speed and arc. */
  pullT: number;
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
  gems: Array.from({length: MAX_GEMS}, (): Gem => ({active: false, x: 0, z: 0, value: 1, age: 0, pulled: false, pullT: 0})),
  nextGem: 0,
  timeLeft: 0,
  elapsed: 0,
  spawnAcc: 0,
  /** Seconds until the next ring of enemies closes in. */
  ringTimer: 0,
  kills: 0,
  /** Set once the stage's rival or dragon has entered; the timer stops then. */
  bossSeen: false,
  /** Enrage thresholds the current boss has passed. */
  bossPhase: 0,
  /** Set once the horde has scattered at the end of the stage. */
  routed: false,
  spawnCounter: 0,
  pickupSoundCd: 0,
  /** Flips on every auto-fire so shots alternate between the boss and the nearest foe. */
  aimAtBoss: false,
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
  /** Length of the horde timer, for the stage progress bar. */
  timeTotal: number;
  offer: UpgradeOffer[] | null;
}

let ui: SurvivorUi = {level: 1, xp: 0, xpNext: xpToNext(1), timeLeft: null, timeTotal: surviveSeconds(1), offer: null};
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

const offerOpen = () => ui.offer !== null;

/** Whether the upgrade cards are open. Unlike useSurvivorUi, it re-renders only when that changes, not 10 times a second. */
export function useSurvivorOfferOpen(): boolean {
  return useSyncExternalStore(subscribe, offerOpen, offerOpen);
}

function hordeActive() {
  return !!state.stage && state.timeLeft > 0 && !state.bossSeen;
}

function publishProgress() {
  publish({
    level: state.level,
    xp: state.xp,
    xpNext: xpToNext(state.level),
    timeLeft: hordeActive() ? state.timeLeft : null,
    timeTotal: state.stage ? surviveSeconds(state.stage.level) : ui.timeTotal,
  });
}

/** The hero's current survivor level (1 at the start of each stage). */
export function survivorLevel() {
  return state.level;
}


/**
 * Where the stage's set pieces fall along the horde timer, as fractions from
 * 0 to 1: each tunnel rush, and the finale wave (where any champion enters).
 */
export function stageMilestones(level: number) {
  const total = surviveSeconds(level);
  const rushes: number[] = [];
  for (let t = RING_FIRST; t < total - 2; t += RING_EVERY) rushes.push(t / total);
  return {rushes, finale: FINALE_AT};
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
  state.magnetMult = 1 + (state.base?.magnetBonus ?? 0);
  for (const g of state.gems) g.active = false;
  state.timeLeft = surviveSeconds(stage.level);
  state.elapsed = 0;
  state.spawnAcc = OPENING_SPAWN;
  state.ringTimer = RING_FIRST;
  state.kills = 0;
  state.bossSeen = false;
  state.bossPhase = 0;
  state.routed = false;
  publish({offer: null});
  publishProgress();
}

/**
 * Debug tool (pause menu): runs the horde timer forward to the finale, so the
 * remaining waves, and the stage's rival, pair or dragon, enter on the next
 * frames. Returns false when there's no stage or the finale has already come.
 */
export function skipToFinale() {
  const stage = state.stage;
  if (!stage || state.bossSeen || state.routed) return false;
  const at = surviveSeconds(stage.level) * FINALE_AT;
  if (state.elapsed >= at) return false;
  state.timeLeft = Math.max(1, state.timeLeft - (at - state.elapsed));
  state.elapsed = at;
  publishProgress();
  return true;
}

/** Whether the stage must keep going even if nothing is alive right now. */
export function survivorHoldsWaves() {
  return hordeActive() || (state.bossSeen && !state.routed);
}

/**
 * Whether hand-placed wave `index` of `count` should enter now. The last wave
 * is the finale: it comes at FINALE_AT of the timer or after enough kills.
 * Earlier waves are spread evenly before it.
 */
export function survivorWaveDue(index: number, count: number) {
  const stage = state.stage;
  if (!stage) return false;
  const finale = count - 1;
  const at = surviveSeconds(stage.level) * FINALE_AT * (index / finale);
  return state.elapsed >= at || (index === finale && state.kills >= finaleKills(stage.level));
}

/** Multiplier for damage an enemy deals to the hero. */
export function survivorDamageScale(e: {id: string}) {
  return e.id.startsWith('sv-') ? hordeDamageMult(state.stage?.level ?? 1) : 1;
}


export function onSurvivorKill(e: {kind: string; x: number; z: number}) {
  state.kills++;
  statKnockout(e.kind);
  dropSurvivorXp(e.x, e.z, XP_BY_KIND[e.kind] ?? (isNewKind(e.kind) ? NEW_KIND_STATS[e.kind].xp : 0));
}


/** Drops `xp` worth of crystals at (x, z); bigger amounts scatter as a few crystals. */
export function dropSurvivorXp(x: number, z: number, xp: number) {
  const drops = xp >= 5 ? 3 : 1;
  for (let i = 0; i < drops && xp > 0; i++) {
    const value = i === drops - 1 ? xp : Math.floor(xp / drops);
    xp -= value;
    const g = state.gems[state.nextGem];
    state.nextGem = (state.nextGem + 1) % MAX_GEMS;
    const a = Math.random() * Math.PI * 2;
    const r = drops > 1 ? 0.4 + Math.random() * 0.5 : 0;
    g.active = true;
    g.x = x + Math.cos(a) * r;
    g.z = z + Math.sin(a) * r;
    g.value = value;
    g.age = 0;
    g.pulled = false;
    g.pullT = 0;
  }
}


/**
 * Points the hero's aim at the nearest enemy within `range` (or, with none,
 * the nearest breakable prop) and returns true if there is one, meaning the
 * hand should fire. Every other shot goes to the rival or dragon instead when
 * it is in range, so the horde can't screen it.
 */
export function survivorAutoAim(sim: SurvivorSim, range: number): boolean {
  let best: SurvivorEnemy | null = null;
  let bestDist = Infinity;
  let boss: SurvivorEnemy | null = null;
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - sim.playerPos.x, e.z - sim.playerPos.z) - e.radius;
    if (d > range) continue;
    if (e.kind === 'rival' || e.kind === 'dragon') boss = e;
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  state.aimAtBoss = !state.aimAtBoss;
  if (boss && state.aimAtBoss) best = boss;
  // Walking right up to a crate, vein or crystal breaks it open unless an enemy is close;
  // with no enemy in range at all, any prop in range will do.
  const prop = nearestBreakable(sim.playerPos.x, sim.playerPos.z, best ? Math.min(range, PROP_REACH) : range);
  const target = prop && (!best || bestDist > PROP_ENEMY_CLEAR) ? prop : best;
  if (!target) return false;
  // Set the facing to ease toward rather than turning the hero instantly.
  sim.aimRotY = Math.atan2(target.x - sim.playerPos.x, target.z - sim.playerPos.z) + Math.PI;
  sim.aimHold = Math.max(sim.aimHold, 0.05);
  return true;
}

/** Advances crystals, XP and spawning. Returns true while the upgrade card is open. */
export function updateSurvivor(sim: SurvivorSim, dt: number, arenaR: number): boolean {
  state.sim = sim;
  if (ui.offer) return true;
  const stage = state.stage;
  if (!stage) return false;
  statTick(dt);

  updateGems(sim, dt);
  updateBoss(sim, stage, dt, arenaR);
  updateSpawner(sim, stage, dt, arenaR);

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
  statCard();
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
      // A short hop away, then it accelerates in from the moment the magnet caught it,
      // so the pull is visible however long the crystal sat on the ground.
      g.pullT += dt;
      const speed = g.pullT < 0.12 ? -3 : 3 + (g.pullT - 0.12) * 40;
      const step = Math.min(dist, speed * dt);
      g.x += (dx / (dist || 1)) * step;
      g.z += (dz / (dist || 1)) * step;
    }
    if (dist < COLLECT_RADIUS) collectGem(g);
  }
}

// Kept out of updateGems: this rarely runs, and having it inline made the browser
// re-optimize the whole crystal loop again and again.
function collectGem(g: Gem) {
  g.active = false;
  addXp(g.value);
  statCrystal(g.value);
  if (state.pickupSoundCd <= 0) {
    gameAudio.playCrispClick();
    state.pickupSoundCd = 0.07;
  }
}


function addXp(amount: number) {
  state.xp += amount * (state.live?.xpMult ?? 1);
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    state.pendingLevels++;
    statLevelUp();
  }
}

function findBoss(sim: SurvivorSim) {
  for (const e of sim.enemies) if (e.alive && (e.kind === 'rival' || e.kind === 'dragon')) return e;
  return null;
}

/** Horde enemies give up and run back down the nearest tunnel; hand-placed ones fight on. */
function routHorde(sim: SurvivorSim, arenaR: number) {
  state.routed = true;
  sendHordeHome(sim, arenaR);
}

/** Sends every horde enemy back to its nearest tunnel. Game.tsx moves them there and removes them on arrival. */
function sendHordeHome(sim: SurvivorSim, arenaR: number) {
  for (const e of sim.enemies) {
    if (!e.alive || e.fleeing || !e.id.startsWith('sv-')) continue;
    const t = nearestTunnel(e.x, e.z, arenaR);
    e.fleeing = true;
    e.exitX = t.x;
    e.exitZ = t.z;
    e.fleeTimer = 6;
  }
}


/** Notices the boss entering and falling, and runs its enrage phases. */
function updateBoss(sim: SurvivorSim, stage: SurvivorStage, dt: number, arenaR: number) {
  if (state.routed) return;
  const boss = findBoss(sim);
  if (!boss) {
    if (state.bossSeen) {
      routHorde(sim, arenaR);
      sim.bannerText = 'CHAMPION DOWN! THE HORDE SCATTERS!';
      sim.bannerAccent = '#34d399';
      sim.bannerTimer = 2.6;
      gameAudio.playPowerupChime();
    }
    return;
  }
  if (!state.bossSeen) {
    // The horde clears off down the tunnels for the champion; it trickles back in while the duel goes on.
    state.bossSeen = true;
    state.bossPhase = 0;
    sendHordeHome(sim, arenaR);
  }
  const thresholds = enrageAt(stage.level);
  if (state.bossPhase < thresholds.length && boss.hp <= boss.maxHp * thresholds[state.bossPhase]) {
    state.bossPhase++;
    boss.speed *= 1.18;
    boss.stunTimer = 0;
    sim.bannerText = `${boss.name.toUpperCase()} IS ENRAGED!`;
    sim.bannerAccent = '#ef4444';
    sim.bannerTimer = 2.0;
    gameAudio.playChiptuneExplosion();
    // A pack of adds answers the call from around the boss.
    const adds = 4 + Math.floor(stage.level / 2);
    for (let i = 0; i < adds; i++) {
      const a = (i / adds) * Math.PI * 2;
      const p = clampToArena(boss.x + Math.sin(a) * 2.6, boss.z + Math.cos(a) * 2.6, arenaR);
      sim.enemies.push(createEnemy(stage, 0.5, p.x, p.z));
    }
  }
  // Each enrage also makes its attacks come around faster.
  if (state.bossPhase > 0) boss.attackCd = Math.max(0, boss.attackCd - dt * 0.4 * state.bossPhase);
}

function updateSpawner(sim: SurvivorSim, stage: SurvivorStage, dt: number, arenaR: number) {
  if (state.routed) return;
  if (!state.bossSeen) {
    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft === 0) {
      routHorde(sim, arenaR);
      sim.bannerText = 'SURVIVED! THE HORDE SCATTERS!';
      sim.bannerAccent = '#34d399';
      sim.bannerTimer = 2.4;
      gameAudio.playPowerupChime();
      return;
    }
  }

  
  const progress = Math.min(1, state.elapsed / surviveSeconds(stage.level));
  const rate = spawnRate(stage.level) * (1 + SPAWN_RAMP * progress) * (state.bossSeen ? BOSS_SPAWN_MULT : 1);
  state.spawnAcc += rate * dt;


  let alive = 0;
  for (const e of sim.enemies) if (e.alive) alive++;
  const cap = Math.round(aliveCap(stage.level) * (state.bossSeen ? BOSS_SPAWN_MULT : 1));

  // Spawn in small clumps from an off-screen tunnel near the hero so groups arrive together.
  while (state.spawnAcc >= 1 && alive < cap) {
    const clump = Math.min(cap - alive, Math.floor(state.spawnAcc), 2 + Math.floor(Math.random() * 3));
    state.spawnAcc -= clump;
    const tunnel = pickTunnels(sim.playerPos.x, sim.playerPos.z, arenaR, 3)[Math.floor(Math.random() * 3)] ??
      pickTunnels(sim.playerPos.x, sim.playerPos.z, arenaR, 1)[0];
    for (let i = 0; i < clump; i++) {
      const p = tunnelExit(tunnel);
      sim.enemies.push(createEnemy(stage, progress, p.x, p.z));
      alive++;
    }
  }
  if (alive >= cap) state.spawnAcc = Math.min(state.spawnAcc, 1);

  // Now and then several nearby tunnels empty out at once, so standing still in one spot gets crowded.
  if (!state.bossSeen) {
    state.ringTimer -= dt;
    if (state.ringTimer <= 0) {
      state.ringTimer = RING_EVERY;
      const n = Math.min(ringSize(stage.level), cap + 12 - alive);
      const tunnels = pickTunnels(sim.playerPos.x, sim.playerPos.z, arenaR, RUSH_TUNNELS);
      for (let i = 0; i < n; i++) {
        const p = tunnelExit(tunnels[i % tunnels.length], 1.8);
        sim.enemies.push(createEnemy(stage, progress, p.x, p.z));
      }
      if (n > 0 && sim.bannerTimer <= 0.1) {
        sim.bannerText = 'THE TUNNELS RUMBLE! KEEP MOVING!';
        sim.bannerAccent = '#f97316';
        sim.bannerTimer = 1.6;
      }
    }
  }

  // Drop dead horde entries now and then so the array doesn't grow all stage.
  if (sim.enemies.length > alive * 2 + 40) {
    const keep = sim.enemies.filter((e) => e.alive || e.kind === 'rival' || e.kind === 'dragon');
    sim.enemies.length = 0;
    sim.enemies.push(...keep);
  }
}

/** Keeps a point inside the arena wall. */
function clampToArena(x: number, z: number, arenaR: number) {
  const max = arenaR - 2.2;
  const d = Math.hypot(x, z);
  return d > max ? {x: (x / d) * max, z: (z / d) * max} : {x, z};
}







/** Bats still to come out of the tunnels behind the first of a swarm. */
let batsToFollow = 0;

function pickKind(stage: SurvivorStage, progress: number): 'skeleton' | 'goblin' | 'brute' | NewKind {
  // The newer kinds join from their first stage on (NEW_KIND_STATS in enemyKinds.ts); a bat brings its swarm.
  if (stage.level < NEW_KIND_STATS.bat.fromLevel) batsToFollow = 0;
  if (batsToFollow > 0) {
    batsToFollow--;
    return 'bat';
  }
  let roll = Math.random();
  for (const kind of Object.keys(NEW_KIND_STATS) as NewKind[]) {
    const k = NEW_KIND_STATS[kind];
    if (stage.level < k.fromLevel) continue;
    if (roll < k.share) {
      if (kind === 'bat') batsToFollow = BAT_SWARM.min + Math.floor(Math.random() * (BAT_SWARM.range + 1));
      return kind;
    }
    roll -= k.share;
  }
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
function createEnemy(stage: SurvivorStage, progress: number, x: number, z: number): SurvivorEnemy {
  const kind = pickKind(stage, progress);
  // Horde toughness climbs slower across stages than hand-placed enemies', so late hordes stay killable.
  const L = 1 + (stage.level - 1) * 0.6;
  const hpScale = HORDE_HP_MULT * (1 + HORDE_HP_RAMP * progress);
  const nk = isNewKind(kind) ? NEW_KIND_STATS[kind] : null;
  const hp = Math.round(
    (nk ? nk.hp + L * nk.hpPerLevel : kind === 'brute' ? 165 + L * 26 : kind === 'goblin' ? 58 + L * 12 : 78 + L * 15) * hpScale,
  );
  return {
    id: `sv-${state.spawnCounter++}`,
    kind,
    name: nk?.name ?? (kind === 'brute' ? 'Goblin Bruiser' : kind === 'goblin' ? 'Sneaky Goblin' : 'Rattlebone Skeleton'),
    x,
    z,
    vx: 0,
    vz: 0,
    rotY: 0,
    hp,
    maxHp: hp,
    radius: nk?.radius ?? (kind === 'brute' ? 1.15 : 0.78),
    speed: nk?.speed ?? (kind === 'goblin' ? 4.4 : kind === 'brute' ? 2.9 : 3.3),
    attackCd: 1.0 + Math.random() * 0.9,
    telegraphTimer: 0,
    telegraphMax: 0.78,
    telegraphX: x,
    telegraphZ: z,
    telegraphRadius: 2.3,
    telegraphKind: 'slam',
    hitFlash: 0,
    stunTimer: 0,
    goldValue: nk?.gold ?? (kind === 'brute' ? 3 : 1),
    scoreValue: nk?.score ?? (kind === 'brute' ? 120 : 40),
    alive: true,
  };
}