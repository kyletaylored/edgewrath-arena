# EdgeWrath Arena: Character Art Brief

This brief is for an image-generation agent or artist producing **character concept art** for EdgeWrath Arena, a comedic fantasy arena brawler played in the browser (desktop and phone). Every concept is rebuilt by hand as a real-time 3D model made from simple shapes, so the brief describes what will survive that translation. Follow the Global Rules on every image; then use the per-character entry for what to draw.

## 1. The game in one paragraph

A top-down 3D arena brawler set in a sun-baked fantasy colosseum. The player picks one of six heroes and fights hordes of skeletons and goblins, named rival champions, and giant bosses, with an AI squire sidekick and a cheering crowd. The tone is **Saturday-morning cartoon fantasy**: heroic but silly (bees shoot out of fireballs, armor includes dad jeans and a bathrobe). Combat is fast and readable, never gory.

## 2. Global rules (apply to every image)

### Style pillars

1. **Chunky and toy-like.** Think vinyl collectible figures or tabletop miniatures. Big rounded forms, oversized heads and hands, short sturdy legs, generous bevels. Nothing spindly unless it is a skeleton's bones, and even those are thick.
2. **Readable from above at thumbnail size.** The game camera looks down at about 45° from roughly 18 m away; a horde enemy is about 40 pixels tall on a phone. Each character needs one unmistakable silhouette feature (horned helmet, giant ears, lute, pointed hat) and one dominant color.
3. **Shape language says role.** Heroes: balanced, confident, upright. Grunts: hunched, wobbly, mischievous. Brutes and bosses: wide, top-heavy, low center of gravity. Ranged characters carry an obvious long prop.
4. **Simple, solid color blocks.** Flat or lightly graded color regions, 3 to 5 main colors per character. No textures, fabric patterns, fur strands, scratches, or text. Shading should look like soft studio lighting on smooth plastic, ceramic, or painted metal.
5. **Warm golden-hour world.** Characters stand in warm sandstone light with cool shadows; make sure each one still pops against a tan floor (avoid outfits that are mostly tan, beige, or orange-brown).
6. **Funny, not mean.** Expressions are exaggerated and cartoonish: grumpy, gleeful, smug, panicked. Villains are lovable villains.

### Build constraints (so concepts can become models)

Every model is assembled in code from these primitives: **spheres, half-spheres, capsules, cylinders, cones, boxes, tori (rings and arcs)**, each with one solid color, plus a few glowing parts (eyes, runes, flames). Design with that in mind:

- Prefer forms that read as a few big primitives: a sphere head, capsule limbs, a cylinder torso, cone ears, a torus belt.
- Small details are fine if they are a separate solid shape (a buckle, a stud, a gem, a tooth), not painted on.
- Joints: characters animate by swinging arms and legs from the shoulder and hip, so keep limbs as separate, clearly attached pieces. Avoid capes, long robes to the floor, long hair, tails, or chains that would need cloth or hair physics; a short cape or tabard that ends above the knee is fine.
- Faces: eyes, brows, mouth, nose and tusks as simple shapes. No detailed facial anatomy.
- Weapons and props are oversized (about 1.5× realistic) and simple: blade plus guard plus grip, a club with a knob, a lute body plus neck.
- Glow is reserved for eyes, magic, fire and holy light. Use it sparingly so it stays special.

### Content rules (required: IARC rating)

The game is rated for **fantasy violence that includes humanoids but is not gory or graphic**.

- No blood, wounds, gore, severed parts, corpses, or bones that read as human remains in a grisly way. Skeletons are cartoon undead: clean, ivory, goofy.
- No realistic modern weapons; the pistols and cannons are fantasy flintlocks and whimsical contraptions.
- No sexualized proportions or outfits, no real-world symbols, flags, religions, or brands, and no text or logos on clothing.
- Hits are shown as sparks, stars, and flashes, never blood.

### Deliverable format

For each character, one image laid out as a **model sheet** on a plain, flat, light-gray background:

1. Front view, full body, neutral A-pose (arms slightly out, legs slightly apart).
2. Three-quarter view, same pose.
3. A small top-down view at about 45°, matching the game camera, to check the silhouette.
4. A color swatch strip beside the figure with the 3 to 6 main colors.

No scenery, no dramatic lighting, no motion blur, no text labels except the swatches. Keep the figure centered and fully in frame, feet visible.

### Prompt template

```
Character model sheet for a stylized 3D fantasy arena game. [CHARACTER DESCRIPTION].
Chunky toy-like proportions, big head and hands, built from simple rounded shapes
(spheres, capsules, cylinders, cones), smooth solid-color surfaces like painted vinyl,
soft studio lighting, 3-5 main colors: [PALETTE]. Front view, three-quarter view and
small 45-degree top-down view, neutral A-pose, plain light gray background, color
swatch strip on the side. Cartoon fantasy, family friendly, no blood, no text.
```

### Negative prompt

