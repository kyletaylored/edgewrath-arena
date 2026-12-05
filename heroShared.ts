/**
 * Pieces several hero classes share on the rig: the head, the Tin Foil Crown
 * of Focus and the Cozy Bathrobe of Doom overlay. Class files are heroBard.ts,
 * heroPaladin.ts, heroRogue.ts, heroMonk.ts and heroWizard.ts.
 */

import {cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';

export const ROBE = '#f9c6d9';

/** Neck, head and ears. The head is centred at y 1.73 and the face is at about z -0.26. */
export function headParts(skin: string, ear: string): Part[] {
  return [
    {geo: cyl(0.11, 0.12, 0.14, 12), color: skin, pos: [0, 1.5, 0]},
    {geo: sphere(0.275, 20, 16), color: skin, pos: [0, 1.73, -0.01], scale: [1, 1.05, 0.95]},
    {geo: sphere(0.062, 10, 8), color: ear, pos: [-0.265, 1.72, 0.02]},
    {geo: sphere(0.062, 10, 8), color: ear, pos: [0.265, 1.72, 0.02]},
  ];
}

/** Round dark eyes with a little shine, plus brows tilted by `tilt` (negative frowns, positive looks friendly). */
export function simpleFace(brow: string, tilt: number, y = 1.77): Part[] {
  return [
    {geo: sphere(0.034, 10, 8), color: '#1f140c', pos: [-0.085, y, -0.258], scale: [1, 1.2, 0.6]},
    {geo: sphere(0.034, 10, 8), color: '#1f140c', pos: [0.085, y, -0.258], scale: [1, 1.2, 0.6]},
    {geo: sphere(0.011, 6, 4), color: '#ffffff', pos: [-0.075, y + 0.015, -0.279]},
    {geo: sphere(0.011, 6, 4), color: '#ffffff', pos: [0.095, y + 0.015, -0.279]},
    {geo: cyl(0.018, 0.018, 0.09, 8), color: brow, pos: [-0.09, y + 0.075, -0.262], rot: [0, 0, HALF_PI + tilt]},
    {geo: cyl(0.018, 0.018, 0.09, 8), color: brow, pos: [0.09, y + 0.075, -0.262], rot: [0, 0, HALF_PI - tilt]},
  ];
}

/** Tin Foil Crown of Focus, sitting on the head; it replaces the class hat or helm. */
export function crownParts(y = 1.88): Part[] {
  return [
    {geo: cyl(0.27, 0.25, 0.13, 9), color: '#d4d8de', mat: 'metal', pos: [0, y, 0]},
    {geo: torus(0.262, 0.03), color: '#fbbf24', mat: 'metal', pos: [0, y - 0.05, 0], rot: [HALF_PI, 0, 0]},
    ...ring(7, 0.22, (x, z): Part => ({geo: cone(0.07, 0.17, 4), color: '#e8ebef', mat: 'metal', pos: [x, y + 0.14, z]})),
  ];
}

/** Cozy Bathrobe of Doom: a long pink skirt with a purple belt and knot on the hips, and a fluffy collar. */
export function robeParts(): {hips: Part[]; torso: Part[]} {
  return {
    hips: [
      {geo: cyl(0.33, 0.37, 0.36, 18), color: ROBE, pos: [0, 0.68, 0]},
      {geo: torus(0.31, 0.045), color: '#c084fc', pos: [0, 0.92, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: '#c084fc', pos: [0.12, 0.92, -0.3]},
    ],
    torso: [{geo: torus(0.27, 0.08), color: '#fbd5e3', pos: [0, 1.42, 0], rot: [HALF_PI, 0, 0]}],
  };
}
