import React, {useEffect, useRef, useState} from 'react';
// The game's real HUD stylesheet and level badge (both only depend on React).
import '../../../../../components/hudStyles';
import {Counter, LevelShield} from '../../../../../components/hudParts';
import DemoFrame, {Slider} from '../DemoFrame';

/**
 * Banner queue and HUD scaling lab. The queue is a copy of HudBanner in components/HudBanner.tsx (same
 * constants, same three effects); the sim side copies how Game.tsx and survivor.ts set `bannerText` for a
 * second or two and then clear it. The HUD is drawn with the game's own hudStyles.ts classes, sized with
 * the same rule as `.ew-hud`: clamp(13px, .5vw + .5vh + 6px, 24px), using the simulated screen as the viewport.
 */
const HOLD_MS = 3000;
const HOLD_CHAMPION_MS = 3500;
const EXIT_MS = 380;
const QUEUE_MAX = 3;
const holdFor = (text: string) => (/ENTERS|ENRAGED|CHAMPION/i.test(text) ? HOLD_CHAMPION_MS : HOLD_MS);

type Announcement = {text: string; accent: string; id: number};

/** Real banner lines from the game, with the accent and sim timer each one is set with. */
const MESSAGES = [
  {label: 'Wave', text: 'WAVE 2 INCOMING!', accent: '#fb923c', timer: 2.0},
  {label: 'Tunnel rush', text: 'THE TUNNELS RUMBLE! KEEP MOVING!', accent: '#f97316', timer: 1.6},
  {label: 'Champion enters', text: 'SIR GROG THE GRUMPY ENTERS THE ARENA!', accent: '#fb923c', timer: 2.0},
  {label: 'Enraged', text: 'SIR GROG THE GRUMPY IS ENRAGED!', accent: '#ef4444', timer: 2.0},
  {label: 'Champion down', text: 'CHAMPION DOWN! THE HORDE SCATTERS!', accent: '#34d399', timer: 2.6},
  {label: 'Survived', text: 'SURVIVED! THE HORDE SCATTERS!', accent: '#34d399', timer: 2.4},
];

/** The `.ew-hud` font-size rule from hudStyles.ts, evaluated for a given screen size in CSS pixels. */
export const hudFontPx = (w: number, h: number) => Math.min(24, Math.max(13, 0.005 * w + 0.005 * h + 6));

export default function BannerQueueLab() {
  const [screenW, setScreenW] = useState(1280);
  const [screenH, setScreenH] = useState(720);
  // The sim side: one banner slot, set by an event and cleared when its timer runs out.
  const [sim, setSim] = useState<{text: string | null; accent: string}>({text: null, accent: '#fbbf24'});
  const simTimer = useRef(0);
  const burst = useRef<number[]>([]);
  const raise = (m: (typeof MESSAGES)[number]) => {
    window.clearTimeout(simTimer.current);
    setSim({text: m.text, accent: m.accent});
    simTimer.current = window.setTimeout(() => setSim((s) => ({...s, text: null})), m.timer * 1000);
  };
  const raiseBurst = () => {
    burst.current.forEach((t) => window.clearTimeout(t));
    burst.current = MESSAGES.slice(0, 5).map((m, i) => window.setTimeout(() => raise(m), i * 200));
  };
  useEffect(() => () => (window.clearTimeout(simTimer.current), burst.current.forEach((t) => window.clearTimeout(t))), []);

  return (
    <DemoFrame
      title="Banner queue and a HUD that scales"
      badge="standalone"
      height={320}
      controls={
        <>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.4rem', flexBasis: '100%'}}>
            {MESSAGES.map((m) => (
              <button key={m.label} className="ew-btn" type="button" onClick={() => raise(m)}>
                {m.label}
              </button>
            ))}
            <button className="ew-btn ew-primary" type="button" onClick={raiseBurst}>
              Burst: 5 in one second
            </button>
          </div>
          <Slider label="screen width (px)" value={screenW} min={320} max={2560} step={10} onChange={setScreenW} />
          <Slider label="screen height (px)" value={screenH} min={480} max={1440} step={10} onChange={setScreenH} />
          <span>
            HUD font size: <output>{hudFontPx(screenW, screenH).toFixed(1)} px</output> (sim text: <output>{sim.text ?? 'none'}</output>)
          </span>
        </>
      }
      note="Press a few buttons quickly. Each message stays up for 3 s (3.5 s for champion news) even though the sim clears its text sooner, later ones wait in a queue of 3, and the burst drops the oldest. Drag the screen size to see every HUD piece grow and shrink together, because everything is sized in em."
    >
      {({resetKey}) => <HudStage key={resetKey} screenW={screenW} screenH={screenH} text={sim.text} accent={sim.accent} />}
    </DemoFrame>
  );
}

