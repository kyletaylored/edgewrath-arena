# Writing the first prompt for a new Playground game

Use this to write the prompt that creates a new game in Google Playground. Playground's agent builds the whole first version from that one message. Left to its defaults, it produces a menu and HUD we have had to rebuild every time: a faint strip of tiny pills across the top, overlays that collide, two-thumb touch buttons, cramped icons, and placeholder art made of loose meshes. Asking for the right things up front saves several rounds of fixes.

The lessons come from EdgeWrath Arena (3D, React and three.js) and Workshop Rumble (2D, HTML5 canvas, multiplayer). Part 1 covers how to write the prompt. Part 2 is a template to fill in and paste. There's no "build a quick prototype first" phase: ask for the real thing, then iterate.

## Part 1: How to write the prompt

### What Playground's agent can and can't do

- It writes every file itself. Nothing can be uploaded as code: later changes are pasted into its chat (see `AGENTS.md`). So the first prompt should ask for a codebase that is easy to edit through chat: small files and stable names.
- **3D games** (React, three.js, @react-three/fiber, drei, rapier, Tailwind, lucide-react): there is **no asset manager yet**. Models, textures and sounds must be made in code, procedurally or embedded as text. Images attached in the chat are only visual references to the agent. They're still very useful for that: attach concept sheets and it will model from them.
- **2D games** (HTML5 canvas): Playground **has an asset manager** and can generate images (sprites, sprite sheets with background removal, backgrounds) and audio from prompts. Ask for an asset manifest, with one prompt per asset, in a consistent art style.
- **SDK:** the leaderboard is real (`scoreUpdated`, `showLeaderboard`), but entries can't be read back. Lobby info gives the player's display name (`getLobby`, the player marked `isCurrentPlayer`). Multiplayer is supported for 2D games.

### Rules for the prompt itself

- **Be specific about the UI.** "A HUD" gets you the default strip; a described layout gets you that layout. Name each element, where it goes, what it shows, and how big it is on a phone.
- **State the target devices:** desktop, and phones in portrait at 375px wide (and landscape at about 800×360). That one line changes many layout decisions.
- **Ask for the architecture you'll need later:**
  - files under about 12,000 characters, split by responsibility
  - one file per screen
  - tunable numbers in one place
  - `data-testid` attributes on HUD values
- **Say what good looks like, and ask the agent to check its own work** against a short checklist at the end (Part 2 has one).
- **Keep the prompt under about 12,000 characters.** Long messages to the Playground agent have been dropped. If you need more, send the game concept first and the UI and art rules in a follow-up.
- **Attach reference images** (concept sheets, a screenshot of a game whose HUD you like). The agent reads them.

### The menu and HUD defaults to override

These are the specific problems we've had to fix after the fact:

