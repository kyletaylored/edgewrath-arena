import React, {useMemo, useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Melee arc lab. The hero stands in the middle and aims at the pointer. A foe is hit when it is within the
 * weapon's range (plus its own radius) and the dot product of the aim and the direction to the foe is above
 * the weapon's `arc`. This is the same test as the melee branch of stepHands in Game.tsx.
 */
const FOE_RADIUS = 0.78;
const CLOSE_RANGE = 1.8;

function makeFoes(n: number) {
  const out: {x: number; z: number; flash: number}[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 1.2 + rnd() * 5.5;
    out.push({x: Math.cos(a) * d, z: Math.sin(a) * d, flash: 0});
  }
  return out;
}

export default function ArcLab() {
  const [arc, setArc] = useState(-0.15);
  const [range, setRange] = useState(2.9);
  const [closeRing, setCloseRing] = useState(true);
  const [hits, setHits] = useState(0);
  const foes = useMemo(() => makeFoes(16), []);
  const aim = useRef({x: 1, z: 0});
  const swing = useRef(0);

  return (
    <DemoFrame
      title="Melee arc: who does a swing hit?"
      badge="standalone"
      height={380}
      controls={
        <>
          <Slider label="arc (lowest dot product)" value={arc} min={-1.01} max={0.95} onChange={setArc} format={(v) => `${v.toFixed(2)} → ${Math.round((Math.acos(Math.max(-1, v)) * 180) / Math.PI) * 2}° wide`} />
          <Slider label="range (m)" value={range} min={1} max={6} step={0.1} onChange={setRange} format={(v) => v.toFixed(1)} />
          <Toggle label="also hit anything within 1.8 m (arcs below 0.5)" value={closeRing} onChange={setCloseRing} />
          <span>
            Last swing hit <output>{hits}</output> of {foes.length}
          </span>
        </>
      }
      note="Move the pointer (or drag on a phone) to aim. The hero swings every 0.7 s. Try the Mace (arc -0.15) against the Monk's jab (arc 0.42)."
    >
      {({resetKey, paused}) => <ArcCanvas key={resetKey} paused={paused} {...{arc, range, closeRing, foes, aim, swing, setHits}} />}
    </DemoFrame>
  );
}

function ArcCanvas({arc, range, closeRing, foes, aim, swing, setHits, paused}: any) {
  const ref = useCanvas2D(
    (v, dt, p) => {
      grid(v);
      const len = Math.hypot(p.x, p.z);
      if (len > 0.3) aim.current = {x: p.x / len, z: p.z / len};
      const {x: ax, z: az} = aim.current;
      const half = Math.acos(Math.max(-1, Math.min(1, arc)));
      const aimAngle = Math.atan2(az, ax);

      // The swept area: a wedge of the arc's angle, out to the weapon's range.
      v.ctx.beginPath();
      v.ctx.moveTo(v.px(0), v.pz(0));
      v.ctx.arc(v.px(0), v.pz(0), range * v.scale, aimAngle - half, aimAngle + half);
      v.ctx.closePath();
      v.ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      v.ctx.fill();
      v.ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      v.ctx.stroke();
      if (closeRing && arc < 0.5) circle(v, 0, 0, CLOSE_RANGE, 'rgba(245, 158, 11, 0.08)', 'rgba(245, 158, 11, 0.35)', 1);

      swing.current -= dt;
      const swingNow = swing.current <= 0;
      if (swingNow) swing.current = 0.7;
      let count = 0;
      for (const e of foes) {
        const dist = Math.hypot(e.x, e.z);
        const dot = dist > 0.01 ? (e.x * ax + e.z * az) / dist : 1;
        const inRange = dist <= range + FOE_RADIUS;
        const hit = inRange && (dot > arc || (closeRing && dist < CLOSE_RANGE && arc < 0.5));
        if (hit) count++;
        if (swingNow && hit) e.flash = 0.25;
        e.flash = Math.max(0, e.flash - dt);
        circle(v, e.x, e.z, FOE_RADIUS, e.flash > 0 ? '#fde68a' : hit ? 'rgba(248, 113, 113, 0.55)' : 'rgba(168, 146, 122, 0.35)', hit ? '#f87171' : '#6e5a47');
        if (hit) label(v, dot.toFixed(2), e.x, e.z + 0.2, '#1a130d');
      }
      if (swingNow) setHits(count);

      circle(v, 0, 0, 0.6, '#f59e0b', '#fde68a', 2);
      v.ctx.beginPath();
      v.ctx.moveTo(v.px(0), v.pz(0));
      v.ctx.lineTo(v.px(ax * 1.4), v.pz(az * 1.4));
      v.ctx.strokeStyle = '#fde68a';
      v.ctx.lineWidth = 3;
      v.ctx.stroke();
    },
    {metresAcross: 18, paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Top-down view of the hero, the swing wedge and the foes" />;
}
