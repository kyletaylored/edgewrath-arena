/**
 * Draws the special-move effects from specialFx.ts. Mount once inside the Canvas.
 * Two instanced meshes per shape: one glows (additive), one tints the ground under it
 * (darkening towards the piece's colour, so effects still read on the bright sand).
 * Soft edges are baked into vertex colours. A mesh with nothing playing is hidden,
 * so the effects cost no draw calls between specials.
 */

import {useFrame} from '@react-three/fiber';
import {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {FX_KIND_CAP, FX_KINDS, fxLive, fxPieces, fxPose, poseFx, type FxKind} from './fxPool';

/** Collects vertices with a grey level each; the piece's colour tints them. */
class Shape {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  vert(x: number, y: number, z: number, c: number) {
    this.pos.push(x, y, z);
    this.col.push(c, c, c);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d);
  }
  /** Flat bands on the floor: rows of [radius, brightness] from the inside out. */
  bands(rows: Array<[number, number]>, seg = 64) {
    const start = this.pos.length / 3;
    for (const [r, c] of rows) {
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        this.vert(Math.cos(a) * r, 0, Math.sin(a) * r, c);
      }
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const n = (j + 1) % seg;
        const a = start + i * seg;
        this.quad(a + j, a + n, a + seg + n, a + seg + j);
      }
    }
  }
  /** A flat bar from (x1, z1) to (x2, z2). */
  line(x1: number, z1: number, x2: number, z2: number, w: number) {
    const len = Math.hypot(x2 - x1, z2 - z1) || 1;
    const nx = (-(z2 - z1) / len) * w;
    const nz = ((x2 - x1) / len) * w;
    const a = this.vert(x1 + nx, 0, z1 + nz, 1);
    const b = this.vert(x2 + nx, 0, z2 + nz, 1);
    const c = this.vert(x2 - nx, 0, z2 - nz, 0.2);
    const d = this.vert(x1 - nx, 0, z1 - nz, 0.2);
    this.quad(a, b, c, d);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** An open tube of radius 1 and height 1: rows of [height, brightness]. */
function tube(rows: Array<[number, number]>, seg: number, radiusAt: (y: number) => number, shade: (a: number, y: number, c: number) => number) {
  const s = new Shape();
  for (const [y, c] of rows) {
    const r = radiusAt(y);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      s.vert(Math.cos(a) * r, y, Math.sin(a) * r, shade(a, y, c));
    }
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const n = (j + 1) % seg;
      s.quad(i * seg + j, i * seg + n, (i + 1) * seg + n, (i + 1) * seg + j);
    }
  }
  return s.build();
}

function buildShapes(): Record<FxKind, THREE.BufferGeometry> {
  const ring = new Shape();
  ring.bands([[0.84, 0], [0.93, 1], [1, 0]]);
  // Shockwave: bright leading edge with a soft wake behind it.
  const wave = new Shape();
  wave.bands([[0.45, 0], [0.85, 0.45], [0.96, 1], [1, 0]]);
  // Telegraph fill and flashes: brightest at the rim.
  const disk = new Shape();
  disk.bands([[0, 0.12], [0.7, 0.3], [0.95, 1], [1, 0]], 48);
  const column = tube([[0, 1], [0.35, 0.6], [1, 0]], 40, () => 1, (_a, _y, c) => c);
  // Tornado: a funnel with three spiral stripes, fading towards the top.
  const swirlRows: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) swirlRows.push([i / 9, 1]);
  const swirl = tube(swirlRows, 40, (y) => 0.28 + 0.72 * Math.pow(y, 0.85), (a, y) => {
    const band = Math.pow(0.5 + 0.5 * Math.cos(3 * a - 10 * y), 2);
    return (0.3 + 0.7 * band) * Math.min(1, y * 5) * Math.pow(1 - y, 0.5);
  });
  // Eight rays from a bright middle.
  const star = new Shape();
  const mid = star.vert(0, 0, 0, 1);
  const pts: number[] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r = k % 2 === 0 ? 1 : 0.14;
    pts.push(star.vert(Math.cos(a) * r, 0, Math.sin(a) * r, k % 2 === 0 ? 0 : 0.7));
  }
  for (let k = 0; k < 16; k++) star.idx.push(mid, pts[k], pts[(k + 1) % 16]);
  // Rune circle: two rings with a six-pointed star between them.
  const rune = new Shape();
  rune.bands([[0.9, 0], [0.95, 1], [1, 0]]);
  rune.bands([[0.58, 0], [0.62, 1], [0.66, 0]]);
  for (let t = 0; t < 2; t++) {
    for (let k = 0; k < 3; k++) {
      const a1 = ((k * 2 + t) / 6) * Math.PI * 2;
      const a2 = (((k + 1) * 2 + t) / 6) * Math.PI * 2;
      rune.line(Math.cos(a1) * 0.62, Math.sin(a1) * 0.62, Math.cos(a2) * 0.62, Math.sin(a2) * 0.62, 0.025);
    }
  }
  // Streak: width 1 across x, length 1 along +z, soft on every edge.
  const streak = new Shape();
  const across: Array<[number, number]> = [[-0.5, 0], [0, 1], [0.5, 0]];
  const along: Array<[number, number]> = [[0, 0.35], [0.12, 1], [0.5, 0.7], [1, 0]];
  for (const [z, cl] of along) for (const [x, ca] of across) streak.vert(x, 0, z, ca * cl);
  for (let i = 0; i < along.length - 1; i++) {
    for (let j = 0; j < 2; j++) streak.quad(i * 3 + j, i * 3 + j + 1, (i + 1) * 3 + j + 1, (i + 1) * 3 + j);
  }
  return {ring: ring.build(), wave: wave.build(), disk: disk.build(), column, swirl, star: star.build(), rune: rune.build(), streak: streak.build()};
}

