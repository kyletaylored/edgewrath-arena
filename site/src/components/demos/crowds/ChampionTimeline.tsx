import React, {useEffect, useMemo, useRef, useState} from 'react';
import DemoFrame, {Slider, Toggle} from '../DemoFrame';

/**
 * A champion's move cycle on a timeline, with the numbers from championMoves.ts, championKit.ts and
 * survivor.ts: the warning (`windFor`, never under 0.6 s), the move itself, the daze after a miss, and the rest
 * before the next move (`(REST + random 0.5) * REST_BY_TIER[tier]`, shown here with the average 0.25). Lower
 * health raises the tier, which shortens the warnings and the rest and chains leaps and charges; each enrage
 * phase also runs the rest down 40% faster (updateBoss in survivor.ts).
 */
const REST = 1.5;
const REST_BY_TIER = [1, 0.82, 0.66];
const windFor = (base: number, tier: number) => Math.max(0.6, base - tier * 0.08);
type MoveId = 'leap' | 'dash' | 'slam' | 'fan';
interface Block {
  kind: 'warn' | 'act' | 'daze' | 'rest';
  t0: number;
  t1: number;
}
const COLORS = {warn: '#f59e0b', act: '#ef4444', daze: '#fde047', rest: '#6e5a47'};

/** One move and the rest after it, as blocks starting at time 0. Returns the blocks and when the next move starts. */
function cycle(move: MoveId, tier: number, phase: number, dodged: boolean) {
  const blocks: Block[] = [];
  let t = 0;
  let daze = 0;
  const runs = move === 'leap' || move === 'dash' ? 1 + (tier >= 2 ? 2 : tier) : 1;
  for (let k = 0; k < runs; k++) {
    const chained = k > 0;
    const wind = move === 'leap' ? windFor(chained ? 0.45 : 0.58, tier) - 0.1 : move === 'dash' ? windFor(chained ? 0.62 : 0.8, tier) : move === 'slam' ? windFor(0.7, tier) : windFor(0.72, tier);
    // A charge of about 11.5 m at 19 m/s; a slam lands at once; a fan fires tier + 1 volleys 0.38 s apart.
    const act = move === 'leap' ? 0.42 : move === 'dash' ? 11.5 / 19 : move === 'slam' ? 0.08 : tier * 0.38 + 0.05;
    blocks.push({kind: 'warn', t0: t, t1: t + wind});
    blocks.push({kind: 'act', t0: t + wind, t1: t + wind + act});
    t += wind + act;
  }
  if (dodged && move === 'leap') daze = 1.15;
  if (dodged && move === 'dash') daze = 1.0;
  if (daze) blocks.push({kind: 'daze', t0: t, t1: t + daze});
  // attackCd starts counting when the move ends, during the daze too; enrage phases count it down faster.
  const rest = ((REST + 0.25) * REST_BY_TIER[tier]) / (1 + 0.4 * phase);
  blocks.push({kind: 'rest', t0: t, t1: t + rest});
  const next = t + Math.max(rest, daze, daze ? 0 : 0.35);
  return {blocks, next, rest, daze};
}

