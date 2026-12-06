/**
 * Rival looks for the melee champions (assets/characters/rival_*.png), applied
 * on top of their class parts by heroRivals.ts:
 *
 * - Sir Grog: dark green and rust, grey furs, a snapped right horn, a scowl and big gloves.
 * - Dame Aurelia: pearl and gold plate, a winged helm with a gold-framed visor.
 * - Viper-Step Zane: purple cobra hood over venom-green scale plates.
 *
 * The gunners (Pip and Arch-Vex) are in heroRivalGunners.ts.
 */

import {box, capsule, cone, cyl, HALF_PI, type MaterialKey, type Part, sphere, torus} from './crowdShapes';
import {type HeroBone} from './heroParts';

export interface RivalLook {
  /** Class colour -> rival colour, optionally with a new material. */
  recolor: Record<string, string | [string, MaterialKey]>;
  /** Class parts to leave out (matched before recolouring). */
  drop?: (p: Part, bone: HeroBone) => boolean;
  add: Partial<Record<HeroBone, Part[]>>;
}

/** Same on both sides: parts made for one side, keyed by the bone names. */
export function bothSides(make: (s: number) => Part[], upper: boolean): Partial<Record<HeroBone, Part[]>> {
  return upper ? {leftArm: make(-1), rightArm: make(1)} : {leftForearm: make(-1), rightForearm: make(1)};
}

const near = (p: Part, x: number, y: number, z: number, d = 0.02) =>
  !!p.pos && Math.abs(p.pos[0] - x) < d && Math.abs(p.pos[1] - y) < d && Math.abs(p.pos[2] - z) < d;

export function grogLook(): RivalLook {
  const rust = '#9a3412';
  const glove = (s: number): Part[] => [
    {geo: sphere(0.13, 14, 10), color: rust, pos: [0.4 * s, 0.77, -0.01], scale: [1, 1.05, 1.1]},
    {geo: cyl(0.135, 0.12, 0.12, 14), color: '#b5431a', pos: [0.4 * s, 0.88, 0]},
  ];
  return {
    recolor: {
      '#8b1d1d': '#14532d',
      '#8e2234': '#78716c',
      '#7a1c2c': '#6b6460',
      '#7a4a2a': rust,
      '#3d1f12': '#173f27',
      '#8a7b75': '#1f6b3a',
      '#77695f': '#14532d',
      '#e23b3b': rust,
      '#8a8f98': '#b5431a',
      '#f0b083': '#e8b48a',
      '#4a2510': '#3b2010',
    },
    // The right horn is snapped off, the grin turns into a scowl and the brows get bushier.
    drop: (p, bone) =>
      bone === 'torso' &&
      (near(p, 0.31, 2.05, 0) || (!!p.pos && Math.abs(p.pos[1] - 1.62) < 0.01 && p.pos[2] < -0.25) || p.color === '#4a2510'),
    add: {
      torso: [
        {geo: cyl(0.05, 0.065, 0.13, 10), color: '#8b6b4e', pos: [0.31, 1.96, 0], rot: [0, 0, -0.9]},
        {geo: cone(0.05, 0.05, 6), color: '#a88866', pos: [0.37, 2.0, 0], rot: [0.4, 0, -0.9]},
        {geo: capsule(0.035, 0.1), color: '#3b2010', pos: [-0.095, 1.855, -0.268], rot: [0, 0, HALF_PI + 0.45]},
        {geo: capsule(0.035, 0.1), color: '#3b2010', pos: [0.095, 1.855, -0.268], rot: [0, 0, HALF_PI - 0.45]},
        {geo: torus(0.06, 0.016, Math.PI * 0.8), color: '#5b2a14', pos: [0, 1.59, -0.262], rot: [0, 0, Math.PI * 0.1]},
        // Paler patches on the grey furs.
        {geo: sphere(0.09, 10, 8), color: '#a8a29e', pos: [-0.27, 1.5, -0.12]},
        {geo: sphere(0.08, 10, 8), color: '#a8a29e', pos: [0.3, 1.49, 0.08]},
        {geo: sphere(0.07, 10, 8), color: '#57534e', pos: [0.12, 1.47, -0.25]},
      ],
      ...bothSides(glove, false),
    },
  };
}

