/**
 * The rest of the champions' moves (championKit.ts has the first half and the shared types):
 * - crack: Sir Grog's ground crack, a line of eruptions that runs out from him one after another.
 * - spiral: Lute-Lord Pip's spinning arms of notes.
 * - volley: Arch-Vex's aimed shots, each one re-aimed at where the hero is heading.
 * - runes: Arch-Vex's rune field, a checkerboard that goes off in two halves.
 * - shadow: Viper-Step Zane vanishes and reappears behind the hero with a crossed cut over a marked X.
 * - lanes: Ignis Rex sets parallel lanes of fire across the arena.
 * - meteors: Ignis Rex's last-phase shower of fireballs on marked spots round the hero, one after another.
 */

import {markLane, markShots, markZone, moveBurst} from './specialFx';
import {HERO_R, inArena, blankMove, strike, windFor} from './championKit';
import {type ChampCtx, type ChampEnemy, type ChampState, type Kit, type Move, type MoveId} from './championTypes';
import {gameAudio} from './utils/helper';

export const EXTRA_MOVES: readonly MoveId[] = ['crack', 'spiral', 'volley', 'runes', 'shadow', 'lanes', 'meteors'];

const CRACK_R = 1.2;
const CRACK_STEP = 0.1;
const METEOR_R = 1.7;
const METEOR_STEP = 0.14;
const RUNE_R = 1.5;
const RUNE_GAP = 3.4;
const RUNE_SECOND = 0.8;
const LANE_W = 2.6;

/** Distance from (px, pz) to the line through (x, z) along unit (dx, dz). */
const offLine = (px: number, pz: number, x: number, z: number, dx: number, dz: number) => Math.abs((px - x) * dz - (pz - z) * dx);

export function startExtra(e: ChampEnemy, s: ChampState, id: MoveId, tier: number, c: ChampCtx, chained = false): Move {
  const aim = Math.atan2(c.px - e.x, c.pz - e.z);
  const m = blankMove(id, e, 0.8);
  if (id === 'crack') {
    // One line at the hero, three fanned out at the last tier.
    m.wind = windFor(0.75, tier, c);
    const n = [6, 7, 8][tier];
    const angles = tier >= 2 ? [aim - 0.45, aim, aim + 0.45] : [aim];
    m.chain = n;
    for (const a of angles) {
      for (let i = 0; i < n; i++) {
        const p = inArena(e.x + Math.sin(a) * (1.6 + i * 1.7), e.z + Math.cos(a) * (1.6 + i * 1.7), c, 1);
        m.spots.push(p.x, p.z);
        markZone(m.tele, e, p.x, p.z, CRACK_R);
      }
    }
    m.act = n * CRACK_STEP;
    m.len = CRACK_R;
  } else if (id === 'meteors') {
    // The first lands on the hero, the second where it's heading, the rest scattered round it.
    m.wind = windFor(0.85, tier, c);
    m.chain = 9;
    m.len = METEOR_R;
    for (let i = 0; i < m.chain; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = i === 0 ? 0 : 2 + Math.random() * 4.5;
      const lead = i === 1 ? 1 : 0;
      const p = inArena(c.px + c.pvx * lead + Math.sin(a) * r, c.pz + c.pvz * lead + Math.cos(a) * r, c, 1.2);
      m.spots.push(p.x, p.z);
      markZone(m.tele, e, p.x, p.z, METEOR_R);
    }
    m.act = m.chain * METEOR_STEP;
  } else if (id === 'spiral') {
    m.wind = windFor(0.7, tier, c);
    m.chain = [2, 3, 4][tier];
    m.x1 = Math.random() * Math.PI * 2;
    m.act = 1.6;
    for (let k = 0; k < m.chain; k++) m.spots.push(m.x1 + (k / m.chain) * Math.PI * 2);
    markShots(m.tele, e, e.x, e.z, m.spots, 4, 0.8);
  } else if (id === 'volley') {
    m.wind = windFor(0.6, tier, c);
    m.chain = [4, 6, 8][tier];
    m.act = m.chain * 0.18;
    markShots(m.tele, e, e.x, e.z, [aim], 10, 0.7);
  } else if (id === 'runes') {
    // A 3 x 3 field round the hero: the hero's own cell and the corners go first, the other four after.
    m.wind = windFor(0.9, tier, c);
    m.act = RUNE_SECOND + 0.05;
    m.tele2 = {alive: true, telegraphTimer: m.wind + RUNE_SECOND, telegraphMax: m.wind + RUNE_SECOND};
    const rot = Math.random() * Math.PI;
    const ux = Math.cos(rot);
    const uz = Math.sin(rot);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const p = inArena(c.px + (i * ux - j * uz) * RUNE_GAP, c.pz + (i * uz + j * ux) * RUNE_GAP, c, 1.2);
        const first = (i + j + 2) % 2 === 0;
        m.spots.push(p.x, p.z, first ? 0 : 1);
        markZone(first ? m.tele : m.tele2, e, p.x, p.z, RUNE_R);
      }
    }
  } else if (id === 'shadow') {
    // An X marked on the hero (or just ahead of it, later on); Zane reappears behind it as the cuts land.
    m.wind = windFor(0.68, tier, c);
    const lead = tier >= 1 ? 0.3 : 0;
    m.x1 = c.px + c.pvx * lead;
    m.z1 = c.pz + c.pvz * lead;
    for (const a of [aim + Math.PI / 4, aim - Math.PI / 4]) {
      const ax = Math.sin(a);
      const az = Math.cos(a);
      m.spots.push(ax, az);
      markLane(m.tele, e, m.x1 - ax * 2.8, m.z1 - az * 2.8, ax, az, 5.6, 1.6);
    }
  } else {
    // Lanes: parallel strips across the arena, one through the hero; the second set crosses the first.
    m.wind = windFor(chained ? 0.85 : 1.0, tier, c);
    m.chain = chained ? 0 : tier >= 1 ? 1 : 0;
    const rot = chained ? (s.move?.x1 ?? 0) + Math.PI / 2 : aim + Math.PI / 2;
    m.x1 = rot;
    const ldx = Math.sin(rot);
    const ldz = Math.cos(rot);
    const n = tier >= 2 ? 5 : 3;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 4.6;
      // Where this lane crosses the arena.
      const qx = c.px + ldz * off;
      const qz = c.pz - ldx * off;
      const along = qx * ldx + qz * ldz;
      const px = qx - ldx * along;
      const pz = qz - ldz * along;
      const half = Math.sqrt(Math.max(0, c.arenaR * c.arenaR - px * px - pz * pz)) - 1;
      if (half < 2) continue;
      m.spots.push(px - ldx * half, pz - ldz * half, half * 2);
      markLane(m.tele, e, px - ldx * half, pz - ldz * half, ldx, ldz, half * 2, LANE_W);
    }
    m.dx = ldx;
    m.dz = ldz;
  }
  m.tele.telegraphMax = m.tele.telegraphTimer = id === 'crack' || id === 'meteors' ? m.wind + m.act : m.wind;
  return m;
}

