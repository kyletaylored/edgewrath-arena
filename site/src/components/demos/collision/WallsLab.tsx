import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, label, useCanvas2D, type View2D} from '../useCanvas2D';

/**
 * Walls lab. The arena's wall is a ring of box colliders, placed like makeWallSegments and ArenaColliders in
 * arenaShell.tsx (22 segments for an arena radius of 40, each box `segLen * 0.55` long either side and 0.85
 * thick, centred 0.7 m outside the arena edge). The front segments are cut away visually for the camera but
 * keep their colliders. Behind them sits the hard radial clamp from stepHeroMovement in Game.tsx: whatever
 * happened this frame, the hero ends it no further than `arenaR - 1.0` from the centre.
 */
const ARENA_R = 40;
/** The radius of the hero's CapsuleCollider in Game.tsx. */
const HERO_R = 0.4;
const COUNT = Math.max(16, Math.round(ARENA_R * 0.55));
const SEG_LEN = (2 * Math.PI * (ARENA_R + 0.6)) / COUNT;
const SEGS = Array.from({length: COUNT}, (_, i) => {
  const angle = (i / COUNT) * Math.PI * 2;
  return {angle, x: Math.sin(angle) * (ARENA_R + 0.7), z: Math.cos(angle) * (ARENA_R + 0.7), cut: Math.cos(angle) > 0.22};
});

export default function WallsLab() {
  const [colliders, setColliders] = useState(true);
  const [clamp, setClamp] = useState(true);
  const [lenFactor, setLenFactor] = useState(0.55);
  const [speed, setSpeed] = useState(5.8);
  const [whole, setWhole] = useState(false);
  return (
    <DemoFrame
      title="Walls and the radial clamp"
      badge="standalone"
      height={380}
      controls={
        <>
          <Toggle label="wall colliders" value={colliders} onChange={setColliders} />
          <Toggle label={`radial clamp (arenaR - 1.0 = ${ARENA_R - 1})`} value={clamp} onChange={setClamp} />
          <Toggle label="whole arena" value={whole} onChange={setWhole} />
          <Slider label="collider half-length × segLen" value={lenFactor} min={0.35} max={0.6} step={0.01} onChange={setLenFactor} format={(v) => (v < 0.5 ? `${v.toFixed(2)} (gaps!)` : v.toFixed(2))} />
          <Slider label="hero speed (m/s)" value={speed} min={2} max={60} step={0.2} onChange={setSpeed} format={(v) => v.toFixed(1)} />
        </>
      }
      note="Drag to walk the hero towards your finger or pointer. The dashed wall at the front is cut away so the camera can see in, but its colliders are still there. Turn both safety nets off and walk out; then try a speed of 60 with only the colliders on."
    >
      {({resetKey, paused}) => <WallsCanvas key={resetKey} paused={paused} {...{colliders, clamp, lenFactor, speed, whole}} />}
    </DemoFrame>
  );
}

