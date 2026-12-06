/**
 * What the tournament banners hang from: an iron rod tucked under each arch
 * beam on two brackets, with gold knobs on the ends, and a gold dowel weighting
 * the banner's bottom edge. All of them are one instanced mesh, so this is a
 * single draw call for the whole arena.
 *
 * Positions are in the wall segment's own frame, matching the banner in
 * ColosseumEnvironment.tsx (banner top at y 7.45, arch beam underside at 7.65,
 * beam front face at z 0.1).
 */

import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {bake} from '../crowd';
import {box, cyl, sphere} from '../crowdShapes';

const sideways = [0, 0, Math.PI / 2] as [number, number, number];

function makeHangerGeometry() {
  return bake(
    [
      // The rod the banner wraps over.
      {geo: cyl(0.07, 0.07, 1.8, 8), color: '#3f3a36', pos: [0, 7.5, -0.1], rot: sideways},
      // Brackets from the rod up into the beam.
      {geo: box(0.1, 0.34, 0.36), color: '#3f3a36', pos: [-0.62, 7.62, 0.0]},
      {geo: box(0.1, 0.34, 0.36), color: '#3f3a36', pos: [0.62, 7.62, 0.0]},
      // Gold knobs on the rod ends.
      {geo: sphere(0.12, 10, 8), color: '#fbbf24', pos: [-0.92, 7.5, -0.1]},
      {geo: sphere(0.12, 10, 8), color: '#fbbf24', pos: [0.92, 7.5, -0.1]},
      // The weighted bottom edge.
      {geo: cyl(0.05, 0.05, 1.5, 8), color: '#d4a017', pos: [0, 4.27, -0.08], rot: sideways},
    ],
    [0, 0, 0],
  );
}

const _obj = new THREE.Object3D();

export function BannerHangers({segments}: {segments: readonly {x: number; z: number; angle: number; isFrontCutaway: boolean}[]}) {
  const res = useMemo(() => {
    const walls = segments.filter((s) => !s.isFrontCutaway);
    const geo = makeHangerGeometry();
    const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.45, metalness: 0.5});
    const mesh = new THREE.InstancedMesh(geo, mat, walls.length);
    walls.forEach((s, i) => {
      _obj.position.set(s.x, 0, s.z);
      _obj.rotation.set(0, s.angle, 0);
      _obj.updateMatrix();
      mesh.setMatrixAt(i, _obj.matrix);
    });
    mesh.castShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return {mesh, geo, mat};
  }, [segments]);
  useEffect(
    () => () => {
      res.geo.dispose();
      res.mat.dispose();
      res.mesh.dispose();
    },
    [res],
  );
  return <primitive object={res.mesh} />;
}
