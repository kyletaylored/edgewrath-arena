/**
 * Paladin parts for the shared hero rig (assets/characters/hero_paladin.png):
 * rounded blue plate, a great helm with a T-shaped opening and a golden plume,
 * big round shoulder plates, a sun on the breastplate, a pointed tabard with
 * gold trim, flared gauntlets and cuffed boots over a navy undersuit.
 */

import {box, capsule, cone, cyl, dome, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {type Armor, heroLeg, type HeroParts} from './heroParts';
import {crownParts, headParts, ROBE, robeParts, simpleFace} from './heroShared';

export function paladinParts(a: Armor): HeroParts {
  const skin = '#e5b893';
  const plate = '#2557d6';
  const plateDark = '#1e45b0';
  const chest = a.robe ? ROBE : plate;
  const under = a.jeans ? '#3b6ea5' : '#1e293b';
  const gold = '#facc15';

  const root: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: under, pos: [0, 0.76, 0]},
    {geo: cyl(0.31, 0.33, 0.1, 18), color: plateDark, pos: [0, 0.85, 0]},
  ];
  // Tabard (gold edging behind a blue panel, both with a pointed bottom) and side plates, hidden under the bathrobe.
  if (!a.robe) {
    root.push(
      {geo: box(0.3, 0.3, 0.025), color: gold, pos: [0, 0.66, -0.3]},
      {geo: box(0.212, 0.212, 0.025), color: gold, pos: [0, 0.51, -0.3], rot: [0, 0, Math.PI / 4]},
      {geo: box(0.25, 0.28, 0.03), color: plate, pos: [0, 0.67, -0.31]},
      {geo: box(0.177, 0.177, 0.03), color: plate, pos: [0, 0.53, -0.31], rot: [0, 0, Math.PI / 4]},
      {geo: box(0.15, 0.18, 0.04), color: plate, pos: [-0.25, 0.72, -0.15], rot: [0.1, -0.7, 0]},
      {geo: box(0.15, 0.18, 0.04), color: plate, pos: [0.25, 0.72, -0.15], rot: [0.1, 0.7, 0]},
    );
  }

  const torso: Part[] = [
    {geo: capsule(0.31, 0.32), color: chest, pos: [0, 1.12, 0], scale: [1.08, 1, 0.95]},
    {geo: torus(0.31, 0.04), color: a.robe ? '#fbd5e3' : plateDark, pos: [0, 0.93, 0], rot: [HALF_PI, 0, 0], scale: [1.08, 0.95, 1]},
    {geo: cyl(0.17, 0.21, 0.1, 16), color: plate, pos: [0, 1.47, 0]},
    // Sun emblem: a disc and eight rays.
    {geo: cyl(0.06, 0.06, 0.02, 16), color: gold, mat: 'metal', pos: [0, 1.22, -0.298], rot: [HALF_PI, 0, 0]},
    ...ring(8, 0.1, (x, y): Part => ({
      geo: cone(0.025, 0.07, 4),
      color: gold,
      mat: 'metal',
      pos: [x, 1.22 + y, -0.293],
      rot: [0, 0, -Math.atan2(x, y)],
      scale: [1, 1, 0.4],
    })),
  ];

  if (a.crown) {
    // The crown takes the helm's place, so the earnest face shows.
    torso.push(
      ...headParts(skin, '#d29c76'),
      ...simpleFace('#6b4a2a', -0.15, 1.77),
      {geo: sphere(0.045, 10, 8), color: '#d29c76', pos: [0, 1.7, -0.272]},
      {geo: box(0.1, 0.018, 0.02), color: '#7a3b2a', pos: [0, 1.62, -0.258]},
      ...crownParts(1.88),
    );
  } else {
    // Great helm: a rounded barrel with a T-shaped opening, a ridge, a top knob and a golden plume.
    const shade = '#b98d6b';
    torso.push(
      {geo: cyl(0.11, 0.12, 0.14, 12), color: under, pos: [0, 1.5, 0]},
      {geo: cyl(0.29, 0.3, 0.4, 20), color: plate, pos: [0, 1.75, 0]},
      {geo: dome(0.29), color: plate, pos: [0, 1.95, 0]},
      {geo: torus(0.3, 0.03), color: plateDark, pos: [0, 1.56, 0], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.29, 0.022, Math.PI), color: plateDark, pos: [0, 1.95, 0], rot: [0, HALF_PI, 0]},
      {geo: box(0.32, 0.075, 0.03), color: shade, pos: [0, 1.8, -0.29]},
      {geo: box(0.1, 0.2, 0.03), color: shade, pos: [0, 1.69, -0.29]},
      {geo: sphere(0.045, 10, 8), color: '#d29c76', pos: [0, 1.73, -0.29]},
      {geo: sphere(0.05, 10, 8), color: plate, pos: [0, 2.25, 0]},
      {geo: capsule(0.065, 0.28), color: gold, pos: [0, 2.44, 0.09], rot: [0.45, 0, 0], scale: [1, 1, 0.4]},
      {geo: capsule(0.058, 0.24), color: gold, pos: [-0.11, 2.39, 0.1], rot: [0.45, 0, 0.55], scale: [1, 1, 0.4]},
      {geo: capsule(0.058, 0.24), color: gold, pos: [0.11, 2.39, 0.1], rot: [0.45, 0, -0.55], scale: [1, 1, 0.4]},
      {geo: capsule(0.05, 0.2), color: '#eab308', pos: [-0.18, 2.32, 0.08], rot: [0.4, 0, 1.0], scale: [1, 1, 0.4]},
      {geo: capsule(0.05, 0.2), color: '#eab308', pos: [0.18, 2.32, 0.08], rot: [0.4, 0, -1.0], scale: [1, 1, 0.4]},
    );
  }
  if (a.robe) {
    const robe = robeParts();
    root.push(...robe.hips);
    torso.push(...robe.torso);
  }

  const [leftArm, leftForearm] = paladinArm(-1, plate, plateDark, under);
  const [rightArm, rightForearm] = paladinArm(1, plate, plateDark, under);
  const [leftLeg, leftShin] = heroLeg(-0.15, under, a, plate);
  const [rightLeg, rightShin] = heroLeg(0.15, under, a, plate);
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/** Round shoulder plate over a navy sleeve, then a flared gauntlet, as [upper arm, forearm]. */
function paladinArm(side: number, plate: string, plateDark: string, under: string): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.175, 16, 12), color: plate, pos: [x + 0.03 * side, 1.4, 0], scale: [1, 0.85, 1]},
    {geo: torus(0.16, 0.03), color: plateDark, pos: [x + 0.03 * side, 1.33, 0], rot: [HALF_PI, 0, 0]},
    {geo: capsule(0.1, 0.2), color: under, pos: [x + 0.01 * side, 1.17, 0]},
  ];
  const fore: Part[] = [
    {geo: sphere(0.098, 12, 10), color: under, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: cyl(0.12, 0.15, 0.2, 16), color: plate, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: torus(0.15, 0.025), color: plateDark, pos: [x + 0.02 * side, 0.82, 0], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.12, 14, 10), color: plate, pos: [x + 0.02 * side, 0.76, -0.01], scale: [1, 1.05, 1.1]},
  ];
  return [upper, fore];
}
