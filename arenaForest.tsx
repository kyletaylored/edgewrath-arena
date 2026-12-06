/**
 * Whisperwood Clearing: a grass and dirt clearing inside a log palisade, with wooden bleachers for the
 * fans, big trees where the colosseum has columns, pennant bunting between them, logs, bushes and
 * mushrooms along the fence, lantern posts for the four fires, a woodland outside, dappled light
 * pools, fireflies and falling leaves. Gameplay pieces come from arenaShell.tsx.
 */

import React, {useMemo} from 'react';
import {firePositions, ThemeFire} from './arenaFire';
import {ArenaDrift} from './arenaDrift';
import {
  ArenaColliders,
  ArenaFloor,
  canvasTexture,
  GlowSpots,
  type GlowSpot,
  HazeRing,
  Instances,
  kitMaterial,
  makeWallSegments,
  type Mat4,
  OuterTerrain,
  placeMatrix,
  segMatrix,
  speckle,
  type WallSeg,
} from './arenaShell';
import {bake} from './crowd';
import {box, cone, cyl, type Part, sphere} from './crowdShapes';
import {useQuality} from './quality';
import {Spectators} from './spectators';
import {createSeededRandom} from './utils';

const LOG = ['#7a5232', '#6b4528', '#835a37'];
const LEAF = ['#3f7a32', '#4f8f3a', '#2f6428', '#5a9a3e'];
const PLANK = '#8a6a45';
const PLANK_DARK = '#6f5235';

