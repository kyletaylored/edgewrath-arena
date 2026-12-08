/**
 * Hero weapons built from simple shapes (parts in heroWeaponParts.ts and
 * heroWeaponPartsRanged.ts), baked into one mesh per material like the hero
 * rig. `<HeroWeapon />` takes the same props as `WeaponMesh3D`, and each
 * weapon is placed relative to the shoulder with the same grip positions as
 * before. The hero faces -Z, so a negative X tilt leans a weapon forward. The
 * rig turns `wristRef` during a move (see `wr` in heroMotion.ts).
 */

import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {bake, createMaterials} from './crowd';
import {type Geometry, type MaterialKey, type Part, type Vec3} from './crowdShapes';
import {chiKnuckles, cleaver, greatsword, mace, shiv, type WeaponParts} from './heroWeaponParts';
import {chiRing, handCrossbow, sunShield, tambourine, tomahawk} from './heroWeaponPartsClass';
import {beeStaff, dragonCannon, lute, pistol, swarmScepter} from './heroWeaponPartsRanged';
import {quakeMaul, twinHatchet, warHorn} from './heroWeaponPartsBarbarian';
import {heartHarp, panPipes, rattleDrum} from './heroWeaponPartsBard';
import {boStaff, lotusPalm, ropeDart} from './heroWeaponPartsMonk';
import {dawnLance, judgementHammer, sanctusBell} from './heroWeaponPartsPaladin';
import {blowgun, knifeFan, quickRapier} from './heroWeaponPartsRogue';
import {cometStaff, frostWand, spellblade} from './heroWeaponPartsWizard';
import {type WeaponId} from './types';


/**
 * Where the grip sits relative to the shoulder and how the weapon tilts there
 * at rest (Y and Z tilts mirror in the left hand). `wrist` scales the wrist
 * tilt from heroMotion.ts; the knuckles are the fist, so they don't tilt.
 * `grip` is the point of the weapon held in the fist, when it isn't the
 * weapon's own origin.
 */
