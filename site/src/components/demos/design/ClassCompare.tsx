import '../../../lib/playgroundConfig';
import React, {useMemo, useState} from 'react';
import {HERO_CLASS_LIST, WEAPONS, getConfig} from '../../../../../constants';
import DemoFrame from '../DemoFrame';

/**
 * The six classes read straight from the game's constants.ts (HERO_CLASS_LIST and WEAPONS), with the same
 * derived numbers computeHeroStats in Game.tsx works out at the start of a stage: health scaled by the
 * playerBaseHealth setting (/ 140), move speed = playerMoveSpeed × speedMult. "Paper DPS" adds both starting
 * weapons' damage / cooldown, times attackSpeedMult (cooldowns are divided by it), damageMult and the average
 * crit bonus (a crit is ×1.6 in damageEnemy). It ignores how many foes each hit reaches.
 */
type Row = {
  id: string;
  name: string;
  color: string;
  hp: number;
  defense: number;
  ehp: number;
  speed: number;
  damage: number;
  attackSpeed: number;
  crit: number;
  dps: number;
  weapons: string;
};

const COLUMNS: {key: keyof Row; label: string; fmt: (v: number) => string}[] = [
  {key: 'hp', label: 'HP', fmt: (v) => String(v)},
  {key: 'defense', label: 'Defence', fmt: (v) => `${Math.round(v * 100)}%`},
  {key: 'ehp', label: 'Effective HP', fmt: (v) => String(Math.round(v))},
  {key: 'speed', label: 'Speed m/s', fmt: (v) => v.toFixed(2)},
  {key: 'damage', label: 'Damage ×', fmt: (v) => v.toFixed(2)},
  {key: 'attackSpeed', label: 'Attack speed ×', fmt: (v) => v.toFixed(2)},
  {key: 'crit', label: 'Crit', fmt: (v) => `${Math.round(v * 100)}%`},
  {key: 'dps', label: 'Paper DPS', fmt: (v) => v.toFixed(1)},
];

function buildRows(): Row[] {
  const hpScale = getConfig('playerBaseHealth') / 140;
  const moveSpeed = getConfig('playerMoveSpeed');
  return HERO_CLASS_LIST.map((c) => {
    const hp = Math.round(c.baseHp * hpScale);
    const l = WEAPONS[c.defaultLeft];
    const r = WEAPONS[c.defaultRight];
    const raw = l.damage / l.cooldown + r.damage / r.cooldown;
    return {
      id: c.id,
      name: c.name,
      color: c.accentColor,
      hp,
      defense: c.defenseBonus,
      ehp: hp / (1 - c.defenseBonus),
      speed: moveSpeed * c.speedMult,
      damage: c.damageMult,
      attackSpeed: c.attackSpeedMult,
      crit: c.critChance,
      dps: raw * c.attackSpeedMult * c.damageMult * (1 + 0.6 * c.critChance),
      weapons: `${l.name} + ${r.name}`,
    };
  });
}

const cell: React.CSSProperties = {padding: '0.3rem 0.45rem', borderBottom: '1px solid rgba(253,230,138,0.12)', whiteSpace: 'nowrap', textAlign: 'right', fontVariantNumeric: 'tabular-nums'};

export default function ClassCompare() {
  const rows = useMemo(buildRows, []);
  const [sortKey, setSortKey] = useState<keyof Row>('dps');
  const [desc, setDesc] = useState(true);
  const col = COLUMNS.find((c) => c.key === sortKey)!;
  const sorted = [...rows].sort((a, b) => ((a[sortKey] as number) - (b[sortKey] as number)) * (desc ? -1 : 1));
  const max = Math.max(...rows.map((r) => r[sortKey] as number));

  const sortBy = (key: keyof Row) => {
    if (key === sortKey) setDesc(!desc);
    else (setSortKey(key), setDesc(true));
  };

  return (
    <DemoFrame
      title="The six classes, from constants.ts"
      badge="real game code"
      height={470}
      note="Tap a column heading to sort by it and chart it; tap again to flip the order. Effective HP is HP ÷ (1 − defence), since Game.tsx's damagePlayer multiplies every hit by (1 − defence). Paper DPS counts one target per hit, which is exactly what a stand-still test exposes."
    >
      {({resetKey}) => (
        <div key={resetKey} style={{height: '100%', overflow: 'auto', touchAction: 'pan-x pan-y', padding: '0.6rem', color: '#fde68a', font: '0.8rem/1.35 system-ui, sans-serif'}}>
          <div role="img" aria-label={`Bar chart of ${col.label} by class`} style={{display: 'grid', gap: 4, marginBottom: '0.7rem'}}>
            {sorted.map((r) => (
              <div key={r.id} style={{display: 'grid', gridTemplateColumns: '5.2rem 1fr 3.4rem', alignItems: 'center', gap: 6}}>
                <span>{r.name}</span>
                <span style={{height: 14, borderRadius: 3, background: r.color, width: `${Math.max(2, ((r[sortKey] as number) / max) * 100)}%`}} />
                <span style={{textAlign: 'right', fontVariantNumeric: 'tabular-nums'}}>{col.fmt(r[sortKey] as number)}</span>
              </div>
            ))}
          </div>
          <table style={{borderCollapse: 'collapse', width: '100%', minWidth: 640}}>
            <thead>
              <tr>
                <th style={{...cell, textAlign: 'left'}}>Class</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} style={cell} aria-sort={c.key === sortKey ? (desc ? 'descending' : 'ascending') : 'none'}>
                    <button type="button" className="ew-btn" style={{minHeight: 30, padding: '0.15rem 0.45rem'}} aria-pressed={c.key === sortKey} onClick={() => sortBy(c.key)}>
                      {c.label}
                      {c.key === sortKey ? (desc ? ' ▼' : ' ▲') : ''}
                    </button>
                  </th>
                ))}
                <th style={{...cell, textAlign: 'left'}}>Starting weapons</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id}>
                  <td style={{...cell, textAlign: 'left', color: r.color, fontWeight: 700}}>{r.name}</td>
                  {COLUMNS.map((c) => (
                    <td key={c.key} style={cell}>
                      {c.fmt(r[c.key] as number)}
                    </td>
                  ))}
                  <td style={{...cell, textAlign: 'left'}}>{r.weapons}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DemoFrame>
  );
}