| Default | Ask for instead |
|---|---|
| A header bar of tiny pills above the canvas, taking layout space and hard to read | A HUD laid **over** the game view: solid dark backing behind every element, readable text sizes, safe-area padding |
| Separate boss bar, XP bar and banners stacked by guesswork, so they overlap | One layout with fixed slots: progress bar at the top, the boss bar **replacing** it during a boss fight, banners in a slot below the counters that clears them on phones |
| HP shown as a small pill in a corner | A small health bar over the player character, plus a clear low-health warning |
| Two-thumb touch controls with several action buttons | **One-hand play:** auto-fire or contextual actions, a joystick that appears wherever the thumb lands, and a gesture (double-tap) for the special. Controls step aside while menus or cards are open |
| A desktop controls hint that covers gameplay | A short hint shown once, then hidden |
| Title screen with a cramped class or character grid and a one-line description | A preview of the chosen character, beside the menu on wide screens and inside it on phones, with a short backstory, stat bars and starting equipment |
| Round icon "medallions" whose decorative rings touch the button edges | At least 12px of space around any icon with rings or glow (rings drawn with box-shadow don't take up layout space) |
| A display font (Cinzel style) used for numbers, where "1v1" reads as "Ivi" | Display font for titles only; a plain font for numbers, timers and labels |
| Faux bold from font weights that weren't loaded | Load the exact weights used; don't use `font-black` unless it's loaded |
| "PlayerOne"-style default name | The Playground display name from lobby info, until the player types their own |
| No settings beyond audio | A pause menu with Resume, Restart, How to Play, Audio, Graphics quality, an Assist mode, and **Debug: Off** (gates any diagnostic overlays). Settings saved in localStorage |
| HUD left on screen during cutscenes or intros | The HUD fades out during any cinematic and back in at control |
| The game starts the instant Play is pressed | A short intro (camera move, character entrance, 3-2-1-GO), skippable with a tap or key |

### Gameplay defaults worth stating up front

These came up repeatedly, and are cheap to get right the first time:

- **Camera:** a fixed-angle follow camera that keeps the player centred, with a small lead in the direction of travel and smoothing. It shouldn't lag its position while snapping its look point, and shouldn't lean toward the arena centre.
- **Spawning:** enemies come in from off screen (tunnels, gates, edges), never on or next to the player. When a wave ends, enemies retreat out of view instead of vanishing.
- **Speed:** enemy movement, including crowd separation pushes, is capped at the enemy's own speed, and the player's base speed beats the fastest common enemy.
- **Bosses:** a short entrance cinematic and a health bar. Health should scale with the player's progress, so bosses don't fall in seconds.
- **Allies and companions** take reduced damage, are targeted by only a few enemies at once, and recover between fights.
- **Feel:** hit-stop on big hits only, screen shake, hit flashes and particles. Never blood: dust, sparks, confetti, sweets.

### Getting complex art out of the available tech

**3D (no asset uploads):**
- Build characters from primitives (spheres, capsules, cylinders, cones, tori, boxes) on a **shared skeleton**: one body plan per character type, with joints at fixed positions. Bake every part of a bone and material into one vertex-coloured geometry, and animate the bones, not the parts. A hero is then about a dozen draw calls.
- Crowds of the same enemy are **instanced**, one instanced mesh per bone and material, so 3 or 150 enemies cost the same few draw calls.
- Three shared materials: body (matte vinyl), metal (a little shine), glow (unlit, picked up by bloom). Flat or soft shading in a chunky, toy-like style hides the low polygon count.
- Faces and silhouettes matter most at gameplay distance. Give each character one unmistakable silhouette feature (hat, helm, horns) and a dominant colour. Check the model from the gameplay camera, not just close up.
- Procedural textures (canvas-drawn floor tiles, gradients) instead of image files. A procedural environment map for reflections; bloom, vignette and tone mapping in post, reduced on low graphics tiers.
- **Detailed models from a GLB** are possible later. A converter turns a GLB into a small, checksummed text module (simplified mesh, textures baked into vertex colours) that can be pasted in. Not for the first prompt, but don't design anything that rules it out.
- Procedural animation: wind-up, strike and follow-through for attacks; walk bounce and lean; recoil when hit; idle breathing. Weapons are modelled pointing up and tilted **forward** in the hand.

**2D (asset manager available):**
- Ask for an asset manifest with one detailed prompt per asset in a fixed art style: style, palette, outline weight, view angle, aspect ratio, and chroma key for sprites.
- Sprite sheets have a known frame size and count, all at the same scale. Backgrounds are sized to the play area.
- Images go through Playground's loader (`useAssets`), which handles cross-origin loading. Don't read pixels back from loaded images.
- Draw UI as HTML over the canvas, with the same HUD rules as for 3D.

## Part 2: Template prompt

Fill in the brackets and delete the block for the game type you're not making (3D or 2D). It's about 7,000 characters before you fill it in, so there's room for a detailed concept within the 12,000 limit. Attach any concept sheets or reference screenshots to the same message.

```
Build [GAME NAME]: [one-paragraph pitch: genre, core loop, setting, tone]. Target desktop and phones (portrait 375px wide, landscape ~800x360). Family-friendly, IARC "fantasy violence, no gore": hits show sparks, dust, stars or confetti, never blood; no realistic modern weapons; no real brands or people.

GAMEPLAY
- Core loop: [moment-to-moment play, e.g. auto-fire horde survival, minigame rounds, puzzle levels].
- Structure: [stages/rounds, length of each, win and lose conditions, what carries over between stages].
- Player: [characters/classes, each with a distinct playstyle, stats, starting equipment, a passive and a special].
- Enemies/obstacles: [types and behaviours, introduced gradually across stages].
- Bosses: [list]. Each boss gets a 3-second entrance cinematic (camera cuts to it, it lands with a shockwave, a big name card), a health bar that replaces the stage progress bar, and health that scales with the player's level.
- Camera: fixed-angle follow camera, player centred, slight lead toward the direction of travel, smoothed. Never lag position while snapping the look point.
- Spawns come from off screen (tunnels/edges), never on or next to the player. When a wave ends, enemies retreat out of view instead of vanishing. Enemy speed (including crowd push) is capped below the player's base speed.
- Each stage opens with a skippable intro: establishing shot, a character entrance unique to each class, then 3-2-1-GO before control starts. The HUD is hidden during intros and cinematics.

UI AND HUD (override the default header-bar HUD)
- HUD laid over the game view, not above it. Every element sits on a solid dark backing with readable text (at least 12px on phones), padded for safe areas.
- Top: a thin XP line along the very top edge; under it a row with the player level box, a stage progress bar (fills over the stage, with icons marking events such as rushes or the boss), and a square pause button. During a boss fight the progress bar becomes the boss health bar (name, HP numbers) in the same slot.
- Below the top row: currency and score counters on the left, stage number and enemies left on the right. Banners and callouts go in a slot below these counters, never over them.
- Player health: a small bar floating over the player character, plus a red screen-edge pulse when hit.
- Bottom centre: an equipment tray showing the equipped weapons/abilities and the special's charge.
- Phones, one-handed: weapons fire automatically at the nearest target; touching anywhere shows a joystick under the thumb; double-tap anywhere fires the special. No on-screen action buttons. A one-time hint explains the controls. Controls step aside while menus or upgrade cards are open.
- Desktop: WASD/arrows to move, keys for the special, a controls hint shown once.
- Fonts: the display font for titles only; a plain readable font for numbers, timers and labels. Load the exact weights used.
- Icons with decorative rings or glow get at least 12px of space inside their buttons.

MENUS
- Title screen: game title, a Start button, Standings and How to Play, the hero name (default: the player's Playground display name from the SDK lobby info, until they type one), a character grid, and a character preview. On wide screens the preview is a panel beside the menu; on phones, a compact card inside it. The preview shows the 3D character [or animated sprite] idling and cycling its moves, plus its name, tagline, a 2-3 sentence backstory, stat bars scaled across all characters, passive, special and starting equipment.
- Pause menu: Resume, Restart stage, How to Play, Leaderboard, Audio on/off, Graphics (Auto/Low/Medium/High), Assist mode, Debug off/on (shows diagnostic overlays only when on), Quit. Settings saved in localStorage.
- Between stages: a shop or upgrade screen with icon cards and rarity frames, the next stage's name, and a clear Continue button. Mid-stage level-ups offer 3 upgrade cards.
- End screens for defeat and victory with score, rank and Play Again.
- A loading screen that stays up until the game has actually drawn its first frame.

[3D ONLY] ART AND TECH
- React, three.js, @react-three/fiber, drei and rapier. No image or model files: everything is made in code.
- Characters are built from primitives (spheres, capsules, cylinders, cones, tori, boxes) on a shared skeleton (root, torso, upper and lower arms, upper and lower legs) with fixed joint positions. Bake all parts of each bone and material into one vertex-coloured geometry, and animate bones procedurally (walk bounce and lean, idle breathing, wind-up/strike/follow-through attacks, recoil when hit). Weapons are modelled pointing up and tilted forward in the hand.
- Crowds of the same enemy use one InstancedMesh per bone and material.
- Three shared materials: matte body, slightly shiny metal, unlit glow (for bloom). Chunky toy-like proportions, smooth painted-vinyl look, one unmistakable silhouette feature per character, readable from the gameplay camera at about 40px tall.
- Procedural canvas textures for floors and walls, a procedural environment map, and post effects (bloom, vignette, tone mapping) scaled by graphics tier. A few fixed lights; glowing things are unlit materials or additive sprites, not lights.
- Model from the attached concept sheets [if any]: match silhouette, palette and key features.

[2D ONLY] ART AND TECH
- HTML5 canvas game with an HTML HUD over it. Use the asset manager: write an asset manifest with one prompt per asset in this style: [art style, palette, outline, view angle]. Sprites use a chroma-key background and a fixed frame size per sheet; backgrounds match the play area's aspect ratio. Load images through the asset preloader; don't read pixels back from them.
- [Multiplayer, if wanted: lobby, host, sync model, what happens on disconnect.]

CODE STRUCTURE (so it can be edited through chat later)
- Keep every file under about 12,000 characters. Split by responsibility: simulation, rendering, each character or enemy family, each screen, HUD pieces, input, audio, tuning.
- All tunable numbers (speeds, health, damage, spawn rates, costs) live in one constants file, with the main ones exposed in playground_config.json.
- Simulation state lives in refs and is advanced each frame with a clamped delta time; React re-renders only for UI (the HUD reads a throttled snapshot).
- Graphics tiers from the start (Auto/Low/Medium/High) controlling pixel ratio, shadows and post effects; Auto steps down if frame time stays slow.
- Add data-testid attributes to HUD values (level, health, enemies left, the special's state, the pause button).
- Comments describe what code does in plain, neutral words.

BEFORE YOU FINISH, CHECK:
1. At 375px portrait, nothing in the HUD overlaps, text is readable, and nothing is cut off.
2. The boss bar replaces the progress bar; banners never cover counters.
3. Phone play works one-handed with no action buttons; menus and cards still take taps.
4. Every icon button has clear space around its rings or glow.
5. Enemies never appear on screen or next to the player; the player can outrun them.
6. The camera keeps the player centred while running near walls.
7. Intros and cinematics hide the HUD and can be skipped.
8. No blood or gore anywhere, including splats and particles.
```

## After the first build

Iterate in small batches through the workflow in `AGENTS.md`: build and test locally, paste messages under about 14k characters, and adopt the files Playground returns. Common first fixes are spawn pacing, boss health, and HUD spacing on real phones. Check those first.
