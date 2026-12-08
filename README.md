# EdgeWrath Arena

A 3D survivor-style horde game for desktop and phone browsers, built with React, three.js and React Three Fiber, and published on Google Playground.

Pick one of six heroes and hold out across ten arena stages against crowds of skeletons and goblins that pour out of tunnels in the walls. Your weapons fire on their own; you steer, scoop up XP crystals, and choose one of three upgrade cards each time you level up. Most stages end with a rival champion, and the last one with Ignis Rex, the dragon.

**Learn how it was built:** [EdgeWrath Academy](https://kyletaylored.github.io/edgewrath-arena/) is a free, course-style guide that takes the game apart lesson by lesson (design, the game loop, controls, hit areas, crowds, models, lighting, browser performance and shipping), with interactive demos and the real code.

## The heroes

| Class | Plays like |
| --- | --- |
| Barbarian | Tough brawler whose Wrath builds with every hit and turns into extra damage. |
| Wizard | Ranged caster with a staff and a flintlock. |
| Bard | Support: piercing lute chords, a tambourine, and combos that heal. |
| Paladin | Armoured tank with a mace and a sunburst shield. |
| Rogue | Fast and critical: daggers, a crossbow and a smoke-blast blink. |
| Monk | Quick jabs and chi rings worn as bracelets and thrown in trailing stacks. |

## Controls

| Action | Keyboard and mouse | Phone |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag anywhere |
| Weapons | Fire automatically (J/K or the mouse buttons to fire by hand) | Automatic |
| Special move | Space or E | Double-tap |
| Pause | Escape | Menu button |

## Run it locally

You need Node.js 22.23 or newer (the course site's Astro requires it); CI always uses the newest Node.js LTS release.

```bash
npm ci
npm run dev
```

Then open `http://localhost:5199/`. The game runs with a stand-in for Playground's SDK (`utils/playground-fake.ts`) and a performance overlay (hide it with `?perf=0`); `?stage=N` starts at a later stage.

Other local pages, all served by the same dev server:

| Page | What it shows |
| --- | --- |
| `/models.html` | Heroes, foes, rivals and Sir Bumbles on their rigs (`?hero=monk&cam=front`, `?crowd=150` for a stress test) |
| `/weapons.html` | Every weapon model |
| `/themes.html` | The forest, frost and dungeon arenas |
| `/arena.html` | Arena decor in place |
| `/packed.html` | Converted 3D models in the game's shading |
| `/fire.html` | The particle fire effects |
| `/dragon.html` | Ignis Rex's rig |
| `/ui-preview.html` | The HUD and upgrade cards |

`npm run typecheck` checks the whole game. Headless test scripts (real input over the Chrome DevTools protocol, including a bot that plays a whole stage) are in `dev/bench/`.

## Run the course locally

```bash
npm run docs
```

Then open `http://localhost:5310/edgewrath-arena/`. `npm run docs:build` builds the static site into `site/dist`; a GitHub Action publishes it to GitHub Pages on every push to `main`.

## How the code is laid out

| Area | Files |
| --- | --- |
| The scene and the frame loop | `Game.tsx` (movement, weapons, foes, shots, camera and HUD, one step function each) |
| The survivor loop | `survivor.ts`, `survivorUpgrades.ts`, `survivorUi.tsx`, `tunnels.ts` |
| Crowds | `crowd.tsx` (instanced rendering and the spatial grid), `crowdRigs.ts`, `crowdGoblins.ts`, `enemyKinds.ts` |
| Heroes and gear | `heroRig.tsx`, `heroParts.ts`, `heroMotion.ts`, one `hero<Class>.ts` per class, `classGear.ts`, `classWeapons.ts` |
| Champions | `championMoves.ts`, `championKit.ts`, `bossIntro.ts` |
| Arenas and look | `ColosseumEnvironment.tsx`, `arenaThemes.ts`, `arena*.tsx`, `lookdev.tsx`, `fireFx*.ts(x)` |
| Models stored as code | `packedModel.tsx`, `codeModelKit.tsx`, `model*.ts` |
| Menus and HUD | `App.tsx`, `components/` |
| Tuning | `constants.ts`, `playground_config.json` |
| Local tools | `dev/` (preview pages, bench scripts, handoff and model tools), `site/` (the course) |

## How it ships

The game runs on Google Playground, where code can only be changed through Playground's own chat agent. So every change is built and tested here, turned into paste-ready messages with `dev/handoff/mkpart.py`, checked with `replay.py`, pasted into Playground in order, and then Playground's copies of the files are downloaded and adopted back into this repo. [`AGENTS.md`](AGENTS.md) describes the whole workflow, its limits and the full code map; read it before changing anything.

Only the game's own files go to Playground. `package.json`, `vite.config.ts`, `dev/`, `docs/`, `handoff/`, `site/`, `.github/` and this README are local tooling.

## Credits

Third-party libraries and their licences are listed in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
