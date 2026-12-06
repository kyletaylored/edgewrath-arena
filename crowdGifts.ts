/**
 * Crowd gifts: what the stands throw down when Crowd Hype (crowdHype.ts)
 * climbs past a threshold, and the tomatoes a bored crowd throws for laughs.
 *
 * - Gift box: gold and a few XP crystals.
 * - Drumstick: health.
 * - Goblet: the crowd's favour, a full Wrath bar and a big cut to the special's cooldown.
 * - Tomato: lands with a harmless comedy splat. No health is lost.
 *
 * Gifts arc in from the back and side stands, land near the hero and wait to
 * be walked over. Game.tsx calls `updateArenaLife` once per fight frame and
 * `resetArenaLife` at the start of each stage; crowdGiftsView.tsx draws them.
 *
 * `updateArenaLife` also feeds Crowd Hype by watching the fight: enemies that
 * went down, champion health, the special's cooldown and broken props. That
 * way the fight code itself needs no extra calls.
 */

import {breakableProps, breakablesLayoutVersion, pushOutOfBreakables} from './breakables';
import {getConfig} from './constants';
import {
  crowdHype,
  hypeOnChampionHit,
  hypeOnKnockout,
  hypeOnProp,
  hypeOnSpecial,
  addHype,
  resetCrowdHype,
  updateCrowdHype,
} from './crowdHype';
import {dropSurvivorXp} from './survivor';
import {gameAudio} from './utils/helper';

export type GiftKind = 'box' | 'drumstick' | 'goblet' | 'tomato';

export interface CrowdGift {
  active: boolean;
  kind: GiftKind;
  /** Throw start and landing spot. */
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  tz: number;
  flight: number;
  height: number;
  /** Seconds in the air so far. */
  t: number;
  /** Seconds since landing, or -1 while still in the air. */
  landed: number;
  x: number;
  y: number;
  z: number;
  spin: number;
}

export interface TomatoSplat {
  active: boolean;
  x: number;
  z: number;
  rotY: number;
  age: number;
}

export const MAX_GIFTS = 12;
export const MAX_SPLATS = 6;
export const SPLAT_LIFE = 6;
/** Seconds a landed gift waits before the arena staff tidy it away. */
export const GIFT_LIFE = 16;
const PICKUP_RADIUS = 1.4;

const gifts: CrowdGift[] = Array.from({length: MAX_GIFTS}, () => ({
  active: false,
  kind: 'box' as GiftKind,
  sx: 0,
  sy: 0,
  sz: 0,
  tx: 0,
  tz: 0,
  flight: 1,
  height: 6,
  t: 0,
  landed: -1,
  x: 0,
  y: 0,
  z: 0,
  spin: 0,
}));
const splats: TomatoSplat[] = Array.from({length: MAX_SPLATS}, () => ({active: false, x: 0, z: 0, rotY: 0, age: 0}));

/** Read by crowdGiftsView.tsx. */
export const crowdGifts: ReadonlyArray<Readonly<CrowdGift>> = gifts;
export const tomatoSplats: ReadonlyArray<Readonly<TomatoSplat>> = splats;

/** The parts of Game.tsx's simulation state this file reads and changes. */
export interface ArenaLifeSim {
  playerPos: {x: number; z: number};
  hp: number;
  maxHp: number;
  wrath: number;
  specialCd: number;
  bannerText: string | null;
  bannerTimer: number;
  bannerAccent: string;
  enemies: ReadonlyArray<{id: string; kind: string; alive: boolean; hp: number; maxHp: number; fleeing?: boolean}>;
}

type Burst = (x: number, y: number, z: number, color: string, count: number, speed?: number, size?: number) => void;
type Ring = (x: number, z: number, maxRadius: number, color: string, duration?: number, isDanger?: boolean) => void;

const watch = {
  counted: new WeakSet<object>(),
  propsSeen: new Set<number>(),
  propsVersion: -1,
  bossId: '',
  bossHp: 0,
  specialCd: 0,
  /** Throws waiting to leave the stands, so a big moment sends them one after another. */
  queue: [] as {kind: GiftKind; delay: number}[],
};

