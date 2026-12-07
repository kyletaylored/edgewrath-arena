/**
 * Champion moves: how the rivals and Ignis Rex fight. Each champion walks to its favourite range, then picks a
 * move from a kit of its own, so no two champions are dodged the same way (the moves are listed in championKit.ts
 * and championKitExtra.ts). Every move marks where it will land 0.6 to 1 s before it does (drawn by
 * specialFx.ts), so standing still or running in a straight line gets caught and a sidestep doesn't. A charge or leap that misses leaves the champion dazed for a moment:
 * it stands still and takes extra damage. As its health drops the moves come faster, chain and widen.
 *
 * Two champions in one wave (the Champion's Gauntlet) work as a pair: when one charges or leaps, the other lines
 * up a volley for the moment it lands, and they never start a warning together. Their health shows as one bar,
 * and when one falls the other fights harder.
 *
 * Game.tsx section 4 calls `driveChampion` for every rival and the dragon instead of the horde AI, then
 * `poseChampion` on its model. State lives here, keyed by the enemy object.
 */

import {openFx} from './specialFx';
import {startMove, stepMove} from './championKit';
import {type ChampCtx, type ChampEnemy, type ChampState, type Kit, type MoveId} from './championTypes';
import {EXTRA_MOVES, startExtra, stepExtra} from './championKitExtra';
import {gameAudio} from './utils/helper';

export type {ChampCtx, ChampEnemy};

// Every champion has its own kind of attack, so each fight is dodged differently.
const KITS: Array<[string, Kit]> = [
  ['grog', {moves: ['leap', 'crack', 'leap'], close: 'slam', keep: 2.6, ranged: false, shot: '#fb923c'}],
  ['pip', {moves: ['ring', 'spiral'], close: 'ring', keep: 7, ranged: true, shot: '#f472b6'}],
  ['aurelia', {moves: ['dash', 'zones'], close: 'zones', keep: 4.5, ranged: false, shot: '#facc15'}],
  ['vex', {moves: ['volley', 'runes'], close: 'runes', keep: 7.5, ranged: true, shot: '#c084fc'}],
  ['zane', {moves: ['shadow', 'fan'], close: 'shadow', keep: 6, ranged: true, shot: '#34d399'}],
];
// The final boss rests less, and each phase adds a move: fire lanes below two thirds, the meteor shower below a third.
const DRAGON_KIT: Kit = {moves: ['swoop', 'sweep'], later: [['lanes'], ['meteors']], rest: 0.75, close: 'stomp', keep: 5.5, ranged: false, shot: '#f97316'};
const DEFAULT_KIT: Kit = {moves: ['leap', 'fan'], close: 'slam', keep: 4, ranged: false, shot: '#f97316'};
/** Damage taken while dazed. */
const OPEN_DAMAGE = 1.5;
/** Damage multiplier for each champion of a pair. */
const PAIR_HIT = 0.7;
/** Seconds between moves at full health; less as the tiers go up. */
const REST = 1.5;
const REST_BY_TIER = [1, 0.82, 0.66];

const states = new WeakMap<object, ChampState>();

/** The dragon's stride: how far into a step it is, and how much it's walking (0 to 1). */
interface Gait {
  phase: number;
  walk: number;
  px: number;
  pz: number;
  wingT: number;
  tier: number;
}
const gaits = new WeakMap<object, Gait>();

/**
 * Ignis Rex's pose for its rig (ignisRex.tsx), filled in by `poseChampion` every frame: its stride, wing beats, the
 * move it's on (`wind` runs 0 to 1 through the warning, `act` counts seconds after it), a daze, and `look`, the turn
 * from its facing to the hero. `at` is when it was last filled in (performance.now, in seconds).
 */
export const dragonPose = {walk: 0, phase: 0, wing: 0, move: '' as MoveId | '', wind: 0, act: 0, open: 0, look: 0, at: -1};
const heroAt = {x: 0, z: 0};

const isChamp = (e: {kind: string}) => e.kind === 'rival' || e.kind === 'dragon';
/** Champions from the same wave share an id prefix, e.g. "s9-w1". */
const groupOf = (e: {id: string}) => e.id.split('-').slice(0, 2).join('-');

