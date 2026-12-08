import React, {useMemo, useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Aim lab: the game's two targeting rules side by side.
 *  - Auto-aim (mirrors survivorAutoAim in survivor.ts): the nearest foe by distance to its edge, within the
 *    weapon's range + 0.5; every other call picks the champion instead, if it's in range.
 *  - Aim assist (mirrors computeAimDirection in Game.tsx): for a manual shot, foes inside a cone around the
 *    facing (or within 4.5 m) are scored dist * (1.35 - max(0, dot) * 0.5), times 0.4 for a champion; the
 *    lowest score wins. The cone is 28° with a mouse and 52° on touch; the Assist setting adds 25° (max 95°).
 * Drag to walk the hero (it faces the way it walks). Foe sizes are the game's (0.78, brutes 1.15); the
 * champion's 1.4 is a demo value.
 */
const HERO_SPEED = 5.8; // playerMoveSpeed
const RANGE = 12; // the Bard's Jingle Tambourine
const ASSIST_RANGE = Math.max(RANGE + 4, 15); // fireHandWeapon passes Math.max(w.range + 4, 15)
const CLOSE = 4.5;
const SHOT_EVERY = 0.45;

type Foe = {x: number; z: number; radius: number; champion: boolean};

function makeFoes(): Foe[] {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: Foe[] = [];
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 2.5 + rnd() * 7;
    out.push({x: Math.cos(a) * d, z: Math.sin(a) * d * 0.7, radius: rnd() < 0.2 ? 1.15 : 0.78, champion: false});
  }
  out.push({x: 7, z: -5.5, radius: 1.4, champion: true});
  return out;
}

export default function AimConeLab() {
  const [coneDeg, setConeDeg] = useState(28);
  const [assist, setAssist] = useState(false);
  const [showAuto, setShowAuto] = useState(true);
  const [showCone, setShowCone] = useState(true);
  const foes = useMemo(makeFoes, []);
  const effective = assist ? Math.min(95, coneDeg + 25) : coneDeg;

  return (
    <DemoFrame
      title="Auto-aim and the aim-assist cone"
      badge="standalone"
      height={400}
      controls={
        <>
          <Slider label="cone (°)" value={coneDeg} min={5} max={95} step={1} onChange={setConeDeg} format={(v) => `${v}° → ${effective}° used`} />
          <button className="ew-btn" type="button" onClick={() => setConeDeg(28)}>
            Mouse (28°)
          </button>
          <button className="ew-btn" type="button" onClick={() => setConeDeg(52)}>
            Touch (52°)
          </button>
          <Toggle label="Assist setting (+25°)" value={assist} onChange={setAssist} />
          <Toggle label="show auto-aim" value={showAuto} onChange={setShowAuto} />
          <Toggle label="show aim-assist scores" value={showCone} onChange={setShowCone} />
        </>
      }
      note="Drag to walk; the hero faces the way it walks. Green lines are auto-fire: watch every other shot go to the champion (the big purple foe) once it's within 12.5 m (walk towards it). The gold wedge is the manual aim-assist cone, with each candidate's score; the ringed foe has the lowest score and would take a manual shot."
    >
      {({resetKey, paused}) => <Stage key={resetKey} {...{foes, effective, showAuto, showCone, paused}} />}
    </DemoFrame>
  );
}