export function resetArenaLife() {
  resetCrowdHype();
  for (const g of gifts) g.active = false;
  for (const s of splats) s.active = false;
  watch.counted = new WeakSet<object>();
  watch.propsSeen.clear();
  watch.propsVersion = breakablesLayoutVersion();
  watch.bossId = '';
  watch.bossHp = 0;
  watch.specialCd = 0;
  watch.queue.length = 0;
}

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Sends a gift from a stand seat towards the hero. The front of the arena has no stands, so throws come from the back and sides. */
function throwGift(kind: GiftKind, sim: ArenaLifeSim, arenaR: number) {
  const g = gifts.find((it) => !it.active) ?? gifts[0];
  const px = sim.playerPos.x;
  const pz = sim.playerPos.z;
  let a = Math.atan2(px, pz) + (Math.random() - 0.5) * 0.9;
  if (Math.cos(a) > 0.1) a = (Math.sin(a) >= 0 ? 1 : -1) * (Math.PI / 2 + 0.25 + Math.random() * 0.5);
  g.sx = Math.sin(a) * (arenaR + 3.5);
  g.sz = Math.cos(a) * (arenaR + 3.5);
  g.sy = 4.8;
  // Gifts land a few steps away so the hero has to fetch them; tomatoes are aimed right at the hero.
  const ang = Math.random() * Math.PI * 2;
  const dist = kind === 'tomato' ? 0.6 + Math.random() * 0.8 : 2.4 + Math.random() * 2.2;
  let tx = px + Math.cos(ang) * dist;
  let tz = pz + Math.sin(ang) * dist;
  const r = Math.hypot(tx, tz);
  const maxR = arenaR - 2.5;
  if (r > maxR) {
    tx *= maxR / r;
    tz *= maxR / r;
  }
  // Never inside a crate or pillar, where it couldn't be reached.
  const spot = {x: tx, z: tz};
  pushOutOfBreakables(spot, 0.6);
  g.tx = spot.x;
  g.tz = spot.z;
  const d = Math.hypot(g.tx - g.sx, g.tz - g.sz);
  g.flight = 0.9 + d * 0.028;
  g.height = 5 + d * 0.12;
  g.t = 0;
  g.landed = -1;
  g.kind = kind;
  g.spin = (Math.random() - 0.5) * 12;
  g.x = g.sx;
  g.y = g.sy;
  g.z = g.sz;
  g.active = true;
}

function setBanner(sim: ArenaLifeSim, text: string, accent: string) {
  if (sim.bannerText && sim.bannerTimer > 0) return;
  sim.bannerText = text;
  sim.bannerAccent = accent;
  sim.bannerTimer = 1.8;
}

function collect(g: CrowdGift, sim: ArenaLifeSim, addGold: (n: number) => void, burst: Burst, ring: Ring) {
  g.active = false;
  const px = sim.playerPos.x;
  const pz = sim.playerPos.z;
  if (g.kind === 'box') {
    addGold(Math.round(10 * getConfig('goldMultiplier')));
    dropSurvivorXp(g.x, g.z, 4);
    gameAudio.playCoinPickup();
    burst(g.x, 0.8, g.z, '#facc15', 14, 5, 0.2);
    burst(g.x, 0.8, g.z, '#ef4444', 8, 4, 0.18);
  } else if (g.kind === 'drumstick') {
    sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(18, sim.maxHp * 0.22));
    gameAudio.playPowerupChime();
    burst(px, 1.4, pz, '#4ade80', 12, 3.5, 0.18);
  } else {
    // The goblet: the crowd's favour.
    sim.wrath = 1;
    sim.specialCd *= 0.4;
    gameAudio.playPowerupChime();
    ring(px, pz, 3.2, '#fde047', 0.5, false);
    burst(px, 1.2, pz, '#fde047', 16, 5, 0.2);
    setBanner(sim, "CROWD'S FAVOUR! WRATH FULL", '#fde047');
  }
}

function splatTomato(g: CrowdGift, sim: ArenaLifeSim, burst: Burst) {
  g.active = false;
  const s = splats.find((it) => !it.active) ?? splats.reduce((a, b) => (a.age > b.age ? a : b), splats[0]);
  s.active = true;
  s.x = g.x;
  s.z = g.z;
  s.rotY = Math.random() * Math.PI * 2;
  s.age = 0;
  burst(g.x, 0.4, g.z, '#f05a28', 12, 4.5, 0.2);
  burst(g.x, 0.4, g.z, '#fde68a', 6, 3.5, 0.1);
  gameAudio.playMeleePunch();
  // Right on target: the hero gets a comic splash and the crowd has a good laugh.
  if (Math.hypot(g.x - sim.playerPos.x, g.z - sim.playerPos.z) < 1.5) {
    burst(sim.playerPos.x, 1.6, sim.playerPos.z, '#f05a28', 8, 3, 0.16);
    addHype(4, 0.6);
  }
}

