/**
 * Effects pool for the round intro: sparkles, dust, smoke, rings and the
 * Paladin's column of light. The entrances in introEntrances.ts fill it,
 * intro.ts ticks it, and introView.tsx draws it.
 */


export interface IntroParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  /** Floats up instead of falling (smoke, sparkles). */
  floaty: boolean;
}

export interface IntroRing {
  active: boolean;
  x: number;
  z: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export const INTRO_MAX_PARTICLES = 120;
export const INTRO_MAX_RINGS = 6;

export const introParticles: IntroParticle[] = Array.from({length: INTRO_MAX_PARTICLES}, () => ({
  active: false,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  life: 0,
  maxLife: 1,
  size: 0.2,
  color: '#ffffff',
  floaty: false,
}));

export const introRings: IntroRing[] = Array.from({length: INTRO_MAX_RINGS}, () => ({
  active: false,
  x: 0,
  z: 0,
  maxRadius: 1,
  life: 0,
  maxLife: 1,
  color: '#ffffff',
}));

/** The Paladin's column of light: 0 when off, up to 1 at full strength. */
export const introBeam = {strength: 0, x: 0, z: 0};

export function burst(x: number, y: number, z: number, color: string, count: number, speed: number, size: number, floaty = false) {
  let n = 0;
  for (const p of introParticles) {
    if (p.active) continue;
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = Math.cos(a) * s;
    p.vz = Math.sin(a) * s;
    p.vy = floaty ? 0.6 + Math.random() * 1.4 : 2 + Math.random() * 4;
    p.maxLife = floaty ? 0.7 + Math.random() * 0.5 : 0.45 + Math.random() * 0.4;
    p.life = p.maxLife;
    p.size = size * (0.7 + Math.random() * 0.6);
    p.color = color;
    p.floaty = floaty;
    if (++n >= count) return;
  }
}

export function ring(x: number, z: number, maxRadius: number, color: string, duration = 0.5) {
  const r = introRings.find((q) => !q.active) ?? introRings[0];
  r.active = true;
  r.x = x;
  r.z = z;
  r.maxRadius = maxRadius;
  r.life = duration;
  r.maxLife = duration;
  r.color = color;
}

export function updateIntroFx(dt: number) {
  for (const p of introParticles) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.floaty) {
      p.vx *= Math.exp(-2.5 * dt);
      p.vz *= Math.exp(-2.5 * dt);
    } else {
      p.vy -= 14 * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.3;
      }
    }
  }
  for (const r of introRings) {
    if (!r.active) continue;
    r.life -= dt;
    if (r.life <= 0) r.active = false;
  }
  introBeam.strength = Math.max(0, introBeam.strength - dt * 0.9);
}
