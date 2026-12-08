/**
 * Class gear for the head slot (torso bone, model space; the head is centred
 * at y 1.73 and the face is at about z -0.26). The class files hide whatever
 * headgear these replace.
 */

import {box, cone, cyl, dome, HALF_PI, type Part, ring, sphere, torus, type Vec3} from './crowdShapes';
import {type HeroClassId} from './types';

const GOLD = '#fbbf24';

/** Barbarian, Big Red Rage Bucket: a red bucket helm with a gold rim, big golden horns and a red knob. */
function rageBucket(): Part[] {
  const red = '#dc2626';
  const parts: Part[] = [
    {geo: cyl(0.25, 0.31, 0.3, 18), color: red, pos: [0, 1.98, 0]},
    {geo: cyl(0.255, 0.255, 0.02, 18), color: '#b91c1c', pos: [0, 2.135, 0]},
    {geo: torus(0.31, 0.04), color: GOLD, mat: 'metal', pos: [0, 1.84, 0], rot: [HALF_PI, 0, 0]},
    {geo: torus(0.27, 0.025), color: GOLD, mat: 'metal', pos: [0, 2.08, 0], rot: [HALF_PI, 0, 0]},
    {geo: box(0.06, 0.2, 0.04), color: GOLD, mat: 'metal', pos: [0, 1.95, -0.3], rot: [-0.18, 0, 0]},
    {geo: sphere(0.08, 10, 8), color: GOLD, mat: 'metal', pos: [0, 2.19, 0]},
    // Bucket handle over the top.
    {geo: torus(0.27, 0.018, Math.PI), color: '#78716c', mat: 'metal', pos: [0, 2.12, 0], rot: [0, HALF_PI, 0]},
  ];
  for (const s of [-1, 1]) {
    parts.push(
      {geo: torus(0.2, 0.07, Math.PI * 0.6), color: GOLD, mat: 'metal', pos: [s * 0.33, 2.06, 0], rot: [0, 0, s < 0 ? Math.PI * 0.95 : -HALF_PI]},
      {geo: cone(0.055, 0.14, 8), color: red, pos: [s * 0.53, 2.24, 0], rot: [0, 0, -s * 0.25]},
    );
  }
  return parts;
}

/** Wizard, Hat of Tiny Planets: a tall violet hat with a tilted glowing ring and three little planets. */
function planetHat(): Part[] {
  const hat = '#9333ea';
  const ringC: Vec3 = [0, 2.18, 0];
  const planets: [number, string][] = [[0.4, '#f97316'], [2.5, '#22d3ee'], [4.4, '#facc15']];
  return [
    {geo: cyl(0.55, 0.55, 0.05, 28), color: hat, pos: [0, 1.89, 0]},
    {geo: torus(0.54, 0.035), color: '#7e22ce', pos: [0, 1.89, 0], rot: [HALF_PI, 0, 0]},
    {geo: cone(0.31, 0.78, 20), color: hat, pos: [0, 2.3, 0]},
    {geo: torus(0.29, 0.045), color: GOLD, mat: 'metal', pos: [0, 1.96, 0], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.07, 10, 8), color: '#fde047', mat: 'glow', pos: [0, 2.7, 0]},
    {geo: torus(0.42, 0.022), color: '#c084fc', mat: 'glow', pos: ringC, rot: [HALF_PI + 0.35, 0, 0.2]},
    ...planets.map(([a, c]): Part => {
      // On the tilted ring: a point on a circle, tipped by the ring's 0.35 rad lean.
      const x = Math.cos(a) * 0.42;
      const z = Math.sin(a) * 0.42;
      return {geo: sphere(0.065, 12, 10), color: c, mat: 'glow', pos: [x, ringC[1] - z * Math.sin(0.35) + x * 0.2, z * Math.cos(0.35)]};
    }),
  ];
}

/** Bard, Glam Rock Mohawk: a row of hot pink spikes front to back and gold star sunglasses. */
function glamMohawk(): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38;
    const y = 1.73 + Math.cos(a) * 0.27;
    const z = Math.sin(a) * 0.27;
    parts.push({geo: cone(0.075, 0.3 - Math.abs(i - 2.5) * 0.03, 8), color: i % 2 ? '#ec4899' : '#db2777', pos: [0, y + 0.1 * Math.cos(a), z + 0.1 * Math.sin(a)], rot: [a, 0, 0]});
  }
  for (const s of [-1, 1]) {
    // A five-point star frame with a dark lens.
    parts.push(
      {geo: cyl(0.062, 0.062, 0.02, 5), color: GOLD, mat: 'metal', pos: [s * 0.095, 1.78, -0.275], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.045, 0.045, 0.024, 5), color: '#3b0764', pos: [s * 0.095, 1.78, -0.28], rot: [HALF_PI, 0, 0]},
      {geo: box(0.06, 0.016, 0.016), color: GOLD, mat: 'metal', pos: [s * 0.2, 1.79, -0.22], rot: [0, s * 0.9, 0]},
    );
  }
  parts.push({geo: box(0.07, 0.016, 0.016), color: GOLD, mat: 'metal', pos: [0, 1.8, -0.282]});
  return parts;
}

