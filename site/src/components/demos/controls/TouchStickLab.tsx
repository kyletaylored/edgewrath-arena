import React, {useCallback, useEffect, useRef, useState} from 'react';
import DemoFrame, {Slider} from '../DemoFrame';

/**
 * Floating stick lab. Press anywhere and a stick appears under your finger (or the mouse), like
 * OneHandTouchControls in components/OneHandControls.tsx: the offset from where you pressed, clamped to the
 * travel radius (56 px, the stickRadiusPx config), becomes a raw stick vector in -1..1. That goes through
 * shapeStick (components/TouchControls.tsx), copied below, which applies the dead zone and the expo curve.
 * The panel on the right plots the response curve and the raw and shaped vectors.
 */
const RADIUS = 56;

// Copied from shapeStick in components/TouchControls.tsx.
function shapeStick(x: number, y: number, deadZone = 0.14, expo = 1.5) {
  const r = Math.hypot(x, y);
  if (r <= deadZone) return {x: 0, y: 0};
  const k = Math.pow(Math.min(1, (r - deadZone) / (1 - deadZone)), expo) / r;
  return {x: x * k, y: y * k};
}

export default function TouchStickLab() {
  const [deadZone, setDeadZone] = useState(0.14);
  const [expo, setExpo] = useState(1.5);
  const [out, setOut] = useState({rx: 0, ry: 0, sx: 0, sy: 0});

  return (
    <DemoFrame
      title="A floating stick with a dead zone and expo"
      badge="standalone"
      height={320}
      controls={
        <>
          <Slider label="dead zone" value={deadZone} min={0} max={0.5} onChange={setDeadZone} format={(v) => v.toFixed(2)} />
          <Slider label="expo" value={expo} min={0.5} max={3} step={0.05} onChange={setExpo} format={(v) => v.toFixed(2)} />
          <span>
            raw <output>{Math.hypot(out.rx, out.ry).toFixed(2)}</output> → shaped <output>{Math.hypot(out.sx, out.sy).toFixed(2)}</output> · move (<output>{out.sx.toFixed(2)}, {out.sy.toFixed(2)}</output>)
          </span>
        </>
      }
      note="Press and drag anywhere on the left. The game's values are dead zone 0.14 and expo 1.5. With expo above 1, small thumb movements give fine control and the last part of the travel gives full speed; below 1, the hero lurches to speed at the first touch."
    >
      {({resetKey}) => <Stage key={resetKey} deadZone={deadZone} expo={expo} onOut={setOut} />}
    </DemoFrame>
  );
}

function Stage({deadZone, expo, onOut}: {deadZone: number; expo: number; onOut: (o: {rx: number; ry: number; sx: number; sy: number}) => void}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = useRef({active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0});
  const params = useRef({deadZone, expo});
  params.current = {deadZone, expo};

  const draw = useCallback(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(r.width * dpr)) {
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width;
    const h = r.height;
    ctx.clearRect(0, 0, w, h);
    const {deadZone: dz, expo: ex} = params.current;
    const s = st.current;
    const rx = s.active ? s.dx / RADIUS : 0;
    const ry = s.active ? s.dy / RADIUS : 0;
    const shaped = shapeStick(rx, ry, dz, ex);

    // The stick, where it was pressed.
    if (s.active) {
      ctx.beginPath();
      ctx.arc(s.ox, s.oy, RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(12, 10, 9, 0.45)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.ox, s.oy, RADIUS * dz, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(s.ox + s.dx, s.oy + s.dy, 24, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(252, 211, 77, 0.85)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(253, 230, 138, 0.55)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press and drag here', Math.min(w * 0.3, w - 190), h / 2);
    }

    // Response curve panel: raw distance along x, output speed along y.
    const size = Math.min(150, h - 40, w * 0.42);
    const px = w - size - 14;
    const py = 14;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(px - 6, py - 6, size + 12, size + 30);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
    ctx.fillRect(px, py, size * dz, size);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
    ctx.strokeRect(px, py, size, size);
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const raw = i / 60;
      const y = Math.hypot(shapeStick(raw, 0, dz, ex).x, 0);
      const X = px + raw * size;
      const Y = py + size - y * size;
      if (i === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    }
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py + size);
    ctx.lineTo(px + size, py);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const rawLen = Math.min(1, Math.hypot(rx, ry));
    ctx.beginPath();
    ctx.arc(px + rawLen * size, py + size - Math.hypot(shaped.x, shaped.y) * size, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    ctx.fillStyle = '#d6c4ad';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('stick → speed', px, py + size + 16);

    // Output vectors: raw (faint) and shaped (gold), at the panel's scale.
    const cx = px + size / 2;
    const cy = h - Math.min(70, h * 0.22);
    const vr = Math.min(48, (h - (py + size + 30)) / 2 - 6);
    if (vr > 14) {
      ctx.beginPath();
      ctx.arc(cx, cy, vr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
      ctx.stroke();
      const arrow = (x: number, y: number, color: string) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + x * vr, cy + y * vr);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.stroke();
      };
      arrow(rx, ry, 'rgba(214, 196, 173, 0.5)');
      arrow(shaped.x, shaped.y, '#f59e0b');
    }
    onOut({rx, ry, sx: shaped.x, sy: shaped.y});
  }, [onOut]);

  useEffect(() => {
    draw();
  }, [deadZone, expo, draw]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(canvas);
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {x: e.clientX - r.left, y: e.clientY - r.top};
    };
    const onDown = (e: PointerEvent) => {
      // A new press always takes over, as in the game.
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      const p = local(e);
      Object.assign(st.current, {active: true, id: e.pointerId, ox: p.x, oy: p.y, dx: 0, dy: 0});
      draw();
    };
    const onMove = (e: PointerEvent) => {
      const s = st.current;
      if (!s.active || e.pointerId !== s.id) return;
      const p = local(e);
      const dx = p.x - s.ox;
      const dy = p.y - s.oy;
      const len = Math.hypot(dx, dy);
      const k = len > RADIUS ? RADIUS / len : 1;
      s.dx = dx * k;
      s.dy = dy * k;
      draw();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== st.current.id) return;
      st.current.active = false;
      st.current.id = -1;
      draw();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('lostpointercapture', onUp);
    return () => {
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('lostpointercapture', onUp);
    };
  }, [draw]);

  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Touch area with a floating joystick, its response curve and its output vector" />;
}
