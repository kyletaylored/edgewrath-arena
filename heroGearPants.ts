/**
 * Class gear for the legs slot (per bone, model space; hips at ±0.15). The
 * class files pick the new pants colour; these add the kilt, flares, plates
 * and pockets.
 */

import {box, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {type HeroParts} from './heroParts';
import {type HeroClassId} from './types';

const GOLD = '#fbbf24';

/** A flat five-point star facing forward (a five-sided disc reads as one at game size). */
const star = (x: number, y: number, z: number, r: number, color: string): Part => ({geo: cyl(r, r, 0.02, 5), color, mat: 'metal', pos: [x, y, z], rot: [HALF_PI, 0, 0]});

/** Skirt front surface for the Wizard's coat-tails (radius 0.38 at the hem, 0.3 at the waist). */
const coatAt = (a: number, y: number): [number, number, number] => {
  const r = 0.38 - ((y - 0.43) / 0.42) * 0.08 + 0.008;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
};

const PANTS: Record<HeroClassId, () => Partial<HeroParts>> = {
  // Tartan Kilt of Stomping: a red kilt with gold and dark stripes and a sporran with gold tassels.
  barbarian: () => ({
    root: [
      {geo: cyl(0.3, 0.37, 0.3, 18), color: '#dc2626', pos: [0, 0.67, 0]},
      {geo: torus(0.36, 0.025), color: GOLD, pos: [0, 0.6, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.33, 0.025), color: '#7f1d1d', pos: [0, 0.72, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.37, 0.03), color: '#7f1d1d', pos: [0, 0.525, 0], rot: [HALF_PI, 0, 0]},
      ...ring(8, 0.35, (x, z): Part => ({geo: box(0.025, 0.3, 0.025), color: GOLD, pos: [x, 0.67, z], rot: [0, Math.atan2(x, z), 0]}), 0.39, Math.PI * 2 + 0.39),
      {geo: box(0.15, 0.17, 0.06), color: '#7f1d1d', pos: [0, 0.68, -0.37]},
      {geo: sphere(0.03, 8, 6), color: GOLD, mat: 'metal', pos: [-0.04, 0.6, -0.4]},
      {geo: sphere(0.03, 8, 6), color: GOLD, mat: 'metal', pos: [0.04, 0.6, -0.4]},
    ],
  }),
  // Galaxy Coat-Tails: glowing yellow and cyan stars all round the deep purple hem.
  wizard: () => ({
    root: Array.from({length: 14}, (_, i): Part => {
      const a = i * 0.449 + (i % 2) * 0.2;
      const y = 0.5 + ((i * 7) % 5) * 0.065;
      return {geo: sphere(i % 3 ? 0.022 : 0.032, 6, 4), color: i % 2 ? '#fde047' : '#22d3ee', mat: 'glow', pos: coatAt(a, y)};
    }),
  }),
  // Bell-Bottom Bonanza: wide flares at the ankle and gold stars on the thighs.
  bard: () => ({
    leftLeg: [star(-0.2, 0.56, -0.2, 0.06, GOLD)],
    rightLeg: [star(0.19, 0.6, -0.2, 0.05, GOLD)],
    leftShin: [{geo: cyl(0.14, 0.24, 0.18, 16), color: '#a21caf', pos: [-0.16, 0.14, 0]}, star(-0.17, 0.3, -0.17, 0.04, GOLD)],
    rightShin: [{geo: cyl(0.14, 0.24, 0.18, 16), color: '#a21caf', pos: [0.16, 0.14, 0]}, star(0.17, 0.3, -0.17, 0.04, GOLD)],
  }),
  // Pleated Parade Skirt: gold plates over the thighs with a blue gem, and a gold rim at the waist.
  paladin: () => ({
    root: [{geo: torus(0.33, 0.035), color: GOLD, mat: 'metal', pos: [0, 0.79, 0], rot: [HALF_PI, 0, 0]}],
    leftLeg: [
      {geo: box(0.22, 0.2, 0.05), color: GOLD, mat: 'metal', pos: [-0.17, 0.6, -0.13], rot: [0.15, 0.2, 0]},
      {geo: sphere(0.035, 8, 6), color: '#2563eb', mat: 'metal', pos: [-0.17, 0.6, -0.165]},
    ],
    rightLeg: [
      {geo: box(0.22, 0.2, 0.05), color: GOLD, mat: 'metal', pos: [0.17, 0.6, -0.13], rot: [0.15, -0.2, 0]},
      {geo: sphere(0.035, 8, 6), color: '#2563eb', mat: 'metal', pos: [0.17, 0.6, -0.165]},
    ],
  }),
  // Cargo Pants of Many Pockets: side pockets on the thighs, front pockets on the shins, lime buttons.
  rogue: () => {
    const pockets = (s: number): [Part[], Part[]] => [
      [
        {geo: box(0.06, 0.15, 0.14), color: '#65a30d', pos: [s * 0.27, 0.55, 0]},
        {geo: sphere(0.018, 6, 4), color: '#bef264', pos: [s * 0.305, 0.6, -0.01]},
      ],
      [
        {geo: box(0.13, 0.1, 0.05), color: '#65a30d', pos: [s * 0.15, 0.4, -0.12]},
        {geo: sphere(0.016, 6, 4), color: '#bef264', pos: [s * 0.15, 0.43, -0.148]},
      ],
    ];
    const [lt, ls] = pockets(-1);
    const [rt, rs] = pockets(1);
    return {leftLeg: lt, rightLeg: rt, leftShin: ls, rightShin: rs};
  },
  // Pumpkin Pants: extra-round orange legs with ribs, a little green stem at the waist and gold ankle wraps.
  monk: () => {
    const leg = (x: number): Part[] => [
      {geo: sphere(0.19, 14, 10), color: '#f97316', pos: [x * 1.1, 0.56, 0], scale: [1, 1.15, 1]},
      ...[-0.6, 0, 0.6].map((a): Part => ({geo: torus(0.18, 0.018), color: '#c2410c', pos: [x * 1.1, 0.56, 0], rot: [0, a + (x < 0 ? Math.PI : 0) + HALF_PI, 0], scale: [1, 1.15, 1]})),
    ];
    return {
      root: [{geo: cyl(0.025, 0.035, 0.1, 6), color: '#16a34a', pos: [0.1, 0.95, -0.31], rot: [-0.4, 0, -0.3]}],
      leftLeg: leg(-0.15),
      rightLeg: leg(0.15),
      leftShin: [{geo: torus(0.125, 0.03), color: GOLD, mat: 'metal', pos: [-0.15, 0.34, 0], rot: [HALF_PI, 0, 0]}],
      rightShin: [{geo: torus(0.125, 0.03), color: GOLD, mat: 'metal', pos: [0.15, 0.34, 0], rot: [HALF_PI, 0, 0]}],
    };
  },
};

export function pantsGear(classId: HeroClassId): Partial<HeroParts> {
  return PANTS[classId]();
}
