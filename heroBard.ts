/**
 * Bard parts for the shared hero rig (assets/characters/hero_bard.png): small
 * feathered cap, magenta doublet with a stand collar, big puffy slashed
 * shoulders over pink sleeves, and balloon pantaloons over little boots.
 */

import {box, capsule, cyl, HALF_PI, type Part, sphere, torus} from './crowdShapes';
import {type Armor, heroLeg, type HeroParts} from './heroParts';
import {headParts, simpleFace} from './heroShared';


export function bardParts(a: Armor): HeroParts {
  const skin = '#f3c6a5';
  const skinDark = '#e0a988';
  // The Sequin Showstopper Jacket brightens the doublet and gilds the belt (heroGearBodies.ts adds the sequins).
  const doublet = a.body ? '#db2777' : '#be185d';
  const pink = '#f472b6';
  // Fuchsia bell-bottoms (heroGearPants.ts adds the flares and stars).
  const pants = a.legs ? '#a21caf' : '#312e81';
  const hat = '#a3134f';


  const root: Part[] = [{geo: cyl(0.29, 0.27, 0.16, 16), color: pants, pos: [0, 0.78, 0]}];
  const torso: Part[] = [
    {geo: capsule(0.3, 0.34), color: doublet, pos: [0, 1.1, 0], scale: [1.08, 1, 0.92]},
    {geo: torus(0.3, 0.045), color: a.body ? '#fbbf24' : '#9d174d', pos: [0, 0.9, 0], rot: [HALF_PI, 0, 0], scale: [1.08, 0.92, 1]},
    // Stand collar and the pink line down the front.
    {geo: cyl(0.16, 0.18, 0.1, 16), color: '#d9468f', pos: [0, 1.47, 0]},
    {geo: box(0.035, 0.42, 0.02), color: pink, pos: [0, 1.17, -0.276]},
    ...headParts(skin, skinDark),
    ...simpleFace('#8a4b2e', 0.15, 1.76),
    {geo: sphere(0.042, 10, 8), color: skinDark, pos: [0, 1.7, -0.27]},
    {geo: torus(0.045, 0.011, Math.PI * 0.8), color: '#7a3b2a', pos: [0, 1.63, -0.255], rot: [0, 0, Math.PI * 1.1]},
  ];

  // The Glam Rock Mohawk replaces the cap (heroGearHats.ts).
  if (!a.head) {
    // A small cap tipped to one side, with two pink feathers off the back.
    const tip: [number, number, number] = [-0.08, 0, 0.13];
    torso.push(
      {geo: cyl(0.3, 0.3, 0.03, 22), color: hat, pos: [0.02, 1.91, 0], rot: tip},
      {geo: cyl(0.21, 0.25, 0.13, 18), color: hat, pos: [0.03, 1.98, 0], rot: tip},
      {geo: sphere(0.21, 16, 10), color: hat, pos: [0.035, 2.03, 0], rot: tip, scale: [1, 0.45, 1]},
      {geo: torus(0.245, 0.022), color: '#e8559b', pos: [0.025, 1.94, 0], rot: [HALF_PI - 0.08, 0, 0.13]},
      {geo: capsule(0.055, 0.2), color: pink, pos: [0.22, 2.12, 0.1], rot: [0.3, 0, -0.55], scale: [1, 1, 0.4]},
      {geo: capsule(0.045, 0.15), color: '#ec4899', pos: [0.28, 2.06, 0.13], rot: [0.3, 0, -1.0], scale: [1, 1, 0.4]},
    );
  }

  const [leftArm, leftForearm] = bardArm(-1, skin, doublet, pink);
  const [rightArm, rightForearm] = bardArm(1, skin, doublet, pink);
  const [leftLeg, leftShin] = bardLeg(-0.15, pants, a);
  const [rightLeg, rightShin] = bardLeg(0.15, pants, a);
  return {root, torso, leftArm, rightArm, leftForearm, rightForearm, leftLeg, rightLeg, leftShin, rightShin};
}

/** Puffy slashed shoulder over a pink sleeve, as [upper arm, forearm]; `side` is -1 for left, 1 for right. */
function bardArm(side: number, skin: string, doublet: string, pink: string): [Part[], Part[]] {
  const x = 0.38 * side;
  const upper: Part[] = [
    {geo: sphere(0.175, 16, 12), color: doublet, pos: [x + 0.01 * side, 1.33, 0], scale: [1, 1.12, 1]},
    {geo: capsule(0.1, 0.18), color: pink, pos: [x + 0.01 * side, 1.15, 0]},
  ];
  // Pink slashes round the outside of the puff.
  for (const a of [-0.7, 0, 0.7]) {
    const ang = side > 0 ? HALF_PI + a : -HALF_PI - a;
    upper.push({
      geo: capsule(0.028, 0.16),
      color: pink,
      pos: [x + 0.01 * side + Math.sin(ang) * 0.168, 1.33, Math.cos(ang) * 0.168],
      rot: [0, ang, 0],
      scale: [1, 1, 0.5],
    });
  }
  const fore: Part[] = [
    {geo: sphere(0.1, 12, 10), color: pink, pos: [x + 0.012 * side, 1.04, 0]},
    {geo: capsule(0.1, 0.12), color: pink, pos: [x + 0.02 * side, 0.94, 0]},
    {geo: cyl(0.118, 0.122, 0.06, 14), color: '#d9468f', pos: [x + 0.02 * side, 0.86, 0]},
    {geo: sphere(0.11, 14, 10), color: skin, pos: [x + 0.02 * side, 0.77, -0.01], scale: [1, 1.05, 1.1]},
  ];
  return [upper, fore];
}

/** Balloon pantaloons over small navy boots, as [thigh, shin]. */
function bardLeg(x: number, pants: string, a: Armor): [Part[], Part[]] {
  const [thigh, shin] = heroLeg(x, pants, a, '#2a2670');
  thigh.push({geo: sphere(0.21, 16, 12), color: pants, pos: [x * 1.15, 0.53, 0], scale: [1, 1.22, 1]});
  shin.push({geo: sphere(0.18, 14, 10), color: pants, pos: [x * 1.1, 0.29, 0], scale: [1, 0.9, 1]});
  return [thigh, shin];
}