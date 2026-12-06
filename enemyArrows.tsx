/**
 * Skeleton archers' arrows: a pool of real arrows (shaft, head and fletching)
 * that fly in a shallow arc with a faint trail and stick in the ground for a
 * moment when they miss.
 *
 * The arc is only for show. Hits are checked flat on the ground plane with the
 * same radius and life as the old round shots, so dodging works as before.
 *
 * Game.tsx calls `spawnEnemyArrow` (through kindFx.arrow), `stepEnemyArrows`
 * once a frame in section 5, `clearEnemyArrows` when a stage starts, and draws
 * <EnemyArrows />.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {breakableBlocks} from './breakables';
import {bake} from './crowd';
import {box, cone, cyl, HALF_PI} from './crowdShapes';

const MAX_ARROWS = 40;
/** Seconds of flight; the same life the round shots had. */
const FLIGHT = 1.3;
/** Hit radius of the arrow, plus the reach of the hero or Sir Bumbles. */
const HIT_R = 0.3;
const BODY_R = 0.6;
/** Release height, landing height, and how high the arc rises above the straight line. */
const Y0 = 1.25;
const Y1 = 0.22;
const ARC = 1.1;
/** How long a missed arrow stays stuck, and the fade at the end of that. */
const STUCK_TIME = 1.4;
const FADE = 0.35;
const TRAIL_LEN = 1.3;
/** Drawn a little larger than life so it reads from the game camera. */
const ARROW_SCALE = 1.25;

interface Arrow {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  dmg: number;
  age: number;
  /** Seconds left stuck in the ground or a prop; 0 while flying. */
  stuck: number;
  pitch: number;
}

const arrows: Arrow[] = Array.from({length: MAX_ARROWS}, () => ({
  active: false,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vz: 0,
  dmg: 0,
  age: 0,
  stuck: 0,
  pitch: 0,
}));

/** Height along the arc at flight fraction s (0 to 1). */
const arcY = (s: number) => Y0 + (Y1 - Y0) * s + 4 * ARC * s * (1 - s);
/** Climb rate along the arc, per second of flight. */
const arcRise = (s: number) => (Y1 - Y0 + 4 * ARC * (1 - 2 * s)) / FLIGHT;

export function spawnEnemyArrow(x: number, z: number, vx: number, vz: number, dmg: number) {
  // Reuse a free arrow, or else the one stuck in the ground the longest.
  let a = arrows.find((it) => !it.active);
  if (!a) {
    a = arrows.reduce((best, it) => (it.stuck > 0 && (best.stuck === 0 || it.stuck < best.stuck) ? it : best), arrows[0]);
    if (a.stuck === 0) return;
  }
  a.active = true;
  a.x = x;
  a.z = z;
  a.y = Y0;
  a.vx = vx;
  a.vz = vz;
  a.dmg = dmg;
  a.age = 0;
  a.stuck = 0;
  a.pitch = Math.atan2(arcRise(0), Math.hypot(vx, vz));
}

export function clearEnemyArrows() {
  for (const a of arrows) a.active = false;
}

type Body = {x: number; z: number};
type Puff = (x: number, y: number, z: number, color: string, count: number, speed: number, size: number) => void;

/**
 * Moves the arrows and checks them against props, the hero and Sir Bumbles
 * (when `ally` is given and standing).
 */
export function stepEnemyArrows(
  dt: number,
  arenaR: number,
  hero: Body,
  ally: (Body & {active: boolean; hp: number}) | null,
  hitHero: (dmg: number) => void,
  hitAlly: (dmg: number) => void,
  puff: Puff,
) {
  for (const a of arrows) {
    if (!a.active) continue;
    if (a.stuck > 0) {
      a.stuck -= dt;
      if (a.stuck <= 0) a.active = false;
      continue;
    }
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    a.age += dt;
    const s = Math.min(1, a.age / FLIGHT);
    a.y = arcY(s);
    a.pitch = Math.atan2(arcRise(s), Math.hypot(a.vx, a.vz));
    if (Math.hypot(a.x, a.z) > arenaR + 0.5) {
      a.active = false;
    } else if (a.age >= FLIGHT) {
      // A miss: the arrow digs into the sand, tipped down.
      a.stuck = STUCK_TIME;
      a.pitch = -0.6;
      a.y = Y1;
      puff(a.x, 0.15, a.z, '#d6b98c', 4, 2, 0.1);
    } else if (breakableBlocks(a.x, a.z, HIT_R, a.dmg)) {
      // Props in the way soak it up (so pillars work as cover); it stays stuck in the prop for a moment.
      a.stuck = STUCK_TIME * 0.7;
      puff(a.x, a.y, a.z, '#e7d3b1', 4, 3, 0.13);
    } else if (Math.hypot(hero.x - a.x, hero.z - a.z) <= HIT_R + BODY_R) {
      hitHero(a.dmg);
      a.active = false;
    } else if (ally && ally.active && ally.hp > 0 && Math.hypot(ally.x - a.x, ally.z - a.z) <= HIT_R + BODY_R) {
      hitAlly(a.dmg);
      a.active = false;
    }
  }
}

