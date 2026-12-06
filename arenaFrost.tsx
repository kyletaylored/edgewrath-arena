/**
 * Frostpeak Ring: the colosseum's shape in snow-covered blue stone, with icicles hanging from the
 * arches and the parapet, ice crystals at the column feet, cold blue fires, snowy pines and
 * mountains outside, and snow falling. Gameplay pieces come from arenaShell.tsx.
 */

import React, {useMemo} from 'react';
import * as THREE from 'three';
import {firePositions, ThemeFire} from './arenaFire';
import {ArenaDrift} from './arenaDrift';
import {
  ArenaColliders,
  ArenaFloor,
  canvasTexture,
  HazeRing,
  Instances,
  kitMaterial,
  makeWallSegments,
  OuterTerrain,
  placeMatrix,
  segMatrix,
  speckle,
  type Mat4,
  type WallSeg,
} from './arenaShell';
import {bake} from './crowd';
import {box, cone, cyl, type Geometry, type Part, sphere} from './crowdShapes';
import {useQuality} from './quality';
import {Spectators} from './spectators';
import {createSeededRandom} from './utils';

const SNOW = '#f4f8fc';
const STONE = '#8495ab';
const STONE_DARK = '#6c7b90';
const ICE = '#bfe6ff';

function frostFloor(arenaR: number) {
  return canvasTexture(512, Math.round((arenaR + 2.5) * 0.27), (ctx, rng, size) => {
    ctx.fillStyle = '#bccad9';
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, rng, size, 5000, ['#b4c2d2', '#d6e0ea', '#a9b7c8']);
    // Flagstones under the snow.
    ctx.strokeStyle = '#8796aa';
    ctx.lineWidth = 3;
    const n = 8;
    const cell = size / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n; c++) {
        const x = c * cell - (r % 2) * (cell / 2);
        ctx.strokeRect(x, r * cell, cell, cell);
      }
    }
    // Drifts of snow over the stones, and a few glassy ice patches.
    for (let i = 0; i < 46; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rad = 18 + rng() * 52;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(250,252,255,0.85)');
      g.addColorStop(0.6, 'rgba(240,246,252,0.55)');
      g.addColorStop(1, 'rgba(240,246,252,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(178,222,250,0.55)';
      ctx.beginPath();
      ctx.ellipse(rng() * size, rng() * size, 14 + rng() * 26, 8 + rng() * 14, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, rng, size, 1400, ['#ffffff'], 1.5);
  });
}

/** Snow lumps along a ledge of width w at height y. */
function snowLumps(rng: () => number, w: number, y: number, z: number, count: number): Part[] {
  return Array.from({length: count}, () => {
    const r = 0.25 + rng() * 0.3;
    return {geo: sphere(r, 7, 4), color: SNOW, pos: [(rng() - 0.5) * w, y, z + (rng() - 0.5) * 0.5], scale: [1.6, 0.45, 1]};
  });
}

/** Downward icicles under a ledge at height y, spread across width w. */
function icicles(rng: () => number, w: number, y: number, z: number, count: number, len: number): Part[] {
  return Array.from({length: count}, () => {
    const h = len * (0.4 + rng() * 0.8);
    return {geo: cone(0.07 + rng() * 0.06, h, 5), color: ICE, pos: [(rng() - 0.5) * w, y - h / 2, z], rot: [Math.PI, 0, 0]};
  });
}

