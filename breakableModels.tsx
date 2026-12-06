/**
 * Breakable props drawn from converted 3D models (modelPropCrate.ts and
 * friends) instead of simple shapes. Each model is decoded once, scaled to
 * its prop's height and stood on the ground, then drawn as one InstancedMesh
 * per kind, with the same hit squash and flash as the shape-built props.
 *
 * Gold veins and crystals keep their glow: their gold or violet faces are
 * split out by vertex colour and drawn as a second InstancedMesh with a
 * glowing material.
 *
 * A kind whose model fails its checks keeps its shape-built look:
 * breakablesView.tsx skips only the kinds that useBreakableModels has loaded.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {type BreakableKind, breakableProps, breakablesLayoutVersion} from './breakables';
import {type ColourTest, fitCodeModel, makeModelMaterial, splitByColour} from './codeModelKit';
import {type Geometry} from './crowdShapes';
import {type CodeModelData, decodeCodeModel} from './packedModel';
import {PROP_BARREL} from './modelPropBarrel';
import {PROP_CRATE} from './modelPropCrate';
import {PROP_CRYSTAL} from './modelPropCrystal';
import {PROP_GOLD_VEIN} from './modelPropGoldVein';
import {PROP_PILLAR} from './modelPropPillar';
import {PROP_POT} from './modelPropPot';
import {TREASURE_CHEST} from './modelTreasureChest';

type Glow = 'gold' | 'crystal';

/** Which faces glow: the solid-gold nuggets, and the violet crystals. */
const GLOW_FACES: Record<Glow, ColourTest> = {
  gold: (h, s, v) => h >= 15 && h <= 60 && s >= 0.6 && v >= 0.5,
  crystal: (h, s) => h >= 200 && h <= 330 && s >= 0.15,
};

/** Which props have a model, and how tall each stands (metres). */
const MODELS: {kind: BreakableKind; model: CodeModelData; height: number; glow?: Glow}[] = [
  {kind: 'crate', model: PROP_CRATE, height: 1.1},
  {kind: 'barrel', model: PROP_BARREL, height: 1.2},
  {kind: 'pot', model: PROP_POT, height: 1.1},
  {kind: 'chest', model: TREASURE_CHEST, height: 1.05},
  {kind: 'goldVein', model: PROP_GOLD_VEIN, height: 1.6, glow: 'gold'},
  {kind: 'crystal', model: PROP_CRYSTAL, height: 2.4, glow: 'crystal'},
  {kind: 'pillar', model: PROP_PILLAR, height: 3.2},
];

/** A prop's model: its plain faces, and its glowing faces if it has any. */
export interface BreakableGeo {
  body: Geometry;
  glow: Geometry | null;
  glowKind?: Glow;
}

export type BreakableGeos = ReadonlyMap<BreakableKind, BreakableGeo>;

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
          fitCodeModel(geo, m.height);
          let entry: BreakableGeo = {body: geo, glow: null};
          if (m.glow) {
            const {match, rest} = splitByColour(geo, GLOW_FACES[m.glow]);
            made.push(match, rest);
            entry = {body: rest, glow: match, glowKind: m.glow};
          }
          setGeos((prev) => new Map(prev).set(m.kind, entry));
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
  const materials = useMemo(
    () => ({
      body: makeModelMaterial(),
      // The same glow as the old shape-built gold and crystal.
      gold: makeModelMaterial({emissive: '#b45309', emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.45}),
      crystal: makeModelMaterial({emissive: '#6d28d9', emissiveIntensity: 0.6, roughness: 0.2}),
    }),
    [],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const glowRefs = useRef<(THREE.InstancedMesh | null)[]>([]);

  // The props of each modelled kind, regrouped whenever a new layout is made.
  const groups = useMemo(() => {
    const out: {kind: BreakableKind; geo: BreakableGeo; props: number[]}[] = [];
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
      const glow = glowRefs.current[g];
      const {props} = groups[g];
      for (let s = 0; s < props.length; s++) {
        const p = breakableProps[props[s]];
        let lean = 0;
        if (!p.alive) {
          _obj.position.set(0, -50, 0);
          _obj.scale.set(0, 0, 0);
        } else {
          // A hit squashes the prop down and out for a moment.
          const k = p.hitFlash / 0.18;
          _obj.position.set(p.x, 0, p.z);
          _obj.scale.set(1 + 0.08 * k, 1 - 0.14 * k, 1 + 0.08 * k);
          _c.copy(_white);
          if (k > 0) _c.lerp(_flash, k);
          mesh.setColorAt(s, _c);
          glow?.setColorAt(s, _c);
          // Damaged pillars lean a little more as they weaken.
          if (p.kind === 'pillar') lean = (1 - p.hp / p.maxHp) * 0.08;
        }
        _obj.rotation.set(lean, p.rotY, 0);
        _obj.updateMatrix();
        mesh.setMatrixAt(s, _obj.matrix);
        glow?.setMatrixAt(s, _obj.matrix);
      }
      for (const m of [mesh, glow]) {
        if (!m) continue;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {groups.map((g, i) => (
        <React.Fragment key={`${version}-${g.kind}`}>
          <instancedMesh
            ref={(m) => {
              meshRefs.current[i] = m;
            }}
            args={[g.geo.body, materials.body, g.props.length]}
            castShadow
            receiveShadow
            frustumCulled={false}
          />
          {g.geo.glow && g.geo.glowKind ? (
            <instancedMesh
              ref={(m) => {
                glowRefs.current[i] = m;
              }}
              args={[g.geo.glow, materials[g.geo.glowKind], g.props.length]}
              castShadow
              frustumCulled={false}
            />
          ) : null}
        </React.Fragment>
      ))}
    </group>
  );
}