const KIND_INDEX: Record<FxKind, number> = {ring: 0, wave: 1, disk: 2, column: 3, swirl: 4, star: 5, rune: 6, streak: 7};
const KINDS = FX_KINDS.length;
const counts = new Int32Array(KINDS * 2);
const dummy = new THREE.Object3D();
const tint = new THREE.Color();

export function SpecialFxView() {
  const meshes = useMemo(() => {
    const shapes = buildShapes();
    const glow = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    // Tint: what's behind is multiplied by (1 - colour), so black leaves it unchanged.
    const tintMat = glow.clone();
    tintMat.blending = THREE.CustomBlending;
    tintMat.blendEquation = THREE.AddEquation;
    tintMat.blendSrc = THREE.ZeroFactor;
    tintMat.blendDst = THREE.OneMinusSrcColorFactor;
    return [...FX_KINDS, ...FX_KINDS].map((kind, n) => {
      const m = new THREE.InstancedMesh(shapes[kind], n < KINDS ? glow : tintMat, FX_KIND_CAP);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FX_KIND_CAP * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.renderOrder = n < KINDS ? 4 : 3;
      m.count = 0;
      m.visible = false;
      return m;
    });
  }, []);

  useEffect(
    () => () => {
      for (let k = 0; k < KINDS; k++) meshes[k].geometry.dispose();
      (meshes[0].material as THREE.Material).dispose();
      (meshes[KINDS].material as THREE.Material).dispose();
    },
    [meshes],
  );

  useFrame(() => {
    if (fxLive() === 0) {
      for (const m of meshes) m.visible = false;
      return;
    }
    counts.fill(0);
    for (const p of fxPieces) {
      if (!p.live || p.age < p.delay) continue;
      const k = KIND_INDEX[p.kind] + (p.tint ? KINDS : 0);
      const i = counts[k];
      if (i >= FX_KIND_CAP) continue;
      poseFx(p);
      if (fxPose.glow <= 0.01) continue;
      const m = meshes[k];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY + p.spin * p.age, 0);
      if (p.kind === 'column' || p.kind === 'swirl') dummy.scale.set(fxPose.radius, fxPose.height, fxPose.radius);
      else if (p.kind === 'streak') dummy.scale.set(fxPose.radius, 1, fxPose.height);
      else dummy.scale.set(fxPose.radius, 1, fxPose.radius);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (p.tint) {
        const a = Math.min(1, fxPose.glow);
        tint.setRGB((1 - p.r) * a, (1 - p.g) * a, (1 - p.b) * a);
      } else tint.setRGB(p.r * fxPose.glow, p.g * fxPose.glow, p.b * fxPose.glow);
      m.setColorAt(i, tint);
      counts[k] = i + 1;
    }
    for (let k = 0; k < meshes.length; k++) {
      const m = meshes[k];
      m.count = counts[k];
      m.visible = counts[k] > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {meshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
    </group>
  );
}
