/**
 * Ambient particles for the themed arenas, each kind one instanced mesh:
 * - snow: flakes falling and swaying (frost)
 * - leaf: leaves tumbling down (forest)
 * - firefly: glowing specks wandering and blinking (forest)
 * - dust: slow motes in the torchlight (dungeon)
 * They live in a box that follows the camera, wrapping round its edges, so a modest count always fills the view.
 * The Potato quality tier uses fewer.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useQuality} from './quality';
import {softDotTexture} from './arenaShell';
import type {Geometry} from './crowdShapes';
import {createSeededRandom} from './utils';

export type DriftKind = 'snow' | 'leaf' | 'firefly' | 'dust';

const BOX_X = 46;
const BOX_Z = 40;
const TOP = 11;

interface Mote {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  spin: number;
  size: number;
}

const _o = new THREE.Object3D();
const _c = new THREE.Color();

function wrap(v: number, center: number, span: number) {
  const d = v - center + span / 2;
  return center - span / 2 + (((d % span) + span) % span);
}

export function ArenaDrift({kind, count, colors}: {kind: DriftKind; count: number; colors: string[]}) {
  const potato = useQuality().tier === 'potato';
  const n = Math.max(1, Math.round(count * (potato ? 0.45 : 1)));
  const ref = useRef<THREE.InstancedMesh>(null);

  const built = useMemo(() => {
    const rng = createSeededRandom(kind.length * 977 + n);
    const motes: Mote[] = Array.from({length: n}, () => ({
      x: (rng() - 0.5) * BOX_X,
      y: kind === 'dust' || kind === 'firefly' ? 0.6 + rng() * 5 : rng() * TOP,
      z: (rng() - 0.5) * BOX_Z,
      speed: 0.6 + rng() * 0.8,
      phase: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 4,
      size: 0.7 + rng() * 0.6,
    }));
    let geometry: Geometry;
    let material: THREE.Material;
    if (kind === 'leaf') {
      geometry = new THREE.CircleGeometry(0.16, 5);
      geometry.scale(1, 0.55, 1);
      material = new THREE.MeshLambertMaterial({side: THREE.DoubleSide});
    } else if (kind === 'snow') {
      geometry = new THREE.IcosahedronGeometry(0.07, 0);
      material = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.9});
    } else {
      geometry = new THREE.PlaneGeometry(1, 1);
      material = new THREE.MeshBasicMaterial({
        map: softDotTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: kind === 'dust',
        fog: kind === 'dust',
      });
    }
    return {motes, geometry, material};
  }, [kind, n]);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    built.motes.forEach((m, i) => mesh.setColorAt(i, _c.set(colors[i % colors.length])));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [built, colors]);

  useEffect(
    () => () => {
      built.geometry.dispose();
      built.material.dispose();
    },
    [built],
  );

  useFrame(({camera, clock}, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(0.1, delta);
    const t = clock.getElapsedTime();
    // The camera sits behind and above the hero (toward +z), so centre the box a little ahead of it.
    const cx = camera.position.x;
    const cz = camera.position.z - 12;
    for (let i = 0; i < built.motes.length; i++) {
      const m = built.motes[i];
      let s = m.size;
      if (kind === 'snow') {
        m.y -= dt * m.speed * 1.4;
        m.x += Math.sin(t * 0.9 + m.phase) * dt * 0.5;
        if (m.y < 0) m.y += TOP;
        _o.rotation.set(0, 0, 0);
      } else if (kind === 'leaf') {
        m.y -= dt * m.speed * 0.9;
        m.x += Math.sin(t * 1.3 + m.phase) * dt * 1.1;
        m.z += Math.cos(t * 0.8 + m.phase) * dt * 0.4;
        if (m.y < 0.05) m.y += TOP;
        _o.rotation.set(t * m.spin + m.phase, t * m.spin * 0.7, m.phase);
      } else {
        m.x += Math.sin(t * 0.5 * m.speed + m.phase) * dt * 0.6;
        m.z += Math.cos(t * 0.4 * m.speed + m.phase * 1.3) * dt * 0.6;
        m.y += Math.sin(t * 0.7 + m.phase) * dt * 0.25;
        _o.quaternion.copy(camera.quaternion);
        if (kind === 'firefly') s *= 0.35 * Math.max(0, Math.sin(t * 1.7 * m.speed + m.phase) * 0.8 + 0.4);
        else s *= 0.16;
      }
      m.x = wrap(m.x, cx, BOX_X);
      m.z = wrap(m.z, cz, BOX_Z);
      _o.position.set(m.x, m.y, m.z);
      _o.scale.setScalar(s);
      _o.updateMatrix();
      mesh.setMatrixAt(i, _o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[built.geometry, built.material, n]} frustumCulled={false} renderOrder={kind === 'firefly' ? 11 : 0} />;
}
