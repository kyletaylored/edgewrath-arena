/**
 * The Rogue's thrown blades and bolts: Shadow Blink's blades and the Fan of
 * Knives are drawn as small daggers flying point first, and the Whisper
 * Crossbow's and the Sleepy Blowgun's shots as bolts with green fletching,
 * instead of the round shot.
 *
 * Shots are found by colour, like the tomahawks in tomahawkShots.tsx, so the
 * fight code needs no extra fields. Game.tsx hides the round shot for them
 * (`isRogueShot`) and draws <RogueShots shots={...} /> with its projectile pool.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {WEAPONS} from './constants';
import {bake, createMaterials} from './crowd';
import {box, cone, cyl, type Geometry, type MaterialKey, type Part, sphere} from './crowdShapes';
import {shiv} from './heroWeaponParts';

/** The colour Shadow Blink gives its blades (Game.tsx). */
export const BLINK_BLADE = '#34d399';

const DAGGER_COLORS = [BLINK_BLADE, WEAPONS.knife_fan.accentColor];
const BOLT_COLORS = [WEAPONS.hand_crossbow.accentColor, WEAPONS.blowgun.accentColor];

const MAX_EACH = 40;
/** Drawn larger than the dagger in hand so they read from the game camera. */
const DAGGER_SIZE = 1.5;
const BOLT_SIZE = 1.35;
/** A gentle roll as they fly, turns per second, so the flat blade catches the light. */
const ROLL = 1.5 * Math.PI * 2;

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

function isDagger(p: Shot) {
  return p.fromPlayer && DAGGER_COLORS.includes(p.color);
}

function isBolt(p: Shot) {
  return p.fromPlayer && BOLT_COLORS.includes(p.color);
}

export function isRogueShot(p: Shot) {
  return isDagger(p) || isBolt(p);
}

/** A crossbow bolt along +Y: wooden shaft, steel head, two crossed vanes at the tail. */
function boltParts(): Part[] {
  const vane = '#34d399';
  return [
    {geo: cyl(0.022, 0.022, 0.72, 6), color: '#8a5530', pos: [0, 0, 0]},
    {geo: cone(0.055, 0.16, 4), color: '#dde3ea', mat: 'metal', pos: [0, 0.43, 0]},
    {geo: cyl(0.03, 0.03, 0.04, 6), color: '#b8c0ca', mat: 'metal', pos: [0, 0.34, 0]},
    {geo: box(0.13, 0.17, 0.012), color: vane, pos: [0, -0.27, 0]},
    {geo: box(0.012, 0.17, 0.13), color: vane, pos: [0, -0.27, 0]},
    {geo: sphere(0.026, 6, 4), color: '#6b3f22', pos: [0, -0.36, 0]},
  ];
}

/** One mesh per material, pointing along +Z with the flat faces up and the middle at the origin. */
function makeGeometries(parts: Part[], midY: number) {
  const out: {geometry: Geometry; key: MaterialKey}[] = [];
  for (const key of ['body', 'metal'] as MaterialKey[]) {
    const list = parts.filter((p) => (p.mat ?? 'body') === key);
    if (!list.length) continue;
    const geometry = bake(list, [0, midY, 0]);
    // Modelled up +Y with the flat faces on ±Z; a quarter turn about X points it along +Z, flat side up.
    geometry.rotateX(Math.PI / 2);
    out.push({geometry, key});
  }
  return out;
}

const _obj = new THREE.Object3D();
// Turn to the flight direction first, then roll about it.
_obj.rotation.order = 'YXZ';

export function RogueShots({shots}: {shots: Shot[]}) {
  const daggerRefs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const boltRefs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const res = useMemo(() => {
    const materials = createMaterials();
    return {dagger: makeGeometries(shiv(1).parts, 0.22), bolt: makeGeometries(boltParts(), 0), materials};
  }, []);
  useEffect(
    () => () => {
      for (const g of [...res.dagger, ...res.bolt]) g.geometry.dispose();
      for (const m of Object.values(res.materials)) m.dispose();
    },
    [res],
  );

  useFrame(() => {
    let nd = 0;
    let nb = 0;
    for (let i = 0; i < shots.length; i++) {
      const p = shots[i];
      if (!p.active) continue;
      const dagger = isDagger(p);
      if (!dagger && !isBolt(p)) continue;
      if (dagger ? nd >= MAX_EACH : nb >= MAX_EACH) continue;
      _obj.position.set(p.x, p.y, p.z);
      _obj.rotation.set(0, Math.atan2(p.vx, p.vz), dagger ? p.life * ROLL * 0.25 : p.life * ROLL);
      _obj.scale.setScalar(dagger ? DAGGER_SIZE : BOLT_SIZE);
      _obj.updateMatrix();
      for (const m of dagger ? daggerRefs.current : boltRefs.current) m?.setMatrixAt(dagger ? nd : nb, _obj.matrix);
      if (dagger) nd++;
      else nb++;
    }
    for (const [list, n] of [[daggerRefs.current, nd], [boltRefs.current, nb]] as const) {
      for (const m of list) {
        if (!m) continue;
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const meshes = (geos: typeof res.dagger, refs: typeof daggerRefs) =>
    geos.map((g, i) => (
      <instancedMesh
        key={g.key}
        ref={(el) => {
          refs.current[i] = el;
        }}
        args={[g.geometry, res.materials[g.key], MAX_EACH]}
        castShadow
        frustumCulled={false}
      />
    ));

  return (
    <group>
      {meshes(res.dagger, daggerRefs)}
      {meshes(res.bolt, boltRefs)}
    </group>
  );
}
