/**
 * Draws the breakable props from breakables.ts. Each prop is built from a few
 * simple parts; every (shape, material) pair is one InstancedMesh, so the whole
 * set costs about a dozen draw calls however many props there are.
 *
 * Hit props squash and flash; broken ones are hidden. Game.tsx puffs out the
 * debris with its own particle pool.
 */

import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {BreakableModels, useBreakableModels} from './breakableModels';
import {type BreakableKind, breakableProps, breakablesLayoutVersion} from './breakables';

type ShapeKey = 'box' | 'cyl' | 'sphere' | 'rock' | 'gem';
type MatKey = 'wood' | 'woodDark' | 'iron' | 'clay' | 'stone' | 'gold' | 'crystal' | 'column';

interface Part {
  shape: ShapeKey;
  mat: MatKey;
  /** Offset from the prop's base, in the prop's own frame. */
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
}

/** What each prop is made of. */
const PARTS: Record<BreakableKind, Part[]> = {
  crate: [
    {shape: 'box', mat: 'wood', pos: [0, 0.55, 0], scale: [1.1, 1.1, 1.1]},
    {shape: 'box', mat: 'woodDark', pos: [0, 0.55, 0], scale: [1.16, 0.18, 1.16]},
    {shape: 'box', mat: 'woodDark', pos: [0, 0.55, 0], scale: [0.18, 1.16, 1.16]},
  ],
  barrel: [
    {shape: 'cyl', mat: 'wood', pos: [0, 0.6, 0], scale: [0.6, 1.2, 0.6]},
    {shape: 'cyl', mat: 'iron', pos: [0, 0.3, 0], scale: [0.64, 0.1, 0.64]},
    {shape: 'cyl', mat: 'iron', pos: [0, 0.9, 0], scale: [0.64, 0.1, 0.64]},
  ],
  pot: [
    {shape: 'sphere', mat: 'clay', pos: [0, 0.45, 0], scale: [0.55, 0.5, 0.55]},
    {shape: 'cyl', mat: 'clay', pos: [0, 0.92, 0], scale: [0.3, 0.22, 0.3]},
  ],
  chest: [
    {shape: 'box', mat: 'woodDark', pos: [0, 0.35, 0], scale: [1.3, 0.7, 0.85]},
    {shape: 'cyl', mat: 'wood', pos: [0, 0.72, 0], scale: [0.42, 1.3, 0.42], rot: [0, 0, Math.PI / 2]},
    {shape: 'box', mat: 'gold', pos: [0, 0.55, 0], scale: [0.14, 0.9, 0.9]},
    {shape: 'box', mat: 'gold', pos: [0, 0.55, -0.44], scale: [0.22, 0.24, 0.06]},
  ],
  goldVein: [
    {shape: 'rock', mat: 'stone', pos: [0, 0.6, 0], scale: [1.15, 0.85, 1.0]},
    {shape: 'gem', mat: 'gold', pos: [0.45, 1.0, 0.25], scale: [0.32, 0.4, 0.32]},
    {shape: 'gem', mat: 'gold', pos: [-0.35, 0.9, 0.45], scale: [0.26, 0.32, 0.26]},
    {shape: 'gem', mat: 'gold', pos: [0.05, 1.3, -0.3], scale: [0.3, 0.36, 0.3]},
  ],
  crystal: [
    {shape: 'rock', mat: 'stone', pos: [0, 0.3, 0], scale: [1.0, 0.45, 0.9]},
    {shape: 'gem', mat: 'crystal', pos: [0, 1.2, 0], scale: [0.4, 1.1, 0.4]},
    {shape: 'gem', mat: 'crystal', pos: [0.5, 0.9, 0.2], scale: [0.28, 0.7, 0.28], rot: [0, 0, -0.45]},
    {shape: 'gem', mat: 'crystal', pos: [-0.45, 0.85, -0.2], scale: [0.26, 0.65, 0.26], rot: [0.2, 0, 0.5]},
  ],
  pillar: [
    {shape: 'box', mat: 'stone', pos: [0, 0.2, 0], scale: [2.0, 0.4, 2.0]},
    {shape: 'cyl', mat: 'column', pos: [0, 1.5, 0], scale: [0.85, 2.6, 0.85]},
    {shape: 'box', mat: 'column', pos: [0, 2.9, 0], scale: [1.9, 0.3, 1.9], rot: [0, 0, 0.08]},
  ],
};

const makeShapes = (): Record<ShapeKey, THREE.BufferGeometry> => ({
  box: new THREE.BoxGeometry(1, 1, 1),
  // Unit-height cylinders and spheres of radius 1, so the scales above read as sizes.
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  sphere: new THREE.SphereGeometry(1, 12, 10),
  rock: new THREE.DodecahedronGeometry(0.8, 0),
  gem: new THREE.OctahedronGeometry(0.7, 0),
});

