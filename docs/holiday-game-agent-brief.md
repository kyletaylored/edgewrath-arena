# Agent brief: holiday minigame party game (lessons carried over from EdgeWrath Arena)

Hand this to the agent starting the new game. It collects what worked, what broke, and the rules we settled on while building EdgeWrath Arena (a browser 3D arena game on Google Playground), so the new project starts from there instead of from scratch. Put it in the new project as `CLAUDE.md` (or paste it as the first message) and keep it updated as the project learns new things.

The new game: a holiday-themed party game of short, goofy minigames with ragdoll physics, played in the browser on desktop and phone.

## 1. How code reaches the game (Google Playground)

If the new game also lives on Google Playground, these rules come from real failures:

- **The owner can't edit files.** All changes go through Playground's chat agent, which accepts pasted text and image uploads only (no code or text file uploads). You write and test the code locally, then produce paste-ready messages; the owner pastes them and downloads the changed files back for you to check.
- **Keep the code the Playground agent has to write under about 14,000 characters per message.** A message whose whole-file replacement was 24,000 characters was silently dropped (after a refresh it was as if it was never sent), while whole files up to about 14,000 characters always worked. Find-and-replace edits are cheap to apply, so a 31,000-character message made of edits worked fine. The limit seems to be on what the agent writes back, not on what is pasted.
- **Keep every source file under about 12,000 characters** so any file can be replaced whole in one message. Split big files early by responsibility (data, logic, rendering); splitting later costs an extra round of refactoring and re-testing.
- **Order multi-part changes so the game works after every paste.** First parts only add new files that nothing imports yet; the last part switches the game over to them. Each file must only import files created in the same or an earlier part.
- **Two message formats:**
  - New files and whole-file replacements, given in full.
  - Numbered find-and-replace edits, where each "find" block appears exactly once in the file. Generate these from `git diff` instead of writing them by hand, then replay them against the owner's current files and check the result matches what you tested.
- **Start every message with the same guard text:** apply exactly these changes and nothing else, don't refactor, rename, reformat or "improve" anything, don't run a formatter, match the code character for character, and list each file you changed.
- **Playground reformats every file it saves** (4-space indent, `{ a }` brace spacing) whatever the prompt says. After each paste, copy the downloaded files over your local copies so later find-and-replace edits still match, and compare with `diff -w -B`. The code has always come back semantically identical.
- **Downloads can start with a stray first line** that is just the file name. That's a download artifact; strip it locally, and don't send a fix.
- **Game Editor settings:** a `select` setting in `playground_config.json` rendered as a free-text box. Parse settings leniently (`String(v ?? default).trim().toLowerCase()`) and fall back to the default on anything unknown.
- **The SDK:** it can submit leaderboard scores and open the host's global leaderboard, but the game can't read entries back. Multiplayer lobby methods exist but aren't supported, so a party game should be local (pass-and-play or shared screen) unless that changes.
- **Playground's injected three.js typings are incomplete.** Some types fail there even though they compile locally. Use `type Geometry = InstanceType<typeof THREE.BufferGeometry>` instead of importing the `BufferGeometry` type.

## 2. Local harness (build and test before anything is pasted)

Keep a local copy of the game that runs exactly the files Playground has, plus local-only harness files that are never pasted:

- `package.json`, `vite.config.ts`, `tsconfig.json` and a `dev/` folder (Vite root). `dev/index.html` sets `window.__PLAYGROUND_PREVIEW__ = true` so the bundled fake SDK loads, and `dev/main.tsx` injects `playground_config.json` values as `globalThis.playgroundConfig` before importing the game. Use `?query` flags for test shortcuts (for example `?stage=3` to start a given stage).
- Pin the same versions Playground lists. EdgeWrath used React 19.2, three 0.185, @react-three/fiber 9.6.1, drei 10, @react-three/rapier 2.2.0, Tailwind 4 and lucide-react. One exception: @react-three/postprocessing 3.0.2 was published to npm without its build output, so run 3.0.4 locally (same API).
- A perf overlay (FPS, p95 frame time, draw calls, triangles, pixel ratio) that the harness adds, hidden with `?perf=0`.
- A model viewer page (`dev/models.html?solo=<model>&cam=front|game`) to compare a model with its concept sheet from the front and from the game camera.
- A UI preview page that shows each menu screen in isolation.
- Headless test scripts that drive Chrome over the DevTools protocol:
  - a playtest that plays N seconds and logs per-second JSON (fps, draw calls, HP, enemies, level, errors) plus screenshots
  - a menus script that screenshots every screen
  - Always launch Chrome with `--mute-audio`. Use real mouse events through the DevTools protocol, because synthetic `.click()` calls were ignored by the menus. Let ports be set from env vars (`PORT`, `CDP_PORT`) so several test runs can share a machine.
