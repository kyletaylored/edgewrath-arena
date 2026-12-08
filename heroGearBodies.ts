/**
 * Class gear for the body slot (per bone, model space). The class files
 * recolour the shirt, coat or plate these go over and hide what they replace.
 */

import {box, capsule, cone, cyl, dome, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {type HeroParts} from './heroParts';
import {type HeroClassId} from './types';

const GOLD = '#fbbf24';

/** A round shoulder pad with three spikes, on the torso at side `s`. */
function spikedPad(s: number, color: string, spike: string): Part[] {
  return [
    {geo: sphere(0.17, 14, 10), color, pos: [s * 0.34, 1.46, 0.01], scale: [1, 0.8, 1]},
    {geo: torus(0.15, 0.03), color: spike, mat: 'metal', pos: [s * 0.34, 1.4, 0.01], rot: [HALF_PI, 0, 0]},
    ...[-0.09, 0, 0.09].map((dz): Part => ({geo: cone(0.04, 0.13, 6), color: spike, mat: 'metal', pos: [s * 0.4, 1.6, dz], rot: [0, 0, -s * 0.5]})),
  ];
}

const BODIES: Record<HeroClassId, () => Partial<HeroParts>> = {
  // Champion's Crimson Singlet: spiked red pads, singlet straps and a big gold title belt.
  barbarian: () => ({
    torso: [
      ...spikedPad(-1, '#b91c1c', GOLD),
      ...spikedPad(1, '#b91c1c', GOLD),
      {geo: capsule(0.04, 0.46), color: '#7f1d1d', pos: [-0.12, 1.15, -0.255], rot: [0, 0, -0.12], scale: [1, 1, 0.5]},
      {geo: capsule(0.04, 0.46), color: '#7f1d1d', pos: [0.12, 1.15, -0.255], rot: [0, 0, 0.12], scale: [1, 1, 0.5]},
      {geo: torus(0.31, 0.06), color: GOLD, mat: 'metal', pos: [0, 0.96, 0], rot: [HALF_PI, 0, 0], scale: [1.02, 0.85, 1]},
      {geo: cyl(0.13, 0.13, 0.04, 18), color: GOLD, mat: 'metal', pos: [0, 0.96, -0.29], rot: [HALF_PI, 0, 0], scale: [1.4, 1, 1]},
      {geo: sphere(0.055, 10, 8), color: '#dc2626', mat: 'metal', pos: [0, 0.96, -0.315]},
    ],
  }),
  // Puffy Purple Parka: quilted rings round the body and sleeves, a fat collar and a gold zip.
  wizard: () => ({
    torso: [
      ...[0.98, 1.13, 1.28].map((y): Part => ({geo: torus(0.3, 0.045), color: '#6d28d9', pos: [0, y, 0], rot: [HALF_PI, 0, 0], scale: [1.08, 1.02, 1]})),
      {geo: torus(0.21, 0.08), color: '#a855f7', pos: [0, 1.45, -0.01], rot: [HALF_PI + 0.15, 0, 0]},
      {geo: box(0.035, 0.56, 0.025), color: GOLD, mat: 'metal', pos: [0, 1.12, -0.31]},
      {geo: sphere(0.03, 8, 6), color: GOLD, mat: 'metal', pos: [0, 1.36, -0.32]},
    ],
    leftArm: [{geo: torus(0.13, 0.04), color: '#6d28d9', pos: [-0.39, 1.2, 0], rot: [HALF_PI, 0, 0]}],
    rightArm: [{geo: torus(0.13, 0.04), color: '#6d28d9', pos: [0.39, 1.2, 0], rot: [HALF_PI, 0, 0]}],
    leftForearm: [{geo: torus(0.15, 0.05), color: '#a855f7', pos: [-0.4, 0.83, 0], rot: [HALF_PI, 0, 0]}],
    rightForearm: [{geo: torus(0.15, 0.05), color: '#a855f7', pos: [0.4, 0.83, 0], rot: [HALF_PI, 0, 0]}],
  }),
  // Sequin Showstopper Jacket: gold sequins, gold shoulder pads and a tall popped collar.
  bard: () => {
    const sequins: Part[] = [];
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + (i % 4) * 0.42 - 0.63;
      const y = 0.98 + Math.floor(i / 4) * 0.12;
      sequins.push({geo: sphere(0.026, 6, 4), color: i % 3 ? GOLD : '#fde047', mat: 'metal', pos: [Math.sin(a) * 0.3, y, Math.cos(a) * 0.28]});
    }
    return {
      torso: [...sequins, {geo: cyl(0.27, 0.18, 0.18, 16), color: '#f472b6', pos: [0, 1.54, 0.02]}, {geo: torus(0.27, 0.025), color: GOLD, mat: 'metal', pos: [0, 1.63, 0.02], rot: [HALF_PI, 0, 0]}],
      leftArm: [{geo: dome(0.19), color: GOLD, mat: 'metal', pos: [-0.39, 1.43, 0], scale: [1, 0.55, 1]}],
      rightArm: [{geo: dome(0.19), color: GOLD, mat: 'metal', pos: [0.39, 1.43, 0], scale: [1, 0.55, 1]}],
    };
  },
  // Gilded Parade Cape: a royal blue cape with gold edging, clasps and a big gold sun, and gold rims on the shoulder plates.
  paladin: () => ({
    torso: [
      {geo: box(0.66, 0.98, 0.04), color: '#1d4ed8', pos: [0, 1.0, 0.35], rot: [-0.12, 0, 0]},
      {geo: box(0.05, 0.98, 0.05), color: GOLD, mat: 'metal', pos: [-0.33, 1.0, 0.35], rot: [-0.12, 0, 0]},
      {geo: box(0.05, 0.98, 0.05), color: GOLD, mat: 'metal', pos: [0.33, 1.0, 0.35], rot: [-0.12, 0, 0]},
      {geo: box(0.7, 0.05, 0.05), color: GOLD, mat: 'metal', pos: [0, 0.52, 0.41]},
      {geo: cyl(0.12, 0.12, 0.02, 16), color: GOLD, mat: 'metal', pos: [0, 1.08, 0.38], rot: [HALF_PI - 0.12, 0, 0]},
      ...ring(8, 0.19, (x, y): Part => ({geo: cone(0.04, 0.1, 4), color: GOLD, mat: 'metal', pos: [x, 1.08 + y, 0.38 - y * 0.12], rot: [-0.12, 0, -Math.atan2(x, y)], scale: [1, 1, 0.4]})),
      {geo: torus(0.24, 0.05), color: '#1d4ed8', pos: [0, 1.47, 0.04], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: GOLD, mat: 'metal', pos: [-0.22, 1.45, -0.14]},
      {geo: sphere(0.06, 10, 8), color: GOLD, mat: 'metal', pos: [0.22, 1.45, -0.14]},
    ],
    leftArm: [{geo: torus(0.17, 0.035), color: GOLD, mat: 'metal', pos: [-0.35, 1.42, 0], rot: [HALF_PI, 0, 0]}],
    rightArm: [{geo: torus(0.17, 0.035), color: GOLD, mat: 'metal', pos: [0.35, 1.42, 0], rot: [HALF_PI, 0, 0]}],
  }),
  // Leafy Bush Cloak: big leaves round the shoulders and down the back, with two red berries.
  rogue: () => {
    const greens = ['#16a34a', '#22c55e', '#15803d'];
    const leaf = (x: number, y: number, z: number, i: number, r = 0.12): Part => ({geo: sphere(r, 10, 8), color: greens[i % 3], pos: [x, y, z], scale: [1, 0.6, 1]});
    return {
      torso: [
        ...ring(12, 0.36, (x, z): Part => leaf(x, 1.47, z + 0.02, Math.round(x * 50))),
        ...[0, 1, 2, 3, 4, 5].map((i): Part => leaf((i % 3) * 0.2 - 0.2, 1.28 - Math.floor(i / 3) * 0.2, 0.32, i + 1, 0.14)),
        {geo: sphere(0.045, 8, 6), color: '#dc2626', pos: [-0.24, 1.53, -0.25]},
        {geo: sphere(0.04, 8, 6), color: '#dc2626', pos: [-0.17, 1.55, -0.29]},
      ],
    };
  },
  // Tangerine Gi of Calm: big gold prayer beads round the neck, one glowing, and a red-orange tassel.
  monk: () => ({
    torso: [
      ...ring(16, 0.26, (x, z): Part => {
        const drop = Math.max(0, -z) * 0.55;
        return {geo: sphere(0.045, 8, 6), color: GOLD, mat: 'metal', pos: [x, 1.44 - drop, z * 1.08 - drop * 0.15]};
      }),
      {geo: sphere(0.07, 10, 8), color: '#fde047', mat: 'glow', pos: [0, 1.25, -0.31]},
      {geo: cone(0.04, 0.12, 8), color: '#dc2626', pos: [0, 1.15, -0.31], rot: [0, 0, Math.PI]},
    ],
  }),
};

export function bodyGear(classId: HeroClassId): Partial<HeroParts> {
  return BODIES[classId]();
}
