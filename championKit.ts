/**
 * The champions' moves (championMoves.ts picks them) and the helpers they share; the other half is in
 * championKitExtra.ts, and the types are in championTypes.ts. Each move has a warning of `wind` seconds that marks where it will land, then `act` seconds
 * of action. `stepMove` returns null while a move runs, then how long the champion stays dazed afterwards (0 when
 * the move connected or can't be dodged into a miss).
 * - leap: Sir Grog jumps onto a marked circle (where the hero is heading, later on) and lands with a shockwave.
 * - dash: Dame Aurelia's shield charge down a marked lane; a miss, or the wall, leaves her dazed.
 * - ring: Lute-Lord Pip's rings of notes with gaps between them.
 * - fan: Viper-Step Zane's spread of daggers along shown lines.
 * - zones: Dame Aurelia's holy pillars on marked spots: on the hero, where it's heading, and round about.
 * - slam: Sir Grog's quick slam when the hero is right next to him.
 * - swoop, sweep, stomp: Ignis Rex dives down a lane, swings its breath across an arc, and stomps round itself.
 */

import {markLane, markShots, markZone, moveBurst} from './specialFx';
import {gameAudio} from './utils/helper';
import {type ChampCtx, type ChampEnemy, type ChampState, type Kit, type Move, type MoveId} from './championTypes';

const LEAP_AIR = 0.42;
const LEAP_R = 2.6;
const DASH_SPEED = 19;
const SWOOP_SPEED = 20;
const ZONE_R = 1.9;
const FAN_STEP = 0.34;
const RING_SHOTS = 12;
/** How far a hero's hitbox reaches. */
export const HERO_R = 0.45;

/** Warning length: a little shorter each tier, never under 0.6 s (before the Assist setting). */
export const windFor = (base: number, tier: number, c: ChampCtx) => Math.max(0.6, base - tier * 0.08) * c.telegraph;

export function inArena(x: number, z: number, c: ChampCtx, margin: number) {
  const d = Math.hypot(x, z);
  const max = c.arenaR - margin;
  return d > max ? {x: (x / d) * max, z: (z / d) * max} : {x, z};
}

export function blankMove(id: MoveId, e: ChampEnemy, wind: number): Move {
  return {id, t: 0, wind, act: 0, chain: 0, x0: e.x, z0: e.z, x1: e.x, z1: e.z, dx: 0, dz: 1, len: 0, wall: false, hit: false, fired: 0, spots: [], tele: {alive: true, telegraphTimer: wind, telegraphMax: wind}};
}

