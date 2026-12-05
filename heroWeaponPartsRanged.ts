/**
 * Hero weapon parts for the staffs, the lute and the two guns (see
 * heroWeaponParts.ts for the frame they're authored in and the palette).
 */

import {box, cone, cyl, HALF_PI, type Part, ring, sphere, torus} from './crowdShapes';
import {BRASS, BRASS_DARK, DARK, STEEL, STEEL_LIGHT, type WeaponParts, WOOD, WOOD_DARK} from './heroWeaponParts';

/** A little bee, body along Z: yellow with purple stripes and glowing lilac wings. */
function bee(x: number, y: number, z: number, yaw: number, s = 1): Part[] {
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [
    x + (dx * Math.cos(yaw) + dz * Math.sin(yaw)) * s,
    y + dy * s,
    z + (-dx * Math.sin(yaw) + dz * Math.cos(yaw)) * s,
  ];
  return [
    {geo: sphere(0.045 * s, 10, 8), color: '#fbbf24', pos: at(0, 0, 0), rot: [0, yaw, 0], scale: [1, 1, 1.35]},
    {geo: torus(0.043 * s, 0.011 * s), color: '#3b1f5c', pos: at(0, 0, -0.012), rot: [0, yaw, 0]},
    {geo: torus(0.036 * s, 0.01 * s), color: '#3b1f5c', pos: at(0, 0, 0.03), rot: [0, yaw, 0]},
    {geo: sphere(0.03 * s, 8, 6), color: '#3b1f5c', pos: at(0, 0.004, -0.062)},
    {geo: sphere(0.035 * s, 8, 6), color: '#d8b4fe', mat: 'glow', pos: at(-0.04, 0.045, 0.005), rot: [0, yaw, 0.5], scale: [1, 0.3, 0.7]},
    {geo: sphere(0.035 * s, 8, 6), color: '#d8b4fe', mat: 'glow', pos: at(0.04, 0.045, 0.005), rot: [0, yaw, -0.5], scale: [1, 0.3, 0.7]},
  ];
}

/** Bee-Fireball Staff: a crooked branch topped with a honey-gold hive, a glowing doorway and bees. */
export function beeStaff(m: number): WeaponParts {
  const hive = 0.86;
  return {
    parts: [
      {geo: cyl(0.032, 0.042, 0.7, 8), color: WOOD, pos: [0, -0.2, 0], rot: [0, 0, 0.04]},
      {geo: cyl(0.03, 0.034, 0.55, 8), color: WOOD, pos: [-0.008, 0.42, 0], rot: [0, 0, -0.05]},
      {geo: cyl(0.012, 0.022, 0.18, 6), color: WOOD, pos: [0.06 * m, 0.38, 0], rot: [0, 0, -0.7 * m]},
      {geo: sphere(0.04, 8, 6), color: WOOD_DARK, pos: [0, -0.55, 0]},
      // Hive: stacked rounded rings, widest in the middle.
      ...[0.16, 0.2, 0.21, 0.19, 0.14].map((r, i): Part => ({
        geo: sphere(r, 16, 10),
        color: i % 2 ? '#f5b83d' : '#f09a2a',
        pos: [0, hive - 0.15 + i * 0.075, 0],
        scale: [1, 0.42, 1],
      })),
      {geo: sphere(0.07, 12, 8), color: '#f5b83d', pos: [0, hive + 0.2, 0]},
      // Round doorway with a fireball glowing inside.
      {geo: torus(0.06, 0.02), color: '#c46a12', pos: [0, hive, -0.2], scale: [1, 1.15, 1]},
      {geo: sphere(0.06, 12, 8), color: '#ff8a1f', mat: 'glow', pos: [0, hive, -0.19], scale: [1, 1.15, 0.4]},
    ],
    spin: [...bee(0.24, hive + 0.1, 0, 0), ...bee(-0.2, hive - 0.06, 0.12, 2.2), ...bee(0, hive + 0.2, -0.22, 4.1, 0.9)],
  };
}

