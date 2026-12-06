/**
 * Draws the floating hit numbers from hitNumbers.ts. Mount once inside the
 * Canvas. It lays one 2D canvas over the 3D view and, each frame, projects
 * every live number with the camera and draws its text: no React state per
 * number, no extra WebGL draw calls, and nothing at all while the pool is empty.
 */

import {useFrame, useThree} from '@react-three/fiber';
import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {
  hitNumbers,
  hitNumbersLive,
  clearHitNumbers,
  setHitNumberCamera,
  stepHitNumbers,
  type HitNumberStyle,
} from './hitNumbers';

const STYLE: Record<HitNumberStyle, {size: number; fill: string; rise: number}> = {
  hit: {size: 19, fill: '#fff7e6', rise: 34},
  crit: {size: 28, fill: '#ffb324', rise: 46},
  bee: {size: 16, fill: '#d9f99d', rise: 30},
  ally: {size: 16, fill: '#93d8ff', rise: 30},
};
const STYLE_ORDER: HitNumberStyle[] = ['hit', 'bee', 'ally', 'crit'];
const OUTLINE = 'rgba(30, 12, 4, 0.92)';

const v = new THREE.Vector3();

export function HitNumbersView({paused, active}: {paused: boolean; active: boolean}) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const drewRef = useRef(false);
  const scaleRef = useRef(1);

  useEffect(() => {
    const parent = gl.domElement.parentElement;
    if (!parent) return;
    const c = document.createElement('canvas');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;';
    c.setAttribute('aria-hidden', 'true');
    c.dataset.testid = 'hit-numbers';
    parent.appendChild(c);
    canvasRef.current = c;
    ctxRef.current = c.getContext('2d');
    return () => {
      c.remove();
      canvasRef.current = null;
      ctxRef.current = null;
    };
  }, [gl]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(size.width * ratio));
    c.height = Math.max(1, Math.round(size.height * ratio));
    scaleRef.current = ratio;
    drewRef.current = true;
  }, [size.width, size.height, gl]);

  useEffect(() => {
    setHitNumberCamera(camera);
    return () => setHitNumberCamera(null);
  }, [camera]);

  useEffect(() => {
    if (!active) clearHitNumbers();
  }, [active]);

  useFrame((_, delta) => {
    const ctx = ctxRef.current;
    const c = canvasRef.current;
    if (!ctx || !c) return;
    if (active && !paused) stepHitNumbers(Math.min(delta, 0.1));
    const any = active && hitNumbersLive() > 0;
    if (!any && !drewRef.current) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    drewRef.current = any;
    if (!any) return;

    camera.updateMatrixWorld();
    const ratio = scaleRef.current;
    const w = size.width;
    const h = size.height;
    // Phones get slightly smaller numbers so a crowd doesn't fill the screen.
    const screenScale = Math.min(w, h) < 520 ? 0.88 : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;

    // One pass per style, so the font is set four times a frame at most. Crits draw last, on top.
    for (const style of STYLE_ORDER) {
      const st = STYLE[style];
      let fontSet = false;
      for (const n of hitNumbers) {
        if (!n.live || n.style !== style) continue;
        v.set(n.x, n.y, n.z).project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
        if (!fontSet) {
          ctx.font = `700 ${st.size}px Fredoka, 'Arial Rounded MT Bold', sans-serif`;
          ctx.fillStyle = st.fill;
          ctx.lineWidth = style === 'crit' ? 5 : 4;
          fontSet = true;
        }
        const t = n.age / n.life;
        const ease = 1 - (1 - t) * (1 - t);
        const pop = n.age < 0.1 ? 1 + (1 - n.age / 0.1) * (style === 'crit' ? 0.8 : 0.5) : 1;
        const bump = n.bump < 0.08 ? 1 + (0.08 - n.bump) * 2.5 : 1;
        const s = pop * bump * screenScale;
        const sx = ((v.x + 1) / 2) * w + n.jitter * screenScale;
        const sy = ((1 - v.y) / 2) * h - st.rise * ease * screenScale;
        ctx.globalAlpha = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1;
        ctx.setTransform(ratio * s, 0, 0, ratio * s, ratio * sx, ratio * sy);
        const text = String(Math.round(n.amount));
        ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
      }
    }
    ctx.globalAlpha = 1;
  });

  return null;
}