/** Starts move `id`; `chain` is set for the first of a run of leaps, charges or swoops. */
export function startMove(e: ChampEnemy, s: ChampState, id: MoveId, tier: number, c: ChampCtx, chained = false): Move {
  const dx = c.px - e.x;
  const dz = c.pz - e.z;
  const dist = Math.hypot(dx, dz) || 1;
  const aim = Math.atan2(dx, dz);
  const m = blankMove(id, e, 0.8);
  m.chain = chained ? s.move?.chain ?? 0 : id === 'leap' || id === 'dash' ? (tier >= 2 ? 2 : tier) : id === 'swoop' ? tier : 0;
  if (id === 'leap') {
    // Lands where the hero is, or from the second tier where the hero is heading.
    m.wind = windFor(chained ? 0.45 : 0.58, tier, c) - 0.1;
    m.act = LEAP_AIR;
    const lead = tier >= 1 ? (m.wind + m.act) * 0.85 : 0;
    const p = inArena(c.px + c.pvx * lead, c.pz + c.pvz * lead, c, 1.5);
    m.x1 = p.x;
    m.z1 = p.z;
    m.len = LEAP_R;
    markZone(m.tele, e, m.x1, m.z1, LEAP_R);
    c.ring(m.x1, m.z1, LEAP_R, '#ef4444', m.wind + m.act, true);
  } else if (id === 'dash' || id === 'swoop') {
    m.wind = windFor(id === 'swoop' ? (chained ? 0.8 : 1.0) : chained ? 0.62 : 0.8, tier, c);
    m.dx = dx / dist;
    m.dz = dz / dist;
    // A charge runs past the hero; a swoop crosses the whole arena. Both stop at the wall.
    const want = id === 'swoop' ? 40 : Math.min(dist + 3.5, 16);
    const margin = e.radius + 0.7;
    let len = want;
    for (; len > 2; len -= 0.5) if (Math.hypot(e.x + m.dx * len, e.z + m.dz * len) <= c.arenaR - margin) break;
    m.wall = id === 'dash' && len < want - 0.5;
    m.len = len;
    m.act = len / (id === 'swoop' ? SWOOP_SPEED : DASH_SPEED);
    markLane(m.tele, e, e.x, e.z, m.dx, m.dz, len, id === 'swoop' ? 4.4 : 2.5);
  } else if (id === 'fan') {
    m.wind = windFor(0.72, tier, c);
    const lead = tier >= 1 ? 0.3 : 0;
    const base = Math.atan2(c.px + c.pvx * lead - e.x, c.pz + c.pvz * lead - e.z);
    const n = tier === 0 ? 3 : 5;
    for (let k = 0; k < n; k++) m.spots.push(base + (k - (n - 1) / 2) * FAN_STEP);
    m.chain = tier + 1;
    m.act = tier * 0.38 + 0.05;
    markShots(m.tele, e, e.x, e.z, m.spots, 9);
  } else if (id === 'ring') {
    m.wind = windFor(0.8, tier, c);
    const rot = Math.random() * Math.PI * 2;
    for (let k = 0; k < RING_SHOTS; k++) m.spots.push(rot + (k / RING_SHOTS) * Math.PI * 2);
    m.chain = Math.min(3, tier + 1);
    m.act = (m.chain - 1) * 0.5 + 0.05;
    markShots(m.tele, e, e.x, e.z, m.spots, 3.4);
  } else if (id === 'zones') {
    // One on the hero, one where the hero is heading, the rest round about.
    m.wind = windFor(0.9, tier, c);
    const n = [3, 4, 6][tier];
    const moving = Math.hypot(c.pvx, c.pvz) > 1;
    m.spots.push(c.px, c.pz);
    if (moving) m.spots.push(c.px + c.pvx * 0.85, c.pz + c.pvz * 0.85);
    const a0 = Math.random() * Math.PI * 2;
    while (m.spots.length < n * 2) {
      const a = a0 + m.spots.length * 1.3;
      const r = 3 + Math.random() * 1.5;
      m.spots.push(c.px + Math.sin(a) * r, c.pz + Math.cos(a) * r);
    }
    for (let k = 0; k < m.spots.length; k += 2) {
      const p = inArena(m.spots[k], m.spots[k + 1], c, 1.2);
      m.spots[k] = p.x;
      m.spots[k + 1] = p.z;
      markZone(m.tele, e, p.x, p.z, ZONE_R);
    }
  } else if (id === 'slam' || id === 'stomp') {
    // Too close: a quick slam round the hero, or the dragon's stomp round itself.
    const big = id === 'stomp';
    m.wind = windFor(big ? 0.95 : 0.7, tier, c);
    m.x1 = big ? e.x : c.px;
    m.z1 = big ? e.z : c.pz;
    m.len = big ? 5.4 : 2.4;
    markZone(m.tele, e, m.x1, m.z1, m.len);
    c.ring(m.x1, m.z1, m.len, '#ef4444', m.wind, true);
  } else {
    // Sweep: the breath swings across an arc in front of the dragon, from one marked edge to the other.
    m.wind = windFor(0.9, tier, c);
    const arc = tier >= 2 ? 2.1 : 1.5;
    const side = Math.random() < 0.5 ? 1 : -1;
    m.x1 = aim - (arc / 2) * side;
    m.z1 = aim + (arc / 2) * side;
    m.chain = tier >= 1 ? 2 : 1;
    m.act = m.chain * 1.0;
    const lanes = [m.x1, m.x1];
    for (let k = 1; k <= 5; k++) lanes.push(m.x1 + ((m.z1 - m.x1) * k) / 5);
    markShots(m.tele, e, e.x, e.z, lanes, 13, 1.2);
  }
  m.tele.telegraphMax = m.tele.telegraphTimer = m.id === 'leap' ? m.wind + m.act : m.wind;
  return m;
}