/** One arrow, pointing along +Z and centred on its balance point: bone shaft, iron head, red and cream fletching. */
function makeArrowGeometry() {
  const along = [HALF_PI, 0, 0] as [number, number, number];
  return bake(
    [
      {geo: cyl(0.035, 0.035, 0.95, 6), color: '#e8dcc0', pos: [0, 0, 0], rot: along},
      {geo: cone(0.1, 0.24, 6), color: '#6b7280', pos: [0, 0, 0.57], rot: along},
      {geo: cyl(0.06, 0.04, 0.06, 6), color: '#4b5563', pos: [0, 0, 0.45], rot: along},
      {geo: box(0.26, 0.02, 0.24), color: '#dc2626', pos: [0, 0, -0.36]},
      {geo: box(0.02, 0.26, 0.24), color: '#f5f0e1', pos: [0, 0, -0.36]},
    ],
    [0, 0, 0],
  );
}

const _obj = new THREE.Object3D();
_obj.rotation.order = 'YXZ';

export function EnemyArrows() {
  const arrowRef = useRef<THREE.InstancedMesh>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);
  const res = useMemo(() => {
    const trailGeo = new THREE.BoxGeometry(1, 1, 1);
    // The trail streams out behind the arrow (along -Z from its centre).
    trailGeo.translate(0, 0, -0.95);
    return {
      arrowGeo: makeArrowGeometry(),
      arrowMat: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6}),
      trailGeo,
      trailMat: new THREE.MeshBasicMaterial({color: '#fff7e0', transparent: true, opacity: 0.32, depthWrite: false}),
    };
  }, []);
  useEffect(
    () => () => {
      res.arrowGeo.dispose();
      res.arrowMat.dispose();
      res.trailGeo.dispose();
      res.trailMat.dispose();
    },
    [res],
  );

  useFrame(() => {
    const am = arrowRef.current;
    const tm = trailRef.current;
    if (!am || !tm) return;
    for (let i = 0; i < MAX_ARROWS; i++) {
      const a = arrows[i];
      if (!a.active) {
        _obj.position.set(0, -50, 0);
        _obj.scale.set(0, 0, 0);
        _obj.updateMatrix();
        am.setMatrixAt(i, _obj.matrix);
        tm.setMatrixAt(i, _obj.matrix);
        continue;
      }
      // Stuck arrows shrink away at the end instead of popping out.
      const k = (a.stuck > 0 ? Math.min(1, a.stuck / FADE) : 1) * ARROW_SCALE;
      _obj.position.set(a.x, a.y, a.z);
      _obj.rotation.set(-a.pitch, Math.atan2(a.vx, a.vz), 0);
      _obj.scale.set(k, k, k);
      _obj.updateMatrix();
      am.setMatrixAt(i, _obj.matrix);
      if (a.stuck > 0) {
        _obj.scale.set(0, 0, 0);
      } else {
        // The trail grows in over the first moments of flight.
        _obj.scale.set(0.05, 0.05, TRAIL_LEN * Math.min(1, a.age / 0.15));
      }
      _obj.position.set(a.x, a.y, a.z);
      _obj.updateMatrix();
      tm.setMatrixAt(i, _obj.matrix);
    }
    am.instanceMatrix.needsUpdate = true;
    tm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={arrowRef} args={[res.arrowGeo, res.arrowMat, MAX_ARROWS]} castShadow frustumCulled={false} />
      <instancedMesh ref={trailRef} args={[res.trailGeo, res.trailMat, MAX_ARROWS]} frustumCulled={false} />
    </group>
  );
}