export const MOUNTS: Record<WeaponId, {pos: Vec3; rot?: Vec3; wrist?: number; grip?: Vec3}> = {
  // A quarter turn about the handle, so the blade's edge leads (it's modelled flat across the body).
  battle_axe: {pos: [0, -0.58, -0.22], rot: [-0.55, Math.PI / 2, 0]},
  magic_staff: {pos: [0, -0.55, -0.26], rot: [-0.12, 0, 0]},
  duck_wand: {pos: [0, -0.55, -0.26], rot: [-0.12, 0, 0]},
  flintlock: {pos: [0, -0.58, -0.22]},
  dragon_handcannon: {pos: [0, -0.58, -0.22]},
  // Held by the neck like a club, bowl up and strings to the back, so the swing reads as a bonk.
  battle_lute: {pos: [0, -0.58, -0.25], rot: [Math.PI - 0.55, 0, 0], grip: [0, 0.6, 0]},
  twin_dagger: {pos: [0, -0.6, -0.24], rot: [-0.7, 0, 0]},
  sun_mace: {pos: [0, -0.58, -0.24], rot: [-0.55, 0, 0]},
  chi_glove: {pos: [0, -0.66, -0.06], wrist: 0},
  greatsword: {pos: [0, -0.58, -0.32], rot: [-0.55, 0, 0]},
  // Modelled flat across the body like the cleaver, so it gets the same quarter turn.
  throwing_axe: {pos: [0, -0.58, -0.22], rot: [-0.55, Math.PI / 2, 0]},
  tambourine: {pos: [0, -0.6, -0.24], rot: [-0.35, 0, 0.5]},
  sun_shield: {pos: [0.06, -0.58, -0.26], rot: [-0.1, 0, 0]},
  hand_crossbow: {pos: [0, -0.58, -0.22]},
  // Worn round the forearm, not held, so they don't tilt with the wrist.
  chi_ring: {pos: [0, -0.58, 0], wrist: 0},
  // Each class's armory weapons (classWeapons.ts).
  quake_maul: {pos: [0, -0.58, -0.3], rot: [-0.55, 0, 0]},
  twin_hatchet: {pos: [0, -0.58, -0.22], rot: [-0.55, Math.PI / 2, 0]},
  war_horn: {pos: [0, -0.58, -0.22]},
  spellblade: {pos: [0, -0.6, -0.24], rot: [-0.6, 0, 0]},
  frost_wand: {pos: [0, -0.58, -0.26], rot: [-0.25, 0, 0]},
  comet_staff: {pos: [0, -0.55, -0.26], rot: [-0.12, 0, 0]},
  rattle_drum: {pos: [0, -0.58, -0.24], rot: [-0.45, 0, 0]},
  pan_pipes: {pos: [0, -0.6, -0.24], rot: [-0.3, 0, 0]},
  heart_harp: {pos: [0, -0.6, -0.24], rot: [-0.2, 0, 0]},
  dawn_lance: {pos: [0, -0.58, -0.26], rot: [-0.9, 0, 0]},
  judgement_hammer: {pos: [0, -0.58, -0.24], rot: [-0.55, 0, 0]},
  sanctus_bell: {pos: [0, -0.6, -0.24], rot: [-0.1, 0, 0]},
  quick_rapier: {pos: [0, -0.6, -0.24], rot: [-0.8, 0, 0]},
  knife_fan: {pos: [0, -0.6, -0.24], rot: [-0.5, 0, 0]},
  blowgun: {pos: [0, -0.58, -0.22]},
  bo_staff: {pos: [0, -0.6, -0.24], rot: [-1.1, 0, 0.3]},
  rope_dart: {pos: [0, -0.6, -0.24], rot: [-0.4, 0, 0]},
  lotus_palm: {pos: [0, -0.6, -0.24], rot: [-0.15, 0, 0]},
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
  throwing_axe: tomahawk,
  tambourine,
  sun_shield: sunShield,
  hand_crossbow: handCrossbow,
  chi_ring: chiRing,
  quake_maul: quakeMaul,
  twin_hatchet: twinHatchet,
  war_horn: warHorn,
  spellblade,
  frost_wand: frostWand,
  comet_staff: cometStaff,
  rattle_drum: rattleDrum,
  pan_pipes: panPipes,
  heart_harp: heartHarp,
  dawn_lance: dawnLance,
  judgement_hammer: judgementHammer,
  sanctus_bell: sanctusBell,
  quick_rapier: quickRapier,
  knife_fan: knifeFan,
  blowgun,
  bo_staff: boStaff,
  rope_dart: ropeDart,
  lotus_palm: lotusPalm,
};



/** Point the bees circle, in the weapon's own frame, and their speed in radians per second. */
const SPIN: Partial<Record<WeaponId, {center: Vec3; speed: number}>> = {
  magic_staff: {center: [0, 0.86, 0], speed: 1.6},
  duck_wand: {center: [0, 0.68, 0], speed: 2.4},
  chi_ring: {center: [0, 0, 0], speed: 2.4},
  comet_staff: {center: [0, 1.0, 0], speed: 2.0},
  lotus_palm: {center: [0, 0.36, 0], speed: 1.4},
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

export function HeroWeapon({
  weaponId,
  hand = 'right',
  wristRef,
}: {
  weaponId: WeaponId;
  hand?: 'left' | 'right';
  wristRef?: React.Ref<THREE.Group>;
}) {
  const m = hand === 'left' ? -1 : 1;
  const baked = useMemo(() => bakedWeapon(weaponId, hand), [weaponId, hand]);
  const spinRef = useRef<THREE.Group>(null);
  const spin = SPIN[weaponId];
  useFrame(({clock}) => {
    if (spinRef.current && spin) spinRef.current.rotation.y = clock.getElapsedTime() * spin.speed * m;
  });
  const mount = MOUNTS[weaponId];
  const [rx, ry, rz] = mount.rot ?? [0, 0, 0];
  const [gx, gy, gz] = mount.grip ?? [0, 0, 0];
  const meshes = (list: BakedMesh[]) =>
    list.map((b, i) => <mesh key={i} geometry={b.geometry} material={b.material} castShadow={b.castShadow} />);
  return (
    <group position={mount.pos}>
      <group ref={wristRef}>
        <group rotation={[rx, ry * m, rz * m]}>
          <group position={[-gx, -gy, -gz]}>
            {meshes(baked.parts)}
            {spin && (
              <group ref={spinRef} position={spin.center}>
                {meshes(baked.spin)}
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}