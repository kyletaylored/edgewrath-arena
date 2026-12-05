/**
 * Wizard parts for the shared hero rig (assets/characters/hero_wizard.png):
 * tall floppy hat with a gold crescent moon, knee-length star-trimmed coat
 * split at the front, wide lilac cuffs, a big round nose, navy pants and
 * boots. Joints and bones are the same as every other hero (see heroParts.ts).
 */

import * as THREE from 'three';
import {box, capsule, cone, cyl, HALF_PI, type Part, ring, sphere, torus, type Vec3} from './crowdShapes';
import {type Armor, heroLeg, type HeroParts} from './heroParts';

/** Flat five-point star facing +Z, centred on its origin. */
function star(r: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const d = i % 2 ? r * 0.45 : r;
    if (i === 0) shape.moveTo(Math.sin(a) * d, Math.cos(a) * d);
    else shape.lineTo(Math.sin(a) * d, Math.cos(a) * d);
  }
  const g = new THREE.ExtrudeGeometry(shape, {depth: 0.016, bevelEnabled: false});
  g.translate(0, 0, -0.008);
  return g;
}

/** A star on a round surface of radius `r` around (cx, cz), at angle `a` (0 faces +Z), facing outward. */
function starOn(cx: number, cz: number, r: number, a: number, y: number, size: number, color: string): Part {
  return {geo: star(size), color, pos: [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r], rot: [0, a, 0]};
}

