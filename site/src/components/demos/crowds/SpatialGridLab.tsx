import '../../../lib/playgroundConfig';
import React, {useRef, useState} from 'react';
import {SpatialGrid} from '../../../../../crowd';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, label, useCanvas2D} from '../useCanvas2D';

/**
 * The game's own SpatialGrid (crowd.tsx) driving a crowd that chases the pointer. Each frame the grid is
 * rebuilt from every dot, then each dot asks `near()` for candidates within `radius + largestRadius + 0.35`
 * and pushes away from any closer than `minSep`, exactly as the separation block of stepEnemies in Game.tsx.
 * Switch to all-pairs to see the cost of checking every dot against every other one.
 */
interface Dot {
  x: number;
  z: number;
  radius: number;
  alive: boolean;
}

export default function SpatialGridLab() {
  const [count, setCount] = useState(400);
  const [gridOn, setGridOn] = useState(true);
  const [cellSize, setCellSize] = useState(2.5);
  const [showCells, setShowCells] = useState(true);
  const [stats, setStats] = useState('');
  return (
    <DemoFrame
      title="Spatial grid vs all-pairs"
      badge="real game code"
      height={420}
      stats={stats}
      controls={
        <>
          <Slider label="foes" value={count} min={300} max={1000} step={50} onChange={setCount} />
          <Slider label="cell size (m)" value={cellSize} min={1} max={10} step={0.5} onChange={setCellSize} format={(v) => (v === 2.5 ? '2.5 (the game)' : v.toFixed(1))} />
          <Toggle label="use the grid" value={gridOn} onChange={setGridOn} />
          <Toggle label="draw cells" value={showCells} onChange={setShowCells} />
        </>
      }
      note="Move the pointer (or drag) and the crowd follows. The highlighted foe is the one nearest the pointer: its candidates from near() are outlined. Watch the pair checks and milliseconds as you switch between the grid and all-pairs, and as the cells get much bigger or smaller."
    >
      {({resetKey, paused}) => <GridCanvas key={`${resetKey}-${count}`} paused={paused} {...{count, gridOn, cellSize, showCells, setStats}} />}
    </DemoFrame>
  );
}

