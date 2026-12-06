/**
 * Ignis Rex, the stage 10 dragon: the 3D model converted into code
 * (modelIgnisRex.ts), its eyes and brows drawn in code (ignisEyes.tsx), and a
 * slow, heavy idle motion. Faces -Z with its feet at y = 0, like the other
 * characters. If the model data ever fails its checksums, the older
 * shape-built dragon stands in, so the final champion is never invisible.
 */

import {useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import * as THREE from 'three';
import {DragonBossMesh3D} from './components/ArenaModels';
import {IgnisEyes} from './ignisEyes';
import {IGNIS_REX} from './modelIgnisRex';
import {PackedModel} from './packedModel';

/** The model faces +X with its head turned toward +Z; this turn points its head down -Z, the game's forward. */
const FACE_GAME_FORWARD = 2.2;
export const IGNIS_REX_HEIGHT = 4.2;

export function IgnisRexModel() {
  const body = useRef<THREE.Group>(null);
  useFrame(({clock}) => {
    const g = body.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    // Breathing (a slight stretch from the feet up) and a slow side-to-side sway.
    const breath = Math.sin(t * 2.2);
    g.scale.set(1 - breath * 0.012, 1 + breath * 0.025, 1 - breath * 0.012);
    g.rotation.z = Math.sin(t * 1.1) * 0.035;
    g.rotation.x = Math.sin(t * 2.2 + 0.6) * 0.02;
  });
  return (
    <group ref={body}>
      <PackedModel model={IGNIS_REX} height={IGNIS_REX_HEIGHT} rotation={[0, FACE_GAME_FORWARD, 0]} fallback={<DragonBossMesh3D />}>
        <IgnisEyes />
      </PackedModel>
    </group>
  );
}