/** Swarm Scepter of Bees: wooden rod with brass bands and finial, a brass cup and a glowing swarm. */
export function swarmScepter(): WeaponParts {
  const cup = 0.68;
  return {
    parts: [
      {geo: cyl(0.032, 0.036, 1.08, 10), color: WOOD, pos: [0, 0.1, 0]},
      ...[-0.25, 0.2, 0.5].map((y): Part => ({geo: cyl(0.045, 0.045, 0.04, 12), color: BRASS, mat: 'metal', pos: [0, y, 0]})),
      {geo: cone(0.05, 0.14, 10), color: BRASS, mat: 'metal', pos: [0, -0.5, 0], rot: [Math.PI, 0, 0]},
      {geo: cyl(0.1, 0.035, 0.14, 14), color: BRASS, mat: 'metal', pos: [0, cup, 0]},
      {geo: torus(0.095, 0.016), color: BRASS_DARK, mat: 'metal', pos: [0, cup + 0.07, 0], rot: [HALF_PI, 0, 0]},
      {geo: sphere(0.075, 12, 10), color: '#ff9a1f', mat: 'glow', pos: [0, cup + 0.1, 0]},
    ],
    spin: [
      ...bee(0.13, cup + 0.18, 0, 0, 0.85),
      ...bee(-0.1, cup + 0.26, 0.08, 2.1, 0.85),
      ...bee(0, cup + 0.34, -0.12, 4.2, 0.85),
      ...bee(0.06, cup + 0.42, 0.09, 1.1, 0.75),
    ],
  };
}

/** Shredder Lute: pear-shaped wooden body with a brass gear rosette, steel fins down the neck, pink pegs. */
export function lute(m: number): WeaponParts {
  const face = -0.085;
  return {
    parts: [
      {geo: sphere(0.22, 18, 14), color: WOOD, pos: [0, -0.12, 0], scale: [1, 1.3, 0.42]},
      {geo: cyl(0.19, 0.19, 0.02, 20), color: '#a8683a', pos: [0, -0.15, face + 0.012], rot: [HALF_PI, 0, 0], scale: [1, 1, 1.3]},
      // Gear rosette round the sound hole, and the bridge.
      {geo: cyl(0.055, 0.055, 0.01, 14), color: DARK, pos: [0, -0.06, face], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.068, 0.018), color: BRASS, mat: 'metal', pos: [0, -0.06, face]},
      ...ring(8, 0.09, (x, yy): Part => ({geo: box(0.03, 0.03, 0.02), color: BRASS, mat: 'metal', pos: [x, -0.06 + yy, face], rot: [0, 0, -Math.atan2(x, yy)]})),
      {geo: box(0.14, 0.025, 0.02), color: WOOD_DARK, pos: [0, -0.26, face]},
      // Neck, strings and headstock.
      {geo: box(0.08, 0.6, 0.05), color: WOOD, pos: [0, 0.4, -0.02]},
      ...[-0.024, -0.008, 0.008, 0.024].map((x): Part => ({geo: cyl(0.004, 0.004, 0.92, 4), color: STEEL_LIGHT, mat: 'metal', pos: [x, 0.2, -0.052]})),
      {geo: box(0.11, 0.14, 0.04), color: WOOD_DARK, pos: [0, 0.76, 0], rot: [0.25, 0, 0]},
      ...[-1, 1].flatMap((s): Part[] => [0.72, 0.79].map((y): Part => ({geo: box(0.04, 0.025, 0.03), color: '#ec4899', pos: [0.075 * s, y, 0.005]}))),
      // Steel fins along the outer edge of the neck.
      ...[0.2, 0.3, 0.4, 0.5].map((y): Part => ({geo: cone(0.035, 0.09, 4), color: STEEL, mat: 'metal', pos: [0.065 * m, y, -0.02], rot: [0, 0, -1.9 * m], scale: [1, 1, 0.4]})),
    ],
  };
}

