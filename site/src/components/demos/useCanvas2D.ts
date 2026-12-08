import {useEffect, useRef} from 'react';

/**
 * A 2D canvas that fills its demo stage, kept sharp on high-DPI screens, with a requestAnimationFrame
 * loop. The world is drawn in metres: `scale` pixels per metre with the origin at the centre, +x right and
 * +z down (the game's top-down view). Pointer positions arrive in the same metres.
 */
export interface View2D {
  ctx: CanvasRenderingContext2D;
  /** Stage size in CSS pixels. */
  w: number;
  h: number;
  /** Pixels per metre. */
  scale: number;
  /** World metres to canvas pixels. */
  px: (x: number) => number;
  pz: (z: number) => number;
}

export interface PointerInfo {
  x: number;
  z: number;
  down: boolean;
  /** Set on the frame the pointer went down. */
  pressed: boolean;
}

export function useCanvas2D(
  draw: (view: View2D, dt: number, pointer: PointerInfo) => void,
  {metresAcross = 24, paused = false}: {metresAcross?: number; paused?: boolean} = {},
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const pointer = useRef<PointerInfo>({x: 0, z: 0, down: false, pressed: false});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let w = 0;
    let h = 0;
    let scale = 1;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.min(w, h * 1.6) / metresAcross;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const toWorld = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.current.x = (e.clientX - r.left - w / 2) / scale;
      pointer.current.z = (e.clientY - r.top - h / 2) / scale;
    };
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      toWorld(e);
      pointer.current.down = true;
      pointer.current.pressed = true;
    };
    const onMove = (e: PointerEvent) => toWorld(e);
    const onUp = () => (pointer.current.down = false);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // The same cap the game uses, so a slow frame or a background tab can't make things jump.
      const dt = Math.min((now - last) / 1000, 0.08);
      last = now;
      if (paused) return;
      const view: View2D = {ctx, w, h, scale, px: (x) => w / 2 + x * scale, pz: (z) => h / 2 + z * scale};
      ctx.clearRect(0, 0, w, h);
      drawRef.current(view, dt, pointer.current);
      pointer.current.pressed = false;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [metresAcross, paused]);

  return canvasRef;
}

/** Small drawing helpers shared by the top-down demos. */
export function circle(v: View2D, x: number, z: number, r: number, fill?: string, stroke?: string, lineWidth = 1.5) {
  v.ctx.beginPath();
  v.ctx.arc(v.px(x), v.pz(z), Math.max(0.5, r * v.scale), 0, Math.PI * 2);
  if (fill) {
    v.ctx.fillStyle = fill;
    v.ctx.fill();
  }
  if (stroke) {
    v.ctx.strokeStyle = stroke;
    v.ctx.lineWidth = lineWidth;
    v.ctx.stroke();
  }
}

export function grid(v: View2D, step = 1, color = 'rgba(253, 230, 138, 0.06)') {
  const {ctx, w, h, scale} = v;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = (w / 2) % (step * scale); x < w; x += step * scale) (ctx.moveTo(x, 0), ctx.lineTo(x, h));
  for (let y = (h / 2) % (step * scale); y < h; y += step * scale) (ctx.moveTo(0, y), ctx.lineTo(w, y));
  ctx.stroke();
}

export function label(v: View2D, text: string, x: number, z: number, color = '#fde68a', align: CanvasTextAlign = 'center') {
  v.ctx.fillStyle = color;
  v.ctx.font = '600 12px ui-monospace, monospace';
  v.ctx.textAlign = align;
  v.ctx.fillText(text, v.px(x), v.pz(z));
}
