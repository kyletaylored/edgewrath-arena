/**
 * Draws all the fire and frost from fireFx.ts in one draw call: every particle, spark, halo and
 * glow on the ground is a camera-facing sprite in a single instanced mesh. A particle is a soft
 * round blob; where many overlap they build up the flame, with the young hot ones bright at its core. Its
 * colour comes from its palette and heat (fire: pale yellow to orange to red; frost: white to cyan
 * to blue) with a little random tint. Mount <FireFxView /> once inside the Canvas; <FireFlame />
 * anywhere in the scene puts a steady flame there (braziers, torches).
 */

import {useFrame} from '@react-three/fiber';
import {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {AGE, ageFireFx, DELAY, EMBER, FIRE, FLAME, fireDetail, fireLive, firePalette, fireShots, FROST, HALO, HEAT0, HEAT1, KIND, LIFE, PAL, type Palette, piece, PIECES, pieces, POOL, PX, PY, PZ, shotPalette, STRIDE, W0, W1} from './fireFx';

const MAX_CARDS = 1900;

const VERT = `
attribute vec3 aPos;
attribute float aSize;
attribute vec4 aData;
varying vec2 vUv;
varying vec4 vData;
void main() {
  vUv = uv;
  vData = aData;
  vec3 wp;
  if (aData.w > 1.5 && aData.w < 2.5) {
    // Glow on the ground: lies flat.
    wp = aPos + vec3((uv.x - 0.5) * aSize, 0.0, (uv.y - 0.5) * aSize);
  } else {
    // Faces the camera; a flame particle is drawn taller than wide, a lick that tapers upwards.
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = aData.w < 0.5 ? vec3(0.0, 1.0, 0.0) * 1.7 : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    wp = aPos + (right * (uv.x - 0.5) + up * (uv.y - (aData.w < 0.5 ? 0.3 : 0.5))) * aSize;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FRAG = `
varying vec2 vUv;
varying vec4 vData;
// Heat 1 is the hot core, 0 the cooling edge; jitter shifts each particle's tint a little.
vec3 palette(float frost, float h, float j) {
  h = clamp(h + (j - 0.5) * 0.3, 0.0, 1.0);
  // Smoke: pale grey when fresh, darkening as it thins, and never brighter than white.
  if (frost > 1.5) return mix(vec3(0.16, 0.15, 0.19), vec3(0.62, 0.62, 0.66), h);
  vec3 a = frost > 0.5 ? vec3(0.02, 0.1, 0.6) : vec3(0.5, 0.03, 0.01);
  vec3 b = frost > 0.5 ? vec3(0.1, 0.45, 1.0) : vec3(0.95, 0.2, 0.02);
  vec3 c = frost > 0.5 ? vec3(0.7, 0.95, 1.0) : vec3(1.0, 0.62, 0.08);
  vec3 col = mix(a, b, smoothstep(0.0, 0.5, h));
  col = mix(col, c, smoothstep(0.5, 0.9, h));
  // The hottest are brighter than white, so the bloom makes the core glow.
  return col * (1.0 + 0.7 * smoothstep(0.8, 1.0, h));
}
void main() {
  float frost = floor(vData.x);
  float jitter = fract(vData.x);
  float fade = vData.y;
  float heat = vData.z;
  float kind = vData.w;
  vec2 q = vUv - 0.5;
  // A flame particle narrows towards its top.
  if (kind < 0.5) q = vec2(q.x / (1.15 - 0.75 * vUv.y), q.y + 0.1);
  float d = length(q) * 2.0;
  if (d > 1.0) discard;
  float a;
  float cover = 0.0;
  vec3 c = palette(frost, heat, jitter);
  if (kind < 0.5) {
    // A soft blob: the overlap of many makes the flame.
    a = pow(1.0 - d, 0.8) * 0.95;
    cover = 1.0;
  } else if (kind < 1.5) {
    // A spark: small and bright.
    a = smoothstep(1.0, 0.25, d);
    c = palette(frost, 1.0, jitter) * 1.4;
  } else {
    a = (1.0 - d) * (1.0 - d) * (kind < 2.5 ? 0.45 : 0.3);
    c = palette(frost, 0.7, 0.5);
  }
  a *= fade;
  // Flame blobs mostly cover what's behind, so their colour holds on the bright sand; sparks and halos add light.
  gl_FragColor = vec4(c * a, a * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// --- Steady flames ---

interface Source {
  obj: THREE.Object3D;
  size: number;
  palette: Palette;
  acc: number;
  seed: number;
}
const sources: Source[] = [];
const wp = new THREE.Vector3();

/** A steady flame (or a frost plume), its base at `position`, about `size` wide, with a glow on the floor below. */
export function FireFlame({position = [0, 0, 0], size = 1, frost = false}: {position?: [number, number, number]; size?: number; frost?: boolean}) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const obj = ref.current;
    if (!obj) return;
    const s: Source = {obj, size, palette: frost ? FROST : FIRE, acc: 0, seed: Math.random() * 10};
    sources.push(s);
    return () => {
      const i = sources.indexOf(s);
      if (i >= 0) sources.splice(i, 1);
    };
  }, [size, frost]);
  return <group ref={ref} position={position} />;
}

