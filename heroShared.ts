/**
 * Pieces several hero classes share on the rig: the head and a simple face.
 * Class files are heroBard.ts, heroPaladin.ts, heroRogue.ts, heroMonk.ts and
 * heroWizard.ts; the gear's per-class looks are in heroGear.ts.
 */

import {cyl, HALF_PI, type Part, sphere} from './crowdShapes';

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
