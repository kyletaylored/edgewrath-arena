import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {useCanvas2D} from '../useCanvas2D';

/**
 * Pool lab. Shots are fired from the left at a steady rate and fly for a second. With the pool on, they live
 * in a fixed array of MAX_PROJ (200) entries flagged `active`, as `sim.projectiles` in Game.tsx: spawning
 * reuses the first free entry (spawnProjectile) and a finished shot just clears its flag. With it off, every
 * shot is a new object (with its own `hitIds` array, like the game's shots) that is thrown away when it ends,
 * and the live list is rebuilt with filter() every frame.
 */
const MAX_PROJ = 200;
const LIFE = 1;

interface Shot {
  active: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  hitIds: string[];
}
/** Moves a shot on; false once it has run out of life (it is then free for reuse). */
function advance(p: Shot, dt: number) {
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.life -= dt;
  if (p.life <= 0) p.active = false;
  return p.active;
}
const blank = (): Shot => ({active: false, x: 0, z: 0, vx: 0, vz: 0, life: 0, hitIds: []});

export default function PoolLab() {
  const [rate, setRate] = useState(150);
  const [pooled, setPooled] = useState(true);
  const [stats, setStats] = useState('');
  return (
    <DemoFrame
      title="An object pool vs new objects"
      badge="standalone"
      height={320}
      stats={stats}
      controls={
        <>
          <Slider label="shots per second" value={rate} min={20} max={3000} step={10} onChange={setRate} />
          <Toggle label={`use a pool of ${MAX_PROJ}`} value={pooled} onChange={setPooled} />
        </>
      }
      note="In Chrome the readout includes the JavaScript heap and the graph shows it over time: without the pool it climbs in a sawtooth, and every drop is a garbage collection the game had to pause for. With the pool, past 200 shots a second the pool fills and extra shots are dropped, which is what the game does too."
    >
      {({resetKey, paused}) => <PoolCanvas key={`${resetKey}-${pooled}`} paused={paused} {...{rate, pooled, setStats}} />}
    </DemoFrame>
  );
}

function PoolCanvas({rate, pooled, setStats, paused}: any) {
  const st = useRef({
    pool: Array.from({length: MAX_PROJ}, blank),
    list: [] as Shot[],
    acc: 0,
    made: 0,
    dropped: 0,
    t: 0,
    heap: new Float32Array(120),
    heapAt: 0,
    sample: 0,
  });
  const ref = useCanvas2D(
    (v, dt) => {
      const s = st.current;
      s.acc += rate * dt;
      while (s.acc >= 1) {
        s.acc -= 1;
        const a = (Math.random() - 0.5) * 0.9;
        const vx = Math.cos(a) * 22;
        const vz = Math.sin(a) * 22;
        if (pooled) {
          // spawnProjectile: take the first free entry, or drop the shot if every entry is in use.
          let found = false;
          for (let i = 0; i < s.pool.length; i++) {
            const p = s.pool[i];
            if (!p.active) {
              p.active = true;
              p.x = -10;
              p.z = 0;
              p.vx = vx;
              p.vz = vz;
              p.life = LIFE;
              p.hitIds.length = 0;
              found = true;
              break;
            }
          }
          if (!found) s.dropped++;
        } else {
          s.list.push({active: true, x: -10, z: 0, vx, vz, life: LIFE, hitIds: []});
          s.made++;
        }
      }
      let live = 0;
      const {ctx} = v;
      ctx.fillStyle = '#6ee7b7';
      const shots = pooled ? s.pool : s.list;
      for (let i = 0; i < shots.length; i++) {
        const p = shots[i];
        if (!p.active || !advance(p, dt)) continue;
        live++;
        ctx.fillRect(v.px(p.x) - 2, v.pz(p.z) - 2, 4, 4);
      }
      if (!pooled) {
        // A new array every frame; the finished shots become garbage.
        s.list = s.list.filter((p) => p.active);
      }

      // Heap graph (Chrome only), sampled ten times a second.
      const mem = (performance as any).memory;
      s.sample -= dt;
      if (mem && s.sample <= 0) {
        s.sample = 0.1;
        s.heap[s.heapAt] = mem.usedJSHeapSize / 1048576;
        s.heapAt = (s.heapAt + 1) % s.heap.length;
      }
      if (mem) {
        let lo = Infinity;
        let hi = 0;
        for (let k = 0; k < s.heap.length; k++) if (s.heap[k] > 0) (lo = Math.min(lo, s.heap[k])), (hi = Math.max(hi, s.heap[k]));
        ctx.strokeStyle = '#f59e0b';
        ctx.beginPath();
        for (let k = 0; k < s.heap.length; k++) {
          const h = s.heap[(s.heapAt + k) % s.heap.length];
          if (h <= 0) continue;
          const x = v.w - 170 + (k / s.heap.length) * 160;
          const y = v.h - 10 - ((h - lo) / Math.max(0.5, hi - lo)) * 60;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#d6c4ad';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.fillText('heap', v.w - 170, v.h - 76);
      }
      s.t += dt;
      if (s.t >= 0.5) {
        const perSec = (pooled ? 0 : s.made * 2).toLocaleString();
        setStats(`${live} live shots\n${perSec} new shot objects / s${pooled ? `\n${s.dropped * 2} dropped / s (pool full)` : ''}${mem ? `\nheap ${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB` : ''}`);
        s.t = 0;
        s.made = 0;
        s.dropped = 0;
      }
    },
    {metresAcross: 24, paused},
  );
  return <canvas ref={ref} aria-label="Shots streaming from the left, with a readout of live shots, allocations per second and the heap" />;
}
