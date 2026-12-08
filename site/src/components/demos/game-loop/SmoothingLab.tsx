import React, {useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Smoothing lab. Two heroes chase the same target:
 *  - gold uses exponential smoothing, the game's approach() in components/TouchControls.tsx:
 *      cur + (target - cur) * (1 - Math.exp(-rate * dt))
 *  - blue uses a naive per-frame lerp, cur += (target - cur) * k, with k chosen so the two match at 60 fps.
 * The simulation runs at the chosen frame rate (fixed steps of 1/fps), so you can see which one changes its
 * speed when the frame rate changes. Default rate 14 is the game's moveSmoothRate.
 */
const FPS_OPTIONS = [30, 60, 120];
const TARGETS = [
  {x: -5, z: -2.5},
  {x: 5, z: -2.5},
  {x: 5, z: 2.5},
  {x: -5, z: 2.5},
];
const TRAIL = 48;

export default function SmoothingLab() {
  const [rate, setRate] = useState(14);
  const [fpsIndex, setFpsIndex] = useState(1);
  const [auto, setAuto] = useState(true);
  const [result, setResult] = useState('');
  const fps = FPS_OPTIONS[fpsIndex];

  return (
    <DemoFrame
      title="Exponential smoothing vs a naive lerp"
      badge="standalone"
      height={340}
      controls={
        <>
          <Slider label="rate (per second)" value={rate} min={2} max={24} step={1} onChange={setRate} format={(v) => String(v)} />
          <Slider label="simulated frame rate" value={fpsIndex} min={0} max={2} step={1} onChange={setFpsIndex} format={(v) => `${FPS_OPTIONS[v]} fps`} />
          <Toggle label="target jumps by itself" value={auto} onChange={setAuto} />
          <span>
            <output>{result || 'waiting for a jump…'}</output>
          </span>
        </>
      }
      note="Gold is approach(), blue is a fixed lerp per frame tuned to match at 60 fps. Move the frame rate to 30 and then 120: gold covers the same share of the distance in the first 0.1 s every time, blue doesn't. Turn the auto target off to chase the pointer instead."
    >
      {({resetKey, paused}) => <Stage key={resetKey} {...{rate, fps, auto, paused, setResult}} />}
    </DemoFrame>
  );
}

function Stage({rate, fps, auto, paused, setResult}: {rate: number; fps: number; auto: boolean; paused: boolean; setResult: (s: string) => void}) {
  const s = useRef({
    gold: {x: 0, z: 0},
    blue: {x: 0, z: 0},
    target: {x: 0, z: 0},
    acc: 0,
    jumpTimer: 0,
    targetIndex: 0,
    // Measuring each jump: sim time since it, and the distance each hero had to cover.
    since: -1,
    startGold: 1,
    startBlue: 1,
    trailGold: new Float32Array(TRAIL * 2),
    trailBlue: new Float32Array(TRAIL * 2),
    trailHead: 0,
  });

  const ref = useCanvas2D(
    (v, dt, p) => {
      const st = s.current;
      grid(v);
      const step = 1 / fps;
      // Naive lerp factor tuned so it behaves like approach() at exactly 60 fps.
      const k60 = 1 - Math.exp(-rate / 60);

      if (!auto) {
        st.target.x = p.x;
        st.target.z = p.z;
      }
      st.acc += dt;
      while (st.acc >= step) {
        st.acc -= step;
        if (auto) {
          st.jumpTimer -= step;
          if (st.jumpTimer <= 0) {
            st.jumpTimer = 1.4;
            st.targetIndex = (st.targetIndex + 1) % TARGETS.length;
            st.target.x = TARGETS[st.targetIndex].x;
            st.target.z = TARGETS[st.targetIndex].z;
            st.since = 0;
            st.startGold = Math.hypot(st.target.x - st.gold.x, st.target.z - st.gold.z) || 1;
            st.startBlue = Math.hypot(st.target.x - st.blue.x, st.target.z - st.blue.z) || 1;
          }
        }
        // approach(): framerate independent.
        const a = 1 - Math.exp(-rate * step);
        st.gold.x += (st.target.x - st.gold.x) * a;
        st.gold.z += (st.target.z - st.gold.z) * a;
        // Naive: the same fraction every frame, however long the frame was.
        st.blue.x += (st.target.x - st.blue.x) * k60;
        st.blue.z += (st.target.z - st.blue.z) * k60;

        if (st.since >= 0) {
          st.since += step;
          if (st.since >= 0.1 - 1e-6) {
            st.since = -1;
            const g = 1 - Math.hypot(st.target.x - st.gold.x, st.target.z - st.gold.z) / st.startGold;
            const b = 1 - Math.hypot(st.target.x - st.blue.x, st.target.z - st.blue.z) / st.startBlue;
            setResult(`after 0.1 s at ${fps} fps: gold ${Math.round(g * 100)}%, blue ${Math.round(b * 100)}% of the way`);
          }
        }
        const h = st.trailHead;
        st.trailGold[h * 2] = st.gold.x;
        st.trailGold[h * 2 + 1] = st.gold.z;
        st.trailBlue[h * 2] = st.blue.x;
        st.trailBlue[h * 2 + 1] = st.blue.z;
        st.trailHead = (h + 1) % TRAIL;
      }

      for (let i = 0; i < TRAIL; i++) {
        const j = ((st.trailHead + i) % TRAIL) * 2;
        const fade = (i / TRAIL) * 0.5;
        circle(v, st.trailGold[j], st.trailGold[j + 1], 0.08, `rgba(245, 158, 11, ${fade})`);
        circle(v, st.trailBlue[j], st.trailBlue[j + 1], 0.08, `rgba(96, 165, 250, ${fade})`);
      }
      circle(v, st.target.x, st.target.z, 0.35, undefined, '#fde68a', 2);
      label(v, 'target', st.target.x, st.target.z - 0.55);
      circle(v, st.blue.x, st.blue.z, 0.45, '#60a5fa', '#dbeafe', 2);
      circle(v, st.gold.x, st.gold.z, 0.45, '#f59e0b', '#fde68a', 2);
    },
    {metresAcross: 14, paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Two dots chasing a target: gold with exponential smoothing, blue with a fixed lerp per frame" />;
}