/** "Viper-Step Zane" from "Viper-Step Zane", "Sir Grog" from "Sir Grog the Grumpy". */
export function championShortName(name: string) {
  return name.split(/,| the /)[0].trim();
}

function kitOf(e: ChampEnemy): Kit {
  if (e.kind === 'dragon') return DRAGON_KIT;
  const n = e.name.toLowerCase();
  for (const [id, kit] of KITS) if (n.includes(id)) return kit;
  return DEFAULT_KIT;
}

function partnerOf(e: ChampEnemy, enemies: readonly ChampEnemy[]) {
  const g = groupOf(e);
  for (const o of enemies) if (o !== e && o.alive && isChamp(o) && groupOf(o) === g) return o;
  return null;
}

function stateOf(e: ChampEnemy): ChampState {
  let s = states.get(e);
  if (!s) {
    s = {move: null, open: 0, recover: 0, last: null, tierBonus: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 2, lift: 0, squash: 1, pitch: 0, roll: 0, wing: 0, queued: null, puffT: 0, hadPartner: false};
    states.set(e, s);
  }
  return s;
}

/**
 * 0 above two thirds of its health, 1 above a third, 2 below; a champion that lost its partner is one higher.
 * Champions on the first three stages stay at 0, so the first rival never leads or chains its moves.
 */
function tierOf(e: ChampEnemy, s: ChampState, level: number) {
  const f = e.hp / e.maxHp;
  return Math.min(level <= 3 ? 0 : 2, (f < 0.33 ? 2 : f < 0.66 ? 1 : 0) + s.tierBonus);
}

function choose(e: ChampEnemy, s: ChampState, kit: Kit, dist: number, tier: number): MoveId {
  if (s.queued) {
    const q = s.queued;
    s.queued = null;
    return q;
  }
  if (dist < (e.kind === 'dragon' ? 6.2 : 2.8)) return kit.close;
  const fits = (m: MoveId) =>
    m === 'leap' || m === 'crack' ? dist < 14 : m === 'dash' ? dist > 3.5 && dist < 17 : m === 'sweep' ? dist < 13 : true;
  const moves = [...kit.moves, ...(kit.later?.slice(0, tier).flat() ?? [])];
  const options = moves.filter((m) => fits(m) && m !== s.last);
  const pool = options.length ? options : moves.filter(fits);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : moves[0];
}

/** The move a partner lines up while this one charges: its first volley. */
function volleyOf(kit: Kit): MoveId | null {
  for (const m of ['fan', 'ring', 'zones'] as MoveId[]) if (kit.moves.includes(m)) return m;
  return null;
}

