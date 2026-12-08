import React, {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';

/**
 * The frame every interactive demo sits in: a title bar with Reset and Fullscreen, the stage (a canvas or
 * an R3F Canvas), an optional stats readout and a row of controls. Reset remounts the stage. Demos load
 * with `client:visible`, so nothing runs until the reader scrolls to them; `paused` is true while the
 * frame is off screen, so a demo can stop its loop when nobody is looking.
 */
export default function DemoFrame({
  title,
  badge,
  height = 360,
  stats,
  controls,
  note,
  children,
}: {
  title: string;
  badge?: string;
  height?: number;
  /** Text for the corner readout (FPS, draw calls…). */
  stats?: string;
  controls?: ReactNode;
  note?: ReactNode;
  children: (ctx: {resetKey: number; paused: boolean}) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [resetKey, setResetKey] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setPaused(!entry.isIntersecting), {rootMargin: '120px'});
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fullscreen = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el.requestFullscreen?.().catch(() => {});
  }, []);

  return (
    <figure ref={ref} className="ew-demo not-content" aria-label={`Interactive demo: ${title}`}>
      <div className="ew-demo-bar">
        <strong>{title}</strong>
        {badge && <span className="ew-badge">{badge}</span>}
        <button className="ew-btn" type="button" onClick={() => setResetKey((k) => k + 1)}>
          Reset
        </button>
        <button className="ew-btn" type="button" onClick={fullscreen} aria-label="Toggle fullscreen">
          ⤢
        </button>
      </div>
      <div className="ew-demo-stage" style={{height}}>
        {children({resetKey, paused})}
        {stats && <div className="ew-demo-stats">{stats}</div>}
      </div>
      {controls && <div className="ew-demo-controls">{controls}</div>}
      {note && <p className="ew-demo-note">{note}</p>}
    </figure>
  );
}

/** A labelled slider for a demo's control row. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  format = (v: number) => String(v),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <label>
      <span>
        {label}: <output>{format(value)}</output>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** A labelled checkbox for a demo's control row. */
export function Toggle({label, value, onChange}: {label: string; value: boolean; onChange: (v: boolean) => void}) {
  return (
    <label className="ew-check">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
