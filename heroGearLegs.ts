/**
 * Socks & Sandals of Speed and Dad Jeans of Fortitude, drawn their own way
 * for each class. Sandals ride the shin bone (`x` is the leg's side, ±0.15);
 * the jeans extras are per bone. The class files pick the pants colour.
 */

import {box, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {type HeroParts} from './heroParts';
import {type HeroClassId} from './types';

export const DENIM = '#3b6ea5';
export const DENIM_LIGHT = '#8fb3d9';
const BRASS = '#c8962e';
const SOCK = '#f8fafc';
const SOLE = '#6b4423';
const STRAP = '#3b2416';

/** A sock up the shin and over the foot. */
function sock(x: number, color: string, footY = 0.07): Part[] {
  return [
    {geo: cyl(0.115, 0.11, 0.3, 14), color, pos: [x, 0.2, 0]},
    {geo: sphere(0.13, 14, 10), color, pos: [x, footY, -0.06], scale: [1, 0.55, 1.35]},
  ];
}

/** Rings round the sock at the given heights. */
const stripes = (x: number, ys: number[], colors: string[]): Part[] =>
  ys.map((y, i) => ({geo: torus(0.117, 0.02), color: colors[i % colors.length], pos: [x, y, 0], rot: [HALF_PI, 0, 0]}));

/** A split-toe sock foot (tabi): a big toe apart from the rest. */
function tabi(x: number, color: string, footY: number): Part[] {
  const s = Math.sign(x);
  return [
    {geo: cyl(0.115, 0.11, 0.3, 14), color, pos: [x, 0.2, 0]},
    {geo: sphere(0.12, 14, 10), color, pos: [x, footY, -0.03], scale: [1, 0.55, 1.25]},
    {geo: sphere(0.05, 10, 8), color, pos: [x - s * 0.06, footY - 0.01, -0.18]},
    {geo: sphere(0.075, 10, 8), color, pos: [x + s * 0.03, footY - 0.01, -0.16], scale: [1, 0.7, 1]},
  ];
}

const SANDALS: Record<HeroClassId, (x: number) => Part[]> = {
  // Striped tube socks in chunky gladiator sandals with straps up the shin.
  barbarian: (x) => [
    ...sock(x, SOCK),
    ...stripes(x, [0.26, 0.31], ['#dc2626']),
    {geo: box(0.28, 0.06, 0.44), color: SOLE, pos: [x, 0.03, -0.06]},
    {geo: box(0.27, 0.035, 0.05), color: STRAP, pos: [x, 0.11, -0.15]},
    ...[0.1, 0.17].map((y, i): Part => ({geo: torus(0.122, 0.022), color: STRAP, pos: [x, y, 0], rot: [HALF_PI, 0, i ? -0.25 : 0.25]})),
  ],
  // Purple-striped socks in curly-toed slipper sandals with a gold pompom.
  wizard: (x) => [
    ...sock(x, '#ede9fe'),
    ...stripes(x, [0.13, 0.21, 0.29], ['#7c3aed']),
    {geo: box(0.24, 0.035, 0.36), color: '#4c1d95', pos: [x, 0.02, -0.04]},
    {geo: cone(0.06, 0.16, 8), color: '#4c1d95', pos: [x, 0.06, -0.28], rot: [-1.1, 0, 0]},
    {geo: sphere(0.035, 8, 6), color: '#e0a82e', mat: 'metal', pos: [x, 0.1, -0.35]},
    {geo: box(0.25, 0.03, 0.05), color: '#e0a82e', mat: 'metal', pos: [x, 0.1, -0.13]},
  ],
  // White socks in blue steel sandals with a toe cap and gold buckles.
  paladin: (x) => [
    ...sock(x, SOCK),
    {geo: box(0.27, 0.05, 0.42), color: '#2557d6', mat: 'metal', pos: [x, 0.025, -0.06]},
    {geo: sphere(0.1, 12, 8), color: '#2557d6', mat: 'metal', pos: [x, 0.07, -0.2], scale: [1.15, 0.6, 1]},
    {geo: box(0.27, 0.035, 0.05), color: '#1e45b0', mat: 'metal', pos: [x, 0.11, -0.07]},
    {geo: box(0.05, 0.05, 0.02), color: '#facc15', mat: 'metal', pos: [x + Math.sign(x) * 0.135, 0.11, -0.07], rot: [0, HALF_PI, 0]},
    {geo: torus(0.12, 0.025), color: '#1e45b0', mat: 'metal', pos: [x, 0.2, 0], rot: [HALF_PI, 0, 0]},
  ],
  // Dark split-toe socks with a mint top on thin wrap sandals.
  rogue: (x) => [
    ...tabi(x, '#64748b', 0.07),
    ...stripes(x, [0.24, 0.32], ['#34d399']),
    {geo: box(0.24, 0.02, 0.4), color: STRAP, pos: [x, 0.01, -0.06]},
    {geo: box(0.24, 0.02, 0.035), color: '#5b3a22', pos: [x, 0.1, -0.04]},
    {geo: torus(0.118, 0.014), color: '#5b3a22', pos: [x, 0.15, 0], rot: [HALF_PI, 0, 0]},
  ],
  // Pink toe socks in pink sandals with a big pompom on the strap.
  bard: (x) => [
    ...sock(x, SOCK),
    {geo: sphere(0.13, 14, 10), color: '#f9a8d4', pos: [x, 0.07, -0.06], scale: [1.02, 0.56, 1.36]},
    ...stripes(x, [0.12], ['#fde047']),
    {geo: box(0.25, 0.04, 0.4), color: '#db2777', pos: [x, 0.02, -0.06]},
    {geo: box(0.27, 0.03, 0.05), color: '#db2777', pos: [x, 0.1, -0.13]},
    {geo: sphere(0.055, 8, 6), color: '#fde047', pos: [x, 0.14, -0.17]},
    {geo: sphere(0.035, 8, 6), color: '#2dd4bf', pos: [x + Math.sign(x) * 0.06, 0.13, -0.15]},
  ],
  // White split-toe socks on wooden geta with a maroon thong strap.
  monk: (x) => [
    ...tabi(x, SOCK, 0.12),
    {geo: box(0.25, 0.04, 0.42), color: '#b07a45', pos: [x, 0.075, -0.06]},
    {geo: box(0.23, 0.055, 0.06), color: '#8a5a30', pos: [x, 0.028, -0.2]},
    {geo: box(0.23, 0.055, 0.06), color: '#8a5a30', pos: [x, 0.028, 0.06]},
    {geo: torus(0.09, 0.018, Math.PI), color: '#6d1f2c', pos: [x, 0.13, -0.11], rot: [-HALF_PI, 0, 0]},
  ],
};

export function sandalParts(classId: HeroClassId, x: number): Part[] {
  return SANDALS[classId](x);
}

/** A rip on the front of the leg: a frayed light patch with skin showing through. */
const rip = (x: number, y: number, z: number, skin: string): Part[] => [
  {geo: sphere(0.07, 8, 6), color: DENIM_LIGHT, pos: [x, y, z], scale: [1, 0.6, 0.5]},
  {geo: sphere(0.05, 8, 6), color: skin, pos: [x, y, z - 0.015], scale: [1, 0.5, 0.5]},
];

/** A flat square patch facing forward. */
const patch = (x: number, y: number, z: number, color: string): Part => ({geo: box(0.13, 0.13, 0.02), color, pos: [x, y, z], rot: [0.2, 0, 0.15]});

/** Skirt front surface for the Wizard's coat-tails (radius 0.38 at the hem, 0.3 at the waist). */
const coatZ = (x: number, y: number) => -Math.sqrt((0.38 - ((y - 0.43) / 0.42) * 0.08) ** 2 - x * x) - 0.012;

const JEANS: Record<HeroClassId, () => Partial<HeroParts>> = {
  // Cut-off jorts with a frayed hem and a big championship belt buckle.
  barbarian: () => ({
    torso: [
      {geo: cyl(0.1, 0.1, 0.035, 18), color: BRASS, mat: 'metal', pos: [0, 0.85, -0.3], rot: [HALF_PI, 0, 0], scale: [1.35, 1, 1]},
      {geo: sphere(0.04, 10, 8), color: '#dc2626', mat: 'metal', pos: [0, 0.85, -0.32]},
      {geo: box(0.06, 0.08, 0.02), color: BRASS, mat: 'metal', pos: [-0.17, 0.85, -0.25], rot: [0, 0.6, 0]},
      {geo: box(0.06, 0.08, 0.02), color: BRASS, mat: 'metal', pos: [0.17, 0.85, -0.25], rot: [0, -0.6, 0]},
    ],
    leftLeg: [{geo: torus(0.124, 0.03), color: DENIM_LIGHT, pos: [-0.15, 0.5, 0], rot: [HALF_PI, 0, 0]}],
    rightLeg: [{geo: torus(0.124, 0.03), color: DENIM_LIGHT, pos: [0.15, 0.5, 0], rot: [HALF_PI, 0, 0]}],
  }),
  // Denim coat-tails with brass rivets down the split and two patch pockets.
  wizard: () => ({
    root: [
      ...[0.48, 0.58, 0.68, 0.78].flatMap((y): Part[] => [-0.085, 0.085].map((x): Part => ({geo: sphere(0.02, 6, 4), color: BRASS, mat: 'metal', pos: [x, y, coatZ(x, y)]}))),
      ...[-1, 1].map((s): Part => ({geo: box(0.13, 0.12, 0.02), color: DENIM_LIGHT, pos: [s * 0.21, 0.6, coatZ(s * 0.21, 0.6) + 0.005], rot: [0.17, -s * 0.6, 0]})),
    ],
  }),
  // A denim tabard (the class file recolours it) with brass rivets and buckle.
  paladin: () => ({
    root: [
      ...[-0.1, 0.1].flatMap((x): Part[] => [0.78, 0.6].map((y): Part => ({geo: sphere(0.022, 6, 4), color: BRASS, mat: 'metal', pos: [x, y, -0.33]}))),
      {geo: box(0.1, 0.08, 0.03), color: BRASS, mat: 'metal', pos: [0, 0.85, -0.34]},
    ],
  }),
  // Dark skinny jeans ripped at the knees and thighs, and a studded belt.
  rogue: () => ({
    root: ring(12, 0.305, (x, z): Part => ({geo: sphere(0.022, 6, 4), color: '#cbd5e1', mat: 'metal', pos: [x, 0.86, z]})),
    leftLeg: rip(-0.15, 0.58, -0.1, '#d9a47c'),
    rightLeg: rip(0.15, 0.62, -0.1, '#d9a47c'),
    leftShin: rip(-0.15, 0.41, -0.085, '#d9a47c'),
    rightShin: rip(0.15, 0.41, -0.085, '#d9a47c'),
  }),
  // Flared bell-bottoms with a heart patch and a daisy patch.
  bard: () => ({
    leftLeg: [
      {geo: sphere(0.045, 10, 8), color: '#ef4444', pos: [-0.2, 0.61, -0.2], scale: [1, 1, 0.5]},
      {geo: sphere(0.045, 10, 8), color: '#ef4444', pos: [-0.145, 0.61, -0.2], scale: [1, 1, 0.5]},
      {geo: cone(0.065, 0.08, 10), color: '#ef4444', pos: [-0.1725, 0.56, -0.2], rot: [0, 0, Math.PI], scale: [1, 1, 0.5]},
    ],
    rightLeg: [
      {geo: sphere(0.035, 10, 8), color: '#fde047', pos: [0.17, 0.58, -0.235], scale: [1, 1, 0.5]},
      ...ring(6, 0.055, (x, y): Part => ({geo: sphere(0.028, 8, 6), color: '#ffffff', pos: [0.17 + x, 0.58 + y, -0.225], scale: [1, 1, 0.5]})),
    ],
    leftShin: [{geo: cyl(0.135, 0.23, 0.18, 16), color: '#5b8fd0', pos: [-0.16, 0.14, 0]}],
    rightShin: [{geo: cyl(0.135, 0.23, 0.18, 16), color: '#5b8fd0', pos: [0.16, 0.14, 0]}],
  }),
  // Stonewashed baggy denim with knee patches and a brass buckle on the sash.
  monk: () => ({
    root: [{geo: box(0.1, 0.08, 0.03), color: BRASS, mat: 'metal', pos: [0, 0.87, -0.33]}],
    leftShin: [patch(-0.15, 0.41, -0.115, DENIM_LIGHT)],
    rightShin: [patch(0.15, 0.41, -0.115, DENIM_LIGHT)],
  }),
};

export function jeansParts(classId: HeroClassId): Partial<HeroParts> {
  return JEANS[classId]();
}
