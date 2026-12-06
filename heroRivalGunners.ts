/**
 * Rival looks for the two gunslinging champions (assets/characters/rival_*.png),
 * applied on top of their class parts by heroRivals.ts:
 *
 * - Lute-Lord Pip: teal and gold, a wide feathered hat, a bandolier and a lute on his back.
 * - Arch-Vex: black coat with glowing green trim, a high collar and a monocle.
 */

import * as THREE from 'three';
import {box, capsule, cyl, HALF_PI, type MaterialKey, type Part, sphere, torus} from './crowdShapes';
import {bothSides, type RivalLook} from './heroRivalLooks';

/** Flat five-point star facing -Z. */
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

export function pipLook(): RivalLook {
  const teal = '#0f766e';
  const gold = '#fbbf24';
  const leather = '#3b2416';
  const hat = '#0d6b63';
  const tip: [number, number, number] = [0.04, 0, -0.1];
  const cuff = (s: number): Part[] => [{geo: cyl(0.13, 0.13, 0.08, 14), color: leather, pos: [0.4 * s, 0.86, 0]}];
  return {
    recolor: {
      '#be185d': teal,
      '#f472b6': '#0d9488',
      '#d9468f': teal,
      '#9d174d': leather,
      '#312e81': teal,
      '#2a2670': leather,
    },
    // The little feathered cap gives way to the wide hat.
    drop: (p, bone) =>
      bone === 'torso' && (['#a3134f', '#e8559b', '#ec4899'].includes(p.color) || (p.color === '#f472b6' && (p.pos?.[1] ?? 0) > 2)),
    add: {
      torso: [
        // Wide-brimmed hat with a gold rim and a big gold feather.
        {geo: cyl(0.52, 0.52, 0.035, 28), color: hat, pos: [0, 1.92, 0], rot: tip},
        {geo: torus(0.52, 0.028), color: gold, pos: [0, 1.92, 0], rot: [HALF_PI + tip[0], 0, tip[2]]},
        {geo: cyl(0.2, 0.25, 0.24, 18), color: hat, pos: [-0.01, 2.04, 0], rot: tip},
        {geo: sphere(0.2, 16, 10), color: hat, pos: [-0.02, 2.16, 0], rot: tip, scale: [1, 0.35, 1]},
        {geo: torus(0.245, 0.025), color: '#115e59', pos: [-0.005, 1.97, 0], rot: [HALF_PI + tip[0], 0, tip[2]]},
        {geo: capsule(0.075, 0.3), color: gold, pos: [-0.27, 2.2, 0.04], rot: [0.2, 0, 0.35], scale: [1, 1, 0.35]},
        {geo: capsule(0.055, 0.18), color: gold, pos: [-0.33, 2.42, 0.06], rot: [0.2, 0, 0.8], scale: [1, 1, 0.35]},
        // Gold line down the front, a crossed bandolier and a gold buckle.
        {geo: box(0.035, 0.42, 0.02), color: gold, pos: [0, 1.17, -0.282]},
        {geo: torus(0.17, 0.02), color: gold, pos: [0, 1.52, 0], rot: [HALF_PI, 0, 0]},
        {geo: capsule(0.04, 0.6), color: leather, pos: [0, 1.15, -0.275], rot: [0, 0, 0.72], scale: [1, 1, 0.5]},
        {geo: capsule(0.04, 0.6), color: leather, pos: [0, 1.15, -0.275], rot: [0, 0, -0.72], scale: [1, 1, 0.5]},
        {geo: box(0.13, 0.1, 0.04), color: gold, mat: 'metal', pos: [0, 0.9, -0.3]},
        // Lute slung across the back.
        {geo: sphere(0.2, 16, 12), color: '#a0522d', pos: [0.1, 1.0, 0.33], rot: [0, 0, 0.55], scale: [1, 1.2, 0.4]},
        {geo: cyl(0.05, 0.05, 0.02, 12), color: leather, pos: [0.1, 1.0, 0.25], rot: [HALF_PI, 0, 0]},
        {geo: box(0.07, 0.42, 0.04), color: '#7c3f1d', pos: [-0.12, 1.36, 0.33], rot: [0, 0, 0.55]},
        {geo: box(0.12, 0.13, 0.05), color: '#a0522d', pos: [-0.25, 1.56, 0.33], rot: [0, 0, 0.55]},
      ],
      ...bothSides(cuff, false),
    },
  };
}

export function vexLook(): RivalLook {
  const black = '#111827';
  const green = '#22c55e';
  const glow: [string, MaterialKey] = ['#16a34a', 'glow'];
  const collar = '#0b1120';
  const hatStar = (a: number, y: number, r: number, size: number): Part => ({
    geo: star(size),
    color: '#16a34a',
    mat: 'glow',
    pos: [Math.sin(a) * r, y, -Math.cos(a) * r],
    rot: [0.38, -a, 0],
  });
  return {
    recolor: {
      '#5b25ad': black,
      '#c084fc': glow,
      '#d8b4fe': glow,
      '#1e1b4b': collar,
      '#16133a': collar,
      '#5b21b6': '#1a1f2e',
      '#e0a82e': glow,
    },
    add: {
      torso: [
        // High collar standing up behind the head.
        {geo: box(0.2, 0.32, 0.04), color: collar, pos: [-0.2, 1.6, -0.08], rot: [0.1, -0.9, -0.25]},
        {geo: box(0.2, 0.32, 0.04), color: collar, pos: [0.2, 1.6, -0.08], rot: [0.1, 0.9, 0.25]},
        {geo: box(0.4, 0.36, 0.04), color: collar, pos: [0, 1.62, 0.17], rot: [-0.25, 0, 0]},
        // Monocle with a green lens and a chain.
        {geo: torus(0.052, 0.012), color: '#9ca3af', mat: 'metal', pos: [0.085, 1.77, -0.272]},
        {geo: cyl(0.045, 0.045, 0.008, 14), color: green, mat: 'glow', pos: [0.085, 1.77, -0.274], rot: [HALF_PI, 0, 0]},
        {geo: capsule(0.006, 0.14), color: '#9ca3af', mat: 'metal', pos: [0.13, 1.66, -0.262], rot: [0, 0, 0.25]},
        // Glowing stars on the hat.
        hatStar(-0.5, 2.06, 0.25, 0.04),
        hatStar(0.55, 2.1, 0.24, 0.035),
        hatStar(-0.2, 2.24, 0.19, 0.03),
      ],
    },
  };
}