```
realistic, photoreal, gritty, gore, blood, wounds, horror, detailed textures, fabric
patterns, fur strands, scratches, rust, text, logo, watermark, busy background,
dramatic lighting, motion blur, long flowing cape, long hair, thin spindly limbs,
anime, sexualized, cropped feet
```

## 3. Shared palette

Use these where they fit; per-character colors below take priority.

| Use | Hex |
|---|---|
| Arena sandstone floor (what characters stand on) | `#c9a675` |
| Warm sky haze | `#e3b886` |
| Signature UI gold | `#fbbf24` |
| Brazier ember | `#ff9933` |
| Iron and steel | `#a3a9b2`, darker `#5d626b` |
| Brass trim | `#c8962e` |
| Leather | `#3b2416` |
| Wood | `#6b4423` |

## 4. Characters

Each entry lists role, how many appear at once (which sets the detail budget), the look, and colors. **Detail budget**: *Low* means seen tiny and in crowds, so silhouette and color only. *Medium* means several on screen at once. *High* means one at a time and seen up close in menus.

### 4a. Horde enemies

**Skeleton (Bone Guard)** · Basic melee grunt · up to 100+ at once · Detail: Low
Goofy cartoon skeleton soldier: big round skull with a dented iron half-helm, glowing red dot eyes in dark sockets, thick ivory bones, three chunky rib arcs, a round wooden shield with an iron rim and boss, a short broad sword. Posture slightly hunched and eager.
Colors: bone `#efe6d2`, joints `#d6c9ab`, iron `#a3a9b2`, shield wood `#7a4a24`, eyes `#ff5a3c` (glow).

**Goblin** · Fast weak swarmer · up to 100+ · Detail: Low
Small, hunched, mischievous goblin with a huge round head, enormous pointed ears angled out, glowing yellow eyes under heavy brows, a long pointy nose, a ragged tunic with a thick leather belt and brass buckle, bare green feet, a small wooden club with a knob.
Colors: skin `#6b8f2a`, darker skin `#4f6b1f`, tunic `#8a5a2b`, leather `#3b2416`, eyes `#ffd34d` (glow).

**Goblin Brute** · Slow tough bruiser · 5 to 20 · Detail: Low to Medium
A goblin that ate too many goblins: about twice as wide, massive shoulders and arms, small legs, lower tusks, an iron shoulder plate on one side, a giant club with iron studs. Grumpy, dim-witted expression.
Colors: skin `#55731f`, tunic `#7c2d12`, iron `#6b7280`, tusks `#f5f0e1`, eyes `#ffd34d` (glow).

**Proposed new horde types** (concepts welcome; not final):
- **Skeleton Archer**: skeleton with a quiver and a big simple bow, a hood instead of a helm, keeps distance.
- **Bat Imp**: tiny round-bodied flying imp with oversized bat wings, comes in swarms. Purple `#6d28d9` with yellow eyes.
- **Pumpkin Bomber**: running pumpkin-head with a lit fuse stem; bursts into confetti, not gore. Orange `#ea580c`, stem `#3f6212`.
- **Shield Bearer**: stocky skeleton or goblin hidden behind a huge tower shield, only eyes and feet visible from the front.

### 4b. Player heroes

One on screen at a time; also used for menus, so **Detail: High**. All six share one body plan (same height and proportions) so armor and weapons can swap between them. Each has a distinct hat or head silhouette. Draw each hero with their starting weapon.

| Hero | Personality | Look | Colors (clothes / pants / accent / skin) |
|---|---|---|---|
| **Barbarian** | "Madder = Bigger & Stronger!" Loud, cheerful rage | Broad shoulders, fur collar, horned helm, leather straps, Berserker Cleaver | `#991b1b` / `#451a03` / `#ef4444` / `#e8b48a` |
| **Wizard** | "Staff, Pistol & Bee-Fireballs!" Chaotic genius | Tall floppy pointed hat with moon emblem, star-trimmed robe that stops at the knee, staff in one hand and a flintlock pistol in the other | `#4c1d95` / `#1e1b4b` / `#c084fc` / `#f5cfa8` |
| **Bard** | "Shred Lutes & Buff Allies!" Rock-star showoff | Feathered cap, puffy-sleeved doublet, Shredder Lute held like an electric guitar | `#be185d` / `#312e81` / `#f472b6` / `#f3c6a5` |
| **Paladin** | "Shiny Tank of Radiant Bonks!" Earnest and overconfident | Rounded polished plate armor, great helm with a plume, tabard with a sun emblem, Bonk Mace of Justice | `#1d4ed8` / `#1e293b` / `#facc15` / `#e5b893` |
| **Rogue** | "Zoom Fast, Crit Hard!" Smug speedster | Deep hood and face scarf showing only eyes, lean build, belt of pouches, Sneaky Shiv | `#065f46` / `#0f172a` / `#34d399` / `#d9a47c` |
| **Monk** | "Turbo Chi Flurry & Knockback!" Calm until punching | Shaved head or topknot, wrapped forearms, sash, wide stance, glowing Chi Knuckles | saffron `#ea8a1a` / `#7c2d12` / `#fde68a` / `#e0ad82` (proposed) |

