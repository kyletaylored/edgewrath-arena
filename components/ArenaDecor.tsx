/**
 * The colosseum's wall decor from converted 3D models: a tall column at the
 * end of every wall segment, a tournament banner hanging under every arch,
 * the grand gate in the middle of the back wall with a statue either side,
 * and weapon racks against the side walls.
 *
 * Each model is decoded once and every copy of it is one instanced mesh, so
 * the whole set is seven draw calls. ColosseumEnvironment.tsx keeps its old
 * column and banner shapes until the matching model is ready (and for good if
 * one fails its checks); the gate, statues and racks are new, so without
 * their model they are simply left out.
 *
 * Positions are in each wall segment's own frame (as in
 * ColosseumEnvironment.tsx): +x along the wall, +z outward, so -z faces the
 * arena. The parapet's arena-side face is at z -0.3, the arch beam's at z 0.1
 * with its underside at y 7.65.
 */

import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {type Geometry} from '../crowdShapes';
import {type Matrix, StaticInstances, makeModelMaterial, placeMatrix, splitByColour, useCodeModel} from '../codeModelKit';
import {DECOR_BANNER} from '../modelDecorBanner';
import {DECOR_COLUMN} from '../modelDecorColumn';
import {DECOR_GATE} from '../modelDecorGate';
import {DECOR_STATUE} from '../modelDecorStatue';
import {DECOR_WEAPON_RACK} from '../modelDecorWeaponRack';
import {tunnelSpots} from '../tunnels';

export interface DecorSegment {
  i: number;
  x: number;
  z: number;
  angle: number;
  segLen: number;
  bannerColor: string;
  isFrontCutaway: boolean;
}

export interface ArenaDecorModels {
  column: Geometry | null;
  /** The banner's off-white cloth (tinted per team) and its gold trim and swords (left as they are). */
  banner: {cloth: Geometry; trim: Geometry} | null;
  gate: Geometry | null;
  statue: Geometry | null;
  rack: Geometry | null;
}

/** Decodes the decor models once; each stays null until it is ready. */
export function useArenaDecor(): ArenaDecorModels {
  // The model column is stockier than the old one; 0.55 brings it back to the old width.
  const column = useCodeModel(DECOR_COLUMN, 8.4, 0.55);
  const bannerGeo = useCodeModel(DECOR_BANNER, 3.4);
  const gate = useCodeModel(DECOR_GATE, 6.0);
  const statue = useCodeModel(DECOR_STATUE, 3.5);
  const rack = useCodeModel(DECOR_WEAPON_RACK, 1.8);
  // The cloth is the pale, unsaturated faces; everything else keeps its own colour.
  const banner = useMemo(() => {
    if (!bannerGeo) return null;
    const {match, rest} = splitByColour(bannerGeo, (_h, s, v) => s < 0.3 && v > 0.5);
    return {cloth: match, trim: rest};
  }, [bannerGeo]);
  useEffect(
    () => () => {
      banner?.cloth.dispose();
      banner?.trim.dispose();
    },
    [banner],
  );
  return {column, banner, gate, statue, rack};
}

/** The wall segment in the middle of the back wall, opposite the camera, where the gate stands. */
export function gateSegment(count: number) {
  return Math.round(count / 2) % count;
}

/** Half the width the gate's segment leaves open in its parapet, so the door shows down to the ground. */
export const GATE_OPENING = 2.5;

/** Turns that face each model's front toward the arena (segment -z). */
const FACE_ARENA_FROM_MINUS_X = -Math.PI / 2;
const FACE_ARENA_FROM_PLUS_X = Math.PI / 2;

/** Gate and statue spots in the gate segment's frame. The gate's face is flush with the arena edge. */
const GATE_Z = 0.88;
const STATUE_X = 4.0;
const STATUE_Z = -0.6;
/** Weapon racks stand with their backs to the parapet, a little to one side of the segment's middle. */
const RACK_X = 2.6;
const RACK_Z = -0.84;
/** How far a rack keeps from a tunnel's centre, so the rim and the horde coming out stay clear. */
const RACK_TUNNEL_CLEAR = 3.6;

