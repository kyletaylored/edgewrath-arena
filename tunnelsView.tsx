/**
 * Draws the burrow tunnels from tunnels.ts: a dark hole with a deeper middle,
 * ringed by the dirt-and-flagstone rim from modelDecorTunnelRim.ts (one
 * instanced mesh for every tunnel). Until that model is ready, or if it fails
 * its checks, a lip of packed earth and a few loose rocks stand in for it.
 */

import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {StaticInstances, makeModelMaterial, placeMatrix, useCodeModel} from './codeModelKit';
import {DECOR_TUNNEL_RIM} from './modelDecorTunnelRim';
import {TUNNEL_RADIUS, tunnelSpots} from './tunnels';

const ROCKS_PER_TUNNEL = 5;

export function TunnelMouths({arenaR}: {arenaR: number}) {
  const spots = useMemo(() => tunnelSpots(arenaR), [arenaR]);
  const holeRef = useRef<THREE.InstancedMesh>(null);
  const lipRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  // The model's opening is about 0.4 of its width; widen it so the hole shows through a 0.8 m opening.
  const rim = useCodeModel(DECOR_TUNNEL_RIM, 0.5, 2.0);
  const rimMat = useMemo(() => makeModelMaterial({roughness: 0.95}), []);
  useEffect(() => () => rimMat.dispose(), [rimMat]);
  const rimMatrices = useMemo(() => spots.map((s, i) => placeMatrix(s.x, 0, s.z, i * 1.7)), [spots]);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    spots.forEach((s, i) => {
      o.position.set(s.x, 0.03, s.z);
      o.rotation.set(-Math.PI / 2, 0, 0);
      o.scale.set(TUNNEL_RADIUS, TUNNEL_RADIUS, 1);
      o.updateMatrix();
      holeRef.current?.setMatrixAt(i, o.matrix);
      o.position.set(s.x, 0.02, s.z);
      o.rotation.set(Math.PI / 2, 0, 0);
      o.scale.set(TUNNEL_RADIUS + 0.12, TUNNEL_RADIUS + 0.12, 0.55);
      o.updateMatrix();
      lipRef.current?.setMatrixAt(i, o.matrix);
      for (let k = 0; k < ROCKS_PER_TUNNEL; k++) {
        const a = (k / ROCKS_PER_TUNNEL) * Math.PI * 2 + i * 1.7;
        const r = TUNNEL_RADIUS + 0.45 + ((i * 7 + k * 3) % 5) * 0.06;
        const size = 0.16 + ((i + k) % 3) * 0.06;
        o.position.set(s.x + Math.sin(a) * r, size * 0.5, s.z + Math.cos(a) * r);
        o.rotation.set(a, a * 2, 0);
        o.scale.set(size, size * 0.8, size);
        o.updateMatrix();
        rockRef.current?.setMatrixAt(i * ROCKS_PER_TUNNEL + k, o.matrix);
      }
    });
    for (const m of [holeRef.current, lipRef.current, rockRef.current]) if (m) m.instanceMatrix.needsUpdate = true;
  }, [spots, rim]);

  // The hole fades from near-black in the middle to dark earth at the edge.
  const holeGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(1, 28);
    const pos = g.getAttribute('position');
    const colors: number[] = [];
    const inner = new THREE.Color('#0b0705');
    const outer = new THREE.Color('#3a2616');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getY(i));
      c.copy(inner).lerp(outer, Math.min(1, d * d));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, []);

  return (
    <group>
      <instancedMesh ref={holeRef} args={[holeGeo, undefined, spots.length]} receiveShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={1} />
      </instancedMesh>
      {rim ? (
        <StaticInstances geo={rim} material={rimMat} matrices={rimMatrices} />
      ) : (
        <>
          <instancedMesh ref={lipRef} args={[undefined, undefined, spots.length]} castShadow receiveShadow frustumCulled={false}>
            <torusGeometry args={[1, 0.2, 8, 28]} />
            <meshStandardMaterial color="#7a5a3a" roughness={0.95} flatShading />
          </instancedMesh>
          <instancedMesh ref={rockRef} args={[undefined, undefined, spots.length * ROCKS_PER_TUNNEL]} castShadow receiveShadow frustumCulled={false}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#8a7d6b" roughness={0.95} flatShading />
          </instancedMesh>
        </>
      )}
    </group>
  );
}