function wallKit(segLen: number): {stone: Geometry; ice: Geometry} {
  const rng = createSeededRandom(51);
  const stone: Part[] = [
    {geo: box(segLen * 1.04, 2.3, 1.2), color: STONE, pos: [0, 1.15, 0.3]},
    {geo: box(segLen * 1.05, 0.2, 1.3), color: SNOW, pos: [0, 2.36, 0.3]},
    {geo: box(segLen * 1.16, 1.4, 2.4), color: STONE_DARK, pos: [0, 2.5, 2.1]},
    {geo: box(segLen * 1.16, 0.12, 0.5), color: SNOW, pos: [0, 3.2, 1.05]},
    {geo: box(segLen * 1.28, 1.8, 2.4), color: '#5d6a7e', pos: [0, 4.1, 4.1]},
    {geo: box(segLen * 1.28, 0.12, 0.5), color: SNOW, pos: [0, 5.0, 3.05]},
    {geo: cyl(0.52, 0.62, 8.4, 8), color: '#9fb0c4', pos: [segLen * 0.5, 4.2, 0.6]},
    {geo: cyl(0.7, 0.7, 0.3, 8), color: '#7d8ea4', pos: [segLen * 0.5, 0.15, 0.6]},
    {geo: box(segLen * 1.1, 0.9, 1.0), color: '#8a9bb1', pos: [0, 8.1, 0.6]},
    {geo: box(segLen * 1.12, 0.26, 1.1), color: SNOW, pos: [0, 8.66, 0.6]},
    ...snowLumps(rng, segLen, 2.5, 0.2, 4),
    ...snowLumps(rng, segLen, 8.8, 0.6, 3),
    // A drift heaped against the foot of the wall.
    {geo: sphere(1, 9, 5), color: SNOW, pos: [-segLen * 0.2, 0, -0.35], scale: [2.2, 0.45, 0.6]},
  ];
  const ice: Part[] = [
    ...icicles(rng, segLen * 0.95, 7.65, 0.12, 9, 1.3),
    ...icicles(rng, segLen * 0.95, 2.26, -0.32, 8, 0.7),
    // Crystals at the column foot, leaning out of the snow.
    {geo: cone(0.22, 1.4, 4), color: '#a5dcfa', pos: [segLen * 0.5 - 0.4, 0.6, -0.4], rot: [0.2, 0, 0.35]},
    {geo: cone(0.16, 0.9, 4), color: '#d4f1ff', pos: [segLen * 0.5 + 0.35, 0.4, -0.35], rot: [-0.25, 0, -0.4]},
    {geo: cone(0.18, 1.1, 4), color: '#93cff3', pos: [segLen * 0.5, 0.5, -0.7], rot: [0.45, 0, 0.05]},
  ];
  return {stone: bake(stone, [0, 0, 0]), ice: bake(ice, [0, 0, 0])};
}

function frontKit(segLen: number): Geometry {
  const rng = createSeededRandom(77);
  return bake(
    [
      {geo: box(segLen * 1.04, 0.7, 1.0), color: STONE, pos: [0, 0.35, 0.35]},
      {geo: box(segLen * 1.05, 0.16, 1.08), color: SNOW, pos: [0, 0.76, 0.35]},
      ...snowLumps(rng, segLen, 0.82, 0.35, 3),
      ...icicles(rng, segLen, 0.68, -0.17, 7, 0.35),
    ],
    [0, 0, 0],
  );
}

function pineKit(): Geometry {
  return bake(
    [
      {geo: cyl(0.25, 0.35, 1.6, 6), color: '#5b4636', pos: [0, 0.8, 0]},
      {geo: cone(2.0, 2.6, 7), color: '#2f5446', pos: [0, 2.6, 0]},
      {geo: cone(1.7, 0.7, 7), color: SNOW, pos: [0, 3.3, 0]},
      {geo: cone(1.55, 2.3, 7), color: '#33604f', pos: [0, 4.1, 0]},
      {geo: cone(1.2, 0.6, 7), color: SNOW, pos: [0, 4.75, 0]},
      {geo: cone(1.0, 1.9, 7), color: '#3a6a58', pos: [0, 5.5, 0]},
      {geo: cone(0.55, 0.7, 7), color: SNOW, pos: [0, 6.2, 0]},
    ],
    [0, 0, 0],
  );
}

const BANNERS = ['#e0f2fe', '#60a5fa', '#c4b5fd', '#94a3b8'];

