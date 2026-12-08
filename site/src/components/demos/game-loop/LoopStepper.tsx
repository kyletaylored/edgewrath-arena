import React, {useEffect, useRef, useState} from 'react';
import DemoFrame, {Toggle} from '../DemoFrame';
import {circle, grid, label, type View2D} from '../useCanvas2D';

/**
 * Loop stepper. A dot bounces between two walls at a constant speed, moved by `speed * dt` each frame and
 * checked against the walls only where it lands (a discrete check, like most game collision). The frame
 * delta goes through the same two steps as the main useFrame in Game.tsx:
 *   const dt = feelTimeScale(Math.min(delta, 0.08));
 * i.e. the 0.08 s cap, then feel.tsx's hit-stop (time scale 0.06 while a hit-stop is running).
 * This demo runs its own requestAnimationFrame loop rather than useCanvas2D, because useCanvas2D always caps.
 */
const DT_CAP = 0.08;
const HIT_STOP_SCALE = 0.06;
const SPEED = 8; // metres per second
const R = 0.3; // dot radius
const WALL_X = 5; // inner faces of the walls at ±5 m
const WALL_W = 0.4;
const HISTORY = 120;

export default function LoopStepper() {
  const [cap, setCap] = useState(true);
  const [paused, setPaused] = useState(false);
  const [readout, setReadout] = useState({raw: 0, used: 0, scale: 1, escapes: 0});
  const ctl = useRef({step: false, stallArmed: false, hitStop: 0});

  return (
    <DemoFrame
      title="Delta time: cap, stall, step and hit-stop"
      badge="standalone"
      height={300}
      controls={
        <>
          <Toggle label="cap dt at 0.08 s" value={cap} onChange={setCap} />
          <button className="ew-btn" type="button" onClick={() => setPaused((p) => !p)}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button className="ew-btn" type="button" disabled={!paused} onClick={() => (ctl.current.step = true)}>
            Step one frame
          </button>
          <button className="ew-btn" type="button" onClick={() => (ctl.current.stallArmed = true)}>
            Stall 300 ms near the wall
          </button>
          <button className="ew-btn" type="button" onClick={() => (ctl.current.hitStop = Math.max(ctl.current.hitStop, 0.22))}>
            Hit-stop (0.22 s)
          </button>
          <span>
            raw <output>{(readout.raw * 1000).toFixed(0)} ms</output> · used <output>{(readout.used * 1000).toFixed(1)} ms</output> · scale <output>{readout.scale}</output> · escaped <output>{readout.escapes}</output>
          </span>
        </>
      }
      note="The stall button freezes the page for 300 ms just before the dot reaches a wall. With the cap off, the next frame's dt is about 0.3 s and the dot moves 2.4 m in one go, straight through the wall. With the cap on it moves at most 0.64 m and the wall catches it. The bars along the bottom are recent frame times."
    >
      {({resetKey, paused: offscreen}) => <Stage key={resetKey} cap={cap} paused={paused} offscreen={offscreen} ctl={ctl} onReadout={setReadout} />}
    </DemoFrame>
  );
}

