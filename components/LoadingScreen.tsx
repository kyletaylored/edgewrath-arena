/**
 * Branded splash shown until the game is ready to play: the Google Fonts
 * have loaded, the Rapier physics WASM and scene assets have resolved (the
 * Canvas Suspense boundary has mounted), shaders are compiled and the first
 * frame has rendered. There is no minimum display time.
 *
 * <SceneReadySignal /> goes inside Game.tsx's Canvas <Suspense>, next to
 * <Physics>, so it only mounts once everything that suspends has loaded.
 */

import {useFrame, useThree} from '@react-three/fiber';
import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {ArenaCrest} from './FantasyUi';

// ============================================================================
// Readiness store
// ============================================================================

type Step = 'fonts' | 'scene' | 'shaders';
const done: Record<Step, boolean> = {fonts: false, scene: false, shaders: false};
let snapshot = {...done};
const listeners = new Set<() => void>();

function mark(step: Step) {
  if (done[step]) return;
  done[step] = true;
  snapshot = {...done};
  // Visible in the Performance panel / performance.getEntriesByType('mark').
  performance.mark?.(`edgewrath-ready-${step}`);
  for (const l of listeners) l();
}

function useSteps() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
}

const FONT_LINK_ID = 'edgewrath-google-fonts';
const FONT_TIMEOUT_MS = 3500;
/** Never hold the player on the splash longer than this, e.g. if WebGL is unavailable. */
const HARD_CAP_MS = 12000;

const timeout = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Waits for App's Google Fonts stylesheet, then the two faces the menus use. */
async function waitForFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  // App appends the <link> in its own effect, which runs after this child's effect.
  for (let i = 0; i < 30 && !document.getElementById(FONT_LINK_ID); i++) await nextFrame();
  const link = document.getElementById(FONT_LINK_ID) as HTMLLinkElement | null;
  if (link && !link.sheet) {
    await new Promise<void>((r) => {
      link.addEventListener('load', () => r(), {once: true});
      link.addEventListener('error', () => r(), {once: true});
    });
  }
  await Promise.all([
    document.fonts.load("900 32px 'Cinzel'"),
    document.fonts.load("700 16px 'Cinzel'"),
    document.fonts.load("400 16px 'Fredoka'"),
    document.fonts.load("600 16px 'Fredoka'"),
  ]).catch(() => undefined);
}

// ============================================================================
// Canvas side
// ============================================================================

/**
 * Compiles every material in the scene on the first frame so the first
 * spell or hit doesn't stall, then reports ready once a frame has rendered.
 */
export function SceneReadySignal() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const started = useRef(false);

  useEffect(() => mark('scene'), []);

  useFrame(() => {
    if (started.current || done.shaders) return;
    started.current = true;
    // Use synchronous compile instead of Three.js r171's compileAsync: compileAsync polls
    // materials in a setTimeout and throws an uncaught TypeError (reading 'isReady' of
    // undefined) if any material is disposed or lacks a compiled program between ticks.
    try {
      gl.compile(scene, camera);
    } catch {
      // Ignore compile errors (e.g. context lost) so the splash still clears.
    }
    nextFrame()
      .then(nextFrame)
      .then(() => mark('shaders'));
  });

  return null;
}

// ============================================================================
// DOM splash
// ============================================================================

const STEPS: {id: Step; label: string}[] = [
  {id: 'fonts', label: 'Inking the scrolls'},
  {id: 'scene', label: 'Raising the arena'},
  {id: 'shaders', label: 'Lighting the torches'},
];

export function LoadingScreen({title}: {title: string}) {
  const steps = useSteps();
  const [capped, setCapped] = useState(false);
  const [gone, setGone] = useState(false);
  const ready = capped || (steps.fonts && steps.scene && steps.shaders);

  useEffect(() => {
    let alive = true;
    Promise.race([waitForFonts(), timeout(FONT_TIMEOUT_MS)]).then(() => alive && mark('fonts'));
    const cap = window.setTimeout(() => setCapped(true), HARD_CAP_MS);
    return () => {
      alive = false;
      window.clearTimeout(cap);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setGone(true), 380);
    return () => window.clearTimeout(t);
  }, [ready]);

  if (gone) return null;
  const count = STEPS.filter((s) => steps[s.id]).length;
  const current = STEPS.find((s) => !steps[s.id]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ready ? 'Loaded' : 'Loading'}
      data-testid="loading-screen"
      className="fixed inset-0 flex flex-col items-center justify-center gap-5 px-6 touch-none"
      style={{
        zIndex: 60,
        opacity: ready ? 0 : 1,
        transition: 'opacity .38s ease',
        pointerEvents: ready ? 'none' : 'auto',
        background:
          'radial-gradient(70% 55% at 50% 42%, rgba(180,83,9,.32), transparent 70%), radial-gradient(120% 90% at 50% 50%, #1f1610 0%, #0c0806 75%)',
      }}>
      <div className="relative">
        <div
          className="ew-anim absolute -inset-6 rounded-full"
          style={{background: 'radial-gradient(circle, rgba(251,191,36,.35), transparent 65%)', animation: 'ew-pulse 2.2s ease-in-out infinite'}}
        />
        <ArenaCrest size={104} />
      </div>
      <div
        className="ew-title text-3xl sm:text-5xl text-center"
        style={{opacity: steps.fonts ? 1 : 0, transition: 'opacity .25s ease'}}>
        {title}
      </div>
      <div className="w-[min(78vw,340px)] flex flex-col items-center gap-2">
        <div
          className="relative w-full h-3 rounded-full overflow-hidden"
          style={{background: 'linear-gradient(180deg,#0b0705,#1d140e)', boxShadow: '0 0 0 1px #0b0705, 0 0 0 2.5px #c9962f, inset 0 2px 3px rgba(0,0,0,.8)'}}>
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.max(8, (count / STEPS.length) * 100)}%`,
              background: 'linear-gradient(180deg,#fde68a,#f59e0b 55%,#b45309)',
              boxShadow: '0 0 10px rgba(251,191,36,.6)',
              transition: 'width .3s ease',
            }}
          />
        </div>
        <div className="text-xs text-amber-200/80 tracking-wide" style={{fontWeight: 600}}>
          {current ? `${current.label}…` : 'Enter the arena!'}
        </div>
      </div>
    </div>
  );
}