// The sprite buffers, filled each frame.
const attrs: Array<{needsUpdate: boolean; itemSize: number; clearUpdateRanges(): void; addUpdateRange(start: number, count: number): void}> = [];
let geo: {instanceCount: number} = {instanceCount: 0};
let pos = new Float32Array(0);
let size = new Float32Array(0);
let data = new Float32Array(0);
let n = 0;

function card(kind: number, x: number, y: number, z: number, w: number, palette: number, fade: number, heat: number) {
  if (n >= MAX_CARDS) return;
  pos[n * 3] = x;
  pos[n * 3 + 1] = y;
  pos[n * 3 + 2] = z;
  size[n] = w;
  data[n * 4] = palette;
  data[n * 4 + 1] = fade;
  data[n * 4 + 2] = heat;
  data[n * 4 + 3] = kind;
  n++;
}

export function FireFxView() {
  const mesh = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.getAttribute('position'));
    g.setAttribute('uv', plane.getAttribute('uv'));
    pos = new Float32Array(MAX_CARDS * 3);
    size = new Float32Array(MAX_CARDS);
    data = new Float32Array(MAX_CARDS * 4);
    attrs.length = 0;
    const attr = (name: string, a: Float32Array, k: number) => {
      const b = new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, b);
      attrs.push(b);
    };
    attr('aPos', pos, 3);
    attr('aSize', size, 1);
    attr('aData', data, 4);
    g.instanceCount = 0;
    geo = g;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      fog: false,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 5;
    return m;
  }, []);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
    [mesh],
  );

  useFrame(({clock}, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const time = clock.getElapsedTime();
    n = 0;

    // Steady flames: a stream of particles rising from the base, a halo and a glow on the floor.
    for (const s of sources) {
      s.obj.getWorldPosition(wp);
      const k = s.size;
      firePalette(s.palette);
      s.acc += dt * 110 * fireDetail.rate;
      for (; s.acc >= 1; s.acc--) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.22 * k * Math.sqrt(Math.random());
        piece(FLAME, wp.x + Math.cos(a) * r, wp.y, wp.z + Math.sin(a) * r, -Math.cos(a) * 0.35 * k, (1.5 + Math.random()) * k, -Math.sin(a) * 0.35 * k, 0.4 + Math.random() * 0.25, 0.7 * k, 0.08 * k, 1, 0, 3.5 * k);
      }
      if (Math.random() < dt * 4) piece(EMBER, wp.x, wp.y + 0.2 * k, wp.z, (Math.random() - 0.5) * k, 2.5 * k, (Math.random() - 0.5) * k, 0.9, 0.08 * k, 0.03, 1, 0.4, 0);
      const flick = 0.85 + 0.1 * Math.sin(time * 13 + s.seed) + 0.05 * Math.sin(time * 29 + s.seed * 2);
      card(POOL, wp.x, 0.04, wp.z, 5 * k, s.palette + 0.5, flick, 1);
      if (fireDetail.high) card(HALO, wp.x, wp.y + 0.5 * k, wp.z, 2.6 * k, s.palette + 0.5, flick, 1);
    }

    // Fire shots: a bright core at the head (the trail is pooled particles shed behind it).
    const shots = fireShots.list;
    for (let i = 0; i < shots.length; i++) {
      const p = shots[i];
      if (!p.active) continue;
      const sp = shotPalette(p);
      if (sp < 0) continue;
      const s = p.scale * (p.explosive ? 1.25 : 1);
      if (fireDetail.high) card(HALO, p.x, p.y, p.z, s * 4.5, sp + 0.5, 0.9, 1);
      card(FLAME, p.x, p.y - s * 0.5, p.z, s * 3, sp + 0.5, 1, 0.75);
      card(FLAME, p.x, p.y - s * 0.3, p.z, s * 1.7, sp + 0.9, 1, 1);
    }

    // Pooled particles.
    ageFireFx(dt);
    if (fireLive() > 0) {
      for (let i = 0; i < PIECES; i++) {
        const o = i * STRIDE;
        if (pieces[o + LIFE] <= 0) continue;
        const age = pieces[o + AGE] - pieces[o + DELAY];
        if (age < 0) continue;
        const t = Math.min(1, age / pieces[o + LIFE]);
        const kind = pieces[o + KIND];
        // Fades in quickly, then out over the rest of its life.
        const fade = kind === FLAME ? Math.min(1, t * 8) * (1 - t) : 1 - t;
        const w = pieces[o + W0] + (pieces[o + W1] - pieces[o + W0]) * t;
        const heat = pieces[o + HEAT0] + (pieces[o + HEAT1] - pieces[o + HEAT0]) * Math.sqrt(t);
        card(kind, pieces[o + PX], pieces[o + PY], pieces[o + PZ], w, pieces[o + PAL], fade, heat);
      }
    }

    geo.instanceCount = n;
    mesh.visible = n > 0;
    if (n > 0) {
      for (const a of attrs) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  });

  return <primitive object={mesh} />;
}