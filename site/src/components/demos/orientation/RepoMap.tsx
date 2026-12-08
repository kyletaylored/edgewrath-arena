import React, {useState} from 'react';
import DemoFrame from '../DemoFrame';

/**
 * A clickable map of EdgeWrath Arena's source tree, grouped the way AGENTS.md's code map groups it. Each area
 * lists what it does, its key files (paths from the repo root) and the lesson that covers it.
 */
interface Area {
  id: string;
  name: string;
  /** Grid placement on wide screens: which "layer" of the game it belongs to. */
  layer: 'core' | 'world' | 'screen' | 'tools';
  what: string;
  files: string[];
  lesson: {title: string; href: string};
}

const BASE = '/edgewrath-arena';
const AREAS: Area[] = [
  {
    id: 'loop',
    name: 'Game loop',
    layer: 'core',
    what: 'One React Three Fiber useFrame that runs the fight: the dt is capped at 0.08 s and passed through the hit-stop, then ten step functions run in order (movement, hands, ally, enemies, shots, bees, particles and rings, stage progress, camera, HUD push).',
    files: ['Game.tsx', 'feel.tsx', 'input.ts'],
    lesson: {title: 'Splitting the loop into step functions', href: `${BASE}/game-loop/step-functions/`},
  },
  {
    id: 'survivor',
    name: 'Survivor loop',
    layer: 'core',
    what: 'The survivor-style rules: XP crystals, level-ups and the three upgrade cards, the horde timer, the spawner and tunnel rushes, champion enrage phases and the horde scattering at the end.',
    files: ['survivor.ts', 'survivorUpgrades.ts', 'survivorUi.tsx', 'shopUpgrades.ts', 'constants.ts'],
    lesson: {title: 'Progression: XP, levels, cards and the shop', href: `${BASE}/design/progression/`},
  },
  {
    id: 'crowds',
    name: 'Crowds and AI',
    layer: 'world',
    what: 'Up to a couple of hundred foes drawn as instanced meshes, one per bone and material, plus the tunnels they climb out of and the champions’ move kits.',
    files: ['crowd.tsx', 'crowdShapes.ts', 'crowdRigs.ts', 'tunnels.ts', 'enemyKinds.ts', 'championMoves.ts'],
    lesson: {title: 'Chase, stop and swing', href: `${BASE}/crowds/basic-ai/`},
  },
  {
    id: 'heroes',
    name: 'Heroes and weapons',
    layer: 'world',
    what: 'Six classes built in code from primitives on one shared body plan (shoulders at ±0.38, 1.38), key-pose animation, class gear and two weapons per hero.',
    files: ['heroRig.tsx', 'heroParts.ts', 'heroMotion.ts', 'heroWeapons.tsx', 'weaponShots.ts', 'classWeapons.ts'],
    lesson: {title: 'Primitives and parts', href: `${BASE}/models/primitives/`},
  },
  {
    id: 'arena',
    name: 'Arena and themes',
    layer: 'world',
    what: 'The colosseum and the forest, frost and dungeon arenas, each with exactly four real point lights, plus breakable props and decor converted from real 3D models into code.',
    files: ['components/ArenaEnvironment.tsx', 'arenaThemes.ts', 'arenaShell.tsx', 'arenaFire.tsx', 'breakables.ts', 'lookdev.tsx'],
    lesson: {title: 'Arena themes and the four-light rule', href: `${BASE}/lighting/themes-and-four-lights/`},
  },
  {
    id: 'fx',
    name: 'Effects',
    layer: 'world',
    what: 'Particle fire in a single instanced mesh, special-move effects, floating hit numbers and post-processing (bloom, ambient occlusion, vignette, tone mapping).',
    files: ['fireFx.ts', 'fireFxView.tsx', 'specialFx.ts', 'fxPool.ts', 'hitNumbers.ts', 'lookdev.tsx'],
    lesson: {title: 'Fake light and particle fire', href: `${BASE}/lighting/particle-fire/`},
  },
  {
    id: 'hud',
    name: 'HUD and menus',
    layer: 'screen',
    what: 'Everything drawn in HTML over the canvas: the top bar, banner and equipment tray, the one-thumb touch layer, the title screen, the armory shop and the end screens.',
    files: ['components/GameHud.tsx', 'components/hudStyles.ts', 'components/HudBanner.tsx', 'components/OneHandControls.tsx', 'components/ShopScreen.tsx', 'App.tsx'],
    lesson: {title: 'A HUD that scales', href: `${BASE}/shipping/hud/`},
  },
  {
    id: 'tools',
    name: 'Dev tools',
    layer: 'tools',
    what: 'Local-only pages and scripts that never ship: Vite dev pages for models, weapons, arenas and fire, headless Chrome bots that play stages, and the scripts that turn a change into paste-ready messages for Playground.',
    files: ['dev/index.html', 'dev/models.html', 'dev/perf-overlay.ts', 'dev/bench/stage-run.mjs', 'dev/handoff/mkpart.py', 'vite.config.ts'],
    lesson: {title: 'Toolchain: Vite, TypeScript and the dev pages', href: `${BASE}/orientation/toolchain/`},
  },
];