**Wearable armor**: sheets that show each item on the Barbarian base body. These are comedy items and must be obvious from above:
- **Dad Jeans of Fortitude**: stonewashed blue jeans with a big brass belt buckle.
- **Tin Foil Crown of Focus**: crinkly silver foil crown with a few points.
- **Socks & Sandals of Speed**: brown sandals over bright white crew socks.
- **Cozy Bathrobe of Doom**: fluffy pastel bathrobe with a belt tie, arcane runes on the cuffs.

**Weapons sheet**: all on one image, side by side, same scale, plain background. Oversized and simple:
Berserker Cleaver, Bee-Fireball Staff (staff with a beehive-shaped orb), Boomstick Pistol (fantasy flintlock with a flared barrel), Shredder Lute, Sneaky Shiv, Bonk Mace of Justice, Chi Knuckles, Swarm Scepter of Bees, Pocket Dragon Cannon (small cannon with a dragon-head muzzle), Comically Large Blade (sword taller than its wielder).

### 4c. Ally

**Sir Bumbles** · AI squire sidekick · 1 · Detail: Medium
A short, round, loyal squire in slightly-too-big armor: bucket helm with a visor that keeps slipping, small round shield, short sword, earnest wide eyes. Two versions on one sheet: **standard** (dented steel `#a3a9b2` with blue tabard `#0369a1`) and **Golden Squire upgrade** (polished gold `#facc15` with white trim and a tiny plume).

### 4d. Rival champions

Each rival is a hero body at 1.18× scale with a **unique color scheme and one signature accessory**, so they never look like a recolored player. Detail: High.

| Rival | Built on | Distinguishing design |
|---|---|---|
| **Sir Grog the Grumpy** | Barbarian | Permanent scowl, bushy eyebrows, battered horned helm with one horn snapped, patched furs. Dark green and rust colors. |
| **Lute-Lord Pip** | Bard | Gunslinger bard: wide-brimmed feathered hat, bandolier, lute slung on the back, flintlock in hand. Teal and gold. |
| **Dame Aurelia the Gleaming** | Paladin | Mirror-polished white-gold armor with sparkle highlights, winged helm, kite shield with a sun. White `#f8fafc` and gold `#facc15`. |
| **Arch-Vex the Gun-Mage** | Wizard | Villain wizard: tall crooked hat, high collar, monocle, staff plus pistol. Black `#111827` with toxic green glow `#22c55e`. |
| **Viper-Step Zane** | Rogue | Snake motifs: hood shaped like a cobra hood, twin daggers, scale-pattern shapes as separate plates. Deep purple and venom green. |

### 4e. Bosses

Bosses are huge (3 to 6× a hero), one at a time, the game's showpieces. **Detail: High.** Each needs a clear "weak point" or tell for its big attack (a glowing mouth before breath, raised arms before a slam).

- **Ignis Rex, Giant Dragon** (exists; final boss): chunky, round-bellied cartoon dragon, stubby legs, big head with a glowing furnace mouth, small wings, ridge of rounded spikes. Ember red `#b91c1c`, belly gold `#f59e0b`, glow `#ff9933`.
- Proposed (concepts welcome):
  - **Bone Colossus**: a giant made of stacked cartoon skeletons, arms of skulls, glowing core in the chest.
  - **Goblin King on a War-Pig**: tiny crowned goblin riding an enormous armored pig.
  - **Haunted Armor**: an empty suit of plate armor with ghost-blue light pouring from the gaps.
  - **Queen Bee**: a fluffy, regal, giant bee with a crown and a royal guard of normal bees.
  - **Mimic Chest**: a treasure chest with a goofy toothy grin and stubby legs.

### 4f. Arena life

- **Spectators**: hundreds in the stands, the simplest models in the game. Bean-shaped bodies with a round head, arms that wave, and a hat or banner in one of 6 bright team colors. Detail: Very low.
- **Crowd gifts**: wrapped gift box (bright paper, big bow), roast drumstick, golden goblet.
- **Tomato**: big cartoon tomato with a leafy top and a flat cartoon splat shape (no gore).
- **Bees**: round fuzzy bees with big eyes, tiny wings, stinger shown as a small cone.
- **XP crystal**: chunky faceted gem that glows, in three sizes and colors (blue small, purple medium, gold large).

## 5. Priority order

1. Skeleton, to validate the concept-to-model pipeline.
2. Ignis Rex.
3. The six heroes, which set the style for everything else.
4. Rivals, then proposed horde types and bosses.

## 6. Checklist before accepting a concept

- Silhouette is recognizable as a solid black shape at 40 px tall, seen from 45° above.
- 3 to 5 main colors, none of them matching the tan floor.
- Every part could plausibly be one simple primitive in one solid color.
- No blood, gore, text, logos, or real-world symbols.
- Limbs are separate and attached at clear shoulders and hips; nothing long and floppy.