const _seg = new THREE.Matrix4();
const _rot = new THREE.Matrix4();

/** A matrix in a wall segment's frame, turned into the arena's frame. */
function inSegment(seg: DecorSegment, x: number, y: number, z: number, rotY: number) {
  _seg.makeRotationY(seg.angle).setPosition(seg.x, 0, seg.z);
  return _rot.copy(_seg).multiply(placeMatrix(x, y, z, rotY)).clone();
}

/** Where a point in a segment's frame lands in the arena. */
function segmentPoint(seg: DecorSegment, x: number, z: number) {
  const c = Math.cos(seg.angle);
  const s = Math.sin(seg.angle);
  return {x: seg.x + x * c + z * s, z: seg.z - x * s + z * c};
}

export function ArenaDecor({
  segments,
  models,
  gateSeg,
  arenaR,
}: {
  segments: readonly DecorSegment[];
  models: ArenaDecorModels;
  gateSeg: number;
  arenaR: number;
}) {
  const material = useMemo(() => makeModelMaterial(), []);
  const cloth = useMemo(() => makeModelMaterial({roughness: 0.85, side: THREE.DoubleSide}), []);
  useEffect(
    () => () => {
      material.dispose();
      cloth.dispose();
    },
    [material, cloth],
  );

  const layout = useMemo(() => {
    const walls = segments.filter((s) => !s.isFrontCutaway);
    const columns = walls.map((s) => inSegment(s, s.segLen * 0.5, 0, 0.6, 0));
    // Banners hang with their crossbar tucked under the arch beam; none on the gate's segment.
    const flags = walls.filter((s) => s.i !== gateSeg);
    const banners = flags.map((s) => inSegment(s, 0, 7.65 - 3.4, 0.22, FACE_ARENA_FROM_MINUS_X));
    const bannerColors = flags.map((s) => s.bannerColor);
    const trimColors = flags.map(() => '#ffffff');
    const gateAt = segments[gateSeg];
    const gate = gateAt ? [inSegment(gateAt, 0, 0, GATE_Z, FACE_ARENA_FROM_MINUS_X)] : [];
    const statues = gateAt
      ? [-1, 1].map((side) => inSegment(gateAt, side * STATUE_X, 0, STATUE_Z, FACE_ARENA_FROM_PLUS_X))
      : [];
    // Racks on every other segment of each side wall, on whichever side of it is clear of the tunnels.
    const tunnels = tunnelSpots(arenaR);
    const clearance = (seg: DecorSegment, x: number) => {
      const p = segmentPoint(seg, x, RACK_Z);
      return Math.min(...tunnels.map((t) => Math.hypot(t.x - p.x, t.z - p.z)));
    };
    const racks: Matrix[] = [];
    for (const side of [1, -1]) {
      walls
        .filter((s) => Math.sin(s.angle) * side > 0.9)
        .forEach((s, k) => {
          if (k % 2) return;
          const x = clearance(s, RACK_X) >= clearance(s, -RACK_X) ? RACK_X : -RACK_X;
          if (clearance(s, x) >= RACK_TUNNEL_CLEAR) racks.push(inSegment(s, x, 0, RACK_Z, FACE_ARENA_FROM_PLUS_X));
        });
    }
    return {columns, banners, bannerColors, trimColors, gate, statues, racks};
  }, [segments, gateSeg, arenaR]);

  const {column, banner, gate, statue, rack} = models;
  return (
    <group>
      {column && <StaticInstances geo={column} material={material} matrices={layout.columns} />}
      {banner && (
        <>
          <StaticInstances geo={banner.cloth} material={cloth} matrices={layout.banners} colors={layout.bannerColors} />
          <StaticInstances geo={banner.trim} material={material} matrices={layout.banners} colors={layout.trimColors} />
        </>
      )}
      {gate && <StaticInstances geo={gate} material={material} matrices={layout.gate} />}
      {statue && <StaticInstances geo={statue} material={material} matrices={layout.statues} />}
      {rack && <StaticInstances geo={rack} material={material} matrices={layout.racks} />}
    </group>
  );
}
