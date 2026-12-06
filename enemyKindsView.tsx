/**
 * Ground markers for the Skeleton Archers' telegraphed shots: while an archer
 * draws, a red strip runs from it along the locked aim, brightening and
 * narrowing toward release, so the hero can see where the arrow will fly and
 * step off the line. Mounted by crowd.tsx; reads archerAims() each frame.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {archerAims} from './enemyKinds';

const MAX_LINES = 24;
/** How far past the locked aim point the strip runs, matching the arrow's flight. */
const LINE_LENGTH = 15;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

export function ArcherAimLines() {
  const mesh = useMemo(() => {
    // A unit strip lying flat on the ground, starting at the origin and running along +Z.
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, 0.5);
    const mat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false});
    const m = new THREE.InstancedMesh(geo, mat, MAX_LINES);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_LINES; i++) m.setColorAt(i, _c.set('#ef4444'));
    m.frustumCulled = false;
    m.renderOrder = 2;
    m.count = 0;
    return m;
  }, []);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
    [mesh],
  );

  useFrame(() => {
    const aims = archerAims();
    const n = Math.min(MAX_LINES, aims.length);
    for (let i = 0; i < n; i++) {
      const a = aims[i];
      const yaw = Math.atan2(a.ax - a.x, a.az - a.z);
      _q.setFromAxisAngle(_up, yaw);
      _p.set(a.x, 0.06, a.z);
      _s.set(0.5 - 0.3 * a.t, 1, LINE_LENGTH);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _c.set('#ef4444').multiplyScalar(0.6 + 1.2 * a.t));
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return <primitive object={mesh} />;
}
