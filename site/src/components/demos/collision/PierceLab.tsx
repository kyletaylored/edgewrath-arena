import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Pierce lab. A shot flies through a line of foes. It mirrors stepShots and damageEnemy in Game.tsx: a hit
 * pushes the foe along the shot's direction by `knockback * resistance` (1.0 for most foes, 0.45 for brutes),
 * that push decays by exp(-9 * dt) every frame, and a piercing shot keeps going while `pierceLeft` lasts,
 * keeping PIERCE_FALLOFF (0.8) of its power after each foe and remembering who it hit in `hitIds`.
 */
const LINE = [
  {kind: 'skeleton', r: 0.78, res: 1.0},
  {kind: 'brute', r: 1.15, res: 0.45},
  {kind: 'skeleton', r: 0.78, res: 1.0},
  {kind: 'goblin', r: 0.78, res: 1.0},
  {kind: 'brute', r: 1.15, res: 0.45},
  {kind: 'skeleton', r: 0.78, res: 1.0},
];
const SHOT_R = 0.42;
const SHOT_SPEED = 17;
const START_X = -9;

interface Foe {
  id: string;
  kind: string;
  r: number;
  res: number;
  homeX: number;
  x: number;
  vx: number;
  hits: number;
  last: number;
  flash: number;
}

export default function PierceLab() {
  const [pierceFoes, setPierceFoes] = useState(2);
  const [falloff, setFalloff] = useState(0.8);
  const [knock, setKnock] = useState(2.4);
  const [remember, setRemember] = useState(true);
  return (
    <DemoFrame
      title="Piercing, falloff and knockback"
      badge="standalone"
      height={340}
      controls={
        <>
          <Slider label="pierceFoes" value={pierceFoes} min={0} max={5} step={1} onChange={setPierceFoes} format={(v) => (v === 0 ? '0 (stops at the first)' : String(v))} />
          <Slider label="PIERCE_FALLOFF" value={falloff} min={0.5} max={1} step={0.05} onChange={setFalloff} format={(v) => v.toFixed(2)} />
          <Slider label="knockback" value={knock} min={0} max={13} step={0.1} onChange={setKnock} format={(v) => v.toFixed(1)} />
          <Toggle label="remember hitIds" value={remember} onChange={setRemember} />
        </>
      }
      note="A shot of 20 power leaves every 1.6 s. Numbers show the power each foe took. Brutes (big circles) only take 0.45 of the push. Turn off hitIds to see a shot spend all its pierces on the first foe it overlaps."
    >
      {({resetKey, paused}) => <PierceCanvas key={resetKey} paused={paused} {...{pierceFoes, falloff, knock, remember}} />}
    </DemoFrame>
  );
}

function PierceCanvas({pierceFoes, falloff, knock, remember, paused}: any) {
  const foes = useRef<Foe[]>(
    LINE.map((f, i) => ({id: `f${i}`, ...f, homeX: -4.5 + i * 2.6, x: -4.5 + i * 2.6, vx: 0, hits: 0, last: 0, flash: 0})),
  );
  // One pooled shot, reused every launch, like an entry in Game.tsx's projectile pool.
  const shot = useRef({active: false, x: START_X, damage: 20, pierceLeft: 0, hitIds: [] as string[], timer: 0.4});
  const ref = useCanvas2D(
    (v, dt) => {
      grid(v);
      const s = shot.current;
      s.timer -= dt;
      if (!s.active && s.timer <= 0) {
        s.active = true;
        s.x = START_X;
        s.damage = 20;
        s.pierceLeft = pierceFoes;
        s.hitIds.length = 0;
        s.timer = 1.6;
        for (const f of foes.current) f.hits = 0;
      }
      if (s.active) {
        s.x += SHOT_SPEED * dt;
        if (s.x > 10) s.active = false;
        for (const e of foes.current) {
          if (!s.active) break;
          if (Math.abs(e.x - s.x) > e.r + SHOT_R) continue;
          if (remember && s.hitIds.includes(e.id)) continue;
          // damageEnemy: push along the shot's direction (+x here), scaled by the foe's resistance.
          e.vx += knock * e.res;
          e.hits++;
          e.last = s.damage;
          e.flash = 0.2;
          if (s.pierceLeft <= 0) {
            s.active = false;
            break;
          }
          s.pierceLeft -= 1;
          s.damage *= falloff;
          s.hitIds.push(e.id);
        }
      }
      for (const e of foes.current) {
        e.x += e.vx * dt;
        e.vx *= Math.exp(-9 * dt);
        // Walk back home slowly so the line is ready for the next shot.
        if (Math.abs(e.vx) < 0.3) e.x += Math.sign(e.homeX - e.x) * Math.min(Math.abs(e.homeX - e.x), 1.5 * dt);
        e.flash = Math.max(0, e.flash - dt);
        circle(v, e.x, 0, e.r, e.flash > 0 ? '#fde68a' : 'rgba(168, 146, 122, 0.3)', e.hits ? '#f87171' : '#a8927a', 2);
        label(v, e.kind, e.x, e.r + 0.55, '#a8927a');
        if (e.hits) label(v, `${e.last.toFixed(1)}${e.hits > 1 ? ` ×${e.hits}` : ''}`, e.x, -e.r - 0.3, '#fde68a');
      }
      if (s.active) {
        circle(v, s.x, 0, SHOT_R, '#6ee7b7', '#ecfdf5', 2);
        label(v, `${s.damage.toFixed(1)}`, s.x, -0.6, '#6ee7b7');
      }
      label(v, `pierceLeft ${s.pierceLeft}   hitIds [${s.hitIds.join(', ')}]`, -9.5, -2.9, '#d6c4ad', 'left');
    },
    {metresAcross: 21, paused},
  );
  return <canvas ref={ref} aria-label="A shot flying left to right through a line of six foes, showing the power each one takes and how far it is pushed" />;
}
