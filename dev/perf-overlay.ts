// Local test harness only. Shows FPS, frame time and WebGL draw calls without touching game code.
// Hide it with ?perf=0 in the URL.

type DrawFn = (...args: any[]) => void;

const DRAW_METHODS = [
  'drawArrays',
  'drawElements',
  'drawArraysInstanced',
  'drawElementsInstanced',
  'drawRangeElements',
] as const;

let callsThisFrame = 0;
let trianglesThisFrame = 0;

function countTriangles(mode: number, count: number, instances = 1): number {
  // 4 = TRIANGLES, 5 = TRIANGLE_STRIP, 6 = TRIANGLE_FAN
  if (mode === 4) return (count / 3) * instances;
  if (mode === 5 || mode === 6) return Math.max(0, count - 2) * instances;
  return 0;
}

function patchContext(proto: any) {
  if (!proto || proto.__perfPatched) return;
  proto.__perfPatched = true;
  for (const name of DRAW_METHODS) {
    const original: DrawFn | undefined = proto[name];
    if (typeof original !== 'function') continue;
    proto[name] = function (this: unknown, ...args: any[]) {
      callsThisFrame++;
      const mode = args[0];
      if (name === 'drawArrays') trianglesThisFrame += countTriangles(mode, args[2]);
      else if (name === 'drawElements') trianglesThisFrame += countTriangles(mode, args[1]);
      else if (name === 'drawArraysInstanced') trianglesThisFrame += countTriangles(mode, args[2], args[3]);
      else if (name === 'drawElementsInstanced') trianglesThisFrame += countTriangles(mode, args[1], args[4]);
      else if (name === 'drawRangeElements') trianglesThisFrame += countTriangles(mode, args[3]);
      return original.apply(this, args);
    };
  }
}

export function installPerfOverlay() {
  if (new URLSearchParams(location.search).get('perf') === '0') return;
  patchContext((globalThis as any).WebGL2RenderingContext?.prototype);
  patchContext((globalThis as any).WebGLRenderingContext?.prototype);

  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;left:8px;bottom:8px;z-index:99999;pointer-events:none;' +
    'font:11px/1.35 ui-monospace,Menlo,monospace;color:#d1fae5;background:rgba(0,0,0,.72);' +
    'padding:4px 7px;border-radius:6px;white-space:pre';
  document.body.appendChild(el);

  const frameTimes: number[] = [];
  let lastFrame = performance.now();
  let lastPaint = lastFrame;
  let peakCalls = 0;
  let lastCalls = 0;
  let lastTris = 0;

  const tick = (now: number) => {
    frameTimes.push(now - lastFrame);
    if (frameTimes.length > 120) frameTimes.shift();
    lastFrame = now;
    // Three.js renders inside its own rAF callback, which runs before or after ours in the
    // same frame, so the counter holds one frame's worth of draws when we read it here.
    if (callsThisFrame > 0) {
      lastCalls = callsThisFrame;
      lastTris = trianglesThisFrame;
      peakCalls = Math.max(peakCalls, callsThisFrame);
    }
    callsThisFrame = 0;
    trianglesThisFrame = 0;

    if (now - lastPaint > 250) {
      lastPaint = now;
      const sorted = [...frameTimes].sort((a, b) => a - b);
      const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
      el.textContent =
        `FPS ${(1000 / avg).toFixed(0).padStart(3)}   p95 ${p95.toFixed(1)} ms\n` +
        `draws ${String(lastCalls).padStart(4)}   peak ${peakCalls}\n` +
        `tris  ${(lastTris / 1000).toFixed(0)}k   dpr ${devicePixelRatio}`;
      (window as any).__perf = {fps: 1000 / avg, p95, draws: lastCalls, peakDraws: peakCalls, tris: lastTris};
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
