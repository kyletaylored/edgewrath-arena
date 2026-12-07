/**
 * The Barbarian's thrown tomahawks: each Tomahawk Toss shot is drawn as a
 * small tomahawk (the same parts as the one in hand) that spins end over end
 * as it flies, instead of the round shot.
 *
 * Shots are found by colour, like the fire shots in fireFx.ts, so the fight
 * code needs no extra fields. Game.tsx hides the round shot for them
 * (`isTomahawkShot`) and draws <TomahawkShots shots={...} /> with its
 * projectile pool.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {WEAPONS} from './constants';
import {bake, createMaterials} from './crowd';
import {type Geometry, type MaterialKey} from './crowdShapes';
import {tomahawk} from './heroWeaponPartsClass';

const MAX_TOMAHAWKS = 24;
/** Drawn a little larger than the one in hand so it reads from the game camera, and turns per second. */
const SIZE = 1.2;
const SPIN = 2.6 * Math.PI * 2;
/** The balance point it spins around, up the haft towards the head. */
const PIVOT_Y = 0.46;

const TOMAHAWK_COLOR = WEAPONS.throwing_axe.accentColor;

interface Shot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  color: string;
}

export function isTomahawkShot(p: Shot) {
  return p.fromPlayer && p.color === TOMAHAWK_COLOR;
}

/** One mesh per material, laid along +Z with the head forward and the haft's balance point at the origin. */
function makeGeometries() {
  const {parts} = tomahawk(1);
  const out: {geometry: Geometry; key: MaterialKey}[] = [];
  for (const key of ['body', 'metal'] as MaterialKey[]) {
    const list = parts.filter((p) => (p.mat ?? 'body') === key);
    const geometry = bake(list, [0, PIVOT_Y, 0]);
    // The blade is modelled out along +X; a quarter turn puts its edge forward along +Z.
    geometry.rotateY(-Math.PI / 2);
    out.push({geometry, key});
  }
  return out;
}

const _obj = new THREE.Object3D();
// Turn to the flight direction first, then spin about the side axis.
_obj.rotation.order = 'YXZ';

export function TomahawkShots({shots}: {shots: Shot[]}) {
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const res = useMemo(() => {
    const materials = createMaterials();
    return {geos: makeGeometries(), materials};
  }, []);
  useEffect(
    () => () => {
      for (const g of res.geos) g.geometry.dispose();
      for (const m of Object.values(res.materials)) m.dispose();
    },
    [res],
  );

  useFrame(() => {
    const meshes = refs.current;
    let n = 0;
    for (let i = 0; i < shots.length && n < MAX_TOMAHAWKS; i++) {
      const p = shots[i];
      if (!p.active || !isTomahawkShot(p)) continue;
      _obj.position.set(p.x, p.y, p.z);
      // Life counts down, so the angle grows: the head tips forward over the top.
      _obj.rotation.set(-p.life * SPIN, Math.atan2(p.vx, p.vz), 0);
      _obj.scale.setScalar(SIZE);
      _obj.updateMatrix();
      for (const m of meshes) m?.setMatrixAt(n, _obj.matrix);
      n++;
    }
    for (const m of meshes) {
      if (!m) continue;
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {res.geos.map((g, i) => (
        <instancedMesh
          key={g.key}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[g.geometry, res.materials[g.key], MAX_TOMAHAWKS]}
          castShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