/** Runs one champion for a frame: walking, picking moves, the moves themselves, and the daze after a miss. */
export function driveChampion(e: ChampEnemy, ctx: ChampCtx) {
  const s = stateOf(e);
  const kit = kitOf(e);
  const dt = ctx.dt;
  const partner = partnerOf(e, ctx.enemies);
  // Each of a pair hits a little softer, since there are two of them.
  const c: ChampCtx = partner
    ? {...ctx, blast: (x, z, r, dmg) => ctx.blast(x, z, r, dmg * PAIR_HIT), shot: (x, z, vx, vz, dmg, ...rest) => ctx.shot(x, z, vx, vz, dmg * PAIR_HIT, ...rest)}
    : ctx;
  if (partner) s.hadPartner = true;
  else if (s.hadPartner) {
    // The partner is down: this one fights on harder.
    s.hadPartner = false;
    s.tierBonus = 1;
    e.speed *= 1.12;
    c.banner(`${championShortName(e.name).toUpperCase()} FIGHTS ON, FURIOUS!`, '#ef4444');
  }
  const tier = tierOf(e, s, c.level);
  heroAt.x = c.px;
  heroAt.z = c.pz;
  s.squash = 1;
  s.pitch = 0;
  s.roll = 0;
  s.wing = Math.max(0, s.wing - dt * 3);
  if (!s.move) s.lift = Math.max(0, s.lift - dt * 8);
  if (e.kind === 'dragon') stride(e, s, kit, tier, c);

  if (s.move) {
    e.vx = 0;
    e.vz = 0;
    const done = EXTRA_MOVES.includes(s.move.id) ? stepExtra(e, s, kit, tier, c) : stepMove(e, s, kit, tier, c);
    if (done !== null) finish(e, s, kit, tier, done);
    return;
  }
  if (s.open > 0) {
    // Dazed: a little wobble and stars over its head.
    s.open -= dt;
    s.squash = 0.93 + 0.05 * Math.sin(s.open * 14);
    s.puffT -= dt;
    if (s.puffT <= 0) {
      s.puffT = 0.25;
      c.puff(e.x, e.kind === 'dragon' ? 4.4 : 2.7, e.z, '#fde047', 3, 1.5, 0.14);
    }
    return;
  }
  if (e.stunTimer > 0) {
    e.stunTimer -= dt;
    return;
  }
  s.recover = Math.max(0, s.recover - dt);

  const dx = c.px - e.x;
  const dz = c.pz - e.z;
  const dist = Math.hypot(dx, dz) || 1;
  e.rotY = Math.atan2(dx, dz) + Math.PI;
  let mx = 0;
  let mz = 0;
  if (dist > kit.keep + 0.6) {
    mx = dx / dist;
    mz = dz / dist;
  } else if (kit.ranged && dist < kit.keep - 1.5) {
    mx = -dx / dist;
    mz = -dz / dist;
  }
  if (kit.ranged) {
    // Circles the hero, switching direction now and then.
    s.strafeT -= dt;
    if (s.strafeT <= 0) {
      s.strafeT = 1.8 + Math.random() * 1.6;
      s.strafe = -s.strafe;
    }
    mx += (-dz / dist) * s.strafe * 0.6;
    mz += (dx / dist) * s.strafe * 0.6;
  }
  if (partner) {
    // Keeps apart from its partner, so the two come at the hero from different sides.
    const ox = e.x - partner.x;
    const oz = e.z - partner.z;
    const od = Math.hypot(ox, oz) || 1;
    if (od < 6) {
      mx += (ox / od) * (6 - od) * 0.3;
      mz += (oz / od) * (6 - od) * 0.3;
    }
  }
  const m = Math.hypot(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  const speed = e.speed * c.speed * (kit.ranged ? 0.85 : 1);
  e.x += mx * speed * dt;
  e.z += mz * speed * dt;

  if (e.attackCd > 0 || s.recover > 0) return;
  // A pair never starts two warnings at once.
  const ps = partner ? states.get(partner) : undefined;
  if (ps?.move && ps.move.t < ps.move.wind) return;
  const id = choose(e, s, kit, dist, tier);
  s.move = EXTRA_MOVES.includes(id) ? startExtra(e, s, id, tier, c) : startMove(e, s, id, tier, c);
  if (partner && ps && !ps.move && ps.open <= 0 && (id === 'leap' || id === 'crack' || id === 'shadow')) {
    // The partner's volley comes as this charge lands.
    const v = volleyOf(kitOf(partner));
    if (v) {
      ps.queued = v;
      partner.attackCd = Math.max(0, s.move.wind + s.move.act - 0.2);
      ps.recover = 0;
    }
  }
}

/** Ends a move: dazed for `open` seconds (a miss), then rests before the next. */
function finish(e: ChampEnemy, s: ChampState, kit: Kit, tier: number, open: number) {
  s.last = s.move?.id ?? null;
  s.move = null;
  s.open = open;
  s.recover = open > 0 ? 0 : 0.35;
  if (open > 0) openFx(e, e.x, e.z, open);
  if (!s.queued) e.attackCd = (REST + Math.random() * 0.5) * REST_BY_TIER[tier] * (kit.rest ?? 1);
}

/**
 * The dragon's heavy walk, since its model is one rigid piece: a footfall every half stride, with dust and a small
 * shake, and its wing beats. A new phase opens with the move it unlocks.
 */
function stride(e: ChampEnemy, s: ChampState, kit: Kit, tier: number, c: ChampCtx) {
  let g = gaits.get(e);
  if (!g) {
    g = {phase: 0, walk: 0, px: e.x, pz: e.z, wingT: 0, tier: 0};
    gaits.set(e, g);
  }
  const moved = Math.hypot(e.x - g.px, e.z - g.pz);
  g.px = e.x;
  g.pz = e.z;
  const walking = !s.move && s.open <= 0 && moved > c.dt * 0.6 && moved < 1;
  g.walk += ((walking ? 1 : 0) - g.walk) * Math.min(1, c.dt * 6);
  if (walking) {
    const before = Math.floor(g.phase / Math.PI);
    g.phase += moved * 1.7;
    if (Math.floor(g.phase / Math.PI) !== before) {
      const side = before % 2 ? 1 : -1;
      const fx = Math.cos(e.rotY) * side * 1.1;
      const fz = -Math.sin(e.rotY) * side * 1.1;
      c.puff(e.x + fx, 0.2, e.z + fz, '#d6b98c', 6, 3, 0.2);
      c.shake(0.08, 0.12);
      gameAudio.playTone({type: 'sine', freq: 62, freqTo: 40, dur: 0.16, gain: 0.05});
    }
  }
  g.wingT += c.dt * 14;
  if (tier > g.tier && kit.later && !s.move) {
    g.tier = tier;
    const unlocked = kit.later[tier - 1]?.[0];
    if (unlocked) {
      s.queued = unlocked;
      e.attackCd = Math.min(e.attackCd, 0.6);
    }
  }
}

/** Lifts, squashes and tilts the champion's model for its moves and the dragon's walk; call after Game.tsx places it. */
export function poseChampion(
  e: object,
  g: {position: {y: number}; scale: {set: (x: number, y: number, z: number) => unknown}; rotation: {x: number; z: number; order: string}},
) {
  const s = states.get(e);
  const gait = gaits.get(e);
  const q = s?.squash ?? 1;
  const walk = gait?.walk ?? 0;
  const ph = gait?.phase ?? 0;
  // Each step lifts the body and rolls it onto the planted foot, with a nod forward as the foot lands.
  g.position.y += (s?.lift ?? 0) + Math.abs(Math.sin(ph)) * 0.22 * walk;
  g.rotation.order = 'YXZ';
  g.rotation.x = (s?.pitch ?? 0) - Math.abs(Math.cos(ph)) * 0.06 * walk;
  g.rotation.z = (s?.roll ?? 0) + Math.sin(ph) * 0.07 * walk;
  g.scale.set(1 + (1 - q) * 0.6, q, 1 + (1 - q) * 0.6);
  const d = e as ChampEnemy;
  if (d.kind !== 'dragon') return;
  // The dragon's rig moves its legs, arms, wings, head and tail from this.
  const m = s?.move;
  dragonPose.walk = walk;
  dragonPose.phase = ph;
  dragonPose.wing = s?.wing ?? 0;
  dragonPose.move = m?.id ?? '';
  dragonPose.wind = m ? Math.min(1, m.t / Math.max(0.01, m.wind)) : 0;
  dragonPose.act = m ? Math.max(0, m.t - m.wind) : 0;
  dragonPose.open = s?.open ?? 0;
  const dx = heroAt.x - d.x;
  const dz = heroAt.z - d.z;
  const turn = Math.atan2(dx, dz) + Math.PI - d.rotY;
  dragonPose.look = Math.atan2(Math.sin(turn), Math.cos(turn));
  dragonPose.at = performance.now() / 1000;
}

/** Extra damage on a dazed champion. */
export function championOpenMult(e: object) {
  return (states.get(e)?.open ?? 0) > 0 ? OPEN_DAMAGE : 1;
}

interface HudChamp {
  id: string;
  kind: string;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
}

/** The champion bar: one champion, or a pair from the same wave as one name and one shared health pool. */
export function championHud(enemies: readonly HudChamp[]): {name: string; hp: number; maxHp: number} | null {
  const lead = enemies.find((e) => e.alive && isChamp(e));
  if (!lead) return null;
  const g = groupOf(lead);
  let hp = 0;
  let maxHp = 0;
  const names: string[] = [];
  for (const e of enemies) {
    if (!isChamp(e) || groupOf(e) !== g) continue;
    hp += Math.max(0, e.hp);
    maxHp += e.maxHp;
    names.push(championShortName(e.name));
  }
  return {name: names.length > 1 ? names.join(' & ') : lead.name, hp: Math.ceil(hp), maxHp};
}

/** Champions taking part in the entrance of champion `id`: it and its partner. */
export function entranceGroup<T extends HudChamp>(enemies: readonly T[], id: string): T[] {
  const g = groupOf({id});
  return enemies.filter((e) => e.alive && isChamp(e) && groupOf(e) === g);
}