/**
 * Breakable props drawn from converted 3D models (modelPropCrate.ts and
 * friends) instead of simple shapes. Each model is decoded once, scaled to
 * its prop's height and stood on the ground, then drawn as one InstancedMesh
 * per kind, with the same hit squash and flash as the shape-built props.
 *
 * A kind whose model fails its checks keeps its shape-built look:
 * breakablesView.tsx skips only the kinds that useBreakableModels has loaded.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {type BreakableKind, breakableProps, breakablesLayoutVersion} from './breakables';
import {type Geometry} from './crowdShapes';
import {type CodeModelData, decodeCodeModel} from './packedModel';
import {PROP_BARREL} from './modelPropBarrel';
import {PROP_CRATE} from './modelPropCrate';
import {PROP_POT} from './modelPropPot';
import {TREASURE_CHEST} from './modelTreasureChest';

/** Which props have a model, and how tall each stands (metres). */
const MODELS: {kind: BreakableKind; model: CodeModelData; height: number}[] = [
  {kind: 'crate', model: PROP_CRATE, height: 1.1},
  {kind: 'barrel', model: PROP_BARREL, height: 1.2},
  {kind: 'pot', model: PROP_POT, height: 1.1},
  {kind: 'chest', model: TREASURE_CHEST, height: 1.05},
];

export type BreakableGeos = ReadonlyMap<BreakableKind, Geometry>;

/** Decodes the prop models once; the map fills in as each one is ready. */
export function useBreakableModels(): BreakableGeos {
  const [geos, setGeos] = useState<BreakableGeos>(() => new Map());
  useEffect(() => {
    let cancelled = false;
    const made: Geometry[] = [];
    for (const m of MODELS) {
      decodeCodeModel(m.model)
        .then((geo) => {
          made.push(geo);
          if (cancelled) return;
          // Scale to the prop's height, centre it, and stand it on the ground.
          geo.computeBoundingBox();
          const box = geo.boundingBox!;
          const k = m.height / Math.max(1e-6, box.max.y - box.min.y);
          geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          geo.scale(k, k, k);
          setGeos((prev) => new Map(prev).set(m.kind, geo));
        })
        .catch((e: Error) => console.warn('[breakableModels]', m.kind, e));
    }
    return () => {
      cancelled = true;
      for (const g of made) g.dispose();
    };
  }, []);
  return geos;
}

const _obj = new THREE.Object3D();
const _white = new THREE.Color(1, 1, 1);
const _flash = new THREE.Color(1.9, 1.9, 1.9);
const _c = new THREE.Color();

export function BreakableModels({version, geos}: {version: number; geos: BreakableGeos}) {
  const material = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, flatShading: true}), []);
  useEffect(() => () => material.dispose(), [material]);
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);

  // The props of each modelled kind, regrouped whenever a new layout is made.
  const groups = useMemo(() => {
    const out: {kind: BreakableKind; geo: Geometry; props: number[]}[] = [];
    for (const [kind, geo] of geos) {
      const props: number[] = [];
      breakableProps.forEach((p, i) => p.kind === kind && props.push(i));
      if (props.length) out.push({kind, geo, props});
    }
    return out;
    // `version` changes with every new layout; breakableProps is mutated in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, geos]);

  useFrame(() => {
    if (breakablesLayoutVersion() !== version) return;
    for (let g = 0; g < groups.length; g++) {
      const mesh = meshRefs.current[g];
      if (!mesh) continue;
      const {props} = groups[g];
      for (let s = 0; s < props.length; s++) {
        const p = breakableProps[props[s]];
        if (!p.alive) {
          _obj.position.set(0, -50, 0);
          _obj.scale.set(0, 0, 0);
        } else {
          // A hit squashes the prop down and out for a moment.
          const k = p.hitFlash / 0.18;
          _obj.position.set(p.x, 0, p.z);
          _obj.scale.set(1 + 0.08 * k, 1 - 0.14 * k, 1 + 0.08 * k);
          mesh.setColorAt(s, k > 0 ? _c.copy(_white).lerp(_flash, k) : _white);
        }
        _obj.rotation.set(0, p.rotY, 0);
        _obj.updateMatrix();
        mesh.setMatrixAt(s, _obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {groups.map((g, i) => (
        <instancedMesh
          key={`${version}-${g.kind}`}
          ref={(m) => {
            meshRefs.current[i] = m;
          }}
          args={[g.geo, material, g.props.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}