const LAYER_LABEL = {core: 'Rules and loop', world: 'What you see in 3D', screen: 'On top of the canvas', tools: 'Never shipped'};
const repo = 'https://github.com/kyletaylored/edgewrath-arena/blob/main/';

export default function RepoMap({initial = 'loop'}: {initial?: string}) {
  const [sel, setSel] = useState(initial);
  const area = AREAS.find((a) => a.id === sel) ?? AREAS[0];
  return (
    <DemoFrame title="Map of the repo" badge="standalone" height={430} note="Tap an area to see what it does, where it lives and which lesson takes it apart.">
      {({resetKey}) => (
        <div key={resetKey} style={{height: '100%', overflow: 'auto', touchAction: 'pan-y', padding: '0.7rem', color: '#fde68a', font: '0.85rem/1.45 system-ui, sans-serif', display: 'grid', gap: '0.8rem', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', alignContent: 'start'}}>
          <nav aria-label="Areas of the repo" style={{display: 'grid', gap: '0.5rem'}}>
            {(Object.keys(LAYER_LABEL) as (keyof typeof LAYER_LABEL)[]).map((layer) => (
              <div key={layer}>
                <div style={{fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'rgba(253,230,138,0.55)', marginBottom: 4}}>{LAYER_LABEL[layer]}</div>
                <div style={{display: 'flex', flexWrap: 'wrap', gap: 6}}>
                  {AREAS.filter((a) => a.layer === layer).map((a) => (
                    <button key={a.id} type="button" className="ew-btn" aria-pressed={a.id === sel} onClick={() => setSel(a.id)}>
                      {a.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <section aria-live="polite" style={{background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '0.7rem 0.8rem'}}>
            <h4 style={{margin: '0 0 0.3rem', color: '#fff7df'}}>{area.name}</h4>
            <p style={{margin: '0 0 0.5rem'}}>{area.what}</p>
            <div style={{fontSize: '0.75rem', color: 'rgba(253,230,138,0.6)'}}>Key files</div>
            <ul style={{margin: '0.2rem 0 0.6rem', paddingLeft: '1.1rem'}}>
              {area.files.map((f) => (
                <li key={f}>
                  <a href={repo + f} style={{color: '#fbbf24'}}>
                    <code>{f}</code>
                  </a>
                </li>
              ))}
            </ul>
            <div style={{fontSize: '0.75rem', color: 'rgba(253,230,138,0.6)'}}>Covered in</div>
            <a href={area.lesson.href} style={{color: '#fbbf24', fontWeight: 600}}>
              {area.lesson.title} →
            </a>
          </section>
        </div>
      )}
    </DemoFrame>
  );
}
