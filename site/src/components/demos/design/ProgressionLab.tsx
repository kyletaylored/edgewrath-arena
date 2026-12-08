import React, {useState} from 'react';
import DemoFrame, {Slider} from '../DemoFrame';

/**
 * Progression and pacing as numbers. Every formula here is copied from the game:
 * - survivor.ts: xpToNext, surviveSeconds, aliveCap, spawnRate, SPAWN_RAMP, RING_EVERY, RING_FIRST, ringSize,
 *   FINALE_AT and the rate line in updateSpawner (`spawnRate(level) * (1 + SPAWN_RAMP * progress)`).
 * - survivorUpgrades.ts: RARITY (weights and value multipliers) and the base values of UPGRADES.
 * xpToNext reads the stage from survivor.ts's module state; here the stage is a parameter instead.
 */
const xpToNext = (level: number, stage: number) => Math.round((16 + level * 11) * (1 + 0.12 * (stage - 1)));
const surviveSeconds = (stage: number) => 72 + stage * 4;
const aliveCap = (stage: number) => 60 + stage * 6;
const spawnRate = (stage: number) => 1.4 + stage * 0.09;
const SPAWN_RAMP = 1.8;
const RING_EVERY = 24;
const RING_FIRST = 25;
const ringSize = (stage: number) => 10 + stage;
const FINALE_AT = 0.65;

const RARITY = [
  {key: 'common', label: 'Common', mult: 1, weight: 70, color: '#cbd5e1'},
  {key: 'rare', label: 'Rare', mult: 1.6, weight: 24, color: '#60a5fa'},
  {key: 'epic', label: 'Epic', mult: 2.4, weight: 6, color: '#c084fc'},
];
const pct = (v: number) => `${Math.round(v * 100)}%`;
const CARDS = [
  {name: 'Sharpened Steel', desc: 'damage', base: 0.12, fmt: pct},
  {name: 'Quick Hands', desc: 'attack speed', base: 0.1, fmt: pct},
  {name: 'Fleet Feet', desc: 'move speed', base: 0.07, fmt: pct},
  {name: 'Lucky Strikes', desc: 'crit chance', base: 0.05, fmt: pct},
  {name: 'Second Wind', desc: 'HP per second', base: 1.2, fmt: (v: number) => v.toFixed(1)},
  {name: 'Thick Hide', desc: 'max HP', base: 18, fmt: (v: number) => String(Math.round(v))},
  {name: 'Crystal Magnet', desc: 'pickup radius', base: 0.35, fmt: pct},
];

const INK = '#fde68a';
const DIM = 'rgba(253, 230, 138, 0.45)';
const GOLD = '#fbbf24';
const panel: React.CSSProperties = {background: 'rgba(0,0,0,0.18)', borderRadius: 8, padding: '0.6rem 0.7rem', color: INK, font: '0.8rem/1.4 system-ui, sans-serif'};
const h: React.CSSProperties = {margin: '0 0 0.35rem', fontSize: '0.85rem', color: '#fff7df'};

/** The rarity of the best card in an offer of three, as the chance of at least one card at that rarity or better. */
const atLeastOne = (p: number) => 1 - Math.pow(1 - p, 3);

