/**
 * Rogue parts for the shared hero rig (assets/characters/hero_rogue.png): deep
 * green hood with a point at the back and a cowl over the shoulders, a face
 * scarf that leaves only smug half-lidded eyes, rolled sleeves over bare
 * forearms, and a teal belt with mint loops and brown pouches.
 */

import {box, capsule, cone, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {type Armor, heroLeg, type HeroParts} from './heroParts';
import {FLUFF, ROBE} from './heroGearRobe';
import {headParts} from './heroShared';

export function rogueParts(a: Armor): HeroParts {
  const skin = '#d9a47c';
  const skinDark = '#c18d66';
  const green = '#12694a';
  const greenDark = '#0d5a3e';
  const tunic = a.robe ? ROBE : green;
  const mint = '#34d399';
  const brown = '#7c4a2a';
  // Dark-wash skinny jeans (heroGearLegs.ts adds the rips and the studded belt).
  const pants = a.jeans ? '#2c4f80' : '#0f172a';
  // The Cozy Bathrobe turns the hood and cowl pink and fluffy.
  const hood = a.robe ? ROBE : green;
  const hoodRim = a.robe ? FLUFF : greenDark;

  const root: Part[] = [
    {geo: cyl(0.27, 0.27, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    {geo: cyl(0.3, 0.3, 0.09, 18), color: '#1d4f5a', pos: [0, 0.86, 0]},
    // Mint belt loops on the left, pouches on the right.
    {geo: box(0.04, 0.11, 0.03), color: mint, pos: [-0.17, 0.86, -0.255], rot: [0, 0.6, 0]},
    {geo: box(0.04, 0.11, 0.03), color: mint, pos: [-0.04, 0.86, -0.3]},
    {geo: box(0.13, 0.14, 0.08), color: brown, pos: [0.19, 0.83, -0.25], rot: [0, -0.6, 0]},
    {geo: box(0.13, 0.14, 0.08), color: brown, pos: [0.3, 0.83, -0.05], rot: [0, -1.3, 0]},
    {geo: box(0.12, 0.13, 0.08), color: brown, pos: [-0.29, 0.83, -0.08], rot: [0, 1.2, 0]},
    {geo: sphere(0.018, 6, 4), color: mint, pos: [0.215, 0.85, -0.3]},
    {geo: sphere(0.018, 6, 4), color: mint, pos: [0.355, 0.85, -0.07]},
  ];

  const torso: Part[] = [
    {geo: capsule(0.3, 0.34), color: tunic, pos: [0, 1.1, 0], scale: [1.06, 1, 0.95]},
    ...headParts(skin, skinDark),
    // Smug eyes: whites, pupils glancing aside, heavy lids and low brows.
    {geo: sphere(0.06, 12, 10), color: '#ffffff', pos: [-0.09, 1.79, -0.245], scale: [1.2, 0.85, 0.5]},
    {geo: sphere(0.06, 12, 10), color: '#ffffff', pos: [0.09, 1.79, -0.245], scale: [1.2, 0.85, 0.5]},
    {geo: sphere(0.026, 10, 8), color: '#1f140c', pos: [-0.075, 1.78, -0.272]},
    {geo: sphere(0.026, 10, 8), color: '#1f140c', pos: [0.105, 1.78, -0.272]},
    {geo: capsule(0.03, 0.09), color: skinDark, pos: [-0.09, 1.815, -0.262], rot: [0, 0, HALF_PI], scale: [1, 1, 0.6]},
    {geo: capsule(0.03, 0.09), color: skinDark, pos: [0.09, 1.815, -0.262], rot: [0, 0, HALF_PI], scale: [1, 1, 0.6]},
    {geo: capsule(0.024, 0.1), color: '#2b1a10', pos: [-0.09, 1.865, -0.262], rot: [0, 0, HALF_PI + 0.3]},
    {geo: capsule(0.024, 0.1), color: '#2b1a10', pos: [0.09, 1.865, -0.262], rot: [0, 0, HALF_PI - 0.3]},
    // Face scarf over the nose and mouth.
    {geo: sphere(0.29, 18, 12), color: green, pos: [0, 1.63, -0.03], scale: [1.02, 0.55, 1.02]},
  ];

  // Cowl on the shoulders; the hood over it (a shell behind the face, a rim round it and a point at the back)
  // turns to foil with the Tin Foil Crown (heroGearHead.ts).
  torso.push({geo: sphere(0.36, 18, 12), color: hood, pos: [0, 1.45, 0.02], scale: [1.1, 0.42, 1]});
  if (!a.crown) {
    torso.push(
      {geo: sphere(0.33, 20, 14), color: hood, pos: [0, 1.78, 0.09]},
      {geo: torus(0.25, 0.065), color: hoodRim, pos: [0, 1.77, -0.19], scale: [0.95, 1.1, 1]},
      {geo: cone(0.17, 0.32, 14), color: hood, pos: [0, 2.04, 0.16], rot: [0.55, 0, 0]},
    );
  }

  const [leftArm, leftForearm] = rogueArm(-1, skin, tunic, greenDark);
  const [rightArm, rightForearm] = rogueArm(1, skin, tunic, greenDark);
  const [leftLeg, leftShin] = heroLeg(-0.15, pants, a, '#141c33');
  const [rightLeg, rightShin] = heroLeg(0.15, pants, a, '#141c33');
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/** Green sleeve rolled at the elbow over a bare forearm, as [upper arm, forearm]. */
function rogueArm(side: number, skin: string, sleeve: string, roll: string): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.125, 14, 10), color: sleeve, pos: [x, 1.38, 0]},
    {geo: capsule(0.115, 0.2), color: sleeve, pos: [x + 0.01 * side, 1.18, 0]},
  ];
  const fore: Part[] = [
    {geo: torus(0.11, 0.045), color: roll, pos: [x + 0.012 * side, 1.05, 0], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.095, 12, 10), color: skin, pos: [x + 0.012 * side, 1.03, 0]},
    {geo: capsule(0.09, 0.14), color: skin, pos: [x + 0.02 * side, 0.92, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  return [upper, fore];
}