export function wizardParts(a: Armor): HeroParts {
  const skin = '#f5cfa8';
  const skinDark = '#e3ad84';
  const coat = a.robe ? '#f9c6d9' : '#5b25ad';
  const trim = a.robe ? '#fbd5e3' : '#c084fc';
  const starColor = a.robe ? '#c084fc' : '#d8b4fe';
  const pants = a.jeans ? '#3b6ea5' : '#1e1b4b';
  const hat = '#5b21b6';
  const hatDark = '#4c1d95';
  const gold = '#e0a82e';

  // Hips, coat skirt and the front split ride the root; the skirt is wide enough to hide the thighs as they swing.
  const skirtTilt = 0.165;
  const root: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: cyl(0.3, 0.38, 0.42, 20), color: coat, pos: [0, 0.64, 0]},
    {geo: torus(0.375, 0.038), color: trim, pos: [0, 0.44, 0], rot: [HALF_PI, 0, 0]},
    // The coat opens below the waist in an upside-down V edged with trim.
    {geo: cyl(0.004, 0.09, 0.36, 4), color: pants, pos: [0, 0.62, -0.343], rot: [skirtTilt, Math.PI / 4, 0], scale: [1, 1, 1]},
    {geo: capsule(0.026, 0.36), color: trim, pos: [-0.034, 0.62, -0.35], rot: [skirtTilt, 0, -0.17]},
    {geo: capsule(0.026, 0.36), color: trim, pos: [0.034, 0.62, -0.35], rot: [skirtTilt, 0, 0.17]},
    ...[-1.5, -0.95, -0.45, 0.45, 0.95, 1.5, 2.2, -2.2, 3.14].map((da) => starOn(0, 0, 0.372, Math.PI + da, 0.52, 0.05, starColor)),
  ];
  if (a.robe) {
    // Cozy Bathrobe of Doom: purple sash with a knot over the pink coat.
    root.push(
      {geo: torus(0.3, 0.045), color: '#c084fc', pos: [0, 0.86, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.06, 10, 8), color: '#c084fc', pos: [0.12, 0.86, -0.29]},
    );
  }

  const torso: Part[] = [
    {geo: capsule(0.3, 0.34), color: coat, pos: [0, 1.1, 0], scale: [1.05, 1, 1]},
    // Collar and the trim down the front of the coat.
    {geo: torus(0.17, 0.045), color: trim, pos: [0, 1.45, -0.02], rot: [HALF_PI + 0.15, 0, 0]},
    {geo: box(0.07, 0.6, 0.03), color: trim, pos: [0, 1.12, -0.29]},
    // Neck and head with ears.
    {geo: cyl(0.11, 0.12, 0.14, 12), color: skin, pos: [0, 1.5, 0]},
    {geo: sphere(0.275, 20, 16), color: skin, pos: [0, 1.72, -0.01], scale: [1, 1.05, 0.95]},
    {geo: sphere(0.065, 10, 8), color: skinDark, pos: [-0.27, 1.71, 0.02]},
    {geo: sphere(0.065, 10, 8), color: skinDark, pos: [0.27, 1.71, 0.02]},
    // Face: small eyes in the brim's shadow, a big round nose and a little smile.
    {geo: sphere(0.034, 10, 8), color: '#1f140c', pos: [-0.085, 1.77, -0.258], scale: [1, 1.2, 0.6]},
    {geo: sphere(0.034, 10, 8), color: '#1f140c', pos: [0.085, 1.77, -0.258], scale: [1, 1.2, 0.6]},
    {geo: sphere(0.08, 14, 10), color: skinDark, pos: [0, 1.69, -0.29], scale: [1, 0.95, 0.9]},
    {geo: torus(0.05, 0.012, Math.PI * 0.8), color: '#7a3b2a', pos: [0, 1.6, -0.258], rot: [0, 0, Math.PI * 1.1]},
  ];

  if (a.crown) {
    // Tin Foil Crown of Focus replaces the hat.
    torso.push(
      {geo: cyl(0.27, 0.25, 0.13, 9), color: '#d4d8de', mat: 'metal', pos: [0, 1.88, 0]},
      {geo: torus(0.262, 0.03), color: '#fbbf24', mat: 'metal', pos: [0, 1.83, 0], rot: [HALF_PI, 0, 0]},
      ...ring(7, 0.22, (x, z): Part => ({geo: cone(0.07, 0.17, 4), color: '#e8ebef', mat: 'metal', pos: [x, 2.02, z]})),
    );
  } else {
    // Wide brim, a tall crown, then a floppy tip that bends back and off to the left.
    const baseB: Vec3 = [0, 2.33, 0];
    const dirB: Vec3 = [-0.435, 0.872, 0.223];
    const topB: Vec3 = [baseB[0] + dirB[0] * 0.26, baseB[1] + dirB[1] * 0.26, baseB[2] + dirB[2] * 0.26];
    const dirC: Vec3 = [-0.946, -0.309, 0.095];
    const at = (p: Vec3, d: Vec3, k: number): Vec3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
    torso.push(
      {geo: cyl(0.55, 0.55, 0.045, 28), color: hat, pos: [0, 1.89, 0]},
      {geo: torus(0.54, 0.032), color: hat, pos: [0, 1.89, 0], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.13, 0.31, 0.42, 18), color: hat, pos: [0, 2.12, 0]},
      {geo: torus(0.3, 0.036), color: hatDark, pos: [0, 1.94, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.13, 14, 10), color: hat, pos: baseB},
      {geo: cyl(0.075, 0.13, 0.26, 14), color: hat, pos: at(baseB, dirB, 0.13), rot: [0.25, 0, 0.45]},
      {geo: sphere(0.075, 12, 10), color: hat, pos: topB},
      {geo: cone(0.075, 0.24, 14), color: hat, pos: at(topB, dirC, 0.12), rot: [-0.3, 0, 1.9]},
      {geo: sphere(0.03, 8, 6), color: hat, pos: at(topB, dirC, 0.24)},
      // Gold crescent moon on the front of the crown.
      {geo: torus(0.075, 0.034, Math.PI * 1.25), color: gold, mat: 'metal', pos: [0, 2.08, -0.252], rot: [0.46, 0, 3.46]},
    );
  }

  const [leftArm, leftForearm] = wizardArm(-1, skin, coat, trim, starColor);
  const [rightArm, rightForearm] = wizardArm(1, skin, coat, trim, starColor);
  const [leftLeg, leftShin] = heroLeg(-0.15, pants, a, '#16133a');
  const [rightLeg, rightShin] = heroLeg(0.15, pants, a, '#16133a');
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/** Coat sleeve with a wide star-trimmed cuff, as [upper arm, forearm]; `side` is -1 for left, 1 for right. */
function wizardArm(side: number, skin: string, coat: string, trim: string, starColor: string): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.118, 14, 10), color: coat, pos: [x, 1.37, 0]},
    {geo: capsule(0.116, 0.22), color: coat, pos: [x + 0.01 * side, 1.17, 0]},
  ];
  const cx = x + 0.02 * side;
  const fore: Part[] = [
    {geo: sphere(0.116, 12, 10), color: coat, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: cyl(0.118, 0.138, 0.16, 14), color: coat, pos: [cx, 0.95, 0]},
    {geo: cyl(0.145, 0.16, 0.09, 16), color: trim, pos: [cx, 0.85, 0]},
    starOn(cx, 0, 0.153, Math.PI, 0.85, 0.035, coat),
    starOn(cx, 0, 0.153, side > 0 ? HALF_PI : -HALF_PI, 0.85, 0.035, coat),
    {geo: sphere(0.11, 14, 10), color: skin, pos: [cx, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  // Stars on the sleeve near the shoulder, like the sheet.
  upper.push(starOn(x + 0.01 * side, 0, 0.118, side > 0 ? HALF_PI : -HALF_PI, 1.2, 0.04, starColor));
  return [upper, fore];
}