/** Hits the hero if within `r` of (x, z), and says whether it did. */
export function strike(c: ChampCtx, x: number, z: number, r: number, dmg: number) {
  c.blast(x, z, r, dmg);
  return Math.hypot(c.px - x, c.pz - z) <= r + HERO_R;
}

export function stepMove(e: ChampEnemy, s: ChampState, kit: Kit, tier: number, c: ChampCtx): number | null {
  const m = s.move as Move;
  const dt = c.dt;
  m.t += dt;
  m.tele.alive = e.alive;
  m.tele.telegraphTimer = Math.max(0.001, m.tele.telegraphMax - m.t);
  const winding = m.t < m.wind;
  const k = winding ? m.t / m.wind : Math.min(1, (m.t - m.wind) / Math.max(0.01, m.act));
  const end = () => {
    m.tele.telegraphTimer = 0;
  };

  if (m.id === 'leap') {
    e.rotY = Math.atan2(m.x1 - m.x0, m.z1 - m.z0) + Math.PI;
    if (winding) s.squash = 1 - 0.28 * k;
    else {
      e.x = m.x0 + (m.x1 - m.x0) * k;
      e.z = m.z0 + (m.z1 - m.z0) * k;
      s.lift = 3.4 * Math.sin(Math.PI * k);
      s.squash = 1.08;
    }
    if (m.t < m.wind + m.act) return null;
    end();
    s.lift = 0;
    m.hit = strike(c, m.x1, m.z1, LEAP_R, 26);
    moveBurst(e, m.x1, m.z1, LEAP_R);
    c.puff(m.x1, 0.4, m.z1, '#d6b98c', 14, 6, 0.22);
    c.shake(0.25, 0.32);
    gameAudio.playChiptuneExplosion();
    if (tier >= 2) {
      // Aftershock: a ring of rocks rolls out from the landing.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
        c.shot(m.x1 + Math.sin(a) * 1.2, m.z1 + Math.cos(a) * 1.2, Math.sin(a) * 8, Math.cos(a) * 8, 12, kit.shot, 0.34, 1.4);
      }
    }
    return next(e, s, m, tier, c, m.hit ? 0 : 1.15);
  }

  if (m.id === 'dash' || m.id === 'swoop') {
    const swoop = m.id === 'swoop';
    e.rotY = Math.atan2(m.dx, m.dz) + Math.PI;
    if (winding) {
      // A swoop crouches, then beats its wings and rises; a charge just crouches.
      s.squash = swoop ? (k < 0.45 ? 1 - 0.25 * (k / 0.45) : 1) : 1 - 0.14 * k;
      if (swoop && k >= 0.45) {
        s.lift = 2.2 * ((k - 0.45) / 0.55);
        s.wing = 1;
      }
      return null;
    }
    const step = Math.min((swoop ? SWOOP_SPEED : DASH_SPEED) * dt, m.len - m.fired);
    m.fired += step;
    e.x += m.dx * step;
    e.z += m.dz * step;
    if (swoop) {
      s.lift = 2.2;
      s.wing = 1;
      s.pitch = -0.25;
    }
    if (Math.random() < 0.5) c.puff(e.x, swoop ? 1.6 : 0.3, e.z, swoop ? '#f97316' : '#d6b98c', 2, 2, 0.18);
    if (!m.hit && Math.hypot(c.px - e.x, c.pz - e.z) <= (swoop ? 2.2 : 0.85) + HERO_R) {
      m.hit = true;
      c.blast(e.x, e.z, swoop ? 2.2 : 0.85, swoop ? 30 : 22);
    }
    if (m.fired < m.len - 0.001) return null;
    end();
    if (swoop) {
      s.lift = 0;
      moveBurst(e, e.x, e.z, 3);
      c.shake(0.3, 0.4);
      gameAudio.playChiptuneExplosion();
    } else if (m.wall) {
      // Ran into the wall: a thud, and a longer daze.
      c.puff(e.x, 1, e.z, '#d6b98c', 16, 5, 0.24);
      c.shake(0.2, 0.25);
      gameAudio.playMeleePunch();
      if (!m.hit) return next(e, s, m, tier, c, 1.7, true);
    }
    return next(e, s, m, tier, c, m.hit ? 0 : swoop ? 1.5 : 1.0);
  }

  if (m.id === 'fan' || m.id === 'ring') {
    if (winding) {
      s.squash = 1 - 0.08 * k;
      e.rotY = Math.atan2(c.px - e.x, c.pz - e.z) + Math.PI;
      return null;
    }
    // Volleys go 0.38 s (fan) or 0.5 s (ring) apart, each turned half a gap from the one before.
    const gap = m.id === 'fan' ? 0.38 : 0.5;
    const half = m.id === 'fan' ? FAN_STEP / 2 : Math.PI / RING_SHOTS;
    while (m.fired < m.chain && m.t >= m.wind + m.fired * gap) {
      const off = (m.fired % 2) * half;
      for (const a0 of m.spots) {
        const a = a0 + off;
        if (m.id === 'fan') c.shot(e.x + Math.sin(a) * 0.9, e.z + Math.cos(a) * 0.9, Math.sin(a) * 12, Math.cos(a) * 12, 13, kit.shot, 0.3, 1.5);
        else c.shot(e.x + Math.sin(a) * 0.9, e.z + Math.cos(a) * 0.9, Math.sin(a) * 7.5, Math.cos(a) * 7.5, 12, kit.shot, 0.34, 2.4);
      }
      if (m.id === 'fan') gameAudio.playGunshotBlast();
      else gameAudio.playTone({type: 'triangle', freq: 520, freqTo: 780, dur: 0.18, gain: 0.05});
      m.fired++;
    }
    if (m.fired < m.chain) return null;
    end();
    return 0;
  }

  if (m.id === 'zones' || m.id === 'slam' || m.id === 'stomp') {
    if (winding) {
      // The dragon rears up for its stomp; the others crouch.
      if (m.id === 'stomp') s.pitch = 0.3 * k;
      else s.squash = 1 - 0.18 * k;
      return null;
    }
    if (m.id === 'stomp') s.pitch = -0.15;
    end();
    const r = m.id === 'zones' ? ZONE_R : m.len;
    const dmg = m.id === 'zones' ? 20 : m.id === 'stomp' ? 32 : 18;
    const spots = m.id === 'zones' ? m.spots : [m.x1, m.z1];
    for (let i = 0; i < spots.length; i += 2) {
      strike(c, spots[i], spots[i + 1], r, dmg);
      moveBurst(e, spots[i], spots[i + 1], r);
    }
    c.shake(0.2, m.id === 'stomp' ? 0.5 : 0.25);
    gameAudio.playChiptuneExplosion();
    return 0;
  }

  // Sweep: one shot every 0.055 s along the arc, then back again on the second pass.
  if (winding) {
    // Rears up and draws breath before the sweep.
    s.pitch = 0.35 * k;
    s.wing = 0.4;
    e.rotY = m.x1 + Math.PI;
    return null;
  }
  const tt = m.t - m.wind;
  while (m.fired * 0.055 <= Math.min(tt, m.act)) {
    const pass = Math.floor((m.fired * 0.055) / 1.0);
    let f = ((m.fired * 0.055) % 1.0) / 1.0;
    if (pass % 2 === 1) f = 1 - f;
    const a = m.x1 + (m.z1 - m.x1) * f;
    e.rotY = a + Math.PI;
    c.shot(e.x + Math.sin(a) * 2.5, e.z + Math.cos(a) * 2.5, Math.sin(a) * 12, Math.cos(a) * 12, 15, kit.shot, 0.55, 1.3);
    m.fired++;
  }
  if (tt < m.act) return null;
  end();
  return 0;
}

/** After a leap, charge or swoop: the next in the chain re-aims straight away, otherwise the move ends. */
function next(e: ChampEnemy, s: ChampState, m: Move, tier: number, c: ChampCtx, open: number, stop = false): number | null {
  if (m.chain > 0 && !stop) {
    m.chain--;
    const nm = startMove(e, s, m.id, tier, c, true);
    nm.chain = m.chain;
    s.move = nm;
    return null;
  }
  return open;
}
