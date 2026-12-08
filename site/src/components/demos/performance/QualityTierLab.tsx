import React, {useRef, useState} from 'react';
import DemoFrame, {Slider} from '../DemoFrame';
import {useCanvas2D} from '../useCanvas2D';

/**
 * Auto quality, live. Each frame this demo burns some real CPU time (the "scene weight", scaled down on
 * lower tiers) and runs the same step-down rule as QualityMonitor in quality.ts, with the same constants:
 * ignore frames over 250 ms, wait 3 s after any change, then average 4 s of frames and step down one tier
 * if the average is slower than 1000/42 ms. Auto never steps back up.
 */
const AUTO_WINDOW_SEC = 4;
const AUTO_SLOW_FRAME_MS = 1000 / 42;
const AUTO_IGNORE_FRAME_MS = 250;
const AUTO_SETTLE_SEC = 3;
const TIER_ORDER = ['potato', 'balanced', 'high'] as const;
type Tier = (typeof TIER_ORDER)[number];
/** How much of the scene weight each tier costs. Illustrative only: in the game, resolution, shadows and bloom set this. */
const TIER_COST: Record<Tier, number> = {high: 1, balanced: 0.55, potato: 0.3};
const TIER_COLOUR: Record<Tier, string> = {high: '#34d399', balanced: '#f59e0b', potato: '#f87171'};
const SPAN_SEC = 30;
const HISTORY = 2400;

interface Monitor {
  tier: Tier;
  seenTier: Tier | '';
  settle: number;
  elapsed: number;
  frames: number;
  log: string[];
  t: number[];
  ms: number[];
  tiers: Tier[];
  last: number;
  clock: number;
  spike: boolean;
  shown: number;
}

const newMonitor = (): Monitor => ({tier: 'high', seenTier: '', settle: AUTO_SETTLE_SEC, elapsed: 0, frames: 0, log: [], t: [], ms: [], tiers: [], last: 0, clock: 0, spike: false, shown: 0});

/** QualityMonitor's useFrame body from quality.ts, with `delta` in seconds. */
function monitorStep(w: Monitor, delta: number) {
  if (w.seenTier !== w.tier) {
    w.seenTier = w.tier;
    w.settle = AUTO_SETTLE_SEC;
    w.elapsed = 0;
    w.frames = 0;
  }
  const ms = delta * 1000;
  if (ms > AUTO_IGNORE_FRAME_MS) {
    w.log.unshift(`Ignored a ${ms.toFixed(0)} ms frame (over ${AUTO_IGNORE_FRAME_MS} ms).`);
    return;
  }
  if (w.settle > 0) {
    w.settle -= delta;
    return;
  }
  w.elapsed += delta;
  w.frames += 1;
  if (w.elapsed < AUTO_WINDOW_SEC) return;
  const avgMs = (w.elapsed * 1000) / w.frames;
  w.elapsed = 0;
  w.frames = 0;
  const index = TIER_ORDER.indexOf(w.tier);
  if (avgMs > AUTO_SLOW_FRAME_MS && index > 0) {
    const lower = TIER_ORDER[index - 1];
    w.log.unshift(`[quality] Avg frame ${avgMs.toFixed(1)} ms, stepping down to ${lower}.`);
    w.tier = lower;
  } else {
    w.log.unshift(`Window average ${avgMs.toFixed(1)} ms: fine, staying on ${w.tier}.`);
  }
}