export default function ProgressionLab({view = 'all'}: {view?: 'all' | 'progression' | 'pacing'}) {
  const [stage, setStage] = useState(1);
  const [level, setLevel] = useState(3);
  const [progress, setProgress] = useState(0.3);
  const [card, setCard] = useState(0);
  const showXp = view !== 'pacing';
  const showCards = view !== 'pacing';
  const showSpawn = view !== 'progression';

  return (
    <DemoFrame
      title={view === 'pacing' ? 'Pacing lab: one stage’s timer' : 'Progression lab'}
      badge="standalone"
      height={view === 'all' ? 560 : 400}
      controls={
        <>
          <Slider label="stage" value={stage} min={1} max={10} step={1} onChange={setStage} />
          {showXp && <Slider label="hero level this stage" value={level} min={1} max={15} step={1} onChange={setLevel} />}
          {showSpawn && <Slider label="horde timer" value={progress} min={0} max={1} onChange={setProgress} format={(v) => `${Math.round(v * surviveSeconds(stage))} s of ${surviveSeconds(stage)} s`} />}
          {showCards && (
            <label>
              <span>card to price</span>
              <select value={card} onChange={(e) => setCard(Number(e.target.value))} style={{minHeight: 32}}>
                {CARDS.map((c, i) => (
                  <option key={c.name} value={i}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      }
      note="All numbers come from formulas copied out of survivor.ts and survivorUpgrades.ts. Change the stage and watch every panel move together."
    >
      {({resetKey}) => (
        <div key={resetKey} style={{height: '100%', overflow: 'auto', touchAction: 'pan-y', padding: '0.6rem', display: 'grid', gap: '0.6rem', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', alignContent: 'start'}}>
          {showXp && <XpPanel stage={stage} level={level} />}
          {showCards && <CardPanel card={card} />}
          {showSpawn && <SpawnPanel stage={stage} progress={progress} />}
        </div>
      )}
    </DemoFrame>
  );
}

function XpPanel({stage, level}: {stage: number; level: number}) {
  const levels = Array.from({length: 15}, (_, i) => i + 1);
  const max = xpToNext(15, 10);
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l, stage);
  return (
    <section style={panel}>
      <h4 style={h}>XP to the next level</h4>
      <svg viewBox="0 0 300 130" width="100%" role="img" aria-label={`Bar chart of XP needed per level on stage ${stage}`}>
        {levels.map((l, i) => {
          const v = xpToNext(l, stage);
          const s1 = xpToNext(l, 1);
          const bh = (v / max) * 110;
          return (
            <g key={l}>
              <rect x={6 + i * 19.4} y={118 - bh} width={15} height={bh} rx={2} fill={l === level ? GOLD : 'rgba(251,191,36,0.35)'} />
              <rect x={6 + i * 19.4} y={118 - (s1 / max) * 110} width={15} height={1.5} fill={DIM} />
              {(l === 1 || l % 5 === 0) && (
                <text x={13.5 + i * 19.4} y={128} fontSize={8} fill={DIM} textAnchor="middle">
                  {l}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p style={{margin: 0}}>
        Level {level} → {level + 1}: <b>{xpToNext(level, stage)} XP</b>. Reaching level {level} took {total} XP, about {total} skeletons or goblins (1 XP each) or {Math.ceil(total / 5)} brutes (5 XP). The thin marks are stage 1’s curve.
      </p>
    </section>
  );
}

function CardPanel({card}: {card: number}) {
  const def = CARDS[card];
  const expected = RARITY.reduce((s, r) => s + (r.weight / 100) * r.mult, 0);
  return (
    <section style={panel}>
      <h4 style={h}>Card rarity and value</h4>
      <svg viewBox="0 0 300 90" width="100%" role="img" aria-label="Rarity weights 70, 24 and 6 percent">
        {RARITY.map((r, i) => (
          <g key={r.key} transform={`translate(0 ${i * 28})`}>
            <text x={0} y={14} fontSize={10} fill={INK}>
              {r.label}
            </text>
            <rect x={52} y={4} width={(r.weight / 70) * 150} height={14} rx={3} fill={r.color} />
            <text x={58 + (r.weight / 70) * 150} y={15} fontSize={10} fill={INK}>
              {r.weight}% · ×{r.mult} · +{def.fmt(def.base * r.mult)}
            </text>
          </g>
        ))}
      </svg>
      <p style={{margin: 0}}>
        {def.name} (+{def.fmt(def.base)} {def.desc} at Common). An offer has 3 cards, each rolled on its own: {pct(atLeastOne(0.3))} of offers show at least one Rare or better, {pct(atLeastOne(0.06))} at least one Epic. A random card is worth ×{expected.toFixed(3)} its base on average.
      </p>
    </section>
  );
}

function SpawnPanel({stage, progress}: {stage: number; progress: number}) {
  const total = surviveSeconds(stage);
  const start = spawnRate(stage);
  const end = start * (1 + SPAWN_RAMP);
  const rate = start * (1 + SPAWN_RAMP * progress);
  const yMax = spawnRate(10) * (1 + SPAWN_RAMP);
  const X = (t: number) => 10 + (t / total) * 280;
  const Y = (r: number) => 112 - (r / yMax) * 100;
  const rushes: number[] = [];
  for (let t = RING_FIRST; t < total - 2; t += RING_EVERY) rushes.push(t);
  const expected = total * FINALE_AT * start * (1 + (SPAWN_RAMP * FINALE_AT) / 2);
  return (
    <section style={panel}>
      <h4 style={h}>Horde spawns per second across the timer</h4>
      <svg viewBox="0 0 300 130" width="100%" role="img" aria-label={`Spawn rate rising from ${start.toFixed(2)} to ${end.toFixed(2)} per second over ${total} seconds`}>
        <line x1={X(0)} y1={112} x2={X(total)} y2={112} stroke={DIM} />
        <line x1={X(0)} y1={Y(start)} x2={X(total)} y2={Y(end)} stroke={GOLD} strokeWidth={2.5} />
        {rushes.map((t) => (
          <g key={t}>
            <line x1={X(t)} y1={14} x2={X(t)} y2={112} stroke="#f97316" strokeDasharray="3 3" />
            <text x={X(t)} y={10} fontSize={8} fill="#f97316" textAnchor="middle">
              rush {ringSize(stage)}
            </text>
          </g>
        ))}
        <line x1={X(total * FINALE_AT)} y1={14} x2={X(total * FINALE_AT)} y2={112} stroke="#ef4444" strokeWidth={2} />
        <text x={X(total * FINALE_AT) + 3} y={26} fontSize={8} fill="#ef4444">
          finale
        </text>
        <circle cx={X(progress * total)} cy={Y(rate)} r={4.5} fill="#fff7df" />
        <text x={X(0)} y={124} fontSize={8} fill={DIM}>
          0 s
        </text>
        <text x={X(total)} y={124} fontSize={8} fill={DIM} textAnchor="end">
          {total} s
        </text>
      </svg>
      <p style={{margin: 0}}>
        Now: <b>{rate.toFixed(2)}/s</b> (from {start.toFixed(2)} to {end.toFixed(2)}), at most {aliveCap(stage)} horde foes up at once. Rushes of {ringSize(stage)} pour out at {rushes.join(', ')} s; the finale wave enters at {Math.round(total * FINALE_AT)} s, by when the trickle alone has sent about {Math.round(expected)} foes.
      </p>
    </section>
  );
}
