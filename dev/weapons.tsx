// Local contact sheet of the hero weapons, upright in two rows, in the same order as assets/characters/weapons_sheet.png.
// Open http://localhost:5199/weapons.html. Not part of the Playground upload.
//   ?hand=left   the left-hand versions (mirrored edges, fins and locks)
//   ?top=1       look down from the in-game camera height instead of straight on
import {OrbitControls} from '@react-three/drei';
import {Canvas} from '@react-three/fiber';
import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {HeroWeapon, MOUNTS} from '../heroWeapons';
import {PostEffects, SceneEnvironment} from '../lookdev';
import type {WeaponId} from '../types';

const params = new URLSearchParams(location.search);
const hand = params.get('hand') === 'left' ? 'left' : 'right';
const top = params.get('top') === '1';
const ORIGINAL: WeaponId[] = ['battle_axe', 'magic_staff', 'flintlock', 'battle_lute', 'twin_dagger', 'sun_mace', 'chi_glove', 'duck_wand', 'dragon_handcannon', 'greatsword', 'throwing_axe', 'tambourine', 'sun_shield', 'hand_crossbow', 'chi_ring'];
//   ?set=class   the 18 class armory weapons instead (classWeapons.ts), three per class in rows of six
const CLASS_SET: WeaponId[] = ['quake_maul', 'twin_hatchet', 'war_horn', 'spellblade', 'frost_wand', 'comet_staff', 'rattle_drum', 'pan_pipes', 'heart_harp', 'dawn_lance', 'judgement_hammer', 'sanctus_bell', 'quick_rapier', 'knife_fan', 'blowgun', 'bo_staff', 'rope_dart', 'lotus_palm'];
const classSet = params.get('set') === 'class';
const ORDER = classSet ? CLASS_SET : ORIGINAL;
const PER_ROW = classSet ? 6 : 5;
const GUNS = new Set<WeaponId>(['flintlock', 'dragon_handcannon', 'hand_crossbow', 'war_horn', 'blowgun']);

/** Undo the shoulder mount so each weapon stands on its grip; guns turn sideways to show their profile. */
function Upright({id, x, y}: {id: WeaponId; x: number; y: number}) {
  const m = MOUNTS[id];
  const rot = m.rot ?? [0, 0, 0];
  return (
    <group position={[x, y + (GUNS.has(id) ? 0.7 : id === 'chi_glove' ? 0.8 : 0.6), 0]} rotation={[0, GUNS.has(id) ? (hand === 'left' ? HALF : -HALF) : Math.PI, 0]}>
      <group rotation={[-rot[0], -rot[1], -rot[2]]}>
        <group position={[-m.pos[0], -m.pos[1], -m.pos[2]]}>
          <HeroWeapon weaponId={id} hand={hand} />
        </group>
      </group>
    </group>
  );
}
const HALF = Math.PI / 2;

function App() {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{position: top ? [0, 7, 7.5] : [0, 0.4, 12.4], fov: 34}} gl={{toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}>
      <color attach="background" args={['#d4d4d4']} />
      <ambientLight color="#ffe7c4" intensity={0.3} />
      <hemisphereLight color="#ffd8a8" groundColor="#7c5233" intensity={0.45} />
      <directionalLight position={[6, 10, 12]} intensity={2.4} color="#fff3d6" castShadow />
      <SceneEnvironment />
      {ORDER.map((id, i) => <Upright key={id} id={id} x={((i % PER_ROW) - (PER_ROW - 1) / 2) * 1.05} y={2.0 - Math.floor(i / PER_ROW) * 2.2} />)}
      <PostEffects />
      <OrbitControls target={[0, 0.4, 0]} />
    </Canvas>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
