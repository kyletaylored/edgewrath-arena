import {useFrame, useThree} from '@react-three/fiber';
import {useEffect, useRef} from 'react';

/**
 * Put inside an R3F <Canvas> to report frames per second, draw calls and triangles about twice a second.
 * It reads three.js's own counters (renderer.info). Those normally reset on every render() call, and a
 * post-processing stack renders several passes a frame, so the last pass alone (one full-screen
 * triangle) would be all you saw. So this turns the automatic reset off, reads the totals for the whole
 * previous frame, and resets them itself once per frame.
 */
export function R3FStats({onText}: {onText: (text: string) => void}) {
  const gl = useThree((s) => s.gl);
  const acc = useRef({t: 0, frames: 0, calls: 0, triangles: 0});

  useEffect(() => {
    const prev = gl.info.autoReset;
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = prev;
    };
  }, [gl]);

  useFrame((_, delta) => {
    const a = acc.current;
    // Totals for everything drawn since the last reset, i.e. the whole previous frame.
    a.calls = gl.info.render.calls;
    a.triangles = gl.info.render.triangles;
    gl.info.reset();
    a.t += delta;
    a.frames++;
    if (a.t >= 0.5) {
      onText(`${Math.round(a.frames / a.t)} fps\n${a.calls} draw calls\n${Math.round(a.triangles).toLocaleString()} triangles`);
      a.t = 0;
      a.frames = 0;
    }
  });
  return null;
}