export default function QualityTierLab() {
  const [weight, setWeight] = useState(10);
  const [status, setStatus] = useState({tier: 'high' as Tier, line: 'Settling…', log: [] as string[]});
  const spike = useRef<() => void>(() => {});
  return (
    <DemoFrame
      title="Auto quality stepping down"
      badge="standalone"
      height={300}
      controls={
        <>
          <Slider label="scene weight (ms of work per frame at High)" value={weight} min={0} max={40} step={1} onChange={setWeight} />
          <button className="ew-btn" type="button" onClick={() => spike.current()}>
            Simulate a tab switch (one 400 ms frame)
          </button>
          <span style={{flexBasis: '100%'}}>
            Tier: <output style={{color: TIER_COLOUR[status.tier]}}>{status.tier}</output> · {status.line}
          </span>
          <ul style={{margin: 0, paddingLeft: '1.1rem', flexBasis: '100%', fontSize: '0.8rem'}} aria-live="polite">
            {status.log.slice(0, 3).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </>
      }
      note="This burns real CPU time, so your own machine's speed matters. Raise the weight until the bars cross the dashed 23.8 ms line, then wait: 3 s of settling, a 4 s window, then a step down. Press Reset to start again at High."
    >
      {({resetKey, paused}) => <TierCanvas key={resetKey} paused={paused} weight={weight} setStatus={setStatus} spike={spike} />}
    </DemoFrame>
  );
}

function TierCanvas({paused, weight, setStatus, spike}: {paused: boolean; weight: number; setStatus: (s: {tier: Tier; line: string; log: string[]}) => void; spike: React.MutableRefObject<() => void>}) {
  const mon = useRef<Monitor>(null as unknown as Monitor);
  if (!mon.current) mon.current = newMonitor();
  spike.current = () => (mon.current.spike = true);

  const ref = useCanvas2D(
    (v) => {
      const w = mon.current;
      const now = performance.now();
      // Measure the real gap between frames, uncapped, like R3F's delta.
      const delta = w.last ? (now - w.last) / 1000 : 1 / 60;
      w.last = now;
      w.clock += delta;
      monitorStep(w, delta);
      if (w.log.length > 8) w.log.length = 8;
      w.t.push(w.clock);
      w.ms.push(delta * 1000);
      w.tiers.push(w.tier);
      if (w.t.length > HISTORY) (w.t.shift(), w.ms.shift(), w.tiers.shift());

      // The "scene": busy-wait for the tier's share of the weight (or 400 ms once, for the tab-switch button).
      const burn = w.spike ? 400 : weight * TIER_COST[w.tier];
      w.spike = false;
      const until = now + burn;
      while (performance.now() < until) {}

      const {ctx, w: W, h: H} = v;
      const maxMs = 60;
      const y = (ms: number) => H - 22 - (Math.min(maxMs, ms) / maxMs) * (H - 40);
      const x = (t: number) => 8 + ((t - (w.clock - SPAN_SEC)) / SPAN_SEC) * (W - 16);
      for (let i = 0; i < w.t.length; i++) {
        const px = x(w.t[i]);
        if (px < 8) continue;
        ctx.fillStyle = TIER_COLOUR[w.tiers[i]];
        ctx.fillRect(px, y(w.ms[i]), 2, H - 22 - y(w.ms[i]));
      }
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(8, y(AUTO_SLOW_FRAME_MS));
      ctx.lineTo(W - 8, y(AUTO_SLOW_FRAME_MS));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${AUTO_SLOW_FRAME_MS.toFixed(1)} ms (42 fps)`, 12, y(AUTO_SLOW_FRAME_MS) - 5);
      ctx.fillText('frame time, last 30 s · green High · amber Balanced · red Potato', 12, H - 6);

      if (now - w.shown > 250) {
        w.shown = now;
        const line = w.settle > 0 ? `settling, ${w.settle.toFixed(1)} s left` : `measuring: ${w.elapsed.toFixed(1)} / ${AUTO_WINDOW_SEC} s, average so far ${w.frames ? ((w.elapsed * 1000) / w.frames).toFixed(1) : '–'} ms`;
        setStatus({tier: w.tier, line: w.tier === 'potato' ? `${line} (already the lowest tier)` : line, log: w.log.slice(0, 3)});
      }
    },
    {paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Bar chart of recent frame times, coloured by quality tier, with the 42 fps threshold as a dashed line" />;
}