export function aureliaLook(): RivalLook {
  const pearl = '#f4efe2';
  const gold = '#facc15';
  const wing = (s: number): Part[] => [
    {geo: sphere(0.1, 12, 8), color: '#fffdf5', mat: 'metal', pos: [0.32 * s, 2.0, 0.06], rot: [0, 0, -s * 0.4], scale: [0.55, 1, 0.4]},
    ...[0, 1, 2].map((i) => ({
      geo: capsule(0.065 - i * 0.01, 0.36 - i * 0.07),
      color: '#fffdf5',
      mat: 'metal' as MaterialKey,
      pos: [s * (0.36 + i * 0.05), 2.1 - i * 0.05, 0.04 + i * 0.07] as [number, number, number],
      rot: [0.15 + i * 0.3, 0, -s * (0.3 + i * 0.35)] as [number, number, number],
      scale: [1, 1, 0.35] as [number, number, number],
    })),
  ];
  return {
    recolor: {
      '#2557d6': [pearl, 'metal'],
      '#1e45b0': [gold, 'metal'],
      '#1e293b': '#a3a9b2',
    },
    // The golden plume makes way for the wings.
    drop: (p, bone) => bone === 'torso' && (p.pos?.[1] ?? 0) > 2.28 && (p.color === gold || p.color === '#eab308'),
    add: {
      torso: [
        ...wing(-1),
        ...wing(1),
        {geo: torus(0.17, 0.025), color: gold, mat: 'metal', pos: [0, 1.48, -0.01], rot: [HALF_PI, 0, 0]},
        // Gold frame round the T-shaped visor.
        {geo: box(0.36, 0.025, 0.03), color: gold, mat: 'metal', pos: [0, 1.85, -0.3]},
        {geo: box(0.36, 0.025, 0.03), color: gold, mat: 'metal', pos: [0, 1.755, -0.3]},
        {geo: box(0.025, 0.2, 0.03), color: gold, mat: 'metal', pos: [-0.065, 1.65, -0.3]},
        {geo: box(0.025, 0.2, 0.03), color: gold, mat: 'metal', pos: [0.065, 1.65, -0.3]},
      ],
    },
  };
}

export function zaneLook(): RivalLook {
  const purple = '#4c1d95';
  const venom = '#84cc16';
  const venomDark = '#65a30d';
  const plate = (x: number, y: number, r: number, depth: number, color: string, size = 0.085): Part => {
    const a = Math.asin(Math.max(-1, Math.min(1, x / r)));
    return {geo: sphere(size, 10, 8), color, pos: [x, y, -Math.cos(a) * depth], rot: [0.2, -a, 0], scale: [1, 1.15, 0.4]};
  };
  // Overlapping rows of scales, top row last so it sits on top.
  const chest: Part[] = [];
  [0.96, 1.08, 1.2, 1.32].forEach((y, row) => {
    const n = row === 0 ? 4 : 5;
    for (let i = 0; i < n; i++) chest.push(plate((i - (n - 1) / 2) * 0.12, y, 0.33, 0.29, row % 2 ? venom : venomDark));
  });
  const skirt: Part[] = [];
  for (let i = 0; i < 5; i++) skirt.push(plate((i - 2) * 0.13, 0.76, 0.34, 0.31, i % 2 ? venomDark : venom, 0.1));
  const shoulder = (s: number): Part[] => [
    {geo: sphere(0.1, 10, 8), color: venom, pos: [0.39 * s, 1.49, 0], scale: [1.1, 0.45, 1.1]},
    {geo: sphere(0.09, 10, 8), color: venomDark, pos: [0.43 * s, 1.39, 0], rot: [0, 0, s * 0.6], scale: [1.1, 0.45, 1.1]},
  ];
  return {
    recolor: {
      '#12694a': purple,
      '#0d5a3e': '#3b1580',
      '#1d4f5a': '#0f172a',
      '#34d399': venom,
      '#7c4a2a': '#1e1b4b',
    },
    add: {
      root: skirt,
      torso: [
        ...chest,
        // Cobra hood: wide flares either side of the head.
        {geo: sphere(0.26, 16, 12), color: purple, pos: [-0.22, 1.8, 0.12], rot: [0, -0.5, 0], scale: [0.85, 1.1, 0.3]},
        {geo: sphere(0.26, 16, 12), color: purple, pos: [0.22, 1.8, 0.12], rot: [0, 0.5, 0], scale: [0.85, 1.1, 0.3]},
      ],
      ...bothSides(shoulder, true),
    },
  };
}