/** Feeds Crowd Hype from what changed in the fight since the last frame. */
function watchFight(sim: ArenaLifeSim) {
  let fighting = false;
  let boss: ArenaLifeSim['enemies'][number] | null = null;
  for (const e of sim.enemies) {
    if (e.alive) {
      if (!e.fleeing) fighting = true;
      if (!boss && (e.kind === 'rival' || e.kind === 'dragon')) boss = e;
    } else if (e.hp <= 0 && !watch.counted.has(e)) {
      watch.counted.add(e);
      hypeOnKnockout(e.kind);
    }
  }
  if (boss) {
    if (boss.id === watch.bossId && boss.hp < watch.bossHp) hypeOnChampionHit((watch.bossHp - boss.hp) / Math.max(1, boss.maxHp));
    watch.bossId = boss.id;
    watch.bossHp = boss.hp;
  }
  if (sim.specialCd > watch.specialCd + 0.5) hypeOnSpecial();
  watch.specialCd = sim.specialCd;
  const version = breakablesLayoutVersion();
  if (version !== watch.propsVersion) {
    watch.propsVersion = version;
    watch.propsSeen.clear();
  }
  for (const p of breakableProps) {
    if (p.alive || watch.propsSeen.has(p.id)) continue;
    watch.propsSeen.add(p.id);
    hypeOnProp(p.kind === 'pillar' || p.kind === 'goldVein' || p.kind === 'crystal');
  }
  return fighting;
}

export function updateArenaLife(
  dt: number,
  sim: ArenaLifeSim,
  arenaR: number,
  addGold: (n: number) => void,
  burst: Burst,
  ring: Ring,
) {
  updateCrowdHype(dt, watchFight(sim));

  for (const ev of crowdHype.events) {
    const lowHealth = sim.hp < sim.maxHp * 0.5;
    if (ev === 'tomato') watch.queue.push({kind: 'tomato', delay: 0});
    else if (ev === 'gift') watch.queue.push({kind: lowHealth ? 'drumstick' : pick(['box', 'drumstick'] as const), delay: 0});
    else if (ev === 'bigGift') watch.queue.push({kind: lowHealth ? 'drumstick' : pick(['goblet', 'box'] as const), delay: 0});
    else {
      setBanner(sim, 'THE CROWD GOES WILD!', '#fb923c');
      watch.queue.push({kind: 'goblet', delay: 0}, {kind: 'box', delay: 0.3}, {kind: 'drumstick', delay: 0.6}, {kind: 'box', delay: 0.9});
    }
  }
  crowdHype.events.length = 0;

  for (let i = watch.queue.length - 1; i >= 0; i--) {
    const q = watch.queue[i];
    q.delay -= dt;
    if (q.delay > 0) continue;
    throwGift(q.kind, sim, arenaR);
    watch.queue.splice(i, 1);
  }

  for (const g of gifts) {
    if (!g.active) continue;
    if (g.landed < 0) {
      g.t += dt;
      const s = Math.min(1, g.t / g.flight);
      g.x = g.sx + (g.tx - g.sx) * s;
      g.z = g.sz + (g.tz - g.sz) * s;
      g.y = g.sy * (1 - s) + g.height * 4 * s * (1 - s);
      if (s >= 1) {
        g.y = 0;
        g.landed = 0;
        if (g.kind === 'tomato') splatTomato(g, sim, burst);
        else burst(g.x, 0.2, g.z, '#f5e6c8', 6, 3, 0.16);
      }
      continue;
    }
    g.landed += dt;
    // A couple of little bounces after landing.
    g.y = g.landed < 0.6 ? Math.abs(Math.sin(g.landed * 10)) * 0.4 * Math.exp(-g.landed * 5) : 0;
    if (g.landed > GIFT_LIFE) {
      g.active = false;
      burst(g.x, 0.3, g.z, '#e7e5e4', 6, 2.5, 0.16);
      continue;
    }
    if (sim.hp > 0 && g.landed > 0.15 && Math.hypot(g.x - sim.playerPos.x, g.z - sim.playerPos.z) < PICKUP_RADIUS) {
      collect(g, sim, addGold, burst, ring);
    }
  }

  for (const s of splats) {
    if (!s.active) continue;
    s.age += dt;
    if (s.age > SPLAT_LIFE) s.active = false;
  }
}