/**
 * Monk parts for the shared hero rig (assets/characters/hero_monk.png): shaved
 * head with a topknot and a cream tie, a sleeveless saffron tunic with a
 * crossed collar, a maroon sash, bare arms with cream wraps, glowing golden
 * fists, and baggy pants over brown boots.
 */

import {box, capsule, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {type Armor, heroArm, heroLeg, type HeroParts} from './heroParts';
import {headParts, simpleFace} from './heroShared';


export function monkParts(a: Armor): HeroParts {
  const skin = '#e0ad82';
  const skinDark = '#c99168';
  // The Tangerine Gi brightens the tunic and adds orange sleeves (heroGearBodies.ts adds the prayer beads).
  const saffron = a.body ? '#f97316' : '#ea8a1a';
  const fold = a.body ? '#c2410c' : '#c96f0e';
  const sash = '#6d1f2c';
  const cream = '#f7e3a1';
  // Pumpkin Pants (heroGearPants.ts adds the round legs and ankle wraps).
  const pants = a.legs ? '#ea580c' : '#7b2a25';

  const root: Part[] = [
    {geo: cyl(0.28, 0.28, 0.16, 16), color: pants, pos: [0, 0.76, 0]},
    // Tunic skirt to mid-thigh and the sash over it.
    {geo: cyl(0.31, 0.35, 0.3, 18), color: saffron, pos: [0, 0.68, 0]},
    {geo: cyl(0.315, 0.315, 0.12, 18), color: sash, pos: [0, 0.87, 0]},
  ];

  const torso: Part[] = [
    {geo: capsule(0.3, 0.34), color: saffron, pos: [0, 1.1, 0], scale: [1.08, 1, 0.95]},
    // Crossed collar: two folds meeting low on the chest.
    {geo: capsule(0.024, 0.3), color: fold, pos: [-0.075, 1.3, -0.275], rot: [0, 0, -0.55]},
    {geo: capsule(0.024, 0.3), color: fold, pos: [0.075, 1.3, -0.275], rot: [0, 0, 0.55]},
    ...headParts(skin, skinDark),
    ...simpleFace('#8a5a3a', 0.05, 1.77),
    {geo: sphere(0.048, 10, 8), color: skinDark, pos: [0, 1.7, -0.272]},
    {geo: box(0.08, 0.015, 0.02), color: '#7a3b2a', pos: [0, 1.62, -0.258]},
  ];

  // Topknot with a cream tie and two little tails; the Sunrise Headband adds a gold ring round it (heroGearHats.ts).
  {
    torso.push(
      {geo: sphere(0.095, 14, 10), color: skinDark, pos: [0, 2.08, 0.04]},
      {geo: torus(0.065, 0.025), color: cream, pos: [0, 2.0, 0.04], rot: [HALF_PI, 0, 0]},
      {geo: capsule(0.022, 0.08), color: cream, pos: [-0.06, 1.98, 0.1], rot: [0.5, 0, 0.6], scale: [1, 1, 0.5]},
      {geo: capsule(0.022, 0.08), color: cream, pos: [0.06, 1.98, 0.1], rot: [0.5, 0, -0.6], scale: [1, 1, 0.5]},
    );
  }

  const sleeve = a.body ? saffron : undefined;
  const [leftArm, leftForearm] = monkArm(-1, skin, cream, sleeve);
  const [rightArm, rightForearm] = monkArm(1, skin, cream, sleeve);
  const [leftLeg, leftShin] = monkLeg(-0.15, pants, a);
  const [rightLeg, rightShin] = monkLeg(0.15, pants, a);
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}


/** The Barbarian's bare arm with cream wraps instead of a bracer, a second wrap and glowing knuckles. */
function monkArm(side: number, skin: string, cream: string, sleeve?: string): [Part[], Part[]] {
  const [upper, fore] = heroArm(side, skin, cream, sleeve);
  const x = 0.38 * side + 0.02 * side;
  fore.push(
    {geo: torus(0.105, 0.03), color: cream, pos: [x, 0.9, 0], rot: [HALF_PI, 0, 0]},
    {geo: capsule(0.042, 0.12), color: '#fde68a', mat: 'glow', pos: [x, 0.78, -0.11], rot: [0, 0, HALF_PI]},
    {geo: sphere(0.07, 12, 10), color: '#fbbf24', mat: 'glow', pos: [x, 0.71, -0.07]},
  );
  return [upper, fore];
}

/** Baggy pants over brown boots, as [thigh, shin]. */
function monkLeg(x: number, pants: string, a: Armor): [Part[], Part[]] {
  const [thigh, shin] = heroLeg(x, pants, a, '#9a4a2c');
  thigh.push({geo: sphere(0.15, 14, 10), color: pants, pos: [x * 1.05, 0.55, 0], scale: [1, 1.25, 1]});
  return [thigh, shin];
}