export default function ChampionTimeline() {
  const [health, setHealth] = useState(100);
  const [early, setEarly] = useState(false);
  const [dodged, setDodged] = useState(true);
  const [move, setMove] = useState<MoveId>('leap');
  const f = health / 100;
  const tier = early ? 0 : f < 0.33 ? 2 : f < 0.66 ? 1 : 0;
  const thresholds = early ? [0.5] : [0.66, 0.33];
  const phase = thresholds.filter((t) => f <= t).length;
  const c = useMemo(() => cycle(move, tier, phase, dodged), [move, tier, phase, dodged]);
  return (
    <DemoFrame
      title="A champion's move cycle"
      badge="standalone"
      height={230}
      controls={
        <>
          <Slider label="champion health" value={health} min={5} max={100} step={1} onChange={setHealth} format={(v) => `${v}% → tier ${tier}, ${phase} enrage${phase === 1 ? '' : 's'}`} />
          <span style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center'}}>
            Move:
            {(['leap', 'dash', 'slam', 'fan'] as MoveId[]).map((m) => (
              <button key={m} type="button" className="ew-btn" aria-pressed={move === m} onClick={() => setMove(m)} style={move === m ? {borderColor: 'var(--sl-color-accent)'} : undefined}>
                {m}
              </button>
            ))}
          </span>
          <Toggle label="hero dodges (the move misses)" value={dodged} onChange={setDodged} />
          <Toggle label="stage 1 to 3 (tier stays 0, one enrage at 50%)" value={early} onChange={setEarly} />
          <span>
            One cycle <output>{c.next.toFixed(2)} s</output> · rest <output>{c.rest.toFixed(2)} s</output>
            {c.daze > 0 && (
              <>
                {' '}
                · dazed <output>{c.daze.toFixed(2)} s</output> taking 1.5× damage
              </>
            )}
          </span>
        </>
      }
      note="Orange is the warning on the floor, red the move itself, yellow the daze after a miss (the opening), grey the rest before the next move. Slide the health down and watch the warnings shrink towards 0.6 s, the rest shorten and leaps and charges chain."
    >
      {({resetKey, paused}) => <Timeline key={resetKey} paused={paused} cycle={c} health={f} thresholds={thresholds} />}
    </DemoFrame>
  );
}

function Timeline({cycle: c, health, thresholds, paused}: {cycle: ReturnType<typeof cycle>; health: number; thresholds: number[]; paused: boolean}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cRef = useRef({c, health, thresholds});
  cRef.current = {c, health, thresholds};
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || paused) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const t0 = performance.now();
    const WINDOW = 10;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(r.width * dpr)) (canvas.width = Math.round(r.width * dpr)), (canvas.height = Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const {c: cyc, health, thresholds} = cRef.current;
      const x0 = 70;
      const x1 = r.width - 14;
      const xs = (t: number) => x0 + ((x1 - x0) * t) / WINDOW;
      const play = ((now - t0) / 1000) % WINDOW;
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      // Health bar with the enrage thresholds.
      ctx.fillStyle = '#2a1f16';
      ctx.fillRect(x0, 14, x1 - x0, 10);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x0, 14, (x1 - x0) * health, 10);
      ctx.fillStyle = '#fde68a';
      for (const t of thresholds) ctx.fillRect(x0 + (x1 - x0) * t - 1, 10, 2, 18);
      ctx.fillStyle = '#d6c4ad';
      ctx.fillText('health', 8, 23);
      // The move and rest lanes, the cycle repeated across the window.
      let current = 'rest';
      for (let start = 0; start < WINDOW; start += cyc.next) {
        for (const b of cyc.blocks) {
          const y = b.kind === 'rest' ? 110 : 60;
          const a = start + b.t0;
          const e = Math.min(WINDOW, start + b.t1);
          if (a >= WINDOW) continue;
          ctx.fillStyle = COLORS[b.kind];
          ctx.fillRect(xs(a), y, Math.max(1, xs(e) - xs(a) - 1), 32);
          if (b.kind !== 'rest' && play >= a && play < e) current = b.kind;
        }
      }
      ctx.fillStyle = '#d6c4ad';
      ctx.fillText('move', 8, 80);
      ctx.fillText('attackCd', 8, 130);
      for (let s = 0; s <= WINDOW; s += 2) ctx.fillText(`${s}s`, xs(s) - 6, 166);
      ctx.strokeStyle = '#fff8ec';
      ctx.beginPath();
      ctx.moveTo(xs(play), 50);
      ctx.lineTo(xs(play), 150);
      ctx.stroke();
      const words = {warn: 'warning on the floor: move!', act: 'the move lands', daze: 'dazed: hit it now', rest: 'walking and resting'} as Record<string, string>;
      ctx.fillStyle = COLORS[current as keyof typeof COLORS] === COLORS.rest ? '#d6c4ad' : COLORS[current as keyof typeof COLORS];
      ctx.fillText(words[current], x0, 196);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [paused]);
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="A timeline of a champion's warning, move, daze and rest, repeated over ten seconds" />;
}
