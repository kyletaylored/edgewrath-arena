import React, {useRef, useState} from 'react';
import DemoFrame from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * What the stage-run bot (dev/bench/stage-run.mjs) does with the keyboard, and what the batch 67-68
 * stand-still tests changed. The path is the bot's real input pattern: each loop it picks
 * dirs[floor(s / SEG) % 8] (SEG = 2.5) and holds those keys for 950 ms, or holds nothing with STILL=1.
 * The hero's speed and the arena size here are only for drawing. No run results are invented: the table
 * lists the tuning changes and what the tests showed, as recorded in the commits for batches 67 and 68.
 */
const SEG = 2.5;
const DIRS: string[][] = [['w'], ['w', 'd'], ['d'], ['s', 'd'], ['s'], ['s', 'a'], ['a'], ['w', 'a']];
const SPEED = 3.2;
const ARENA_R = 9;

const FIELDS = ['stage', 'cls', 'outcome', 'seconds', 'hpMin', 'hpMax', 'hpEnd', 'level', 'cards', 'specials', 'bossName', 'bossMaxHp', 'bossIn', 'bossOut', 'bossSeconds', 'bossHpAtEnd', 'foesMax', 'stageSeen', 'gold', 'errs'];

export default function BotRunViewer() {
  const [still, setStill] = useState(false);
  const [keys, setKeys] = useState('');
  return (
    <DemoFrame
      title="The balance bot: kiting or standing still"
      badge="standalone"
      height={300}
      controls={
        <>
          <span role="group" aria-label="Bot mode" style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap'}}>
            <button className="ew-btn" type="button" aria-pressed={!still} onClick={() => setStill(false)}>
              Kiting (default)
            </button>
            <button className="ew-btn" type="button" aria-pressed={still} onClick={() => setStill(true)}>
              Standing still (STILL=1)
            </button>
          </span>
          <span>
            Keys held this second: <output>{keys || 'none'}</output>
          </span>
          <div style={{flexBasis: '100%', overflowX: 'auto'}}>
            <table style={{fontSize: '0.8rem', margin: 0}}>
              <caption style={{textAlign: 'left', fontWeight: 600, paddingBottom: '0.3rem'}}>What the stage 1 stand-still tests found (batches 67 and 68)</caption>
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Change</th>
                  <th>Before: health left</th>
                  <th>After: health left</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Wizard, Barbarian, Rogue</td>
                  <td>None needed</td>
                  <td>Knocked out at 68 s, 62 s and 86 s</td>
                  <td>(unchanged)</td>
                </tr>
                <tr>
                  <td>Monk</td>
                  <td>Chi Knuckles narrowed to a jab, <code>arc: 0.42</code>, plus less knockback and attack speed (batch 67)</td>
                  <td>Cleared, 70 of 145</td>
                  <td>Cleared, 29 and 55 (two runs)</td>
                </tr>
                <tr>
                  <td>Bard</td>
                  <td>Lute chords stop at the second foe, <code>pierceFoes: 1</code>; weaker Sonic Encore (batch 68)</td>
                  <td>Cleared, 108 and 110 of 135, never below 80</td>
                  <td>Cleared, 46 of 135 and 61 of 171, lowest 28</td>
                </tr>
                <tr>
                  <td>Paladin</td>
                  <td>None: a tank should scrape through</td>
                  <td>One loss, one clear on 32 of 178</td>
                  <td>(unchanged)</td>
                </tr>
                <tr>
                  <td>Bard (first tries)</td>
                  <td>Heal limited to once a second, then less knockback</td>
                  <td>Cleared, 108 of 135</td>
                  <td>Still cleared on 105 and 138: those cuts alone barely mattered</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      }
      note={
        <>
          Each run prints one JSON line with these fields: {FIELDS.map((f, i) => (
            <React.Fragment key={f}>
              {i > 0 && ', '}
              <code>{f}</code>
            </React.Fragment>
          ))}
          . The bot starts every stage fresh and dodges badly, so treat a pass as a lower bound on what a player can do.
        </>
      }
    >
      {({resetKey, paused}) => <BotCanvas key={`${resetKey}-${still}`} still={still} paused={paused} setKeys={setKeys} />}
    </DemoFrame>
  );
}

function BotCanvas({still, paused, setKeys}: {still: boolean; paused: boolean; setKeys: (k: string) => void}) {
  const sim = useRef({t: 0, s: -1, x: 0, z: 0, trail: [] as {x: number; z: number}[], held: [] as string[]});
  const ref = useCanvas2D(
    (v, dt) => {
      const b = sim.current;
      b.t += dt;
      // One loop of the bot per second: choose keys, hold them for 950 ms, then read the HUD.
      const s = Math.floor(b.t);
      if (s !== b.s) {
        b.s = s;
        b.held = still ? [] : DIRS[Math.floor(s / SEG) % 8];
        setKeys(b.held.map((k) => k.toUpperCase()).join(' + '));
      }
      const holding = b.t - s < 0.95;
      let dx = 0;
      let dz = 0;
      if (holding) for (const k of b.held) (k === 'w' ? (dz -= 1) : k === 's' ? (dz += 1) : k === 'a' ? (dx -= 1) : (dx += 1));
      const len = Math.hypot(dx, dz);
      if (len > 0) {
        b.x += (dx / len) * SPEED * dt;
        b.z += (dz / len) * SPEED * dt;
        const r = Math.hypot(b.x, b.z);
        if (r > ARENA_R) (b.x *= ARENA_R / r, (b.z *= ARENA_R / r));
      }
      b.trail.push({x: b.x, z: b.z});
      if (b.trail.length > 900) b.trail.shift();

      grid(v);
      circle(v, 0, 0, ARENA_R, undefined, 'rgba(253, 230, 138, 0.25)', 2);
      v.ctx.beginPath();
      b.trail.forEach((p, i) => (i ? v.ctx.lineTo(v.px(p.x), v.pz(p.z)) : v.ctx.moveTo(v.px(p.x), v.pz(p.z))));
      v.ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
      v.ctx.lineWidth = 2;
      v.ctx.stroke();
      circle(v, b.x, b.z, 0.6, '#f59e0b', '#fde68a', 2);
      label(v, still ? 'STILL=1: no keys, the class must hold its ground' : `SEG=${SEG}: ${Math.floor(s / SEG) % 8 + 1} of 8 directions`, 0, ARENA_R + 1.2);
    },
    {metresAcross: 24, paused},
  );
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} aria-label="Top-down path of the test bot's hero inside a circular arena" />;
}