- **Don't benchmark in an embedded or unfocused preview pane.** It throttles to 1–30 fps. Use a focused real Chrome tab, headless Chrome with GPU flags, or a phone on the LAN.
- `tsc --noEmit` must pass before anything is packaged. Keep downloaded "returned" copies outside the type-checked tree (or delete them after adopting), because stray copies break `tsc`.
- Keep a `handoff/NN-name/` folder per batch, holding the paste-ready messages, with the owner's downloads in `handoff/NN-name/returned/` (git-ignored).

## 3. Performance rules (measured on EdgeWrath: 60 fps with about 250 draw calls on High and about 126 on Potato)

- **Graphics tiers from day one:** Auto, Potato, Balanced and High.

  | Tier | Pixel ratio | Shadows | Bloom | MSAA |
  |---|---|---|---|---|
  | Potato | 0.6–0.8 | off | off | 0 |
  | Balanced | 0.85–1.1 | 1024 shadow map | on | 2 |
  | High | 1–1.5 | 2048 shadow map | on | 4 |

  - Auto starts low from device hints, then steps down one tier when the average frame time stays slow.
  - Auto never steps up.
  - A player's manual choice is saved in localStorage and turns Auto off.
  - Expose the creator's default as a Game Editor setting.
  - Every expensive feature reads the active tier.
- **Draw calls are the budget that matters on phones.** EdgeWrath's original characters were about 84 separate meshes each.
  - Build each model from primitives, bake all parts of one bone and material into a single vertex-colored geometry, and animate bones, not parts.
  - Draw a crowd of the same kind with one InstancedMesh per bone and material, so 3 or 150 enemies cost the same handful of draw calls.
  - Use one plain Mesh per bone for the few hero-sized characters.
- **Share materials** (one body, one metal, one glow), create them once, and dispose geometries and materials on unmount.
- **Glow without lights.**
  - Glowing parts use `MeshBasicMaterial` with `toneMapped: false`, so bloom picks them up.
  - Torches and other light sources are additive billboard sprites, not real lights.
  - Real lights are a few, and fixed.
- **Lighting:**
  - Render a procedural environment map once (a few glowing panels into a small cube map, sized by tier) for reflections, with no HDR download.
  - Post effects: ambient occlusion (N8AO), bloom, vignette and ACES tone mapping. The composer turns off the renderer's own tone mapping, so tone mapping must be the last effect. Drop effects on lower tiers.
- **No React state per frame.** Simulation state lives in refs and is advanced in `useFrame`. React re-renders only for UI changes (and the HUD reads a throttled snapshot).
- **Clamp delta time** (`Math.min(dt, 0.1)`) so a tab switch doesn't explode the simulation.
- Use a uniform spatial grid for neighbor lookups instead of all-pairs loops.
- **A loading screen** that stays up until the 3D scene has actually rendered its first frame, signaled by a tiny component inside the Canvas `Suspense`.

## 4. Ragdoll physics guardrails (new for this game; plan these up front)

EdgeWrath used rapier only lightly, so these are starting rules to measure rather than proven numbers:

- **Cap active ragdolls per tier** (for example 3 on Potato, 6 on Balanced, 10 on High). When the cap is hit, the oldest settled ragdoll freezes into a static pose or poofs away in confetti.
- **Keep each ragdoll cheap:** 6 to 10 bodies (capsules for torso and limbs, a sphere for the head), with joint limits so limbs can't spin unnaturally. Use one baked visual mesh per body, as with the crowd rigs, and instance them across ragdolls of the same character.
- **Let bodies sleep,** and remove or freeze ragdolls that have settled. Run physics on a fixed timestep with interpolation, and keep the step count bounded on slow frames.
- **Use collision groups** so ragdoll limbs don't collide with each other where it doesn't matter, and use continuous collision detection only for fast thrown objects.
- **Drive characters kinematically while they're in control,** then switch to a ragdoll on a knockout. Blend back to animation when they get up; slapstick timing beats physical accuracy.
- **Benchmark the worst case early** (every player knocked down at once, plus props) on Potato and on a phone, before building lots of minigames on top.

## 5. Look and models

- **Style that worked:**
  - Chunky, toy-like figures made of simple primitives (spheres, capsules, cylinders, cones, boxes, rings) in flat solid colors, with soft studio lighting on smooth "painted vinyl" surfaces.
  - Each character has one unmistakable silhouette feature and one dominant color, and must still read at about 40 px tall on a phone.
  - Warm key light with cool shadows.
