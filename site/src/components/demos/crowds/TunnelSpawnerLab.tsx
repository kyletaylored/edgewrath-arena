import React, {useRef, useState} from 'react';
import {offscreenDistance, pickTunnels, TUNNEL_RADIUS, tunnelExit, tunnelSpots} from '../../../../../tunnels';
import DemoFrame, {Slider} from '../DemoFrame';
import {circle, label, useCanvas2D, type View2D} from '../useCanvas2D';

/**
 * The tunnel spawner. Tunnel positions, the camera-view test and the tunnel picking are the game's own
 * functions from tunnels.ts. The spawner itself is a copy of updateSpawner in survivor.ts with its numbers:
 * a steady trickle in clumps of 2 to 4 from one of the three nearest hidden tunnels, and a rush from four
 * tunnels every 24 s from 25 s in. Foes here fade out after a few seconds to stand in for the hero
 * knocking them out, so the alive cap doesn't fill up.
 */
const ARENA_R = 40;
const surviveSeconds = (level: number) => 72 + level * 4;
const aliveCap = (level: number) => 60 + level * 6;
const spawnRate = (level: number) => 1.4 + level * 0.09;
const SPAWN_RAMP = 1.8;
const RING_EVERY = 24;
const RING_FIRST = 25;
const ringSize = (level: number) => 10 + level;
const RUSH_TUNNELS = 4;
const FINALE_AT = 0.65;

export default function TunnelSpawnerLab() {
  const [level, setLevel] = useState(1);
  const [speed, setSpeed] = useState(2);
  const [readout, setReadout] = useState('');
  return (
    <DemoFrame
      title="Tunnels that spawn off screen"
      badge="real game code (tunnels.ts)"
      height={460}
      stats={readout}
      controls={
        <>
          <Slider label="stage" value={level} min={1} max={10} step={1} onChange={setLevel} />
          <Slider label="time speed" value={speed} min={1} max={6} step={0.5} onChange={setSpeed} format={(v) => `${v}×`} />
        </>
      }
      note="Drag to move the hero. The shape round the hero is the camera's view (tunnels.ts offscreenDistance): short towards the camera at the bottom, long away from it. Only tunnels outside the dashed line (3 m further out) can be used. The bar shows the stage timer, the rushes and the finale at 65%, where a champion would enter."
    >
      {({resetKey, paused}) => <TunnelCanvas key={`${resetKey}-${level}`} paused={paused} {...{level, speed, setReadout}} />}
    </DemoFrame>
  );
}