function Stage({cap, paused, offscreen, ctl, onReadout}: {cap: boolean; paused: boolean; offscreen: boolean; ctl: React.MutableRefObject<{step: boolean; stallArmed: boolean; hitStop: number}>; onReadout: (r: {raw: number; used: number; scale: number; escapes: number}) => void}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const opts = useRef({cap, paused});
  opts.current = {cap, paused};
  // Kept outside the effect so scrolling away and back (which stops the loop) doesn't restart the dot.
  const simRef = useRef({x: 0, dir: 1, escaped: 0, escapes: 0});

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || offscreen) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sim = simRef.current;
    const history = new Float32Array(HISTORY); // raw frame times, a ring buffer: no allocation per frame
    let head = 0;
    let last = performance.now();
    let raf = 0;
    let readoutTimer = 0;
    let rawDt = 0;
    let usedDt = 0;
    let scale = 1;

    const view: View2D = {ctx, w: 0, h: 0, scale: 1, px: (x) => view.w / 2 + x * view.scale, pz: (z) => view.h / 2 + z * view.scale};
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.w = r.width;
      view.h = r.height;
      view.scale = r.width / 14;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const advance = (dt: number) => {
      if (sim.escaped > 0) {
        // Out past a wall: let it fly for a moment, then put it back in the middle.
        sim.x += sim.dir * SPEED * dt;
        sim.escaped -= dt;
        if (sim.escaped <= 0) sim.x = 0;
        return;
      }
      const before = sim.x;
      sim.x += sim.dir * SPEED * dt;
      // Discrete check: only where the dot ends up this frame.
      const hitsWall = Math.abs(sim.x) + R > WALL_X && Math.abs(sim.x) - R < WALL_X + WALL_W;
      if (hitsWall) {
        sim.x = Math.sign(sim.x) * (WALL_X - R);
        sim.dir = -sim.dir;
      } else if (Math.abs(sim.x) - R >= WALL_X + WALL_W && Math.abs(before) < WALL_X) {
        sim.escaped = 0.6;
        sim.escapes++;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const o = opts.current;
      const c = ctl.current;
      // A real stall: block the main thread for 300 ms just before the dot meets a wall.
      const gap = WALL_X - R - Math.abs(sim.x);
      if (c.stallArmed && !o.paused && sim.escaped <= 0 && Math.sign(sim.x || 1) === sim.dir && gap > 0.4 && gap < 0.8) {
        c.stallArmed = false;
        const until = performance.now() + 300;
        while (performance.now() < until) {
          /* busy-wait */
        }
      }
      rawDt = (now - last) / 1000;
      last = now;
      history[head] = rawDt;
      head = (head + 1) % HISTORY;

      const capped = o.cap ? Math.min(rawDt, DT_CAP) : rawDt;
      // feelTimeScale: while a hit-stop is running, time slows to 6%. The timer counts real (capped) time.
      if (c.hitStop > 0) {
        c.hitStop -= capped;
        scale = HIT_STOP_SCALE;
      } else scale = 1;
      if (!o.paused) {
        usedDt = capped * scale;
        advance(usedDt);
      } else if (c.step) {
        c.step = false;
        usedDt = 1 / 60;
        advance(usedDt);
      }

      readoutTimer += rawDt;
      if (readoutTimer > 0.25) {
        readoutTimer = 0;
        onReadout({raw: rawDt, used: usedDt, scale, escapes: sim.escapes});
      }

      // Draw
      ctx.clearRect(0, 0, view.w, view.h);
      grid(view);
      ctx.fillStyle = '#a8927a';
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? WALL_X : -WALL_X - WALL_W;
        ctx.fillRect(view.px(x0), view.pz(-2.2), WALL_W * view.scale, 4.4 * view.scale);
      }
      circle(view, sim.x, -0.4, R, sim.escaped > 0 ? '#f87171' : '#f59e0b', '#fde68a', 2);
      label(view, `dt ${(usedDt * 1000).toFixed(1)} ms → moved ${(SPEED * usedDt).toFixed(2)} m`, 0, -1.4);
      if (scale < 1) label(view, 'HIT-STOP', 0, 0.6, '#fde68a');
      if (o.paused) label(view, 'PAUSED', 0, 0.6, '#fde68a');

      // Frame-time bars: 16.7 ms is one notch, the 80 ms cap is the dashed line.
      const baseY = view.h - 6;
      const bw = view.w / HISTORY;
      for (let i = 0; i < HISTORY; i++) {
        const v = history[(head + i) % HISTORY];
        const hpx = Math.min(70, v * 1000 * 0.5);
        ctx.fillStyle = v > DT_CAP ? '#f87171' : v > 0.02 ? '#f59e0b' : '#34d399';
        ctx.fillRect(i * bw, baseY - hpx, Math.max(1, bw - 1), hpx);
      }
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, baseY - DT_CAP * 1000 * 0.5);
      ctx.lineTo(view.w, baseY - DT_CAP * 1000 * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [offscreen, ctl, onReadout]);

  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="A dot bouncing between two walls, with a bar chart of recent frame times" />;
}