- **Concept sheets first, then models:**
  - Generate a model sheet per character: front view, three-quarter view, a 45° top-down view matching the game camera, and a color swatch strip, on a plain gray background, with no text.
  - Write an art brief with global style rules, build constraints (primitives only, separate limbs, no capes, long hair or cloth), content rules, and a prompt template plus negative prompt. Batch-generate from a manifest.
  - Rebuild each sheet in code from primitives, comparing it side by side in the model viewer.
  - Avoid designs that need cloth or hair physics.
- **Fonts:**
  - Load the exact weights you use.
  - A font that tops out at 700 used with `font-black` gets faked bold by the browser and looks bloated, so cap the weight classes to what is loaded.
  - Turn on antialiased font smoothing.
- **Menus:**
  - Build a small UI kit (style tokens, panel, button and banner components, and an icon set using lucide or inline SVG) before building screens.
  - Put each screen in its own file, and keep App to flow and SDK logic.
  - Give upgrade or reward cards icons and rarity frames; plain text boxes read as unfinished.

## 6. Game feel (cheap, big payoff)

- **Hit-stop:** scale simulation time to about 0.06 for 0.05–0.22 seconds on big hits and knockouts (never on every small hit, or crowds stutter).
- **Camera lead:** the follow camera looks ahead in the direction of travel (about 0.3 seconds of velocity, capped, smoothed).
- **Hurt feedback:** a red screen-edge vignette pulse that fades out. Hits show sparks, stars and flashes, never blood.
- **Procedural animation:**
  - Attacks: wind-up, strike and follow-through poses with easing, then a recovery.
  - Movement: torso twist and lean, walk bounce that dips on footfalls, idle breathing, and recoil when hit.
  - Smoothing: smooth the upper body so a re-triggered action blends instead of popping, and ease in and out of the walk instead of snapping.
- **Kills and knockouts pop:** a squash, a burst of particles and a short sound.

## 7. Content rules

EdgeWrath was rated through IARC for fantasy violence without gore. Assume the same bar unless the owner says otherwise:

- Ragdolls are slapstick: bonk stars, dizzy birds, confetti, comedic sounds. No injury, blood, broken limbs or anything that reads as hurting a real person.
- **Watch for accidental gore.** A flat red puddle meant as a tomato splat read as blood. Make splats clearly food or snow (chunky, colorful, with recognizable bits) or use another color.
- **Holiday theme:** keep it to secular winter-holiday imagery (snow, gifts, lights, cocoa, sweaters, reindeer, snowmen) unless the owner asks otherwise. Use no real brands, logos, real people or text on clothing.
- **Nothing sexualized,** and no realistic modern weapons. Snowball launchers and toy contraptions are fine.

## 8. Gameplay pitfalls we hit

- **Race on stage start:** frames ran before the stage-setup effect spawned the first wave, so an empty enemy list counted as "stage cleared" and a whole stage was skipped. Start each round in an explicit "not started" state, and only check win conditions after setup has run.
- **Balance needs measurement.** EdgeWrath's first pass leveled too fast, had too few enemies and a boss that died in 3 hits. Log the pacing from the headless playtest (time to first reward, enemies alive, damage taken) and tune from the logs.
- **Text checks in test scripts:** a script that looked for card text broke when the redesign capitalized it. Match case-insensitively, or use stable `data-` attributes.

## 9. Working agreements with the owner

- Commit locally in small, descriptive commits. Don't push unless asked, and never commit secrets (`.env` is ignored) or screenshots.
- Mute audio in every automated test.
- Report outcomes plainly: what was tested, what wasn't, and anything that still needs a human playtest on real devices.

## 10. Files worth copying from EdgeWrath as starting points

If the owner can share the EdgeWrath repo, these files carry most of the above and adapt quickly:

| File | What it gives you |
|---|---|
| `quality.ts` | The tier system, Auto stepping down, and the frame-rate monitor |
| `lookdev.tsx` | The procedural environment map, the post-effect stack per tier, and flame glow billboards |
| `feel.tsx` | Hit-stop, camera lead, and the hurt vignette |
| `crowdShapes.ts` and the `bake` / `createMaterials` functions in `crowd.tsx` | Primitive shapes and baking parts into vertex-colored geometry |
| `crowd.tsx` | The instanced crowd renderer and the spatial grid |
| `heroParts.ts`, `heroMotion.ts` and `heroRig.tsx` | A rigged character from primitives, with procedural motion |
| `components/FantasyUi.tsx`, `components/fantasyStyles.ts` and `components/LoadingScreen.tsx` | The UI kit pattern and the loading screen that waits for the first frame |
| `dev/` (harness, perf overlay, model viewer, UI preview) and `dev/bench/*.mjs` | The local harness and the headless playtest and menu-screenshot scripts |
| `docs/art-brief.md` and `.agents/skills/character-batch/` | The concept-art brief template and the batch image pipeline |