export const FrostArena = React.memo(function FrostArena({arenaR, sky}: {arenaR: number; sky: string}) {
  const potato = useQuality().tier === 'potato';
  const segments = useMemo(() => makeWallSegments(arenaR), [arenaR]);
  const back = useMemo(() => segments.filter((s) => !s.isFrontCutaway), [segments]);
  const front = useMemo(() => segments.filter((s) => s.isFrontCutaway), [segments]);
  const floor = useMemo(() => frostFloor(arenaR), [arenaR]);
  const segLen = segments[0].segLen;

  const walls = useMemo(() => {
    const kit = wallKit(segLen);
    const at = (list: WallSeg[]) => list.map((s) => segMatrix(s, [0, 0, 0]));
    return {
      stone: kit.stone,
      ice: kit.ice,
      front: frontKit(segLen),
      backM: at(back),
      frontM: at(front),
      stoneMat: kitMaterial(0.9),
      iceMat: kitMaterial(0.22, 0.1, '#3b6f9c', 0.35),
      frontMat: kitMaterial(0.9),
      banner: new THREE.BoxGeometry(1.35, 3.0, 0.08),
      bannerMat: new THREE.MeshStandardMaterial({roughness: 0.75}),
      bannerM: back.map((s) => segMatrix(s, [0, 5.9, -0.05])),
    };
  }, [segLen, back, front]);

  const pines = useMemo(() => {
    const rng = createSeededRandom(808);
    const list: Mat4[] = [];
    const want = potato ? 36 : 72;
    while (list.length < want) {
      const a = rng() * Math.PI * 2;
      // Keep the camera side clear so no tree stands between the camera and the hero.
      if (Math.cos(a) > 0.05) continue;
      const r = arenaR + 7 + rng() * 26;
      list.push(placeMatrix(Math.sin(a) * r, -0.3 + (r - arenaR) * 0.12, Math.cos(a) * r, rng() * 6, 0.8 + rng() * 0.7));
    }
    return {geo: pineKit(), mat: kitMaterial(0.9), list};
  }, [arenaR, potato]);

  const fires = useMemo(() => firePositions(segments, arenaR), [segments, arenaR]);

  return (
    <group>
      <ArenaColliders arenaR={arenaR} segments={segments} />
      <ArenaFloor arenaR={arenaR} texture={floor} roughness={0.7} />

      {/* Frozen centre medallion and the rim ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[3.4, 3.85, 36]} />
        <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.3} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[arenaR - 1.2, arenaR - 0.85, 72]} />
        <meshStandardMaterial color="#7d93b0" roughness={0.8} />
      </mesh>

      <OuterTerrain
        arenaR={arenaR}
        rise={1.7}
        seed={9001}
        colorAt={(h, r, c) => c.set(r < 0.12 && h > 0.2 ? '#8a97a8' : h > 0.55 ? '#ffffff' : '#e6edf5')}
      />

      <Instances geometry={walls.stone} material={walls.stoneMat} matrices={walls.backM} castShadow />
      <Instances geometry={walls.ice} material={walls.iceMat} matrices={walls.backM} />
      <Instances geometry={walls.front} material={walls.frontMat} matrices={walls.frontM} />
      <Instances geometry={walls.banner} material={walls.bannerMat} matrices={walls.bannerM} colors={BANNERS} castShadow />
      <Instances geometry={pines.geo} material={pines.mat} matrices={pines.list} receiveShadow={false} />

      {fires.map((p, i) => (
        <ThemeFire key={i} position={p} phase={i * 1.3} flameY={1.75} flame="#cffafe" glow="#38bdf8" light="#8fd3ff" intensity={16} frost>
          <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.56, 1.4, 8]} />
            <meshStandardMaterial color="#7d8ea4" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.48, 0]} castShadow>
            <cylinderGeometry args={[0.58, 0.35, 0.35, 8]} />
            <meshStandardMaterial color="#a5d8f5" roughness={0.25} metalness={0.2} />
          </mesh>
        </ThemeFire>
      ))}

      <Spectators segments={segments} />
      <ArenaDrift kind="snow" count={240} colors={['#ffffff', '#eef6ff']} />
      <HazeRing radius={arenaR + 38} color={sky} />
    </group>
  );
});