/** Paladin, Sunburst Halo Crown: a gold crown with gems on top of the helm and a glowing halo above it. */
function haloCrown(): Part[] {
  return [
    {geo: cyl(0.23, 0.25, 0.12, 18), color: GOLD, mat: 'metal', pos: [0, 2.2, 0]},
    ...ring(8, 0.23, (x, z): Part => ({geo: cone(0.05, 0.14, 4), color: GOLD, mat: 'metal', pos: [x, 2.32, z]})),
    ...ring(4, 0.245, (x, z): Part => ({geo: sphere(0.035, 8, 6), color: z < -0.2 ? '#2563eb' : '#dc2626', mat: 'metal', pos: [x, 2.2, z]}), Math.PI, Math.PI * 3),
    {geo: torus(0.34, 0.03), color: '#fde047', mat: 'glow', pos: [0, 2.55, 0.05], rot: [HALF_PI - 0.2, 0, 0]},
  ];
}

/** Rogue, Frog Prince Hood: a lime hood with big frog eyes on top and a tiny gold crown between them. */
function frogHood(): Part[] {
  const lime = '#84cc16';
  const parts: Part[] = [
    {geo: sphere(0.335, 20, 14), color: lime, pos: [0, 1.78, 0.09]},
    {geo: torus(0.25, 0.065), color: '#4d7c0f', pos: [0, 1.77, -0.19], scale: [0.95, 1.1, 1]},
    {geo: cyl(0.07, 0.085, 0.06, 10), color: GOLD, mat: 'metal', pos: [0, 2.12, 0.06]},
    ...ring(5, 0.07, (x, z): Part => ({geo: cone(0.022, 0.06, 4), color: GOLD, mat: 'metal', pos: [x, 2.17, 0.06 + z]})),
  ];
  for (const s of [-1, 1]) {
    parts.push(
      {geo: sphere(0.12, 14, 10), color: '#a3e635', pos: [s * 0.17, 2.04, -0.02]},
      {geo: sphere(0.09, 12, 10), color: '#fef08a', pos: [s * 0.18, 2.07, -0.08]},
      {geo: sphere(0.05, 10, 8), color: '#14532d', pos: [s * 0.185, 2.08, -0.155]},
    );
  }
  return parts;
}

/** Monk, Sunrise Headband: a thick orange band with a glowing sun gem, long tails at the back and a gold topknot ring. */
function sunriseBand(): Part[] {
  const band = '#ea580c';
  return [
    {geo: torus(0.225, 0.05), color: band, pos: [0, 1.91, 0], rot: [HALF_PI, 0, 0]},
    {geo: cyl(0.065, 0.065, 0.03, 16), color: '#fde047', mat: 'glow', pos: [0, 1.92, -0.27], rot: [HALF_PI, 0, 0]},
    ...ring(8, 0.095, (x, y): Part => ({geo: cone(0.02, 0.05, 4), color: '#f59e0b', mat: 'glow', pos: [x, 1.92 + y, -0.268], rot: [0, 0, -Math.atan2(x, y)]})),
    {geo: sphere(0.06, 8, 6), color: band, pos: [0, 1.9, 0.26]},
    // Tails hang from the knot, falling back and apart.
    {geo: box(0.07, 0.36, 0.03), color: band, pos: [-0.07, 1.73, 0.31], rot: [-0.35, 0, -0.25]},
    {geo: box(0.07, 0.42, 0.03), color: '#c2410c', pos: [0.07, 1.7, 0.32], rot: [-0.4, 0, 0.2]},
    {geo: torus(0.07, 0.032), color: GOLD, mat: 'metal', pos: [0, 2.03, 0.04], rot: [HALF_PI, 0, 0]},
    {geo: dome(0.055), color: '#f97316', pos: [0, 2.14, 0.04]},
  ];
}

export const HATS: Record<HeroClassId, () => Part[]> = {
  barbarian: rageBucket,
  wizard: planetHat,
  bard: glamMohawk,
  paladin: haloCrown,
  rogue: frogHood,
  monk: sunriseBand,
};