export function stepExtra(e: ChampEnemy, s: ChampState, kit: Kit, tier: number, c: ChampCtx): number | null {
  const m = s.move as Move;
  m.t += c.dt;
  m.tele.alive = e.alive;
  m.tele.telegraphTimer = Math.max(0.001, m.tele.telegraphMax - m.t);
  if (m.tele2) {
    m.tele2.alive = e.alive;
    m.tele2.telegraphTimer = Math.max(0.001, m.tele2.telegraphMax - m.t);
  }
  const winding = m.t < m.wind;
  const k = winding ? m.t / m.wind : 1;
  const tt = m.t - m.wind;

  if (m.id === 'crack' || m.id === 'meteors') {
    // Crack: rears up, then hammers the floor, and the crack runs out one spot at a time.
    // Meteors: the dragon rears up and roars while they fall one after another.
    const meteors = m.id === 'meteors';
    if (winding) {
      if (meteors) {
        s.pitch = 0.3 * k;
        s.wing = 0.7;
      } else s.squash = 1 + 0.12 * k;
      return null;
    }
    if (meteors) s.pitch = 0.3;
    else s.squash = tt < 0.15 ? 0.75 : 1;
    const n = m.chain;
    const lines = m.spots.length / 2 / n;
    const step = meteors ? METEOR_STEP : CRACK_STEP;
    while (m.fired < n && tt >= m.fired * step) {
      if (m.fired === 0) {
        c.shake(0.3, 0.3);
        gameAudio.playChiptuneExplosion();
      }
      for (let l = 0; l < lines; l++) {
        const x = m.spots[(l * n + m.fired) * 2];
        const z = m.spots[(l * n + m.fired) * 2 + 1];
        strike(c, x, z, m.len, meteors ? 20 : 18);
        c.puff(x, 0.4, z, meteors ? '#f97316' : '#d6b98c', 6, 4, 0.2);
        c.ring(x, z, m.len + 0.3, kit.shot, 0.35, false);
        if (meteors || m.fired % 3 === 1) moveBurst(e, x, z, m.len + 0.4);
      }
      m.fired++;
    }
    if (m.fired < n) return null;
    m.tele.telegraphTimer = 0;
    return 0;
  }

  if (m.id === 'spiral') {
    if (winding) {
      s.squash = 1 - 0.1 * k;
      return null;
    }
    // Each arm turns 2.2 radians a second while the notes stream out.
    while (m.fired * 0.09 <= Math.min(tt, m.act)) {
      const turn = m.fired * 0.09 * 2.2;
      for (const a0 of m.spots) {
        const a = a0 + turn;
        c.shot(e.x + Math.sin(a) * 0.9, e.z + Math.cos(a) * 0.9, Math.sin(a) * 7, Math.cos(a) * 7, 10, kit.shot, 0.32, 2.2);
      }
      e.rotY = m.spots[0] + turn + Math.PI;
      if (m.fired % 4 === 0) gameAudio.playTone({type: 'triangle', freq: 440 + (m.fired % 12) * 40, dur: 0.12, gain: 0.04});
      m.fired++;
    }
    if (tt < m.act) return null;
    m.tele.telegraphTimer = 0;
    return 0;
  }

  if (m.id === 'volley') {
    // Every shot leads the hero by its flight time, so only a change of direction slips it.
    const dist = Math.hypot(c.px - e.x, c.pz - e.z);
    const lead = dist / 15;
    const tx = c.px + c.pvx * lead;
    const tz = c.pz + c.pvz * lead;
    e.rotY = Math.atan2(tx - e.x, tz - e.z) + Math.PI;
    if (winding) {
      s.squash = 1 - 0.08 * k;
      return null;
    }
    while (m.fired < m.chain && tt >= m.fired * 0.18) {
      const a = Math.atan2(tx - e.x, tz - e.z);
      c.shot(e.x + Math.sin(a) * 0.9, e.z + Math.cos(a) * 0.9, Math.sin(a) * 15, Math.cos(a) * 15, 11, kit.shot, 0.3, 1.4);
      gameAudio.playGunshotBlast();
      m.fired++;
    }
    if (m.fired < m.chain) return null;
    m.tele.telegraphTimer = 0;
    return 0;
  }

  if (m.id === 'runes') {
    if (winding) {
      s.squash = 1 - 0.12 * k;
      return null;
    }
    // First half at the end of the warning, second half RUNE_SECOND later.
    while (m.fired < 2 && tt >= m.fired * RUNE_SECOND) {
      let shown = false;
      for (let i = 0; i < m.spots.length; i += 3) {
        if (m.spots[i + 2] !== m.fired) continue;
        const x = m.spots[i];
        const z = m.spots[i + 1];
        strike(c, x, z, RUNE_R, 18);
        c.ring(x, z, RUNE_R + 0.2, kit.shot, 0.4, false);
        c.puff(x, 0.5, z, kit.shot, 5, 3, 0.18);
        if (!shown) moveBurst(e, x, z, RUNE_R);
        shown = true;
      }
      gameAudio.playArcadeLaser();
      m.fired++;
    }
    if (m.fired < 2) return null;
    m.tele.telegraphTimer = 0;
    if (m.tele2) m.tele2.telegraphTimer = 0;
    return 0;
  }

  if (m.id === 'shadow') {
    if (winding) {
      // Sinks into its shadow as the X fills in.
      s.squash = 1 - 0.55 * k;
      return null;
    }
    m.tele.telegraphTimer = 0;
    const bx = m.x1 - e.x;
    const bz = m.z1 - e.z;
    const bd = Math.hypot(bx, bz) || 1;
    const nx = inArena(m.x1 + (bx / bd) * 1.6, m.z1 + (bz / bd) * 1.6, c, 1.5);
    moveBurst(e, e.x, e.z, 1.2, nx.x, nx.z);
    e.x = nx.x;
    e.z = nx.z;
    e.rotY = Math.atan2(m.x1 - e.x, m.z1 - e.z) + Math.PI;
    moveBurst(e, m.x1, m.z1, 2.4);
    gameAudio.playSwordClash();
    let hit = false;
    for (let i = 0; i < 4; i += 2) {
      const along = (c.px - m.x1) * m.spots[i] + (c.pz - m.z1) * m.spots[i + 1];
      if (Math.abs(along) <= 2.8 && offLine(c.px, c.pz, m.x1, m.z1, m.spots[i], m.spots[i + 1]) <= 0.8 + HERO_R) hit = true;
    }
    if (hit) c.blast(c.px, c.pz, 0.1, 22);
    return hit ? 0 : 0.9;
  }

  // Lanes: the dragon rears up with its wings spread while they glow.
  if (winding) {
    s.pitch = 0.25 * k;
    s.wing = 0.5;
    e.rotY = Math.atan2(c.px - e.x, c.pz - e.z) + Math.PI;
    return null;
  }
  m.tele.telegraphTimer = 0;
  let hit = false;
  for (let i = 0; i < m.spots.length; i += 3) {
    const x = m.spots[i];
    const z = m.spots[i + 1];
    const len = m.spots[i + 2];
    const along = (c.px - x) * m.dx + (c.pz - z) * m.dz;
    if (along >= 0 && along <= len && offLine(c.px, c.pz, x, z, m.dx, m.dz) <= LANE_W / 2 + HERO_R) hit = true;
    for (let p = 0; p <= 6; p++) c.puff(x + m.dx * (len * p) / 6, 0.6, z + m.dz * (len * p) / 6, p % 2 ? '#facc15' : '#f97316', 5, 4, 0.24);
    moveBurst(e, x + (m.dx * len) / 2, z + (m.dz * len) / 2, LANE_W);
  }
  if (hit) c.blast(c.px, c.pz, 0.1, 26);
  c.shake(0.3, 0.4);
  gameAudio.playChiptuneExplosion();
  if (m.chain > 0) {
    s.move = startExtra(e, s, 'lanes', tier, c, true);
    return null;
  }
  return 0;
}