function WallsCanvas({colliders, clamp, lenFactor, speed, whole, paused}: any) {
  const hero = useRef({x: 0, z: 34, escaped: false});
  const ref = useCanvas2D(
    (base, dt, p) => {
      const h = hero.current;
      // Our own camera: follow the hero up close, or fit the whole arena.
      const s = whole ? Math.min(base.w, base.h) / (ARENA_R * 2 + 8) : base.scale;
      const camX = whole ? 0 : h.x;
      const camZ = whole ? 0 : h.z;
      const v: View2D = {...base, scale: s, px: (x) => base.w / 2 + (x - camX) * s, pz: (z) => base.h / 2 + (z - camZ) * s};
      if (p.down) {
        const tx = camX + (p.x * base.scale) / s;
        const tz = camZ + (p.z * base.scale) / s;
        const dx = tx - h.x;
        const dz = tz - h.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.1) {
          const step = Math.min(d, speed * dt);
          h.x += (dx / d) * step;
          h.z += (dz / d) * step;
        }
      }
      // 1. Colliders: push the hero's circle out of every wall box (what the physics engine does for us).
      if (colliders) for (const seg of SEGS) pushOutOfBox(h, seg, SEG_LEN * lenFactor, 0.85);
      // 2. The clamp, after everything else, so nothing can leave the ring.
      const dist = Math.hypot(h.x, h.z);
      if (clamp && dist > ARENA_R - 1.0) {
        h.x = (h.x / dist) * (ARENA_R - 1.0);
        h.z = (h.z / dist) * (ARENA_R - 1.0);
      }
      h.escaped = Math.hypot(h.x, h.z) > ARENA_R + 1.6;

      v.ctx.fillStyle = 'rgba(214, 185, 140, 0.07)';
      v.ctx.beginPath();
      v.ctx.arc(v.px(0), v.pz(0), ARENA_R * s, 0, Math.PI * 2);
      v.ctx.fill();
      if (clamp) circle(v, 0, 0, ARENA_R - 1.0, undefined, 'rgba(52, 211, 153, 0.6)', 1.5);
      for (const seg of SEGS) drawBox(v, seg, SEG_LEN * lenFactor, 0.85, colliders);
      circle(v, h.x, h.z, Math.max(HERO_R, whole ? 0.9 : 0), '#f59e0b', '#fde68a', 2);
      label(v, h.escaped ? 'out of the arena!' : `${Math.hypot(h.x, h.z).toFixed(1)} m from centre`, h.x, h.z - 1.4, h.escaped ? '#f87171' : '#fde68a');
      if (!whole) label(v, 'camera side (+z)', camX, camZ + base.h / 2 / s - 0.6, '#a8927a');
    },
    {metresAcross: 26, paused},
  );
  return <canvas ref={ref} aria-label="Top-down view of the arena wall as a ring of box colliders, with the hero you can walk into it" />;
}

/** Circle against a box rotated by the segment's angle: move into the box's frame, push out, move back. */
function pushOutOfBox(h: {x: number; z: number}, seg: (typeof SEGS)[number], hx: number, hz: number) {
  const c = Math.cos(seg.angle);
  const sn = Math.sin(seg.angle);
  const dx = h.x - seg.x;
  const dz = h.z - seg.z;
  // Local x runs along the wall, local z points out of the arena.
  const lx = dx * c - dz * sn;
  const lz = dx * sn + dz * c;
  const qx = Math.max(-hx, Math.min(hx, lx));
  const qz = Math.max(-hz, Math.min(hz, lz));
  let ox = lx - qx;
  let oz = lz - qz;
  const d = Math.hypot(ox, oz);
  if (d >= HERO_R) return;
  if (d > 1e-6) {
    // Move the centre out along the offset from the box's nearest point until it is HERO_R away.
    ox = qx + (ox / d) * HERO_R;
    oz = qz + (oz / d) * HERO_R;
  } else {
    // The centre is inside the box: leave by the nearest face.
    const px = hx - Math.abs(lx);
    const pz = hz - Math.abs(lz);
    ox = px < pz ? Math.sign(lx || 1) * (hx + HERO_R) : lx;
    oz = px < pz ? lz : Math.sign(lz || 1) * (hz + HERO_R);
  }
  h.x = seg.x + ox * c + oz * sn;
  h.z = seg.z - ox * sn + oz * c;
}

function drawBox(v: View2D, seg: (typeof SEGS)[number], hx: number, hz: number, solid: boolean) {
  const {ctx} = v;
  ctx.save();
  ctx.translate(v.px(seg.x), v.pz(seg.z));
  // Canvas y is world z, so a world rotation about +y by `angle` is a canvas rotation by -angle.
  ctx.rotate(-seg.angle);
  ctx.setLineDash(seg.cut ? [4, 4] : []);
  ctx.fillStyle = solid ? (seg.cut ? 'rgba(248, 113, 113, 0.12)' : 'rgba(168, 146, 122, 0.45)') : 'rgba(168, 146, 122, 0.08)';
  ctx.strokeStyle = seg.cut ? '#f87171' : '#d6c4ad';
  ctx.lineWidth = 1;
  ctx.fillRect(-hx * v.scale, -hz * v.scale, hx * 2 * v.scale, hz * 2 * v.scale);
  ctx.strokeRect(-hx * v.scale, -hz * v.scale, hx * 2 * v.scale, hz * 2 * v.scale);
  ctx.restore();
}
