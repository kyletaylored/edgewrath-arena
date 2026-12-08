/**
 * The Monk's chi shots: each Chi Ring Shot (and each palm of the Chi
 * Hurricane special) is drawn as three glowing gold rings lying flat and
 * trailing one behind the other along the flight path, each a little smaller
 * and deeper gold than the one ahead, all turning as they fly, instead of the
 * round shot. The short chi wave from each Chi Knuckles punch is one ring.
 *
 * Shots are found by colour, like the tomahawks in tomahawkShots.tsx, so the
 * fight code needs no extra fields. Game.tsx hides the round shot for them
 * (`isChiRingShot`) and draws <ChiRingShots shots={...} /> with its projectile pool.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {WEAPONS} from './constants';

const RING_COLOR = WEAPONS.chi_ring.accentColor;
/** The colour Game.tsx gives the punches' chi wave and the special's palms. */
export const CHI_WAVE = '#fdba74';

const MAX_SHOTS = 40;
/** Each tier: how far behind the lead ring it trails, how high, its size and its colour. */
const TIERS = [
  {back: 0, up: 0, size: 1, color: new THREE.Color('#fde68a').multiplyScalar(1.4)},
  {back: 0.5, up: 0.12, size: 0.8, color: new THREE.Color('#fcd34d').multiplyScalar(1.25)},
  {back: 0.95, up: 0.24, size: 0.62, color: new THREE.Color('#f59e0b').multiplyScalar(1.05)},
];
/** The lead ring's radius at a shot scale of 1, and its turn rate in radians per second. */
const RADIUS = 1.5;
const SPIN = 9;

interface Shot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  scale: number;
  color: string;
}

export function isChiRingShot(p: Shot) {
  return p.fromPlayer && (p.color === RING_COLOR || p.color === CHI_WAVE);
}

/** The punches' small chi wave is a single ring; the rest are three. */
function tierCount(p: Shot) {
  return p.color === CHI_WAVE && p.scale < 0.5 ? 1 : TIERS.length;
}

const _obj = new THREE.Object3D();

export function ChiRingShots({shots}: {shots: Shot[]}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const res = useMemo(() => {
    // A flat ring, lying in the ground plane.
    const geometry = new THREE.TorusGeometry(1, 0.13, 6, 28);
    geometry.rotateX(Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({toneMapped: false});
    return {geometry, material};
  }, []);
  useEffect(
    () => () => {
      res.geometry.dispose();
      res.material.dispose();
    },
    [res],
  );

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let n = 0;
    for (let i = 0; i < shots.length && n + TIERS.length <= MAX_SHOTS * TIERS.length; i++) {
      const p = shots[i];
      if (!p.active || !isChiRingShot(p)) continue;
      const speed = Math.hypot(p.vx, p.vz) || 1;
      const dx = p.vx / speed;
      const dz = p.vz / speed;
      const r = RADIUS * p.scale;
      const tiers = tierCount(p);
      for (let k = 0; k < tiers; k++) {
        const t = TIERS[k];
        _obj.position.set(p.x - dx * t.back, p.y + t.up, p.z - dz * t.back);
        // A slight tilt, alternating, so the stack reads as three separate rings.
        _obj.rotation.set(k % 2 ? 0.18 : -0.18, -p.life * SPIN * (k % 2 ? -1 : 1), 0);
        _obj.scale.setScalar(r * t.size);
        _obj.updateMatrix();
        mesh.setMatrixAt(n, _obj.matrix);
        mesh.setColorAt(n, t.color);
        n++;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[res.geometry, res.material, MAX_SHOTS * TIERS.length]} frustumCulled={false} />;
}