function GridCanvas({count, gridOn, cellSize, showCells, setStats, paused}: any) {
  const state = useRef<{dots: Dot[]; grid: SpatialGrid; cell: number; occupied: Set<number>; acc: number; frames: number; ms: number; checks: number} | null>(null);
  if (!state.current) {
    const dots: Dot[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * 22;
      dots.push({x: Math.cos(a) * r, z: Math.sin(a) * r, radius: i % 9 === 0 ? 1.15 : 0.78, alive: true});
    }
    state.current = {dots, grid: new SpatialGrid(cellSize), cell: cellSize, occupied: new Set(), acc: 0, frames: 0, ms: 0, checks: 0};
  }
  const ref = useCanvas2D(
    (v, dt, p) => {
      const s = state.current!;
      if (s.cell !== cellSize) (s.grid = new SpatialGrid(cellSize)), (s.cell = cellSize);
      const {dots, grid} = s;
      const t0 = performance.now();
      if (gridOn) grid.rebuild(dots);
      let checks = 0;
      for (let i = 0; i < dots.length; i++) {
        const e = dots[i];
        let sepX = 0;
        let sepZ = 0;
        if (gridOn) {
          const near = grid.near(e.x, e.z, e.radius + grid.largestRadius + 0.35);
          for (let n = 0; n < near.length; n++) {
            const j = near[n];
            if (j === i) continue;
            checks++;
            const o = dots[j];
            const sx = e.x - o.x;
            const sz = e.z - o.z;
            const sd = Math.hypot(sx, sz);
            const minSep = e.radius + o.radius + 0.35;
            if (sd > 0.01 && sd < minSep) (sepX += (sx / sd) * (minSep - sd) * 3), (sepZ += (sz / sd) * (minSep - sd) * 3);
          }
        } else {
          for (let j = 0; j < dots.length; j++) {
            if (j === i) continue;
            checks++;
            const o = dots[j];
            const sx = e.x - o.x;
            const sz = e.z - o.z;
            const sd = Math.hypot(sx, sz);
            const minSep = e.radius + o.radius + 0.35;
            if (sd > 0.01 && sd < minSep) (sepX += (sx / sd) * (minSep - sd) * 3), (sepZ += (sz / sd) * (minSep - sd) * 3);
          }
        }
        // Chase the pointer, capped at the foe's own speed like the game's horde step.
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        const top = 3.3;
        let mx = sepX;
        let mz = sepZ;
        if (dist > e.radius + 0.95) (mx += (dx / dist) * top), (mz += (dz / dist) * top);
        const m = Math.hypot(mx, mz);
        if (m > top) (mx *= top / m), (mz *= top / m);
        e.x += mx * dt;
        e.z += mz * dt;
      }
      const ms = performance.now() - t0;

      // Report about twice a second, without a React update every frame.
      s.acc += dt;
      s.frames++;
      s.ms += ms;
      s.checks += checks;
      if (s.acc >= 0.5) {
        setStats(`${gridOn ? 'grid' : 'all-pairs'}\n${Math.round(s.checks / s.frames).toLocaleString()} pair checks / frame\n${(s.ms / s.frames).toFixed(2)} ms / frame`);
        s.acc = s.frames = s.ms = s.checks = 0;
      }

      const {ctx} = v;
      if (showCells) {
        s.occupied.clear();
        for (const e of dots) s.occupied.add(Math.floor(e.x / cellSize) * 100003 + Math.floor(e.z / cellSize));
        ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
        const half = v.w / 2 / v.scale + cellSize;
        const halfZ = v.h / 2 / v.scale + cellSize;
        for (let cx = Math.floor(-half / cellSize); cx <= half / cellSize; cx++)
          for (let cz = Math.floor(-halfZ / cellSize); cz <= halfZ / cellSize; cz++)
            if (s.occupied.has(cx * 100003 + cz)) ctx.fillRect(v.px(cx * cellSize), v.pz(cz * cellSize), cellSize * v.scale, cellSize * v.scale);
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.08)';
        ctx.beginPath();
        for (let cx = Math.floor(-half / cellSize); cx <= half / cellSize; cx++) (ctx.moveTo(v.px(cx * cellSize), 0), ctx.lineTo(v.px(cx * cellSize), v.h));
        for (let cz = Math.floor(-halfZ / cellSize); cz <= halfZ / cellSize; cz++) (ctx.moveTo(0, v.pz(cz * cellSize)), ctx.lineTo(v.w, v.pz(cz * cellSize)));
        ctx.stroke();
      }
      let focus = 0;
      let best = Infinity;
      for (let i = 0; i < dots.length; i++) {
        const d = Math.hypot(dots[i].x - p.x, dots[i].z - p.z);
        if (d < best) (best = d), (focus = i);
      }
      for (const e of dots) circle(v, e.x, e.z, e.radius, e.radius > 1 ? '#a8927a' : '#6e5a47');
      const f = dots[focus];
      if (gridOn) {
        const range = f.radius + grid.largestRadius + 0.35;
        const near = grid.near(f.x, f.z, range);
        for (let n = 0; n < near.length; n++) circle(v, dots[near[n]].x, dots[near[n]].z, dots[near[n]].radius, undefined, '#fde68a', 1.5);
        circle(v, f.x, f.z, range, undefined, 'rgba(253, 230, 138, 0.5)', 1);
        label(v, `${near.length} candidates`, f.x, f.z - range - 0.3);
      }
      circle(v, f.x, f.z, f.radius, '#f59e0b');
    },
    {metresAcross: 64, paused},
  );
  return <canvas ref={ref} aria-label="A crowd of foes chasing the pointer, with the spatial grid's cells shaded where foes are" />;
}