function Stage({foes, effective, showAuto, showCone, paused}: {foes: Foe[]; effective: number; showAuto: boolean; showCone: boolean; paused: boolean}) {
  const s = useRef({x: -8, z: 4, rotY: 0, timer: 0, aimAtBoss: false, shot: null as Foe | null, shotLife: 0});

  const ref = useCanvas2D(
    (v, dt, p) => {
      const st = s.current;
      grid(v);
      // Walk toward the pointer while it's held, and face the way of travel (rotY: 0 faces -z, as in the game).
      if (p.down) {
        const dx = p.x - st.x;
        const dz = p.z - st.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.2) {
          const step = Math.min(d, HERO_SPEED * dt);
          st.x += (dx / d) * step;
          st.z += (dz / d) * step;
          st.rotY = Math.atan2(dx, dz) + Math.PI;
        }
      }
      const fwdX = -Math.sin(st.rotY);
      const fwdZ = -Math.cos(st.rotY);

      // --- Auto-aim: survivorAutoAim ---
      st.timer -= dt;
      if (st.timer <= 0) {
        st.timer = SHOT_EVERY;
        let best: Foe | null = null;
        let bestDist = Infinity;
        let boss: Foe | null = null;
        for (const e of foes) {
          const d = Math.hypot(e.x - st.x, e.z - st.z) - e.radius;
          if (d > RANGE + 0.5) continue;
          if (e.champion) boss = e;
          if (d < bestDist) {
            bestDist = d;
            best = e;
          }
        }
        st.aimAtBoss = !st.aimAtBoss;
        if (boss && st.aimAtBoss) best = boss;
        st.shot = best;
        st.shotLife = 0.2;
      }
      st.shotLife -= dt;

      // --- Aim assist: computeAimDirection ---
      const minDot = Math.cos((effective * Math.PI) / 180);
      let pick: Foe | null = null;
      let bestScore = Infinity;
      if (showCone) {
        const a = Math.atan2(fwdZ, fwdX);
        const half = (effective * Math.PI) / 180;
        v.ctx.beginPath();
        v.ctx.moveTo(v.px(st.x), v.pz(st.z));
        v.ctx.arc(v.px(st.x), v.pz(st.z), ASSIST_RANGE * v.scale, a - half, a + half);
        v.ctx.closePath();
        v.ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        v.ctx.fill();
        circle(v, st.x, st.z, CLOSE, undefined, 'rgba(245, 158, 11, 0.3)', 1);
      }
      for (const e of foes) {
        const dx = e.x - st.x;
        const dz = e.z - st.z;
        const dist = Math.hypot(dx, dz);
        let score = Infinity;
        if (dist <= ASSIST_RANGE && dist >= 0.05) {
          const dot = (dx * fwdX + dz * fwdZ) / dist;
          if (dot >= minDot || dist < CLOSE) {
            const bossWeight = e.champion ? 0.4 : 1;
            score = dist * (1.35 - Math.max(0, dot) * 0.5) * bossWeight;
            if (score < bestScore) {
              bestScore = score;
              pick = e;
            }
          }
        }
        circle(v, e.x, e.z, e.radius, e.champion ? 'rgba(167, 139, 250, 0.55)' : 'rgba(168, 146, 122, 0.4)', e.champion ? '#a78bfa' : '#6e5a47');
        if (showCone && score < Infinity) label(v, score.toFixed(1), e.x, e.z + 0.2, '#fde68a');
      }
      if (showCone && pick) circle(v, pick.x, pick.z, pick.radius + 0.35, undefined, '#f59e0b', 3);

      if (showAuto && st.shot && st.shotLife > 0) {
        v.ctx.beginPath();
        v.ctx.moveTo(v.px(st.x), v.pz(st.z));
        v.ctx.lineTo(v.px(st.shot.x), v.pz(st.shot.z));
        v.ctx.strokeStyle = '#34d399';
        v.ctx.lineWidth = 3;
        v.ctx.stroke();
      }
      if (showAuto) circle(v, st.x, st.z, RANGE + 0.5, undefined, 'rgba(52, 211, 153, 0.25)', 1);

      circle(v, st.x, st.z, 0.6, '#f59e0b', '#fde68a', 2);
      v.ctx.beginPath();
      v.ctx.moveTo(v.px(st.x), v.pz(st.z));
      v.ctx.lineTo(v.px(st.x + fwdX * 1.4), v.pz(st.z + fwdZ * 1.4));
      v.ctx.strokeStyle = '#fde68a';
      v.ctx.lineWidth = 3;
      v.ctx.stroke();
    },
    {metresAcross: 26, paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Top-down view of the hero, foes, a champion, the auto-aim target line and the aim-assist cone" />;
}
