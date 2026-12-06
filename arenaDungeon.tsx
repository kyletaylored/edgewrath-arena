/**
 * The Undercroft: the colosseum's shape as a crypt under the city. Dark stone walls and square pillars,
 * iron portcullis gates, hanging chains, cobwebs, a torch sconce on every pillar (glowing halos and
 * warm light pools on the floor instead of real lights), four iron fire bowls, cave rock outside, no sky,
 * and dust drifting in the torchlight. Gameplay pieces come from arenaShell.tsx.
 */

import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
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
  OuterTerrain,
  segMatrix,
  speckle,
  type WallSeg,
} from './arenaShell';
import {bake} from './crowd';
import {box, cone, cyl, type Part, sphere} from './crowdShapes';
import {Spectators} from './spectators';
import {createSeededRandom} from './utils';

const IRON = '#3a3a3f';
// Chain links are small and many, so keep them low-poly.
const link = (r: number, tube: number) => new THREE.TorusGeometry(r, tube, 4, 8);

function slateFloor(arenaR: number) {
  return canvasTexture(512, Math.round((arenaR + 2.5) * 0.2), (ctx, rng, size) => {
    const n = 6;
    const cell = size / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = 52 + Math.floor(rng() * 16);
        ctx.fillStyle = `rgb(${v + 6},${v + 2},${v - 2})`;
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }
    speckle(ctx, rng, size, 5000, ['#2f2b27', '#4c4640', '#3a3530']);
    ctx.strokeStyle = '#1b1816';
    ctx.lineWidth = 5;
    for (let k = 0; k <= n; k++) {
      ctx.beginPath();
      ctx.moveTo(0, k * cell);
      ctx.lineTo(size, k * cell);
      ctx.moveTo(k * cell, 0);
      ctx.lineTo(k * cell, size);
      ctx.stroke();
    }
    // Cracks, moss in the joints, and old stains.
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      let x = rng() * size;
      let y = rng() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rng() - 0.5) * 30;
        y += (rng() - 0.5) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = rng() < 0.5 ? '#3f4a26' : '#4d5a2e';
      const k = Math.floor(rng() * (n + 1)) * cell;
      if (rng() < 0.5) ctx.fillRect(k - 3 + rng() * 4, rng() * size, 3, 3);
      else ctx.fillRect(rng() * size, k - 3 + rng() * 4, 3, 3);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(15,12,10,0.35)';
      ctx.beginPath();
      ctx.ellipse(rng() * size, rng() * size, 12 + rng() * 30, 8 + rng() * 16, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** A quarter cobweb anchored in the top-right corner, white on clear. */
function webTexture() {
  const tex = canvasTexture(128, 1, (ctx, rng, size) => {
    ctx.strokeStyle = 'rgba(235,235,230,0.8)';
    ctx.lineWidth = 1.2;
    const spokes = 6;
    const ends: [number, number][] = [];
    for (let k = 0; k < spokes; k++) {
      // From straight left (k = 0) round to straight down.
      const a = (k / (spokes - 1)) * (Math.PI / 2);
      ends.push([-Math.cos(a), Math.sin(a)]);
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(size - Math.cos(a) * size * 1.4, Math.sin(a) * size * 1.4);
      ctx.stroke();
    }
    for (let ring = 1; ring <= 6; ring++) {
      const r = (ring / 6) * size * (0.95 + rng() * 0.1);
      ctx.beginPath();
      ends.forEach(([cx, cy], k) => {
        const x = size + cx * r;
        const y = cy * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(size + ((ends[k - 1][0] + cx) / 2) * r * 0.85, ((ends[k - 1][1] + cy) / 2) * r * 0.85, x, y);
      });
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function stoneKit(segLen: number, gate: boolean, rng: () => number): Part[] {
  const tx = segLen * 0.5;
  const parts: Part[] = [
    {geo: box(segLen * 1.04, 2.3, 1.2), color: '#4a4540', pos: [0, 1.15, 0.3]},
    {geo: box(segLen * 1.06, 0.25, 1.35), color: '#5c554d', pos: [0, 2.42, 0.3]},
    {geo: box(segLen * 1.04, 0.06, 0.04), color: '#26221f', pos: [0, 0.8, -0.31]},
    {geo: box(segLen * 1.04, 0.06, 0.04), color: '#26221f', pos: [0, 1.6, -0.31]},
    {geo: box(segLen * 1.16, 1.4, 2.4), color: '#3d3833', pos: [0, 2.5, 2.1]},
    {geo: box(segLen * 1.28, 1.8, 2.4), color: '#332f2b', pos: [0, 4.1, 4.1]},
    {geo: box(1.1, 8.4, 1.1), color: '#57514a', pos: [tx, 4.2, 0.6]},
    {geo: box(1.5, 0.5, 1.5), color: '#4a443e', pos: [tx, 0.25, 0.6]},
    {geo: box(1.5, 0.5, 1.5), color: '#4a443e', pos: [tx, 7.45, 0.6]},
    {geo: box(segLen * 1.1, 1.1, 1.0), color: '#45403a', pos: [0, 8.2, 0.6]},
  ];
  for (let k = 0; k < 4; k++) {
    const s = 0.25 + rng() * 0.3;
    parts.push({geo: sphere(s, 5, 3), color: '#4f4943', pos: [(rng() - 0.5) * segLen * 0.8, s * 0.4, -0.5 - rng() * 0.4], scale: [1.3, 0.8, 1]});
  }
  if (gate) parts.push({geo: box(2.6, 1.9, 0.05), color: '#0b0908', pos: [-segLen * 0.2, 0.95, -0.32]});
  return parts;
}

function ironKit(segLen: number, gate: boolean): Part[] {
  const tx = segLen * 0.5;
  const parts: Part[] = [];
  // Chains hanging from the lintel.
  for (const cx of [-segLen * 0.28, segLen * 0.1]) {
    const links = cx < 0 ? 11 : 7;
    for (let k = 0; k < links; k++) {
      parts.push({geo: link(0.13, 0.035), color: IRON, pos: [cx, 7.5 - k * 0.2, 0.0], rot: [0, k % 2 ? Math.PI / 2 : 0, 0], scale: [0.8, 1.2, 1]});
    }
    parts.push({geo: link(0.24, 0.05), color: IRON, pos: [cx, 7.5 - links * 0.2 - 0.1, 0.0]});
  }
  // The torch sconce on the pillar's face.
  parts.push({geo: box(0.14, 0.14, 0.55), color: IRON, pos: [tx, 3.55, -0.12]});
  parts.push({geo: cyl(0.22, 0.12, 0.28, 8), color: IRON, pos: [tx, 3.72, -0.38]});
  if (gate) {
    const gx = -segLen * 0.2;
    for (let k = 0; k <= 8; k++) {
      const x = gx - 1.2 + k * 0.3;
      parts.push({geo: cyl(0.045, 0.045, 1.95, 5), color: IRON, pos: [x, 0.97, -0.38]});
      parts.push({geo: cone(0.07, 0.18, 4), color: IRON, pos: [x, 0.05, -0.38], rot: [Math.PI, 0, 0]});
    }
    for (const y of [0.55, 1.45]) parts.push({geo: box(2.6, 0.09, 0.07), color: IRON, pos: [gx, y, -0.4]});
    parts.push({geo: box(2.9, 0.22, 0.2), color: '#2b2b30', pos: [gx, 1.98, -0.36]});
  }
  return parts;
}

export const DungeonArena = React.memo(function DungeonArena({arenaR, sky}: {arenaR: number; sky: string}) {
  const segments = useMemo(() => makeWallSegments(arenaR), [arenaR]);
  const floor = useMemo(() => slateFloor(arenaR), [arenaR]);
  const segLen = segments[0].segLen;

  const walls = useMemo(() => {
    const back = segments.filter((s) => !s.isFrontCutaway);
    const gated = back.filter((s) => s.i % 2 === 0);
    const plain = back.filter((s) => s.i % 2 === 1);
    const at = (list: WallSeg[]) => list.map((s) => segMatrix(s, [0, 0, 0]));
    const rng = createSeededRandom(66);
    const flame = bake([{geo: cone(0.13, 0.42, 6), color: '#ffb347', pos: [tx(segLen), 4.05, -0.38]}], [0, 0, 0]);
    const flameMat = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
    flameMat.color.setScalar(1.6);
    return {
      stoneGated: bake(stoneKit(segLen, true, rng), [0, 0, 0]),
      stonePlain: bake(stoneKit(segLen, false, rng), [0, 0, 0]),
      ironGated: bake(ironKit(segLen, true), [0, 0, 0]),
      ironPlain: bake(ironKit(segLen, false), [0, 0, 0]),
      front: bake(
        [
          {geo: box(segLen * 1.04, 0.7, 1.0), color: '#4a4540', pos: [0, 0.35, 0.35]},
          {geo: box(segLen * 1.06, 0.14, 1.1), color: '#5c554d', pos: [0, 0.77, 0.35]},
        ],
        [0, 0, 0],
      ),
      gatedM: at(gated),
      plainM: at(plain),
      backM: at(back),
      frontM: at(segments.filter((s) => s.isFrontCutaway)),
      mats: [kitMaterial(0.92), kitMaterial(0.92), kitMaterial(0.45, 0.6), kitMaterial(0.45, 0.6), kitMaterial(0.92)],
      flame,
      flameMat,
      web: new THREE.PlaneGeometry(2.2, 2.2),
      webMat: new THREE.MeshBasicMaterial({map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.75}),
      webM: back.map((s) => segMatrix(s, [segLen * 0.5 - 1.65, 6.45, 0.05])),
    };
  }, [segLen, segments]);

  // Instances disposes the web's material; its texture goes here.
  useEffect(() => () => walls.webMat.map?.dispose(), [walls]);

  // Each sconce's halo, with a warm pool on the floor in front of its pillar.
  const torches = useMemo<GlowSpot[]>(() => {
    const out: GlowSpot[] = [];
    const v = new THREE.Vector3();
    for (const s of segments) {
      if (s.isFrontCutaway) continue;
      v.set(tx(segLen), 4.15, -0.38).applyMatrix4(segMatrix(s, [0, 0, 0]));
      const a = Math.atan2(v.x, v.z);
      out.push({x: v.x, y: v.y, z: v.z, size: 1.6, pool: 0, phase: s.i * 1.7});
      out.push({x: Math.sin(a) * (arenaR - 1.4), y: 0, z: Math.cos(a) * (arenaR - 1.4), size: 0, pool: 6, phase: 0});
    }
    return out;
  }, [segments, segLen, arenaR]);

  const fires = useMemo(() => firePositions(segments, arenaR), [segments, arenaR]);

  return (
    <group>
      <ArenaColliders arenaR={arenaR} segments={segments} />
      <ArenaFloor arenaR={arenaR} texture={floor} roughness={0.8} />

      {/* An old rune circle in the middle, and a gutter round the edge */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.4, 3.85, 36]} />
        <meshStandardMaterial color="#7c2d12" emissive="#ea580c" emissiveIntensity={0.35} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[arenaR - 1.2, arenaR - 0.85, 72]} />
        <meshStandardMaterial color="#1f1c19" roughness={0.9} />
      </mesh>

      <OuterTerrain arenaR={arenaR} rise={3.2} seed={666} colorAt={(h, r, c) => c.set(r < 0.3 ? '#1c1916' : h > 0.4 ? '#2a2521' : '#221e1a')} />

      <Instances geometry={walls.stoneGated} material={walls.mats[0]} matrices={walls.gatedM} castShadow />
      <Instances geometry={walls.stonePlain} material={walls.mats[1]} matrices={walls.plainM} castShadow />
      <Instances geometry={walls.ironGated} material={walls.mats[2]} matrices={walls.gatedM} castShadow />
      <Instances geometry={walls.ironPlain} material={walls.mats[3]} matrices={walls.plainM} castShadow />
      <Instances geometry={walls.front} material={walls.mats[4]} matrices={walls.frontM} />
      <Instances geometry={walls.flame} material={walls.flameMat} matrices={walls.backM} receiveShadow={false} />
      <Instances geometry={walls.web} material={walls.webMat} matrices={walls.webM} receiveShadow={false} />
      <GlowSpots spots={torches} color="#ff9a3c" poolOpacity={0.3} />

      {fires.map((p, i) => (
        <ThemeFire key={i} position={p} phase={i * 1.3} flameY={1.55} flame="#fb923c" glow="#f97316" light="#ff8a33" intensity={20}>
          {[0, 2.1, 4.2].map((a) => (
            <mesh key={a} position={[Math.sin(a) * 0.32, 0.6, Math.cos(a) * 0.32]} rotation={[Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 1.3, 5]} />
              <meshStandardMaterial color={IRON} roughness={0.5} metalness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 1.28, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.32, 0.4, 8]} />
            <meshStandardMaterial color="#2f2f33" roughness={0.45} metalness={0.6} />
          </mesh>
        </ThemeFire>
      ))}

      <Spectators segments={segments} />
      <ArenaDrift kind="dust" count={70} colors={['#ffd7a8', '#ffcf9a', '#e7c9a5']} />
      <HazeRing radius={arenaR + 38} color={sky} />
    </group>
  );
});

function tx(segLen: number) {
  return segLen * 0.5;
}
