import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D, type View2D} from '../useCanvas2D';

/**
 * Circle hit lab. Drag the shot and the foe: they touch when the distance between their centres is at most
 * the sum of their radii, the same test as the projectile loop in stepShots in Game.tsx
 * (`dist <= e.radius + p.radius`). The strip along the bottom shows a fast shot sampled once per frame flying
 * past a foe: if one frame's step is longer than the overlap window, the shot can jump straight over it.
 */
const FOES = [
  {name: 'skeleton / goblin', r: 0.78},
  {name: 'rival', r: 0.95},
  {name: 'brute', r: 1.15},
];

export default function CircleHitLab() {
  const [shotR, setShotR] = useState(0.42);
  const [foe, setFoe] = useState(0);
  const [speed, setSpeed] = useState(30);
  const [fps, setFps] = useState(60);
  const [squared, setSquared] = useState(false);
  const pos = useRef({sx: -2.2, sz: -1.5, fx: 1.5, fz: -1.2, drag: '' as '' | 'shot' | 'foe'});
  const dt = Math.min(1 / fps, 0.08);
  const step = speed * dt;
  const overlap = 2 * (shotR + FOES[foe].r);

  return (
    <DemoFrame
      title="Circles and radii: do they touch?"
      badge="standalone"
      height={400}
      controls={
        <>
          <Slider label="shot radius (m)" value={shotR} min={0.36} max={0.72} onChange={setShotR} format={(v) => v.toFixed(2)} />
          <span style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center'}}>
            Foe:
            {FOES.map((f, i) => (
              <button key={f.name} type="button" className="ew-btn" aria-pressed={foe === i} onClick={() => setFoe(i)} style={foe === i ? {borderColor: 'var(--sl-color-accent)'} : undefined}>
                {f.name} {f.r}
              </button>
            ))}
          </span>
          <Slider label="fast shot speed (m/s)" value={speed} min={10} max={90} step={1} onChange={setSpeed} format={(v) => String(v)} />
          <Slider label="frame rate (fps)" value={fps} min={12} max={120} step={1} onChange={setFps} format={(v) => `${v} → dt ${(dt * 1000).toFixed(0)} ms`} />
          <Toggle label="compare squared distances" value={squared} onChange={setSquared} />
          <span>
            Step per frame <output>{step.toFixed(2)} m</output> vs overlap window <output>{overlap.toFixed(2)} m</output>: {step > overlap ? <strong style={{color: 'var(--ew-bad)'}}>can skip the foe</strong> : 'always caught'}
          </span>
        </>
      }
      note="Drag either circle (the small one is the shot). The bottom strip samples a fast shot once per frame as it flies past the chosen foe. The game caps dt at 0.08 s, so try 12 fps with the crossbow's 30 m/s."
    >
      {({resetKey, paused}) => <CircleCanvas key={resetKey} paused={paused} {...{shotR, foeR: FOES[foe].r, step, squared, pos}} />}
    </DemoFrame>
  );
}

function CircleCanvas({shotR, foeR, step, squared, pos, paused}: any) {
  const phase = useRef(0);
  const ref = useCanvas2D(
    (v, dt, p) => {
      grid(v);
      const s = pos.current;
      if (p.pressed) {
        const ds = Math.hypot(p.x - s.sx, p.z - s.sz);
        const df = Math.hypot(p.x - s.fx, p.z - s.fz);
        s.drag = ds < shotR + 0.8 && ds <= df ? 'shot' : df < foeR + 0.8 ? 'foe' : '';
      }
      if (!p.down) s.drag = '';
      if (s.drag === 'shot') (s.sx = p.x), (s.sz = Math.min(1.2, p.z));
      if (s.drag === 'foe') (s.fx = p.x), (s.fz = Math.min(1.2, p.z));

      const dx = s.fx - s.sx;
      const dz = s.fz - s.sz;
      const sum = shotR + foeR;
      // The game uses Math.hypot; comparing squares skips the square root and gives the same answer.
      const touching = squared ? dx * dx + dz * dz <= sum * sum : Math.hypot(dx, dz) <= sum;
      const dist = Math.hypot(dx, dz);
      circle(v, s.fx, s.fz, foeR, touching ? 'rgba(248, 113, 113, 0.35)' : 'rgba(168, 146, 122, 0.3)', touching ? '#f87171' : '#a8927a', 2);
      circle(v, s.sx, s.sz, shotR, '#fde68a', '#f59e0b', 2);
      // The centre line, split into the two radii and the gap.
      line(v, s.sx, s.sz, s.fx, s.fz, 'rgba(253, 230, 138, 0.6)');
      label(v, `distance ${dist.toFixed(2)} m`, (s.sx + s.fx) / 2, (s.sz + s.fz) / 2 - 0.25);
      label(v, `radii ${shotR.toFixed(2)} + ${foeR.toFixed(2)} = ${sum.toFixed(2)}`, (s.sx + s.fx) / 2, (s.sz + s.fz) / 2 + 0.55, '#a8927a');
      label(v, touching ? 'HIT' : 'miss', s.fx, s.fz + 0.1, touching ? '#fecaca' : '#d6c4ad');

      // Tunnelling strip: the foe sits at x = 0; the shot is drawn only where a frame would sample it.
      const laneZ = 2.75;
      const half = v.w / 2 / v.scale;
      phase.current = (phase.current + dt * 0.35) % 1;
      circle(v, 0, laneZ, foeR, 'rgba(168, 146, 122, 0.3)', '#a8927a');
      line(v, -half, laneZ, half, laneZ, 'rgba(253, 230, 138, 0.12)');
      let caught = false;
      for (let x = -half + phase.current * step; x < half; x += step) {
        const hit = Math.abs(x) <= shotR + foeR;
        caught ||= hit;
        circle(v, x, laneZ, shotR, hit ? '#f87171' : 'rgba(253, 230, 138, 0.55)');
      }
      label(v, caught ? 'a frame landed on the foe: hit' : 'no frame overlapped: the shot tunnelled through', 0, laneZ - foeR - 0.3, caught ? '#fde68a' : '#f87171');
    },
    {metresAcross: 13, paused},
  );
  return <canvas ref={ref} aria-label="A shot circle and a foe circle you can drag, with the distance and the sum of radii, and a strip showing a fast shot sampled once per frame" />;
}

function line(v: View2D, x0: number, z0: number, x1: number, z1: number, color: string) {
  v.ctx.beginPath();
  v.ctx.moveTo(v.px(x0), v.pz(z0));
  v.ctx.lineTo(v.px(x1), v.pz(z1));
  v.ctx.strokeStyle = color;
  v.ctx.lineWidth = 1.5;
  v.ctx.stroke();
}
