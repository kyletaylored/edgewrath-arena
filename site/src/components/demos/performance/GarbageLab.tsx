import React, {useRef, useState} from 'react';
import * as THREE from 'three';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {useCanvas2D, type View2D} from '../useCanvas2D';

/**
 * Garbage lab. Every frame, K points each take a step towards a target that circles the middle. The maths
 * is the same both ways; only where the vectors live changes:
 *   - "new each time": two `new THREE.Vector3()` per point per frame (garbage the collector must sweep up)
 *   - "scratch": two module-level vectors reused for every point, like `_moveDir` and `_camDesired` at the
 *     top of Game.tsx ("Module-scope allocation-free scratch variables for useFrame").
 * The bottom chart shows frame time; the top one shows JS heap size where the browser exposes it.
 */
const MAX_POINTS = 100_000;
const HISTORY = 360;

// The scratch way: allocated once, reused forever.
const _to = new THREE.Vector3();
const _step = new THREE.Vector3();

interface Lab {
  pos: Float32Array;
  sink: THREE.Vector3[];
  frameMs: Float32Array;
  heapMb: Float32Array;
  head: number;
  last: number;
  t: number;
  heapSampleAt: number;
  heapChangedAt: number;
  lastHeap: number;
  drops: number;
  allocs: number;
  allocsShown: number;
  allocClock: number;
}

function makeLab(): Lab {
  const pos = new Float32Array(MAX_POINTS * 2);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < pos.length; i++) pos[i] = (rnd() - 0.5) * 20;
  return {pos, sink: new Array(64), frameMs: new Float32Array(HISTORY), heapMb: new Float32Array(HISTORY), head: 0, last: 0, t: 0, heapSampleAt: 0, heapChangedAt: 0, lastHeap: 0, drops: 0, allocs: 0, allocsShown: 0, allocClock: 0};
}

const readHeap = (): number | null => {
  const m = (performance as unknown as {memory?: {usedJSHeapSize: number}}).memory;
  return m ? m.usedJSHeapSize / 1048576 : null;
};

function sparkline(v: View2D, data: Float32Array, head: number, top: number, height: number, lo: number, hi: number, color: string, label: string) {
  const {ctx, w} = v;
  ctx.fillStyle = 'rgba(253, 230, 138, 0.05)';
  ctx.fillRect(8, top, w - 16, height);
  ctx.beginPath();
  for (let i = 0; i < HISTORY; i++) {
    const val = data[(head + i) % HISTORY];
    const x = 8 + (i / (HISTORY - 1)) * (w - 16);
    const y = top + height - ((Math.min(hi, Math.max(lo, val)) - lo) / Math.max(1e-6, hi - lo)) * height;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 12px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, 14, top + 15);
}

export default function GarbageLab() {
  const [points, setPoints] = useState(20_000);
  const [allocate, setAllocate] = useState(true);
  const [readout, setReadout] = useState('');
  return (
    <DemoFrame
      title="Garbage: new vectors vs scratch vectors"
      badge="standalone"
      height={340}
      stats={readout}
      controls={
        <>
          <Slider label="points stepped per frame" value={points} min={1000} max={MAX_POINTS} step={1000} onChange={setPoints} format={(v) => v.toLocaleString()} />
          <Toggle label="new THREE.Vector3() each time (off: reuse scratch vectors)" value={allocate} onChange={setAllocate} />
        </>
      }
      note="With allocation on, the heap (in Chrome) climbs and drops in a sawtooth as the garbage collector sweeps, and the frame-time line grows spikes. Turn it off and the heap goes flat. Other browsers don't report heap size, so only frame time shows there."
    >
      {({resetKey, paused}) => <GarbageCanvas key={resetKey} paused={paused} points={points} allocate={allocate} setReadout={setReadout} />}
    </DemoFrame>
  );
}

function GarbageCanvas({paused, points, allocate, setReadout}: {paused: boolean; points: number; allocate: boolean; setReadout: (s: string) => void}) {
  const lab = useRef<Lab>(null as unknown as Lab);
  if (!lab.current) lab.current = makeLab();

  const ref = useCanvas2D(
    (v, dt) => {
      const L = lab.current;
      const now = performance.now();
      const frameMs = L.last ? now - L.last : 16;
      L.last = now;
      L.t += dt;
      const tx = Math.cos(L.t * 0.7) * 6;
      const tz = Math.sin(L.t * 0.7) * 6;
      const speed = 2 * dt;
      const pos = L.pos;
      if (allocate) {
        for (let i = 0; i < points; i++) {
          const to = new THREE.Vector3(tx - pos[i * 2], 0, tz - pos[i * 2 + 1]);
          const step = to.clone().normalize().multiplyScalar(speed);
          pos[i * 2] += step.x;
          pos[i * 2 + 1] += step.z;
          L.sink[i & 63] = step; // keep it reachable for a moment, so the engine can't optimise the object away
        }
        L.allocs += points * 2;
      } else {
        for (let i = 0; i < points; i++) {
          _to.set(tx - pos[i * 2], 0, tz - pos[i * 2 + 1]);
          _step.copy(_to).normalize().multiplyScalar(speed);
          pos[i * 2] += _step.x;
          pos[i * 2 + 1] += _step.z;
          L.sink[i & 63] = _step;
        }
      }

      // History: frame time every frame, heap about ten times a second.
      L.frameMs[L.head] = frameMs;
      const heap = now - L.heapSampleAt > 100 ? readHeap() : null;
      if (heap !== null) {
        L.heapSampleAt = now;
        if (heap < L.lastHeap - 0.5) L.drops++;
        if (heap !== L.lastHeap) L.heapChangedAt = now;
        L.lastHeap = heap;
      }
      L.heapMb[L.head] = L.lastHeap;
      L.head = (L.head + 1) % HISTORY;
      L.allocClock += dt;
      if (L.allocClock >= 0.5) {
        L.allocsShown = L.allocs / L.allocClock;
        L.allocs = 0;
        L.allocClock = 0;
        const hasHeap = readHeap() !== null;
        const frozen = hasHeap && allocate && now - L.heapChangedAt > 3000;
        setReadout(
          `${Math.round(L.allocsShown).toLocaleString()} new objects/s\n` +
            (hasHeap ? `heap ${L.lastHeap.toFixed(1)} MB · ${L.drops} sweeps seen${frozen ? '\n(this browser rounds the heap\n reading; frame time still works)' : ''}` : 'heap size not exposed here'),
        );
      }

      // A few hundred of the points, so you can see the work is real.
      const {ctx, w, h} = v;
      const s = Math.min(w, h) / 26;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      for (let i = 0; i < Math.min(points, 400); i++) ctx.fillRect(w / 2 + pos[i * 2] * s - 1, h * 0.28 + pos[i * 2 + 1] * s * 0.4 - 1, 2, 2);

      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < HISTORY; i++) {
        const val = L.heapMb[i];
        if (val > 0) (lo = Math.min(lo, val), (hi = Math.max(hi, val)));
      }
      if (hi > 0) sparkline(v, L.heapMb, L.head, h * 0.5, h * 0.22, lo - 0.5, hi + 0.5, '#34d399', `JS heap (MB) ${lo.toFixed(0)}–${hi.toFixed(0)}`);
      sparkline(v, L.frameMs, L.head, h * 0.75, h * 0.22, 0, 50, '#f87171', 'frame time (ms, 0–50)');
    },
    {paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Moving points at the top, and line charts of heap size and frame time below" />;
}
