/**
 * Hero weapons built from simple shapes (parts in heroWeaponParts.ts and
 * heroWeaponPartsRanged.ts), baked into one mesh per material like the hero
 * rig. `<HeroWeapon />` is a drop-in for `WeaponMesh3D`: same props, and each
 * weapon is authored relative to the shoulder with the same mount (grip
 * position and tilt) as before, so the arm moves in heroMotion.ts line up
 * unchanged.
 */

import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {bake, createMaterials} from './crowd';
import {type Geometry, type MaterialKey, type Part, type Vec3} from './crowdShapes';
import {chiKnuckles, cleaver, greatsword, mace, shiv, type WeaponParts} from './heroWeaponParts';
import {beeStaff, dragonCannon, lute, pistol, swarmScepter} from './heroWeaponPartsRanged';
import {type WeaponId} from './types';

/** Where the grip sits relative to the shoulder, and how the weapon tilts there. */
export const MOUNTS: Record<WeaponId, {pos: Vec3; rot?: Vec3}> = {
  battle_axe: {pos: [0, -0.58, -0.22], rot: [Math.PI * 0.42, 0, 0]},
  magic_staff: {pos: [0, -0.55, -0.26], rot: [Math.PI * 0.38, 0, 0]},
  duck_wand: {pos: [0, -0.55, -0.26], rot: [Math.PI * 0.38, 0, 0]},
  flintlock: {pos: [0, -0.58, -0.22]},
  dragon_handcannon: {pos: [0, -0.58, -0.22]},
  battle_lute: {pos: [0, -0.58, -0.25], rot: [Math.PI * 0.4, 0, 0]},
  twin_dagger: {pos: [0, -0.6, -0.24], rot: [Math.PI / 2, 0, 0]},
  sun_mace: {pos: [0, -0.58, -0.24], rot: [Math.PI * 0.42, 0, 0]},
  chi_glove: {pos: [0, -0.66, -0.06]},
  greatsword: {pos: [0, -0.58, -0.32], rot: [Math.PI * 0.42, 0, 0]},
};

/** The part builder for each weapon; `m` is 1 in the right hand and -1 in the left. */
const WEAPON_PARTS: Record<WeaponId, (m: number) => WeaponParts> = {
  battle_axe: cleaver,
  magic_staff: beeStaff,
  duck_wand: swarmScepter,
  flintlock: pistol,
  dragon_handcannon: dragonCannon,
  battle_lute: lute,
  twin_dagger: shiv,
  sun_mace: mace,
  chi_glove: chiKnuckles,
  greatsword,
};

/** Point the bees circle, in the weapon's own frame, and their speed in radians per second. */
const SPIN: Partial<Record<WeaponId, {center: Vec3; speed: number}>> = {
  magic_staff: {center: [0, 0.86, 0], speed: 1.6},
  duck_wand: {center: [0, 0.68, 0], speed: 2.4},
};

interface BakedMesh {
  geometry: Geometry;
  material: THREE.Material;
  castShadow: boolean;
}

let sharedMaterials: Record<MaterialKey, THREE.Material> | null = null;
/** Baked weapons are shared by every hero and rival holding them, so they are built once and kept. */
const cache = new Map<string, {parts: BakedMesh[]; spin: BakedMesh[]}>();

function bakeByMaterial(parts: Part[], pivot: Vec3): BakedMesh[] {
  if (!sharedMaterials) sharedMaterials = createMaterials();
  const materials = sharedMaterials;
  const out: BakedMesh[] = [];
  for (const key of ['body', 'metal', 'glow'] as MaterialKey[]) {
    const list = parts.filter((p) => (p.mat ?? 'body') === key);
    if (list.length) out.push({geometry: bake(list, pivot), material: materials[key], castShadow: key !== 'glow'});
  }
  return out;
}

function bakedWeapon(weaponId: WeaponId, hand: 'left' | 'right') {
  const key = `${weaponId}:${hand}`;
  let built = cache.get(key);
  if (!built) {
    const {parts, spin} = WEAPON_PARTS[weaponId](hand === 'left' ? -1 : 1);
    built = {parts: bakeByMaterial(parts, [0, 0, 0]), spin: spin ? bakeByMaterial(spin, SPIN[weaponId]!.center) : []};
    cache.set(key, built);
  }
  return built;
}

export function HeroWeapon({weaponId, hand = 'right'}: {weaponId: WeaponId; hand?: 'left' | 'right'}) {
  const baked = useMemo(() => bakedWeapon(weaponId, hand), [weaponId, hand]);
  const spinRef = useRef<THREE.Group>(null);
  const spin = SPIN[weaponId];
  useFrame(({clock}) => {
    if (spinRef.current && spin) spinRef.current.rotation.y = clock.getElapsedTime() * spin.speed * (hand === 'left' ? -1 : 1);
  });
  const mount = MOUNTS[weaponId];
  const meshes = (list: BakedMesh[]) =>
    list.map((m, i) => <mesh key={i} geometry={m.geometry} material={m.material} castShadow={m.castShadow} />);
  return (
    <group position={mount.pos} rotation={mount.rot ?? [0, 0, 0]}>
      {meshes(baked.parts)}
      {spin && (
        <group ref={spinRef} position={spin.center}>
          {meshes(baked.spin)}
        </group>
      )}
    </group>
  );
}
