/**
 * Class gear for the feet slot, on the shin bone (`x` is the leg's side,
 * ±0.15). The class's own boots go when these are worn, so each pair covers
 * the shin from the knee down.
 */

import {box, capsule, cone, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {type HeroClassId} from './types';

const GOLD = '#fbbf24';

/** A boot shaft, a rounded toe and a sole. */
function boot(x: number, color: string, sole: string, mat?: 'metal'): Part[] {
  return [
    {geo: cyl(0.14, 0.145, 0.3, 16), color, mat, pos: [x, 0.2, 0]},
    {geo: sphere(0.15, 16, 12), color, mat, pos: [x, 0.09, -0.06], scale: [1, 0.6, 1.35]},
    {geo: box(0.27, 0.04, 0.42), color: sole, pos: [x, 0.02, -0.06]},
  ];
}

const BOOTS: Record<HeroClassId, (x: number) => Part[]> = {
  // Hot Rod Stompers: red boots with glowing flames up the sides and a gold toe cap.
  barbarian: (x) => {
    const s = Math.sign(x);
    return [
      ...boot(x, '#dc2626', '#1c1917'),
      {geo: sphere(0.08, 10, 8), color: GOLD, mat: 'metal', pos: [x, 0.09, -0.2], scale: [1.3, 0.7, 1]},
      {geo: torus(0.145, 0.04), color: '#1c1917', pos: [x, 0.34, 0], rot: [HALF_PI, 0, 0]},
      ...[-0.07, 0, 0.07].map((dz, i): Part => ({geo: cone(0.04, 0.16 + (i % 2) * 0.06, 6), color: i % 2 ? '#facc15' : '#f97316', mat: 'glow', pos: [x + s * 0.13, 0.15 + (i % 2) * 0.03, dz]})),
      {geo: cone(0.045, 0.15, 6), color: '#facc15', mat: 'glow', pos: [x, 0.17, -0.135], rot: [-0.3, 0, 0]},
    ];
  },
  // Comet Slippers: fuchsia slipper boots with a curly toe, a glowing cyan tip and a comet tail at the heel.
  wizard: (x) => [
    {geo: cyl(0.125, 0.13, 0.28, 14), color: '#c026d3', pos: [x, 0.2, 0]},
    {geo: torus(0.13, 0.035), color: GOLD, mat: 'metal', pos: [x, 0.33, 0], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.14, 14, 10), color: '#c026d3', pos: [x, 0.08, -0.06], scale: [1, 0.55, 1.4]},
    {geo: cone(0.06, 0.2, 8), color: '#a21caf', pos: [x, 0.1, -0.3], rot: [-1.1, 0, 0]},
    {geo: sphere(0.045, 10, 8), color: '#22d3ee', mat: 'glow', pos: [x, 0.17, -0.37]},
    {geo: cone(0.06, 0.22, 8), color: '#e879f9', mat: 'glow', pos: [x, 0.1, 0.24], rot: [HALF_PI - 0.2, 0, 0]},
  ],
  // Disco Platform Boots: tall hot pink boots on a thick gold platform with a glowing star.
  bard: (x) => [
    {geo: cyl(0.13, 0.14, 0.24, 14), color: '#ec4899', pos: [x, 0.25, 0]},
    {geo: sphere(0.14, 14, 10), color: '#ec4899', pos: [x, 0.15, -0.06], scale: [1, 0.55, 1.35]},
    {geo: box(0.27, 0.12, 0.42), color: GOLD, mat: 'metal', pos: [x, 0.06, -0.06]},
    {geo: cyl(0.045, 0.045, 0.02, 5), color: '#fde047', mat: 'glow', pos: [x, 0.25, -0.14], rot: [HALF_PI, 0, 0]},
    {geo: torus(0.135, 0.03), color: '#db2777', pos: [x, 0.36, 0], rot: [HALF_PI, 0, 0]},
  ],
  // Winged Sabatons: gold plate boots with a blue cuff and little blue wings on the outside of each ankle.
  paladin: (x) => {
    const s = Math.sign(x);
    return [
      ...boot(x, GOLD, '#1e3a8a', 'metal'),
      {geo: torus(0.15, 0.04), color: '#1d4ed8', pos: [x, 0.33, 0], rot: [HALF_PI, 0, 0]},
      ...[0, 1, 2].map((i): Part => ({
        geo: capsule(0.04, 0.16 - i * 0.03),
        color: i === 1 ? '#3b82f6' : '#2563eb',
        pos: [x + s * 0.16, 0.24 - i * 0.04, 0.07 + i * 0.04],
        rot: [0.9 + i * 0.25, 0, s * 0.3],
        scale: [0.5, 1, 1],
      })),
    ];
  },
  // Sneaky Sneakers: neon green high-tops with lime laces and a glowing stripe.
  rogue: (x) => [
    ...boot(x, '#22c55e', '#14532d'),
    ...[0.13, 0.19, 0.25].map((y): Part => ({geo: box(0.12, 0.022, 0.02), color: '#bef264', pos: [x, y, -0.14]})),
    {geo: torus(0.145, 0.018), color: '#4ade80', mat: 'glow', pos: [x, 0.05, -0.02], rot: [HALF_PI, 0, 0], scale: [1, 1.4, 1]},
    {geo: torus(0.143, 0.035), color: '#15803d', pos: [x, 0.34, 0], rot: [HALF_PI, 0, 0]},
  ],
  // Cloud-Step Sandals: orange shin wraps, bare feet on wooden soles and glowing orange cloud puffs.
  monk: (x) => [
    {geo: cyl(0.115, 0.105, 0.3, 14), color: '#fb923c', pos: [x, 0.21, 0]},
    ...[0.12, 0.22, 0.32].map((y): Part => ({geo: torus(0.115, 0.018), color: '#c2410c', pos: [x, y, 0], rot: [HALF_PI, 0.2, 0]})),
    {geo: sphere(0.12, 14, 10), color: '#e0ad82', pos: [x, 0.08, -0.06], scale: [1, 0.55, 1.3]},
    {geo: box(0.25, 0.04, 0.4), color: '#b45309', pos: [x, 0.03, -0.06]},
    ...[[-0.11, 0.06], [0.11, -0.04], [-0.1, -0.2], [0.1, -0.22]].map(([dx, dz]): Part => ({geo: sphere(0.065, 8, 6), color: '#fb923c', mat: 'glow', pos: [x + dx, 0.04, dz], scale: [1, 0.6, 1]})),
  ],
};

export function bootParts(classId: HeroClassId, x: number): Part[] {
  return BOOTS[classId](x);
}
