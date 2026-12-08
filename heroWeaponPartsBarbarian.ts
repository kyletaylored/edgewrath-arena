/**
 * Hero weapon parts for the Barbarian's armory weapons: the quake maul, the
 * twin hatchets and the warcry horn. Same frame as heroWeaponParts.ts: the
 * grip is at the origin, long pieces run up +Y with flat faces on ±Z, and the
 * horn points down -Z like the guns.
 */

import {box, cone, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {BRASS, BRASS_DARK, DARK, LEATHER, STEEL, STEEL_LIGHT, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

const STONE = '#8a8178';
const STONE_DARK = '#6b635b';

/** Quake Maul: a long haft with a leather grip, a big stone block bound in iron, glowing amber cracks and a spike on top. */
export function quakeMaul(m: number): WeaponParts {
  const head = 0.86;
  return {
    parts: [
      {geo: cyl(0.045, 0.055, 1.2, 10), color: WOOD, pos: [0, 0.22, 0]},
      {geo: cyl(0.06, 0.06, 0.3, 10), color: LEATHER, pos: [0, -0.04, 0]},
      {geo: sphere(0.07, 10, 8), color: STEEL, mat: 'metal', pos: [0, -0.4, 0], scale: [1, 0.8, 1]},
      ...[0.14, 0.5].map((y): Part => ({geo: torus(0.06, 0.014), color: BRASS_DARK, mat: 'metal', pos: [0, y, 0], rot: [HALF_PI, 0, 0]})),
      // The head: a chunky stone block across the haft, iron bands round each end, rough knobs.
      {geo: box(0.56, 0.3, 0.3), color: STONE, pos: [0, head, 0]},
      {geo: box(0.5, 0.34, 0.26), color: STONE_DARK, pos: [0, head, 0]},
      ...[-0.2, 0.2].map((x): Part => ({geo: box(0.06, 0.34, 0.34), color: STEEL, mat: 'metal', pos: [x, head, 0]})),
      ...[-1, 1].map((s): Part => ({geo: box(0.08, 0.24, 0.24), color: STONE_DARK, pos: [0.32 * s, head, 0]})),
      {geo: sphere(0.06, 8, 6), color: STONE, pos: [0.1 * m, head + 0.16, 0.08]},
      {geo: sphere(0.05, 8, 6), color: STONE, pos: [-0.12 * m, head - 0.15, -0.09]},
      // Glowing cracks across both faces.
      ...[-0.152, 0.152].flatMap((z): Part[] => [
        {geo: box(0.2, 0.025, 0.01), color: '#f59e0b', mat: 'glow', pos: [-0.02, head + 0.03, z], rot: [0, 0, 0.5]},
        {geo: box(0.12, 0.022, 0.01), color: '#fbbf24', mat: 'glow', pos: [0.07, head - 0.05, z], rot: [0, 0, -0.6]},
      ]),
      {geo: cone(0.06, 0.16, 6), color: STEEL_LIGHT, mat: 'metal', pos: [0, head + 0.24, 0]},
    ],
  };
}

/** Twin Hatchets: a double-bitted axe with a blade either side, a red-wrapped haft and a spare hatchet's ties hanging from it. */
export function twinHatchet(m: number): WeaponParts {
  const head = 0.66;
  const blade = (s: number): Part[] => [
    {geo: box(0.16, 0.12, 0.05), color: STEEL, mat: 'metal', pos: [0.12 * s, head, 0]},
    {geo: box(0.13, 0.34, 0.045), color: STEEL, mat: 'metal', pos: [0.24 * s, head, 0]},
    {geo: box(0.045, 0.38, 0.05), color: STEEL_LIGHT, mat: 'metal', pos: [0.31 * s, head, 0]},
    {geo: cone(0.06, 0.12, 4), color: STEEL, mat: 'metal', pos: [0.26 * s, head + 0.2, 0], rot: [0, 0, -0.35 * s], scale: [1, 1, 0.35]},
    {geo: cone(0.06, 0.12, 4), color: STEEL, mat: 'metal', pos: [0.26 * s, head - 0.2, 0], rot: [Math.PI, 0, 0.35 * s], scale: [1, 1, 0.35]},
  ];
  return {
    parts: [
      {geo: cyl(0.04, 0.05, 0.96, 10), color: WOOD, pos: [0, 0.24, 0]},
      {geo: cyl(0.054, 0.054, 0.26, 10), color: '#b91c1c', pos: [0, -0.03, 0]},
      ...[-0.15, 0.1].map((y): Part => ({geo: torus(0.056, 0.012), color: LEATHER, pos: [0, y, 0], rot: [HALF_PI, 0, 0]})),
      {geo: sphere(0.062, 10, 8), color: WOOD_DARK, pos: [0, -0.24, 0], scale: [1, 0.8, 1]},
      {geo: box(0.12, 0.2, 0.1), color: STEEL, mat: 'metal', pos: [0, head, 0]},
      ...blade(1),
      ...blade(-1),
      {geo: cone(0.04, 0.1, 6), color: STEEL_LIGHT, mat: 'metal', pos: [0, head + 0.15, 0]},
      // Leather ties with a red feather.
      {geo: cyl(0.007, 0.007, 0.16, 4), color: LEATHER, pos: [0.03 * m, 0.42, 0.05]},
      {geo: box(0.03, 0.12, 0.008), color: '#ef4444', pos: [0.04 * m, 0.3, 0.05], rot: [0, 0, 0.2 * m]},
    ],
  };
}

/** Warcry Horn: a curved ivory horn pointing forward, brass bands, a dark flared bell, and a leather strap round the grip. */
export function warHorn(m: number): WeaponParts {
  // Segments from the mouthpiece at the hand out to the bell, rising a little then dipping.
  const segs = 6;
  const parts: Part[] = [];
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const z = -0.06 - t * 0.6;
    const y = 0.1 + Math.sin(t * Math.PI) * 0.1;
    const r0 = 0.03 + (i / segs) * 0.085;
    const r1 = 0.03 + ((i + 1) / segs) * 0.085;
    const slope = Math.cos(t * Math.PI) * 0.5;
    parts.push({geo: cyl(r1, r0, 0.11, 12), color: i % 2 ? '#efe2c4' : '#f5ead2', pos: [0, y, z], rot: [-HALF_PI + slope, 0, 0]});
  }
  return {
    parts: [
      ...parts,
      {geo: cyl(0.025, 0.02, 0.08, 10), color: BRASS, mat: 'metal', pos: [0, 0.1, 0.0], rot: [HALF_PI, 0, 0]},
      ...[[-0.2, 0.167, 0.056], [-0.4, 0.198, 0.084]].map(([z, y, r]): Part => ({geo: torus(r, 0.016), color: BRASS, mat: 'metal', pos: [0, y, z]})),
      {geo: torus(0.12, 0.022), color: BRASS_DARK, mat: 'metal', pos: [0, 0.1, -0.66], rot: [0.5, 0, 0]},
      {geo: cyl(0.11, 0.11, 0.01, 16), color: DARK, pos: [0, 0.1, -0.655], rot: [HALF_PI + 0.5, 0, 0]},
      {geo: cyl(0.07, 0.07, 0.012, 14), color: '#fb923c', mat: 'glow', pos: [0, 0.1, -0.65], rot: [HALF_PI + 0.5, 0, 0]},
      // Grip and strap under the horn.
      {geo: box(0.07, 0.16, 0.08), color: LEATHER, pos: [0, 0.0, -0.12]},
      {geo: torus(0.11, 0.012, Math.PI), color: LEATHER, pos: [0.02 * m, 0.08, -0.3], rot: [0, HALF_PI, Math.PI]},
    ],
  };
}