function TunnelCanvas({level, speed, setReadout, paused}: any) {
  const sim = useRef({hero: {x: 0, z: 8}, elapsed: 0, spawnAcc: 2, ringTimer: RING_FIRST, foes: [] as {x: number; z: number; life: number}[], flash: new Map<object, number>(), banner: 0, hud: 0});
  const ref = useCanvas2D(
    (base, rawDt, p) => {
      const s = sim.current;
      const dt = rawDt * speed;
      const scale = Math.min(base.w, base.h - 40) / (ARENA_R * 2 + 6);
      const v: View2D = {...base, scale, px: (x) => base.w / 2 + x * scale, pz: (z) => (base.h - 40) / 2 + z * scale};
      const h = s.hero;
      if (p.down) {
        const tx = (p.x * base.scale) / scale;
        const tz = (p.z * base.scale + 20) / scale;
        const d = Math.hypot(tx - h.x, tz - h.z);
        const step = Math.min(d, 5.8 * rawDt);
        if (d > 0.05) (h.x += ((tx - h.x) / d) * step), (h.z += ((tz - h.z) / d) * step);
        const hd = Math.hypot(h.x, h.z);
        if (hd > ARENA_R - 1) (h.x *= (ARENA_R - 1) / hd), (h.z *= (ARENA_R - 1) / hd);
      }

      // updateSpawner: a trickle that speeds up over the timer, in clumps, up to the alive cap.
      const total = surviveSeconds(level);
      s.elapsed += dt;
      if (s.elapsed >= total) (s.elapsed = 0), (s.ringTimer = RING_FIRST), (s.spawnAcc = 2), (s.foes.length = 0);
      const progress = Math.min(1, s.elapsed / total);
      s.spawnAcc += spawnRate(level) * (1 + SPAWN_RAMP * progress) * dt;
      const cap = aliveCap(level);
      while (s.spawnAcc >= 1 && s.foes.length < cap) {
        const clump = Math.min(cap - s.foes.length, Math.floor(s.spawnAcc), 2 + Math.floor(Math.random() * 3));
        s.spawnAcc -= clump;
        const tunnel = pickTunnels(h.x, h.z, ARENA_R, 3)[Math.floor(Math.random() * 3)] ?? pickTunnels(h.x, h.z, ARENA_R, 1)[0];
        s.flash.set(tunnel, 0.6);
        for (let i = 0; i < clump; i++) s.foes.push({...tunnelExit(tunnel), life: 3 + Math.random() * 5});
      }
      if (s.foes.length >= cap) s.spawnAcc = Math.min(s.spawnAcc, 1);
      s.ringTimer -= dt;
      if (s.ringTimer <= 0) {
        s.ringTimer = RING_EVERY;
        s.banner = 2;
        const n = Math.min(ringSize(level), cap + 12 - s.foes.length);
        const tunnels = pickTunnels(h.x, h.z, ARENA_R, RUSH_TUNNELS);
        if (n > 0) for (const t of tunnels) s.flash.set(t, 1.2);
        for (let i = 0; i < n; i++) s.foes.push({...tunnelExit(tunnels[i % tunnels.length], 1.8), life: 4 + Math.random() * 5});
      }
      for (let i = s.foes.length - 1; i >= 0; i--) {
        const f = s.foes[i];
        f.life -= dt;
        if (f.life <= 0) {
          s.foes.splice(i, 1);
          continue;
        }
        const d = Math.hypot(h.x - f.x, h.z - f.z) || 1;
        if (d > 1.8) (f.x += ((h.x - f.x) / d) * 3.3 * dt), (f.z += ((h.z - f.z) / d) * 3.3 * dt);
      }

      // Arena, the camera's view round the hero, and the tunnels.
      const {ctx} = v;
      circle(v, 0, 0, ARENA_R, 'rgba(214, 185, 140, 0.07)', '#6e5a47', 2);
      for (const extra of [0, 3]) {
        ctx.beginPath();
        for (let k = 0; k <= 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          const r = offscreenDistance(a) + extra;
          ctx.lineTo(v.px(h.x + Math.sin(a) * r), v.pz(h.z + Math.cos(a) * r));
        }
        ctx.setLineDash(extra ? [5, 5] : []);
        ctx.strokeStyle = extra ? 'rgba(253, 230, 138, 0.5)' : 'rgba(253, 230, 138, 0.25)';
        if (!extra) (ctx.fillStyle = 'rgba(253, 230, 138, 0.06)'), ctx.fill();
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const t of tunnelSpots(ARENA_R)) {
        const dx = t.x - h.x;
        const dz = t.z - h.z;
        const hidden = Math.hypot(dx, dz) > offscreenDistance(Math.atan2(dx, dz)) + 3;
        const fl = Math.max(0, (s.flash.get(t) ?? 0) - rawDt);
        s.flash.set(t, fl);
        circle(v, t.x, t.z, TUNNEL_RADIUS + fl * 1.5, fl > 0 ? 'rgba(249, 115, 22, 0.6)' : hidden ? '#2a1f16' : 'rgba(248, 113, 113, 0.25)', hidden ? '#a8927a' : '#f87171', 1.5);
      }
      for (const f of s.foes) circle(v, f.x, f.z, 0.78, '#d6c4ad');
      circle(v, h.x, h.z, 0.9, '#f59e0b', '#fde68a', 2);
      label(v, 'camera side ↓', 0, ARENA_R + 2.4, '#a8927a');
      if (s.banner > 0) (s.banner -= rawDt), label(v, 'THE TUNNELS RUMBLE! KEEP MOVING!', 0, -ARENA_R - 1, '#f97316');

      // Timeline: the stage timer, each rush, and the finale.
      const x0 = 16;
      const x1 = base.w - 16;
      const y = base.h - 24;
      ctx.fillStyle = '#2a1f16';
      ctx.fillRect(x0, y - 6, x1 - x0, 12);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.6)';
      ctx.fillRect(x0, y - 6, (x1 - x0) * progress, 12);
      ctx.fillStyle = '#f97316';
      for (let t = RING_FIRST; t < total - 2; t += RING_EVERY) ctx.fillRect(x0 + ((x1 - x0) * t) / total - 1.5, y - 10, 3, 20);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(x0 + (x1 - x0) * FINALE_AT - 2, y - 12, 4, 24);
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#d6c4ad';
      ctx.fillText(`${s.elapsed.toFixed(0)} / ${total} s · rushes (orange) · finale (red)`, x0, y - 12);

      s.hud -= rawDt;
      if (s.hud <= 0) {
        s.hud = 0.5;
        setReadout(`${s.foes.length} / ${cap} alive\n${(spawnRate(level) * (1 + SPAWN_RAMP * progress)).toFixed(2)} spawns / s\nnext rush in ${s.ringTimer.toFixed(0)} s`);
      }
    },
    {metresAcross: 90, paused},
  );
  return <canvas ref={ref} aria-label="Top-down view of the arena with its tunnel holes, the camera's view round the hero, foes coming up from hidden tunnels, and a stage timeline" />;
}
