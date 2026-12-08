import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Chase, stop and swing. A teaching copy of the horde branch of stepEnemies in Game.tsx: each foe walks
 * straight at the hero at its own speed, stops at `radius + 0.95`, and swings when the hero is within
 * `radius + 1.55` and its `attackCd` has run out (1.15 s for goblins, 1.45 s for the rest). Separation uses the
 * same push as the game, `(minSep - d) * 3`, and the step is capped at the foe's speed.
 */
const KINDS = {
  skeleton: {r: 0.78, speed: 3.3, cd: 1.45, dmg: 15, color: '#e7e5e4'},
  goblin: {r: 0.78, speed: 4.4, cd: 1.15, dmg: 12, color: '#86efac'},
  brute: {r: 1.15, speed: 2.9, cd: 1.45, dmg: 23, color: '#fca5a5'},
};
type Kind = keyof typeof KINDS;
const ORDER: Kind[] = ['skeleton', 'goblin', 'brute', 'skeleton', 'goblin', 'skeleton'];
/** Horde foes on stage 1 hit for 0.3 of a hand-placed foe (hordeDamageMult in survivor.ts). */
const HORDE_MULT = 0.3;

export default function ChaseLab() {
  const [stopDist, setStopDist] = useState(true);
  const [separate, setSeparate] = useState(true);
  const [count, setCount] = useState(4);
  const [hp, setHp] = useState(135);
  return (
    <DemoFrame
      title="Chase, stop and swing"
      badge="standalone"
      height={380}
      stats={`hero health ${hp}`}
      controls={
        <>
          <Slider label="foes" value={count} min={1} max={6} step={1} onChange={setCount} />
          <Toggle label="stop at radius + 0.95" value={stopDist} onChange={setStopDist} />
          <Toggle label="separation" value={separate} onChange={setSeparate} />
        </>
      }
      note="Drag to move the hero (the orange circle). The ring round each foe is its swing reach; it darkens as attackCd runs out and flashes when the swing lands. Goblins are quicker and swing more often; brutes are slow and hit hardest."
    >
      {({resetKey, paused}) => <ChaseCanvas key={`${resetKey}-${count}`} paused={paused} {...{stopDist, separate, count, setHp}} />}
    </DemoFrame>
  );
}

function ChaseCanvas({stopDist, separate, count, setHp, paused}: any) {
  const hero = useRef({x: 0, z: 0, hp: 135, shown: 135});
  const foes = useRef(
    ORDER.slice(0, count).map((kind, i) => {
      const a = (i / count) * Math.PI * 2;
      return {kind, x: Math.sin(a) * 9, z: Math.cos(a) * 9, attackCd: 1 + Math.random() * 0.9, flash: 0, state: 'chase'};
    }),
  );
  const ref = useCanvas2D(
    (v, dt, p) => {
      grid(v);
      const h = hero.current;
      if (p.down) {
        const d = Math.hypot(p.x - h.x, p.z - h.z);
        const step = Math.min(d, 5.8 * dt);
        if (d > 0.05) (h.x += ((p.x - h.x) / d) * step), (h.z += ((p.z - h.z) / d) * step);
      }
      const list = foes.current;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const k = KINDS[e.kind as Kind];
        e.attackCd = Math.max(0, e.attackCd - dt);
        e.flash = Math.max(0, e.flash - dt);
        const dx = h.x - e.x;
        const dz = h.z - e.z;
        const dist = Math.hypot(dx, dz) || 1;
        let sepX = 0;
        let sepZ = 0;
        if (separate) {
          for (let j = 0; j < list.length; j++) {
            if (i === j) continue;
            const o = list[j];
            const sx = e.x - o.x;
            const sz = e.z - o.z;
            const sd = Math.hypot(sx, sz);
            const minSep = k.r + KINDS[o.kind as Kind].r + 0.35;
            if (sd > 0.01 && sd < minSep) (sepX += (sx / sd) * (minSep - sd) * 3), (sepZ += (sz / sd) * (minSep - sd) * 3);
          }
        }
        const desired = stopDist ? k.r + 0.95 : 0.05;
        if (dist > desired) {
          let mx = (dx / dist) * k.speed + sepX;
          let mz = (dz / dist) * k.speed + sepZ;
          const m = Math.hypot(mx, mz);
          if (m > k.speed) (mx *= k.speed / m), (mz *= k.speed / m);
          e.x += mx * dt;
          e.z += mz * dt;
          e.state = 'chase';
        } else {
          e.x += sepX * dt;
          e.z += sepZ * dt;
          e.state = 'hold';
        }
        if (e.attackCd <= 0 && dist <= k.r + 1.55) {
          e.attackCd = k.cd;
          e.flash = 0.18;
          h.hp = Math.max(0, h.hp - Math.round(k.dmg * HORDE_MULT));
        }
        const ready = 1 - e.attackCd / k.cd;
        circle(v, e.x, e.z, k.r + 1.55, e.flash > 0 ? 'rgba(248, 113, 113, 0.3)' : undefined, `rgba(248, 113, 113, ${0.15 + 0.5 * Math.max(0, ready)})`, 1);
        circle(v, e.x, e.z, k.r, k.color, '#1a130d', 2);
        label(v, `${e.kind} · ${e.flash > 0 ? 'swing!' : e.state}`, e.x, e.z - k.r - 0.3, '#d6c4ad');
      }
      circle(v, h.x, h.z, 0.6, '#f59e0b', '#fde68a', 2);
      if (h.hp !== h.shown) (h.shown = h.hp), setHp(h.hp);
      if (h.hp === 0) h.hp = 135;
    },
    {metresAcross: 22, paused},
  );
  return <canvas ref={ref} aria-label="Top-down view of foes chasing the hero, stopping at arm's length and swinging" />;
}