const makeMaterials = (): Record<MatKey, THREE.MeshStandardMaterial> => ({
  wood: new THREE.MeshStandardMaterial({color: '#b7792d', roughness: 0.85}),
  woodDark: new THREE.MeshStandardMaterial({color: '#7a4a1c', roughness: 0.85}),
  iron: new THREE.MeshStandardMaterial({color: '#57534e', roughness: 0.55, metalness: 0.4}),
  clay: new THREE.MeshStandardMaterial({color: '#c2410c', roughness: 0.8}),
  stone: new THREE.MeshStandardMaterial({color: '#8a7d6b', roughness: 0.95, flatShading: true}),
  gold: new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#b45309',
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.6,
    flatShading: true,
  }),
  crystal: new THREE.MeshStandardMaterial({
    color: '#a78bfa',
    emissive: '#6d28d9',
    emissiveIntensity: 0.45,
    roughness: 0.2,
    flatShading: true,
  }),
  column: new THREE.MeshStandardMaterial({color: '#b89b78', roughness: 0.85}),
});

interface Batch {
  key: string;
  shape: ShapeKey;
  mat: MatKey;
  /** For each instance: the prop index and the part it draws. */
  slots: {prop: number; part: Part}[];
}

const _obj = new THREE.Object3D();
const _part = new THREE.Object3D();
const _white = new THREE.Color(1, 1, 1);
const _flash = new THREE.Color(1.9, 1.9, 1.9);
const _c = new THREE.Color();

export const BreakablesView = React.memo(function BreakablesView({version}: {version: number}) {
  const shapes = useMemo(makeShapes, []);
  const materials = useMemo(makeMaterials, []);
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  // Kinds drawn from a 3D model (breakableModels.tsx) skip their simple-shape parts here.
  const models = useBreakableModels();

  // Regroup every part by (shape, material) whenever a new layout is made.
  const batches = useMemo(() => {
    const map = new Map<string, Batch>();
    breakableProps.forEach((p, i) => {
      if (models.has(p.kind)) return;
      for (const part of PARTS[p.kind]) {
        const key = `${part.shape}:${part.mat}`;
        let b = map.get(key);
        if (!b) {
          b = {key, shape: part.shape, mat: part.mat, slots: []};
          map.set(key, b);
        }
        b.slots.push({prop: i, part});
      }
    });
    return [...map.values()];
    // `version` changes with every new layout; breakableProps is mutated in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, models]);

  useFrame(() => {
    if (breakablesLayoutVersion() !== version) return;
    for (let b = 0; b < batches.length; b++) {
      const mesh = meshRefs.current[b];
      if (!mesh) continue;
      const {slots} = batches[b];
      for (let s = 0; s < slots.length; s++) {
        const {prop, part} = slots[s];
        const p = breakableProps[prop];
        if (!p.alive) {
          _obj.position.set(0, -50, 0);
          _obj.scale.set(0, 0, 0);
          _obj.rotation.set(0, 0, 0);
          _obj.updateMatrix();
          mesh.setMatrixAt(s, _obj.matrix);
          continue;
        }
        // A hit squashes the prop down and out for a moment.
        const k = p.hitFlash / 0.18;
        const squash = 1 - 0.14 * k;
        const bulge = 1 + 0.08 * k;
        // Damaged pillars lean a little more as they weaken.
        const lean = p.kind === 'pillar' ? (1 - p.hp / p.maxHp) * 0.08 : 0;
        _obj.position.set(p.x, 0, p.z);
        _obj.rotation.set(lean, p.rotY, 0);
        _obj.scale.set(bulge, squash, bulge);
        _obj.updateMatrix();
        _part.position.set(part.pos[0], part.pos[1], part.pos[2]);
        _part.scale.set(part.scale[0], part.scale[1], part.scale[2]);
        if (part.rot) _part.rotation.set(part.rot[0], part.rot[1], part.rot[2]);
        else _part.rotation.set(0, 0, 0);
        _part.updateMatrix();
        _part.matrix.premultiply(_obj.matrix);
        mesh.setMatrixAt(s, _part.matrix);
        mesh.setColorAt(s, k > 0 ? _c.copy(_white).lerp(_flash, k) : _white);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <BreakableModels version={version} geos={models} />
      {batches.map((b, i) => (
        <instancedMesh
          key={`${version}-${b.key}`}
          ref={(m) => {
            meshRefs.current[i] = m;
          }}
          args={[shapes[b.shape], materials[b.mat], b.slots.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
});