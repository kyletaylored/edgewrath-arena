/**
 * Burrow tunnels the horde comes up from and goes back down into: a ring of
 * holes near the arena wall and a smaller ring further in. Enemies only come
 * out of tunnels that are off screen, so nothing appears in view or next to
 * the hero, and when the horde scatters it runs back to the nearest hole.
 *
 * survivor.ts and Game.tsx's spawnWave pick tunnels with `pickTunnels`;
 * breakables.ts keeps props clear of them; tunnelsView.tsx draws them.
 */

export interface TunnelSpot {
  x: number;
  z: number;
}

const OUTER_COUNT = 14;
const INNER_COUNT = 7;
/** Radius of a hole, for drawing and for keeping props clear. */
export const TUNNEL_RADIUS = 1.15;

let cachedR = -1;
let cached: TunnelSpot[] = [];

/** Every tunnel mouth for an arena of radius `arenaR`. */
export function tunnelSpots(arenaR: number): TunnelSpot[] {
  if (arenaR === cachedR) return cached;
  const spots: TunnelSpot[] = [];
  for (let i = 0; i < OUTER_COUNT; i++) {
    const a = (i / OUTER_COUNT) * Math.PI * 2 + 0.11;
    spots.push({x: Math.sin(a) * (arenaR - 3.4), z: Math.cos(a) * (arenaR - 3.4)});
  }
  for (let i = 0; i < INNER_COUNT; i++) {
    const a = ((i + 0.5) / INNER_COUNT) * Math.PI * 2;
    spots.push({x: Math.sin(a) * arenaR * 0.52, z: Math.cos(a) * arenaR * 0.52});
  }
  cachedR = arenaR;
  cached = spots;
  return spots;
}

/** Distance from the hero to the edge of the view: short toward the camera (+z), long away from it. */
export function offscreenDistance(angle: number) {
  const c = Math.cos(angle);
  return c > 0 ? 19 - 6 * c : 19 - 4 * c;
}

/** Whether a point is far enough from the hero at (px, pz) to be out of view. */
function isOffscreen(px: number, pz: number, x: number, z: number) {
  const dx = x - px;
  const dz = z - pz;
  return Math.hypot(dx, dz) > offscreenDistance(Math.atan2(dx, dz)) + 3;
}

/**
 * Up to `count` off-screen tunnels, nearest to the hero first (so the horde
 * doesn't have far to walk), lightly shuffled so the same hole isn't used
 * every time. Falls back to the farthest tunnels if none are out of view.
 */
export function pickTunnels(px: number, pz: number, arenaR: number, count: number): TunnelSpot[] {
  const spots = tunnelSpots(arenaR);
  const withDist = spots.map((s) => ({s, d: Math.hypot(s.x - px, s.z - pz) + Math.random() * 4}));
  const hidden = withDist.filter((t) => isOffscreen(px, pz, t.s.x, t.s.z));
  if (hidden.length === 0) return withDist.sort((a, b) => b.d - a.d).slice(0, count).map((t) => t.s);
  return hidden.sort((a, b) => a.d - b.d).slice(0, count).map((t) => t.s);
}

/** The tunnel nearest to (x, z), for a horde enemy heading home. */
export function nearestTunnel(x: number, z: number, arenaR: number): TunnelSpot {
  let best = tunnelSpots(arenaR)[0];
  let bestD = Infinity;
  for (const s of tunnelSpots(arenaR)) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** A spawn point at a tunnel mouth, spread a little so a clump doesn't stack up. */
export function tunnelExit(t: TunnelSpot, spread = 1.4) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * spread;
  return {x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r};
}