/** Boomstick Pistol: brass bell-mouthed barrel over a wooden stock, steel lock, brass guard and butt cap. */
export function pistol(m: number): WeaponParts {
  return {
    parts: [
      {geo: cyl(0.042, 0.048, 0.44, 12), color: BRASS, mat: 'metal', pos: [0, 0.07, -0.24], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.075, 0.045, 0.12, 14), color: BRASS, mat: 'metal', pos: [0, 0.07, -0.5], rot: [HALF_PI, 0, 0]},
      {geo: cyl(0.05, 0.05, 0.005, 12), color: DARK, pos: [0, 0.07, -0.562], rot: [HALF_PI, 0, 0]},
      {geo: torus(0.05, 0.012), color: BRASS_DARK, mat: 'metal', pos: [0, 0.07, -0.3]},
      {geo: box(0.075, 0.07, 0.4), color: WOOD, pos: [0, 0.02, -0.14]},
      // Curved grip ending in a brass cap.
      {geo: box(0.075, 0.22, 0.1), color: WOOD, pos: [0, -0.06, 0.08], rot: [-0.55, 0, 0]},
      {geo: sphere(0.07, 12, 8), color: BRASS, mat: 'metal', pos: [0, -0.15, 0.15], scale: [0.7, 0.6, 1]},
      // Lock plate and hammer on the outer side, trigger guard underneath.
      {geo: box(0.02, 0.06, 0.12), color: STEEL, mat: 'metal', pos: [0.045 * m, 0.04, -0.02]},
      {geo: torus(0.03, 0.009, Math.PI), color: STEEL, mat: 'metal', pos: [0.05 * m, 0.09, 0.01], rot: [0, HALF_PI, 0.4]},
      {geo: torus(0.045, 0.01, Math.PI), color: BRASS, mat: 'metal', pos: [0, -0.02, -0.03], rot: [Math.PI, HALF_PI, 0]},
    ],
  };
}

/** Pocket Dragon Cannon: a bronze barrel with a dragon head muzzle on a little wheeled carriage. */
export function dragonCannon(): WeaponParts {
  const bronze = '#b8743c';
  const bronzeDark = '#8f5428';
  const y = 0.08;
  const parts: Part[] = [
    {geo: cyl(0.1, 0.12, 0.42, 16), color: bronze, mat: 'metal', pos: [0, y, -0.18], rot: [HALF_PI, 0, 0]},
    {geo: sphere(0.12, 14, 10), color: bronze, mat: 'metal', pos: [0, y, 0.03]},
    ...[-0.06, -0.3].map((z): Part => ({geo: torus(0.112, 0.02), color: bronzeDark, mat: 'metal', pos: [0, y, z]})),
    // Carriage block and four wheels.
    {geo: box(0.16, 0.08, 0.36), color: WOOD, pos: [0, -0.05, -0.1]},
    {geo: cyl(0.03, 0.03, 0.3, 8), color: WOOD_DARK, pos: [0, -0.07, -0.08], rot: [0, 0, HALF_PI]},
    // Dragon head: snout, brow ridges, horns, ears, eyes and a glowing mouth.
    {geo: sphere(0.13, 16, 12), color: bronze, mat: 'metal', pos: [0, y + 0.02, -0.43], scale: [1, 0.9, 1]},
    {geo: box(0.15, 0.09, 0.16), color: bronze, mat: 'metal', pos: [0, y - 0.01, -0.55]},
    {geo: sphere(0.03, 8, 6), color: bronzeDark, mat: 'metal', pos: [-0.04, y + 0.03, -0.63]},
    {geo: sphere(0.03, 8, 6), color: bronzeDark, mat: 'metal', pos: [0.04, y + 0.03, -0.63]},
    {geo: box(0.13, 0.04, 0.07), color: '#ff8a3d', mat: 'glow', pos: [0, y - 0.05, -0.6]},
  ];
  for (const s of [-1, 1]) {
    parts.push(
      {geo: cyl(0.062, 0.062, 0.035, 12), color: WOOD, pos: [0.13 * s, -0.07, -0.08], rot: [0, 0, HALF_PI]},
      {geo: torus(0.062, 0.014), color: WOOD_DARK, pos: [0.15 * s, -0.07, -0.08], rot: [0, HALF_PI, 0]},
      {geo: cone(0.03, 0.14, 6), color: '#f1e3c6', pos: [0.07 * s, y + 0.15, -0.36], rot: [-0.7, 0, -0.35 * s]},
      {geo: cone(0.035, 0.09, 4), color: bronzeDark, mat: 'metal', pos: [0.12 * s, y + 0.06, -0.38], rot: [0, 0, -1.2 * s]},
      {geo: sphere(0.026, 8, 6), color: '#fff6d8', mat: 'glow', pos: [0.06 * s, y + 0.07, -0.53]},
      {geo: sphere(0.014, 6, 4), color: DARK, pos: [0.062 * s, y + 0.07, -0.555]},
      {geo: box(0.05, 0.02, 0.06), color: bronzeDark, mat: 'metal', pos: [0.06 * s, y + 0.1, -0.52], rot: [0, 0, -0.35 * s]},
    );
  }
  return {parts};
}
