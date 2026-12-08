import '../../../lib/playgroundConfig';
import React, {useRef, useState} from 'react';
import {ATTACK_END, attackStyle, sampleAttack, type Pose} from '../../../../../heroMotion';
import {MOUNTS} from '../../../../../heroWeapons';
import {WEAPONS} from '../../../../../constants';
import type {WeaponId} from '../../../../../types';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {useCanvas2D, type View2D} from '../useCanvas2D';

/**
 * Real game code: attackStyle() and sampleAttack() from heroMotion.ts pick and sample the move, and the
 * weapon tilt comes from MOUNTS in heroWeapons.tsx. Drawn side-on (forward to the right) as a stick arm:
 * the torso turns by `pitch`, the upper arm by `sx`, the forearm by `el` more, the weapon by `wr` and the
 * mount's own tilt. Lengths come from PIVOTS in heroParts.ts (shoulder 1.38, elbow 1.04, waist 0.85) and
 * the mounts (the hand sits 0.58 below the shoulder). The base pose is heroRig.tsx's standing pose with no
 * walk, Wrath, breathing or recoil.
 */
const BASE: Pose = {sx: -0.12, sz: 0.08, el: 0.1, wr: 0, yaw: 0, pitch: 0, dip: 0};
const CHOICES: WeaponId[] = ['sun_mace', 'battle_axe', 'magic_staff', 'flintlock', 'dawn_lance', 'throwing_axe'];
const CHANNELS: {key: keyof Pose; color: string}[] = [
  {key: 'sx', color: '#f59e0b'},
  {key: 'el', color: '#60a5fa'},
  {key: 'wr', color: '#f472b6'},
  {key: 'yaw', color: '#86efac'},
  {key: 'pitch', color: '#c4b5fd'},
];

/** Turns a point given as (up, forward) by angle a about the x axis, the way three.js turns a bone. */
function turn(up: number, fwd: number, a: number): [number, number] {
  return [up * Math.cos(a) + fwd * Math.sin(a), fwd * Math.cos(a) - up * Math.sin(a)];
}

function drawFigure(v: View2D, x0: number, y0: number, w: number, h: number, pose: Pose, weapon: WeaponId) {
  const {ctx} = v;
  const s = Math.min(w / 1.9, h / 2.3);
  const ox = x0 + w * 0.42;
  const oy = y0 + h - 12;
  const P = (up: number, fwd: number) => [ox + fwd * s, oy - up * s] as const;
  // Ground and the hips.
  ctx.strokeStyle = 'rgba(253,230,138,0.25)';
  ctx.beginPath();
  ctx.moveTo(x0 + 10, oy);
  ctx.lineTo(x0 + w - 10, oy);
  ctx.stroke();
  const hipUp = 0.85 - pose.dip;
  const line = (a: readonly [number, number], b: readonly [number, number], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  };
  line(P(0, 0), P(hipUp, 0), '#a8927a', 5);
  // Torso, leaning by pitch about the waist.
  const [tu, tf] = turn(0.53, 0, pose.pitch);
  const shoulder = [hipUp + tu, tf] as const;
  line(P(hipUp, 0), P(shoulder[0], shoulder[1]), '#a8927a', 8);
  const [hu, hf] = turn(0.22, 0, pose.pitch);
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath();
  const head = P(shoulder[0] + hu, shoulder[1] + hf);
  ctx.arc(head[0], head[1], 0.13 * s, 0, Math.PI * 2);
  ctx.fill();
  // Upper arm, forearm, then the weapon, each turning on top of its parent.
  const a1 = pose.pitch + pose.sx;
  const [eu, ef] = turn(-0.34, 0, a1);
  const elbow = [shoulder[0] + eu, shoulder[1] + ef] as const;
  const a2 = a1 + pose.el;
  const [wu, wf] = turn(-0.24, 0, a2);
  const hand = [elbow[0] + wu, elbow[1] + wf] as const;
  const mount = MOUNTS[weapon];
  const a3 = a2 + pose.wr * (mount.wrist ?? 1) + (mount.rot?.[0] ?? 0);
  const [pu, pf] = turn(0.62, 0, a3);
  line(P(hand[0], hand[1]), P(hand[0] + pu, hand[1] + pf), '#cbd5e1', 4);
  line(P(shoulder[0], shoulder[1]), P(elbow[0], elbow[1]), '#f59e0b', 6);
  line(P(elbow[0], elbow[1]), P(hand[0], hand[1]), '#60a5fa', 6);
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 11px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('side view, forward →', x0 + 10, y0 + 16);
}

