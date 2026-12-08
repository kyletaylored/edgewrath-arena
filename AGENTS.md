# Agent guide: EdgeWrath Arena (and other Playground games here)

Read this before changing anything. It records how these games are built, tested and shipped, so a new agent can pick up the work without the conversation that produced it.

## What lives here

- **EdgeWrath Arena** (the repo root): a Deep Rock Galactic: Survivor-style horde game in React, three.js and @react-three/fiber. You pick one of six hero classes and survive ten colosseum stages against crowds of skeletons and goblins, with rival champions and a final dragon. It runs on **Google Playground**.
- **Workshop Rumble** (`docs/workshop-rumble/`): a separate 2D HTML5 brawler with multiplayer, also a Playground game, optimized in its own session. See [Workshop Rumble](#workshop-rumble-docsworkshop-rumble) below.
- **Starting a new Playground game:** `docs/playground-new-game-prompt.md` explains how to write the first prompt so Playground's agent skips its default menu and HUD and uses the art approach that works. It ends with a fill-in template.
- Reference material: `docs/holiday-game-agent-brief.md` (lessons carried over to a new game) and the concept sheets in `assets/characters/` (with `manifest.json` holding each image's generation prompt). The finished briefs (character art, model build plan, prop and decor models) and the pasted handoff batches were removed once their work shipped; they're still in the history.
- **The course** (`site/`): EdgeWrath Academy, an Astro Starlight site that teaches how the game was built, lesson by lesson, with interactive demos. It's local-only like `dev/`: `npm run docs` serves it on port 5310, and `.github/workflows/docs.yml` publishes it to GitHub Pages.

## The one big constraint: Playground

The user **cannot edit code in Playground directly**. Every change reaches the game through Playground's own chat agent, which takes pasted text (and image uploads, but not code or text files). So all work is done like this:

1. Build and test the change locally, in this repo.
2. Turn it into **paste-ready messages** in `handoff/NN-short-name/`.
3. The user pastes them into Playground, one at a time.
4. The user downloads what Playground actually applied into `handoff/NN-short-name/returned/` (one file, several, or the whole project).
5. Diff those against the local files, adopt Playground's copies, and commit.

Rules learned the hard way:

- **About 14k characters of code per message, at most.** The cap is on what Playground's agent has to write back. A 24k whole-file replacement was silently dropped, while 31k of find/replace text with small replacements went through. Keep each message's new or replaced code under about 14k. Split files that grow past about 12k into several files.
- **Order the parts so the game works between pastes.** Early parts only add new files that nothing imports yet. The last part switches everything on. If a part must change an existing import, keep the old export alive until the part that removes its last user.
- **Each message now runs through a prompt check and a staged build** (Game design, Implementation plan, Game creation, QA check, Finalizing, Game ready), added in Playground's 6 Dec 2026 update. A flagged message says "Your prompt could not be processed because it was flagged as potentially unsafe". Find the trigger with tiny probe messages (one short paste per suspect line, as batch 42 did) rather than guessing.
- **Refresh Playground before each paste.** Its chat sometimes hangs after sending, and a message sent from a hung page can vanish. Confirm success from the file explorer, not the chat.
- **Playground reformats every file it saves** (indentation, brace spacing, stray blank lines), even when told not to. The code has always come back semantically identical. Always compare with `diff -w -B`, then replace the local copy with Playground's so later find blocks match exactly.
- Downloads sometimes start with a stray first line that is just the file name. Strip it locally; don't send a fix.
- **Keep code comments in neutral wording.** Messages heavy with combat words ("kill", "attack", "damage") in comments seemed to get dropped. Prefer "hit", "knock out", "health", "defeat".
- **Content rating:** the user's IARC answers allow fantasy violence against humans but no gore and nothing graphic. No blood: splats, debris and effects should read as dust, sparks, confetti, sweets.
- **No binary 3D models so far.** EdgeWrath's models are built in code from primitive shapes (see [Art and models](#art-and-models)). Playground does manage custom assets for its 2D games (Workshop Rumble loads `assets/images/*.png` and `assets/audio/*.mp3` by relative path); whether it will also serve a `.glb` for a three.js game is untested.
- **Playground SDK:** `scoreUpdated` and `showLeaderboard` are real (the leaderboard can't be read back). EdgeWrath is single-player. The player's display name comes from the lobby info (`getLobby`, the player with `isCurrentPlayer`). Playground supports multiplayer for 2D games (Workshop Rumble uses it).
- **Size of Playground files:** `Game.tsx` is about 97k and only ever receives find/replace edits, never a whole-file replacement.

## The batch workflow, step by step

Batches are numbered (68 so far), each a single, reviewable change in its own `handoff/NN-short-name/` folder. **Once a batch is pasted and its returned files are adopted, delete its folder.** The history keeps it, and `handoff/` should only hold batches still waiting to be pasted.

1. **Copy the original files first.** Before editing, copy every file you will touch into a base folder in your scratch directory (for example `scratch/base29/`). This is what the messages are generated against.
2. **Make and test the change locally** (see [Local harness](#local-harness)).
3. **Generate the messages** with `dev/handoff/mkpart.py`:
   ```
   python3 dev/handoff/mkpart.py <base_dir> handoff/29-name/part-1-what.txt "This is part 1 of 2 for batch 29 (...). It only adds new files that nothing uses yet." new:newFile.ts,edit:survivor.ts
   ```
   Item kinds: `new:path` (create), `replace:path` (rewrite a whole file), `edit:path` (exact find/replace blocks). Each message starts with a fixed header telling Playground's agent to apply exactly, keep formatting, and list the files it changed. Write the intro sentence in plain words: what the part does, and whether the game changes yet.
4. **Check the sizes** (`wc -c handoff/29-name/*.txt`) and split if any part is over about 14k.
5. **Replay-verify:** `python3 dev/handoff/replay.py <base_dir> part-1.txt part-2.txt ...` must print `True` for every file. That proves the parts, applied in order to the originals, reproduce exactly the tested code.
6. **Type-check** (`npm run typecheck`) and **commit** the code and the `handoff/` messages together. The message should describe what changed and why, ending in `(batch NN)`.
7. **Tell the user** the parts in paste order with sizes, what each does, and which files to download afterwards.
8. **When files come back:** for each returned file, `diff -w -B` it against the local file. If there's a real difference, find out why before adopting anything. Then copy Playground's versions over the local ones, type-check, and commit as "Adopt Playground's formatting of the batch NN files". Move the returned copies out of the repo (they break `tsc` because their relative imports don't resolve from `returned/`). `returned/` folders are git-ignored.
9. **When several batches are waiting,** check that later batches still apply on top of earlier ones: `python3 dev/handoff/applycheck.py part-*.txt` reports whether every find block still matches. Regenerate a batch whose blocks no longer match.

Commit messages: what changed and why, with no hard wrapping and no mention of AI or Co-Authored-By trailers. Never commit screenshots or images (`handoff/**/*.png` etc. are ignored). Don't push unless the user asks.

## Local harness

The repo root mirrors Playground's file tree, plus local-only tooling that is never uploaded: `package.json`, `vite.config.ts`, `.gitignore`, `README.md`, `.github/`, `dev/`, `docs/`, `handoff/`, `site/`.

- `npm ci` once, then `npm run dev` (Vite on port 5199, root `dev/`) and `npm run typecheck`.
- `dev/index.html` loads the game with Playground's bundled fake SDK (`utils/playground-fake.ts`) and injects `playground_config.json` values as `globalThis.playgroundConfig`.
- `@react-three/postprocessing` 3.0.2 (the version Playground lists) was published without its build, so locally we use 3.0.4 (same API).
- **Model viewer** `dev/models.html`:
  - `?hero=<class>&armor=<id,id>&weapons=<left>,<right>`
  - `?cam=front|game|side`, `?zoom=1.35`
  - `?attack=1|left|right|both`, `?walk=1`, `?hit=1`, `?wrath=0.8`
  - `?ally=1` / `?ally=golden` for Sir Bumbles
  - `?solo=<enemy kind>` for crowd rigs, `?crowd=150` for a stress test
- **Weapons sheet:** `dev/weapons.html` (`?hand=left` for the mirrored set, `?set=class` for the 18 class armory weapons). In `dev/models.html`, `&turn=2.5` turns the hero to face the game camera.
- **Arena themes preview:** `dev/themes.html?theme=frost` (`colosseum|forest|frost|dungeon`) shows a themed arena with a stage's props and tunnels in that theme's lighting, from where the game camera would be for a hero at `&hero=x,z` (or `&cam=` and `&look=`), with `&stage=` and `&tier=potato`.
- **Code-model preview:** `dev/packed.html?files=modelPropCrate,modelPropBarrel&h=1.1,1.2` shows converted `model*.ts` files in the game's shading from the game camera (`&cam=close|front`, `&yaw=`, `&status=1`). Check every export there: "checksums ✓" doesn't mean the colours survived simplification.
- **Arena preview:** `dev/arena.html?cam=0,7,-27&look=0,4.5,-41` draws the arena on its own (walls, decor, tunnels and a stage's props, `&stage=N`) in the game's lighting from any camera, for checking decor in place. The example looks at the gate. Give models 15 s to decode on a busy machine before a screenshot.
- **Headless test scripts** in `dev/bench/`. They drive headless Chrome over the DevTools protocol with real mouse, keyboard and touch input, because synthetic `.click()` is ignored by the menus. Always launch Chrome with `--mute-audio`: the user hears the game while working on other things.
  - `screenshot.mjs <outDir> <url> [shot.png]`: loads a page, reports console errors, optionally saves a screenshot.
  - `playtest.mjs <outDir> <url> <seconds> [kite]`: plays a round and logs HUD state every second. Env: `CLASS=Wizard`, `MOBILE=1`, `SEG=2.5` (seconds per kiting direction; 2.5 makes wide loops), `EXTRA='<js expression>'` (logged every second), `CDP_PORT`.
  - `intro-shots.mjs <outDir> <url>`: screenshots the round intro. Env: `CLASS`, `STEP`, `SHOTS`.
  - `menus.mjs <outDir> <url>`: screenshots every menu, HUD and shop screen. Env: `MOBILE=1` for 375px, `DESK=1920x1080` for another desktop size, `SHOP_LEVEL=3` for the shop after that stage, `NO_PREVIEW=1`.
  - `frames.mjs` and `tier-check.mjs`: frame-by-frame captures and quality-tier checks.
  - `touch-lock.mjs <outDir> <url>`: on a 390px touch screen (real CDP touch events), ends drags every awkward way (touch cancel, a second finger, a touch from the HUD, rotation, focus lost, the upgrade cards opening mid-drag) and checks a fresh drag still takes control and a double-tap still fires the special. It needs a temporary `(window as any).__touchDbg = {pointerId, touch}; // DBG` line in `OneHandTouchControls`. Refuses a CDP port that's already in use.
- `stage-run.mjs <outDir> <url> <stage>`: plays one whole stage with a kiting bot and prints a JSON summary: outcome, seconds, HP low point, level reached, and when the champion appeared and how long it lasted. Env: `CLASS`, `SEG`, `CAP`, `CDP_PORT`, `SHOT_BOSS=1` (screenshots the champion's arrival), `WEAPONS=left,right` (stage 2 and up), `LOAD_MS` (raise it to 14000 when two runs share the machine; six at once overloads it). The bot starts each stage fresh (level 1, no shop gear) and is far worse at dodging than a player, so read its results as a lower bound.
- **Long benchmark runs:** use a built copy, not the dev server. Vite hot-reloads every open page when a source file changes, which silently ruins runs in progress. Build with `npx vite build --minify false --outDir <scratch>/bench-dist` (unminified, because the harness finds React components by name), then serve with `npx vite preview --outDir <scratch>/bench-dist --port 5300`.
- **Contact sheets:** `uv run --with pillow python dev/handoff/contact-sheet.py <dir> '*.jpg' 3`.
- **Reading values from the running game:** add a temporary line such as `(window as any).__dbg = {...}; // DBG` in the frame loop, log it with `EXTRA='JSON.stringify(window.__dbg)'`, then delete every `// DBG` line (`sed -i '' '/\/\/ DBG$/d' <files>`) before generating messages. Permanent hooks for the harness are `data-testid` attributes (`hud-level`, `hud-foes`, `boss-intro`, `mobile-joystick`, `menu-button`) and `data-hero-hp` on the hero's health bar.
- **Parallel sessions** must use their own Vite port (5200+) and `CDP_PORT` range so they don't clash, and must never kill another session's processes.
- The headless frame rate sometimes reads 30 fps because the machine is throttled. Compare against the last committed build before blaming a change.
- The embedded Browser preview pane can't render the game reliably. Use the headless scripts, or a real Chrome tab or phone.

## Code map (EdgeWrath)

- `Game.tsx` (about 97k): the scene and the per-frame loop. Its numbered sections:
  1. movement and aim
  2. weapons and the special move
  3. Sir Bumbles (the ally)
  4. enemy AI and attacks
  5. projectiles and bees
  6. particles
  7. rings
  8. waves and stage completion
  9. the follow camera
  10. the HUD push

  The round intro and the champion entrance run as early-return branches before the fight. `spawnWave` places the stage's hand-placed waves and champions.

  Since batch 56 each numbered section is its own function inside the frame loop (`stepHeroMovement`, `stepHands`, `stepAlly`, `stepEnemies`, `stepShots`, `stepBees`, `stepParticlesAndRings`, `stepStageProgress`, `stepCamera`, `pushHud`), called in order. As one function the loop was too big for V8 to optimize at all, so it ran unoptimized and made a new heap object for nearly every number it computed. Put new per-frame code inside a section, or in a new step function, rather than growing one past a few hundred lines. Keep the `Game` root and `Scene` off fast-changing stores: subscribing to the whole survivor UI re-rendered the scene (and rebuilt the post-processing shader) 10 times a second. Use a selector hook such as `useSurvivorOfferOpen`, or refs. To profile allocations, use CDP `HeapProfiler.startSampling` with `includeObjectsCollectedByMajorGC` and `includeObjectsCollectedByMinorGC`, which counts garbage that was already collected, and serve bench builds on `127.0.0.1` on a fresh port: an old `vite preview` still bound to `[::1]` on the same port silently answers `localhost`.
- `survivor.ts`: the survivor loop, covering XP crystals, level-ups and the three upgrade cards, horde spawning from tunnels, tunnel rushes, the survival timer, champion enrage phases, and the horde retreating. `survivorUpgrades.ts` and `survivorUi.tsx` hold the upgrade data and its UI.
- `tunnels.ts` / `tunnelsView.tsx`: burrow holes the horde spawns from (always off screen) and retreats into.
- `breakables.ts` / `breakablesView.tsx`: crates, barrels, pots, gold veins, crystals and pillars, which kept clear of the tunnels. `breakableModels.tsx` draws every kind from its code model (one instanced mesh per kind, plus a glowing one for the gold and violet faces of veins and crystals); the shapes in `breakablesView.tsx` are the fallback.
- **Code models in bulk (batch 51):** `codeModelKit.tsx` decodes and fits a model once (`useCodeModel`, null until ready or if it fails), splits faces by vertex colour (`splitByColour`) and draws fixed copies as one instanced mesh (`StaticInstances`). `components/ArenaDecor.tsx` uses it for the wall columns, team-tinted banners, the gate in the middle of the back wall, the two statues beside it and the weapon racks on the side walls; `ColosseumEnvironment.tsx` keeps its old column and banner shapes (and `BannerHangers.tsx`) until those models are ready. The tunnel rims in `tunnelsView.tsx` work the same way.
- **Crowd rendering:** `crowd.tsx` instances horde enemies, with each bone baked into one mesh per material. The rigs are in `crowdShapes.ts`, `crowdRigs.ts` and `crowdGoblins.ts`.
- **Heroes:** `heroRig.tsx` (renderer and the class table), `heroParts.ts` (bones, joints, Barbarian), `heroShared.ts` (the shared head and face), and one file per class (`heroWizard.ts`, `heroBard.ts`, `heroPaladin.ts`, `heroRogue.ts`, `heroMonk.ts`). `heroMotion.ts` holds walk, attack and recoil animation. Class gear (batch 63): each class has its own head, body, legs and feet piece in its own bold colours, with stats, prices and one small perk each in `classGear.ts` (`ArmorId`/`ArmorDef` in `types.ts` alias its `GearId`/`GearDef`; the Gear tab lists only the current class's four). `heroGear.ts` adds the worn pieces per slot (`heroGearHats.ts`, `heroGearBodies.ts`, `heroGearPants.ts`, `heroGearBoots.ts`); the rig's `Armor` flags are the four slots, and the class files only hide or recolour what the gear covers. In `dev/models.html`, `armor=` takes slot names or `all`. Weapons are in `heroWeapons.tsx`, `heroWeaponParts.ts` and `heroWeaponPartsRanged.ts`. Rivals use the same `HeroModel` at 1.18x scale.
- **Sir Bumbles:** `allyRig.tsx` / `allyParts.ts`.
- **Cinematics:**
  - `intro.ts` / `introEntrances.ts` / `introFx.ts` / `introView.tsx`: the round intro, with a unique entrance per class.
  - `bossIntro.ts` / `bossIntroView.tsx`: the champion entrance.
- **HUD:**
  - `components/GameHud.tsx`: the top bar (XP line, level, stage progress or the champion's health, counters).
  - `components/GameHudBottom.tsx`: the banner, the equipment tray and the touch layer.
  - `components/hudParts.tsx`: small shared pieces (level shield, counter tags, gem sockets, tray slots).
  - `components/hudStyles.ts`: the HUD's stylesheet (batch 44). Everything is sized in em off `.ew-hud`, whose font size follows the viewport (13px on phones up to 24px on large monitors), so change sizes there rather than per element.
  - `components/HudBanner.tsx`: the arena announcement ribbon. It holds each `bannerText` for at least 3 s (3.5 s for champion news) and queues new ones, whatever the sim's timer says, and hides while the upgrade cards are open. Keep `bannerText` for meaningful status changes only.
  - `components/OneHandControls.tsx`: drag anywhere to move, double-tap for the special.
  - `components/TouchControls.tsx`: touch state and detection.
- **Arena themes (batch 53):** `arenaThemes.ts` holds the stage-to-theme table (`STAGE_THEMES`: 1-2 and 9-10 colosseum, 3-4 forest, 5-6 frost, 7-8 dungeon), each theme's light, sky and fog (the colosseum's still come from the Game Editor settings), and the horde/prop tints. `components/ArenaEnvironment.tsx` picks the arena (the colosseum path is `ColosseumEnvironment.tsx`, untouched) and `ThemeTintGroup` tints the props and tunnels. The themed arenas are `arenaForest.tsx`, `arenaFrost.tsx` and `arenaDungeon.tsx`, built from `arenaShell.tsx` (the same wall colliders, segments and front cutaway as the colosseum, plus instanced baked wall kits, terrain, haze and fake light pools), `arenaDrift.tsx` (snow, leaves, fireflies, dust) and `arenaFire.tsx` (exactly four real point lights per arena, like the colosseum's braziers, so switching arenas doesn't recompile shaders). The horde (`crowd.tsx`) and rival champions (`heroRig.tsx`) tint their materials from `useArenaTheme()`; Ignis Rex isn't tinted.
- **Arena life (batch 37):**
  - `crowdHype.ts`: Crowd Hype, 0 to 100. Rises with knockouts, combos, broken props, specials and champion hits, decays over time, and queues gifts at 35, 65 and 100 (the crowd goes wild) or a tomato when the crowd is bored.
  - `crowdGifts.ts` / `crowdGiftsView.tsx`: gifts thrown from the stands that land near the hero (gift box, drumstick, goblet) and the harmless tomato splat. `updateArenaLife` feeds hype by watching the sim (enemies going down, champion health, the special's cooldown, broken props), so the fight code has no extra calls.
  - `spectators.tsx`: the instanced fans in the stands. `components/HypeMeter.tsx`: the hype chip under the foe counter.
- `App.tsx` and `components/*Screen.tsx`: menus, shop, pause, standings, end screens. `components/ClassPreview.tsx` is the title screen's class preview: a turning 3D hero on a pedestal, with story, stats and moves (beside the menu on wide screens, inside it on phones). `debugMode.ts` is the pause menu's Debug setting, which gates diagnostic overlays. `components/useLeaderboard.ts` handles the username (defaulting to the Playground display name) and score submission.
- **Class weapons (batch 64):** `classWeapons.ts` holds each class's three armory weapons (stats, shot shapes, and `CLASS_SHOP_WEAPONS`, which the Dual Hands tab lists after the class's two starters; the old shop weapons go to the Wizard, Barbarian and Bard). Their models are in `heroWeaponParts<Class>.ts`. `ShotStyle` gained `arc` (how far round a melee swing reaches) and `heal` (health per use). `heroMotion.ts` has a `THRUST` lunge for the lance and rapier and an `OVERARM` set for thrown weapons.
- **Armory (batch 46):** `components/ShopScreen.tsx` opens on the Power-ups tab, `components/ShopStatsGrid.tsx`, with repeatable stat power-ups from `shopUpgrades.ts` (10 stats, 5 levels each, price ×1.5 per level, one featured deal per visit at 30% off). Levels live in `loadout.shopLevels` and reach the hero through `computeHeroStats` in `Game.tsx` at the next stage; Coin Purse is applied in App's `handleAddGold`, Old Tome and Lodestone in `survivor.ts`.
- **Fire (batch 54):** particle fire like classic additive fire demos: hundreds of soft sprites that rise, wander in a little wind, shrink and cool from yellow to red, all in one instanced mesh with one small shader (one draw call for all fire). A palette per particle gives fire or frost (white, cyan, blue). `fireFx.ts` holds the pool, `fireBurst`, `fireSparks` and the fire-shot watcher: shots coloured `FIRE_ORANGE` (and the cannon's exploding red shot) stream flame and burst where they land, `FROST_BLUE` shots do the same in frost, and `spawnParticles` in FIRE_ORANGE becomes flame. `fireFxEffects.ts` holds the lasting effects: `fireRing` (a full ring of fire, expanding or standing), `fireLane` (smoulders with a champion's telegraph, flares when it lands; Ignis Rex's lanes use it via `markLane`) and `fireBreath` (a flamethrower stream), plus `stepFireFx`/`clearFireFx` for the fight loop. `fireFxView.tsx` draws it and has `<FireFlame size frost />` for braziers and the themed arenas' fires. Flame blobs mostly cover what's behind (pure additive bleaches to beige on the sand); sparks and halos add light. Potato spawns about 40%. Local preview: `dev/fire.html?fx=shot|cannon|nova|breath|lane|ring|wall|frost|brazier|all&cam=close&period=0.8&q=potato`.
- **Run stats (batch 49):** `runStats.ts` keeps plain counters for the current run (foes, champions, damage dealt and taken, highest hit, crits, gold earned and spent, crystals, XP, level-ups, cards, specials, props, time per stage), bumped by one-line calls in `Game.tsx` (`damageEnemy`, `damagePlayer`, the special, stage setup), `survivor.ts`, `breakables.ts` and App's `handleAddGold`. A new Game sim on a stage at or below the last one starts a new run. `finishRun` totals it when an end screen opens and saves per-class bests in localStorage; `components/RunSummary.tsx` draws it on the end screens, and Standings lists the bests. Playground's `scoreUpdated` takes one number (`value`) plus `level`, which the host uses to save progress, so only the score goes to the global board.
- **Tuning:** `constants.ts` has stage definitions, classes, weapons and armor. `playground_config.json` has the values Playground exposes as sliders, read with `getConfig()`.

## Art and models

- Concept sheets are generated with an image pipeline (Gemini image models, key in `.env` as `GEMINI_API_KEY`, never committed). Each sheet shows front, three-quarter and top-down views in a chunky, toy-like, cel-shaded vinyl style. The prompts are in `assets/characters/manifest.json`.
- Models are **built in code from primitives** (spheres, capsules, cylinders, cones, tori, boxes, extruded stars). A part list per bone is baked into one geometry per material (`body`, `metal`, `glow`), so a whole hero is about a dozen draw calls. Rigs share one body plan:
  - shoulders at (±0.38, 1.38)
  - hips at (±0.15, 0.72)
  - facing -Z, with feet at y = 0
- **The modelling loop:**
  1. Crop and zoom the sheet.
  2. List its silhouette features and colours.
  3. Build.
  4. Compare in `dev/models.html` with `cam=front`, then `cam=game` and `cam=side`, plus `attack=1` and every armor overlay.
  5. Play a real round.
  6. Show the user a contact sheet.
- Weapons are authored pointing up (+y). The mount tilts them **forward** (a negative x rotation), and the wrist tilt (`wr` in `heroMotion.ts`) leads the swings. A positive tilt points them backwards, which happened once.

### Real 3D models as code (batch 30, confirmed working on Playground)

Playground's 3D games have **no asset manager yet** ("coming soon"; only 2D games get one), images attached in the chat are only visual references to its agent and can't become project files, and code only goes in through the chat. So a `.glb` reaches the game **as code**:

1. **Convert it:**
   ```
   uv run --with trimesh --with pyfqmr --with scipy --with pillow --with numpy --with rtree python dev/models-packed/glb-to-ts.py in.glb modelName.ts MODEL_NAME --triangles 800
   ```
   The converter:
   - welds texture seams
   - simplifies the mesh to the target triangle count
   - bakes the textures into vertex colours, which suits the game's flat, toy-like shading
   - quantizes positions to 16 bits
   - deflates and base64-encodes the data in about 1,000-character chunks, each prefixed with its own CRC-32

   The output module has no imports. A sample treasure chest `.glb` (3.5 MB, 2,407 triangles, 9 textures) became a 9.5k file at 800 triangles. 500 triangles is about 6k.
2. **Load it** with `packedModel.tsx`: `<PackedModel model={MODEL_NAME} height={1.1} position=... />`. It checks every chunk's checksum, inflates the data and builds the geometry. With **Debug mode** on (a pause-menu setting stored in `debugMode.ts`), a tag over the model says whether it decoded; otherwise it stays hidden (`showStatus` forces it on). A chunk that Playground's agent mistyped is reported by number ("chunk 2 of 9 doesn't match its checksum"), so only that part needs re-pasting.
3. **Budget:** keep a model file under about 17k characters (hex) so it fits one message, sent on its own and before the code that uses it. Tell the agent to copy the chunks exactly.
4. **Write models in hex and split them across messages.** Since Playground's update on 6 Dec 2026, its prompt check flags some base64 model data as unsafe: one chunk passed, but five particular chunks of the crate failed in any form, with no word in them to explain it. Hex (0-9, a-f) passes, so `glb-to-ts.py` now writes hex by default (`encoding: 'hex'` in the file; `dev/models-packed/to-hex.py` converts an older base64 file byte for byte), and `packedModel.tsx` reads both. Send each model file whole, in one message of its own (`mkpart.py ... new:modelX.ts`, with the batch 38 wording: "The file is mostly data: copy every line of the chunks list exactly..."). Hex models of 700 triangles come to about 16-17k and went through whole in batch 42, even though that is over the usual 14k; splitting into 7k messages also works (`dev/handoff/split-model.py`, `--replace` when an earlier copy is on Playground) but Playground's staged build makes every extra message slow, so split only a model over about 17k.

**Props and decor:** the converted prop and decor models from batches 42 and 51 are all in the game. New `.glb` files from a design agent go in `docs/models/` for converting.

The earlier PNG route (batch 29: `dev/models-packed/shrink-glb.py` and `pack-png.py`) works locally but not on Playground. The image can't be saved as a project file, and `fetch` can't resolve a relative path in the game's sandboxed page ("Failed to parse URL"). Revisit it if Playground adds an asset manager for 3D games.

## Design direction (agreed with the user)

The goal is a survivor-style game: one-thumb movement, auto-fire, XP crystals, choose one of three upgrades, tunnel spawns, and a champion at the end of stages. The user compares against Deep Rock Galactic: Survivor screenshots, and that's the reference for the HUD layout and feel.

## Status and backlog (as of batch 42)

Done:
- arena and look passes, crowd rendering, the survivor loop, camera and feel
- all six heroes, Sir Bumbles and the horde on rigs
- difficulty passes and breakable props
- round intro and champion entrances (champions face the camera, spin down and crouch on landing: batch 39)
- tunnels and the horde retreat
- the DRG-style HUD and one-hand phone controls
- balance pass of stages 2 to 10 and the renamed rival stages (batch 33)
- rival looks (34), floating damage numbers (35), new enemy types (36), arena life (37)
- Ignis Rex as a converted 3D model (38)
- smooth fans, visible crystal magnet (39)
- signature starting weapons per class (40)
- special-move effects for heroes and champions (41)
- crate, barrel, pot and brazier as converted 3D models (42)
- forest, frost and dungeon arenas for stages 3-8 (53)
- gold vein, crystal, pillar, column, tunnel rim, banner, gate, statues and weapon racks as converted 3D models (51)

Next:
1. Champions could enter through the back-wall gate (batch 51 placed it; the entrances are batch 45's `bossIntro*`).
2. A balance re-check of stages 2 to 10 after batches 36 and 40 (new enemies, new starting weapons).
3. The test treasure chest standing in the arena (`Game.tsx`, `TREASURE_CHEST`): make it real loot or remove it.

## Working in parallel

The main checkout holds the batches. Separate tasks can run as parallel sessions in their own git worktrees under `.claude/worktrees/`:
- Give each session ownership of specific files, so two sessions don't edit the same regions.
- Have it generate its parts against the main commit it started from.
- Before the user pastes, run `applycheck.py` against the current main and type-check the combination. A scratch copy is fine: `git archive HEAD | tar -x -C <dir>`, symlink `node_modules`, apply the parts.
- A shared type can change underneath another batch: batch 23 added a required field that batch 24 didn't set. Make code compile with and without the other batch, or regenerate.
- After the user's returned files are adopted, merge the session branches with `-X ours`, so main keeps Playground's versions. Confirm game files are unchanged (`git diff <adopt-commit> HEAD -- . ':!dev' ':!handoff' ':!docs'` is empty), then remove the worktree and branch.

## Workshop Rumble (`docs/workshop-rumble/`)

A 2D HTML5 brawler with multiplayer (`usePlaygroundMultiplayer.ts`, `useMultiplayerLobby.ts`, `delta_compression.ts`), sprite rendering (`SpriteRenderer.ts`, `brawlerRenderer.ts`), the game loop in `brawlerEngine.ts`, and art and music under `assets/` (listed in `design/asset_manifest.json`). It is being optimized in its own session. The same Playground rules apply (paste-ready messages, the 14k cap, adopting returned files, IARC limits, neutral comments). The differences from EdgeWrath:
- Playground **manages custom assets** for it, so new sprites and audio can be generated and uploaded as files instead of being drawn in code.
- Playground **supports multiplayer** for 2D games, so its lobby and networking code is in scope.
- It needs its own local harness, separate from EdgeWrath's Vite setup. EdgeWrath's root `tsconfig.json` includes `**/*.ts`, so `npm run typecheck` currently checks this folder too (it passes). If its files start breaking EdgeWrath's type check, give it its own `tsconfig.json` and exclude `docs/` locally, rather than changing EdgeWrath's Playground files.