function HudStage({screenW, screenH, text, accent}: {screenW: number; screenH: number; text: string | null; accent: string}) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({w: 600, h: 320});
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit({w: el.clientWidth, h: el.clientHeight}));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const {shown, leaving, queued} = useBannerQueue(text, accent);
  const scale = Math.min((fit.w - 16) / screenW, (fit.h - 40) / screenH);
  const font = hudFontPx(screenW, screenH);
  const wide = screenW >= 640;

  return (
    <div ref={box} style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 8, top: 4, right: 8, color: '#fde68a', font: '600 11px ui-monospace, monospace', zIndex: 2}}>
        {screenW}×{screenH} screen at {(scale * 100).toFixed(0)}% · queue: {queued.length ? queued.map((q) => q.text.split(' ').slice(0, 3).join(' ')).join(' | ') : 'empty'}
      </div>
      <div
        role="img"
        aria-label={`A game HUD as it would look on a ${screenW} by ${screenH} pixel screen`}
        style={{position: 'absolute', left: '50%', top: 24, width: screenW, height: screenH, transform: `translateX(-50%) scale(${scale})`, transformOrigin: 'top center', background: 'radial-gradient(ellipse at 50% 70%, #7a5a3a, #2a1c12)', outline: '1px solid #6e5a47'}}
      >
        <div className="ew-hud" style={{fontSize: font, position: 'absolute', inset: 0, pointerEvents: 'none'}}>
          <div style={{display: 'flex', alignItems: 'flex-start', gap: '.55em', padding: '.5em .6em 0'}}>
            <LevelShield level={7} />
            <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '.3em', paddingTop: '.3em'}}>
              <div className="ew-bar">
                <span className="ew-cap ew-cap--l" />
                <span className="ew-cap ew-cap--r" />
                <div className="ew-bar-track">
                  <div className="ew-bar-fill" style={{width: '62%'}} />
                </div>
                <div className="ew-bar-label">
                  <span className="ew-stage">STAGE 1</span>
                </div>
              </div>
              <div className="ew-xpbar">
                <div style={{width: '40%'}} />
              </div>
            </div>
            <Counter accent="#f87171" icon={<span>☠</span>} right>
              <span className="ew-tag-label">FOES</span> 84
            </Counter>
          </div>
          {shown && (
            <div style={{position: 'absolute', top: wide ? '6.4em' : '11.6em', left: 0, right: 0, display: 'flex', justifyContent: 'center', padding: '0 .75em'}}>
              <div key={shown.id} className={`ew-announce${leaving ? ' ew-announce--out' : ''}`} style={{['--a' as string]: shown.accent} as React.CSSProperties}>
                <span>{shown.text}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** HudBanner's queue logic, unchanged apart from returning state instead of rendering (and no level-up cards to hide behind). */
function useBannerQueue(text: string | null, accent: string) {
  const [shown, setShown] = useState<Announcement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [queued, setQueued] = useState<Announcement[]>([]);
  const queue = useRef<Announcement[]>([]);
  const lastSeen = useRef<string | null>(null);
  const nextId = useRef(1);

  // Queue each new message the sim raises; the same text held over several frames counts once.
  useEffect(() => {
    if (text === lastSeen.current) return;
    lastSeen.current = text;
    if (!text) return;
    if (shown?.text === text && !leaving) return;
    if (queue.current.some((q) => q.text === text)) return;
    queue.current.push({text, accent, id: nextId.current++});
    if (queue.current.length > QUEUE_MAX) queue.current.shift();
    if (!shown) setShown(queue.current.shift() ?? null);
    setQueued([...queue.current]);
  }, [text, accent, shown, leaving]);

  // Hold, play the exit, then move on to the next queued message.
  useEffect(() => {
    if (!shown) return;
    const hold = window.setTimeout(() => setLeaving(true), holdFor(shown.text));
    return () => window.clearTimeout(hold);
  }, [shown]);
  useEffect(() => {
    if (!leaving) return;
    const done = window.setTimeout(() => {
      setLeaving(false);
      setShown(queue.current.shift() ?? null);
      setQueued([...queue.current]);
    }, EXIT_MS);
    return () => window.clearTimeout(done);
  }, [leaving]);

  return {shown, leaving, queued};
}