function drawGraph(v: View2D, x0: number, y0: number, w: number, h: number, weapon: WeaponId, t: number) {
  const {ctx} = v;
  const style = attackStyle(weapon);
  const pad = 26;
  const gx = (time: number) => x0 + pad + (time / ATTACK_END) * (w - pad - 8);
  const gy = (val: number) => y0 + h / 2 - (val / 3.2) * (h / 2 - 14);
  ctx.strokeStyle = 'rgba(253,230,138,0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gx(0), gy(0));
  ctx.lineTo(gx(ATTACK_END), gy(0));
  ctx.stroke();
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ['windup', 'strike', 'follow'].forEach((name, i) => {
    const x = gx(style.times[i]);
    ctx.strokeStyle = 'rgba(253,230,138,0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y0 + 14);
    ctx.lineTo(x, y0 + h - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${name} ${style.times[i]}s`, x, y0 + 10 + (i % 2) * 11);
  });
  for (const c of CHANNELS) {
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const time = (i / 96) * ATTACK_END;
      const p = sampleAttack(style, time, BASE, 1);
      if (i === 0) ctx.moveTo(gx(time), gy(p[c.key]));
      else ctx.lineTo(gx(time), gy(p[c.key]));
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx(t), y0 + 4);
  ctx.lineTo(gx(t), y0 + h - 4);
  ctx.stroke();
  ctx.textAlign = 'left';
  CHANNELS.forEach((c, i) => {
    ctx.fillStyle = c.color;
    ctx.fillText(c.key, x0 + 2, y0 + 30 + i * 12);
  });
}

export default function PoseScrubberScene() {
  const [weapon, setWeapon] = useState<WeaponId>('sun_mace');
  const [time, setTime] = useState(0.15);
  const [play, setPlay] = useState(true);
  const [slow, setSlow] = useState(0.25);
  const tRef = useRef(0);
  const shown = useRef(0);
  const style = attackStyle(weapon);
  const kind = style.times[0] === 0.075 ? 'MELEE' : style.times[0] === 0.06 ? 'RANGED' : 'THRUST';
  const pose = sampleAttack(style, time, BASE, 1);

  return (
    <DemoFrame
      title="Pose scrubber: three key poses and an ease back"
      badge="real game code"
      height={300}
      controls={
        <>
          <label>
            <span>Weapon (right hand)</span>
            <select value={weapon} onChange={(e) => setWeapon(e.target.value as WeaponId)}>
              {CHOICES.map((w) => (
                <option key={w} value={w}>
                  {WEAPONS[w]?.name ?? w}
                </option>
              ))}
            </select>
          </label>
          <Slider
            label="time (s)"
            value={time}
            min={0}
            max={ATTACK_END}
            step={0.005}
            onChange={(v) => {
              setPlay(false);
              tRef.current = v;
              setTime(v);
            }}
            format={(v) => v.toFixed(3)}
          />
          <Toggle label="Play on a loop" value={play} onChange={setPlay} />
          <Slider label="speed" value={slow} min={0.05} max={1} onChange={setSlow} format={(v) => `${v.toFixed(2)}×`} />
          <span>
            style <output>{kind}</output> · sx <output>{pose.sx.toFixed(2)}</output> · el <output>{pose.el.toFixed(2)}</output> · wr <output>{pose.wr.toFixed(2)}</output> · pitch <output>{pose.pitch.toFixed(2)}</output>
          </span>
        </>
      }
      note="Drag across the graph (or use the time slider) to scrub. Each curve is one channel of the pose sampled by sampleAttack(); the dashed lines are the key-pose times. After the follow-through, the arm eases back to rest by 0.48 s."
    >
      {({resetKey, paused}) => (
        <ScrubCanvas key={resetKey} paused={paused} weapon={weapon} play={play} slow={slow} tRef={tRef} shown={shown} onTime={setTime} stop={() => setPlay(false)} />
      )}
    </DemoFrame>
  );
}

function ScrubCanvas({paused, weapon, play, slow, tRef, shown, onTime, stop}: any) {
  const ref = useCanvas2D(
    (v, dt, p) => {
      const wide = v.w >= 520;
      const fig = wide ? {x: 0, y: 0, w: v.w * 0.38, h: v.h} : {x: 0, y: 0, w: v.w, h: v.h * 0.5};
      const gr = wide ? {x: v.w * 0.38, y: 0, w: v.w * 0.62, h: v.h} : {x: 0, y: v.h * 0.5, w: v.w, h: v.h * 0.5};
      if (p.down) {
        // Pointer metres back to pixels, then to a time on the graph.
        const px = v.w / 2 + p.x * v.scale;
        const u = (px - gr.x - 26) / (gr.w - 34);
        tRef.current = Math.max(0, Math.min(ATTACK_END, u * ATTACK_END));
        if (p.pressed) stop();
      } else if (play) {
        tRef.current = (tRef.current + dt * slow) % (ATTACK_END + 0.12);
      }
      const t = Math.min(ATTACK_END, tRef.current);
      const pose = sampleAttack(attackStyle(weapon), t, BASE, 1);
      drawFigure(v, fig.x, fig.y, fig.w, fig.h, pose, weapon);
      drawGraph(v, gr.x, gr.y, gr.w, gr.h, weapon, t);
      // Keep the readout in step about ten times a second rather than re-rendering every frame.
      shown.current += dt;
      if (shown.current > 0.1 || p.down) {
        shown.current = 0;
        onTime(t);
      }
    },
    {paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="A side view of the hero's arm in the current pose, beside a graph of each pose channel over the move" />;
}