function grassFloor(arenaR: number) {
  return canvasTexture(512, Math.round((arenaR + 2.5) * 0.2), (ctx, rng, size) => {
    ctx.fillStyle = '#5d8c38';
    ctx.fillRect(0, 0, size, size);
    // Darker and lighter swathes, then bare dirt patches.
    for (let i = 0; i < 40; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 20 + rng() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const c = rng() < 0.5 ? '74,120,44' : '108,150,62';
      g.addColorStop(0, `rgba(${c},0.6)`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 9; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 14 + rng() * 30;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(139,107,69,0.95)');
      g.addColorStop(0.7, 'rgba(139,107,69,0.6)');
      g.addColorStop(1, 'rgba(139,107,69,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Grass blades as short strokes.
    ctx.lineWidth = 1.5;
    const blades = ['#4a7a2c', '#6fa244', '#82b552', '#3d6a24'];
    for (let i = 0; i < 7000; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.strokeStyle = blades[Math.floor(rng() * blades.length)];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 3, y - 2 - rng() * 4);
      ctx.stroke();
    }
    speckle(ctx, rng, size, 260, ['#fef9c3', '#ffffff', '#f9a8d4', '#fde047'], 2);
  });
}

/** Palisade, bleachers, a tree at the segment edge, bunting, and the clutter along the inside of the fence. */
function wallKit(segLen: number, rng: () => number): Part[] {
  const parts: Part[] = [];
  // Upright logs with pointed tops, standing where the colosseum's parapet is.
  for (let x = -segLen * 0.52; x <= segLen * 0.52; x += 0.44) {
    const h = 2.4 + rng() * 0.5;
    const c = LOG[Math.floor(rng() * LOG.length)];
    parts.push({geo: cyl(0.23, 0.25, h, 7), color: c, pos: [x, h / 2, 0.3]});
    parts.push({geo: cone(0.23, 0.45, 7), color: '#a07a4f', pos: [x, h + 0.22, 0.3]});
  }
  // A rail along the inside, and the bleachers behind (their tops where the stand steps are, for the fans).
  parts.push({geo: cyl(0.12, 0.12, segLen * 1.04, 6), color: '#5b3d26', pos: [0, 1.7, -0.02], rot: [0, 0, Math.PI / 2]});
  parts.push({geo: box(segLen * 1.16, 0.25, 2.4), color: PLANK, pos: [0, 3.07, 2.1]});
  parts.push({geo: box(segLen * 1.16, 1.2, 0.18), color: PLANK_DARK, pos: [0, 2.4, 0.95]});
  parts.push({geo: box(segLen * 1.28, 0.25, 2.4), color: PLANK, pos: [0, 4.87, 4.1]});
  parts.push({geo: box(segLen * 1.28, 1.8, 0.18), color: PLANK_DARK, pos: [0, 4.0, 2.95]});
  for (const px of [-0.35, 0, 0.35]) {
    parts.push({geo: box(0.25, 3.0, 0.25), color: PLANK_DARK, pos: [px * segLen, 1.5, 3.2]});
    parts.push({geo: box(0.25, 4.8, 0.25), color: PLANK_DARK, pos: [px * segLen, 2.4, 5.2]});
  }
  // The tree at the segment edge: trunk and a round, lumpy canopy.
  const tx = segLen * 0.5;
  parts.push({geo: cyl(0.45, 0.7, 7.5, 8), color: '#5b3d26', pos: [tx, 3.75, 0.9]});
  parts.push({geo: cyl(0.16, 0.25, 2.4, 6), color: '#5b3d26', pos: [tx - 0.9, 6.4, 0.6], rot: [0, 0, 0.8]});
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + rng();
    const r = 1.4 + rng() * 0.6;
    parts.push({
      geo: sphere(1.7 + rng() * 0.6, 7, 5),
      color: LEAF[Math.floor(rng() * LEAF.length)],
      pos: [tx + Math.sin(a) * r, 8.4 + rng() * 1.4, 0.9 + Math.cos(a) * r],
    });
  }
  parts.push({geo: sphere(2.0, 7, 5), color: LEAF[1], pos: [tx, 10.0, 0.9]});
  // Pennant bunting sagging between the trees.
  for (let k = 0; k < 9; k++) {
    const u = (k + 0.5) / 9;
    const x = -segLen * 0.5 + u * segLen;
    const sag = Math.sin(u * Math.PI) * 0.9;
    const colors = ['#ef4444', '#facc15', '#3b82f6', '#f97316', '#a855f7'];
    parts.push({geo: cone(0.22, 0.55, 3), color: colors[k % colors.length], pos: [x, 6.5 - sag, -0.2], rot: [Math.PI, 0, 0], scale: [1, 1, 0.25]});
  }
  parts.push({geo: cyl(0.025, 0.025, segLen, 4), color: '#e7e5e4', pos: [0, 6.85, -0.2], rot: [0, 0, Math.PI / 2]});
  // Along the inside of the fence: a fallen log, bushes, mushrooms and a rock.
  parts.push({geo: cyl(0.38, 0.42, 2.8, 8), color: LOG[0], pos: [-segLen * 0.22, 0.36, -0.75], rot: [0, 0.15, Math.PI / 2]});
  parts.push({geo: cyl(0.3, 0.3, 0.05, 8), color: '#c8a26f', pos: [-segLen * 0.22 - 1.42, 0.36, -0.73], rot: [0, 0.15, Math.PI / 2]});
  for (let k = 0; k < 3; k++) {
    const bx = segLen * (0.05 + k * 0.12);
    parts.push({geo: sphere(0.6 + rng() * 0.3, 7, 5), color: LEAF[Math.floor(rng() * 4)], pos: [bx, 0.35, -0.55], scale: [1.3, 0.85, 1]});
  }
  for (let k = 0; k < 3; k++) {
    const mx = segLen * (0.3 + k * 0.05);
    const s = 0.7 + rng() * 0.5;
    parts.push({geo: cyl(0.06 * s, 0.08 * s, 0.32 * s, 6), color: '#f5f5f4', pos: [mx, 0.16 * s, -0.9 - k * 0.15]});
    parts.push({geo: sphere(0.2 * s, 8, 4), color: '#dc2626', pos: [mx, 0.32 * s, -0.9 - k * 0.15], scale: [1, 0.6, 1]});
  }
  parts.push({geo: sphere(0.45, 5, 3), color: '#8b8f86', pos: [-segLen * 0.42, 0.18, -0.6], scale: [1.4, 0.7, 1]});
  return parts;
}

function frontKit(segLen: number): Part[] {
  return [
    {geo: cyl(0.3, 0.3, segLen * 1.04, 8), color: LOG[0], pos: [0, 0.3, 0.45], rot: [0, 0, Math.PI / 2]},
    {geo: cyl(0.26, 0.26, segLen * 1.0, 8), color: LOG[1], pos: [0, 0.72, 0.5], rot: [0, 0, Math.PI / 2]},
    {geo: sphere(0.55, 7, 5), color: LEAF[0], pos: [-segLen * 0.3, 0.3, 0.0], scale: [1.4, 0.7, 1]},
    {geo: sphere(0.5, 7, 5), color: LEAF[2], pos: [segLen * 0.25, 0.3, 0.05], scale: [1.4, 0.7, 1]},
  ];
}

function woodTree(rng: () => number): Part[] {
  const parts: Part[] = [{geo: cyl(0.35, 0.5, 4, 6), color: '#5b3d26', pos: [0, 2, 0]}];
  for (let k = 0; k < 3; k++) {
    parts.push({geo: sphere(1.8 + rng() * 0.6, 6, 4), color: LEAF[k % 4], pos: [(rng() - 0.5) * 1.6, 4.6 + k * 0.8, (rng() - 0.5) * 1.6]});
  }
  return parts;
}

export const ForestArena = React.memo(function ForestArena({arenaR, sky}: {arenaR: number; sky: string}) {
  const potato = useQuality().tier === 'potato';
  const segments = useMemo(() => makeWallSegments(arenaR), [arenaR]);
  const floor = useMemo(() => grassFloor(arenaR), [arenaR]);
  const segLen = segments[0].segLen;

  const walls = useMemo(() => {
    const at = (list: WallSeg[]) => list.map((s) => segMatrix(s, [0, 0, 0]));
    return {
      back: bake(wallKit(segLen, createSeededRandom(31)), [0, 0, 0]),
      front: bake(frontKit(segLen), [0, 0, 0]),
      backM: at(segments.filter((s) => !s.isFrontCutaway)),
      frontM: at(segments.filter((s) => s.isFrontCutaway)),
      mat: kitMaterial(0.85),
      frontMat: kitMaterial(0.85),
    };
  }, [segLen, segments]);

  const woods = useMemo(() => {
    const rng = createSeededRandom(404);
    const list: Mat4[] = [];
    const want = potato ? 40 : 80;
    while (list.length < want) {
      const a = rng() * Math.PI * 2;
      if (Math.cos(a) > 0.05) continue;
      const r = arenaR + 6 + rng() * 28;
      list.push(placeMatrix(Math.sin(a) * r, -0.3 + (r - arenaR) * 0.08, Math.cos(a) * r, rng() * 6, 0.9 + rng() * 0.8));
    }
    return {geo: bake(woodTree(createSeededRandom(5)), [0, 0, 0]), mat: kitMaterial(0.9), list};
  }, [arenaR, potato]);

  // Sunlight breaking through the canopy: soft warm pools scattered over the grass.
  const dapples = useMemo<GlowSpot[]>(() => {
    const rng = createSeededRandom(1234);
    return Array.from({length: 26}, () => {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * (arenaR - 2);
      return {x: Math.sin(a) * r, y: 0, z: Math.cos(a) * r, size: 0, pool: 3 + rng() * 4, phase: 0};
    });
  }, [arenaR]);

  const fires = useMemo(() => firePositions(segments, arenaR), [segments, arenaR]);

  return (
    <group>
      <ArenaColliders arenaR={arenaR} segments={segments} />
      <ArenaFloor arenaR={arenaR} texture={floor} roughness={0.95} />

      {/* A ring of flat stones in the middle, and a worn dirt track inside the fence */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[3.4, 3.85, 18]} />
        <meshStandardMaterial color="#9a9486" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[arenaR - 1.6, arenaR + 0.5, 72]} />
        <meshStandardMaterial color="#7a5f3e" roughness={1} />
      </mesh>

      <OuterTerrain arenaR={arenaR} rise={1.2} seed={4242} colorAt={(h, r, c) => c.set(r < 0.3 ? '#3e6a2a' : h > 0.5 ? '#4f7f34' : '#5b8c3a')} />

      <Instances geometry={walls.back} material={walls.mat} matrices={walls.backM} castShadow />
      <Instances geometry={walls.front} material={walls.frontMat} matrices={walls.frontM} />
      <Instances geometry={woods.geo} material={woods.mat} matrices={woods.list} receiveShadow={false} />
      <GlowSpots spots={dapples} color="#fff3b0" poolOpacity={0.2} />

      {fires.map((p, i) => (
        <ThemeFire key={i} position={p} phase={i * 1.3} flameY={2.1} flame="#fde68a" glow="#f59e0b" light="#ffcf7a" intensity={14}>
          <mesh position={[0, 1.0, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 2.0, 6]} />
            <meshStandardMaterial color="#5b3d26" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <boxGeometry args={[0.55, 0.7, 0.55]} />
            <meshStandardMaterial color="#3f3a36" roughness={0.5} metalness={0.5} wireframe />
          </mesh>
          <mesh position={[0, 2.55, 0]} castShadow>
            <coneGeometry args={[0.45, 0.3, 4]} />
            <meshStandardMaterial color="#3f3a36" roughness={0.5} metalness={0.5} />
          </mesh>
        </ThemeFire>
      ))}

      <Spectators segments={segments} />
      <ArenaDrift kind="leaf" count={46} colors={['#d97706', '#a3a634', '#65a30d', '#ea580c']} />
      <ArenaDrift kind="firefly" count={44} colors={['#d9f99d', '#fef08a']} />
      <HazeRing radius={arenaR + 38} color={sky} />
    </group>
  );
});
