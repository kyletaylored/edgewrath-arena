# Character model build plan

How the 32 concept sheets in `assets/characters/` become in-game models, in what order, and what each step depends on. The Skeleton (batch 07) is the first one built and sets the process for the rest.

## Process for every model

1. Study the sheet up close (front and three-quarter views) and list its silhouette features, proportions and colors.
2. Build it from primitives in code: horde enemies as a rig in `crowdRigs.ts`, everything else in the rig files listed below.
3. Compare it in the local model viewer (`npm run dev`, then `http://localhost:5199/models.html?solo=<kind>&cam=front`) next to the sheet, refine, then check it from the game camera (`?cam=game`) and in a real round.
4. Package it as paste-ready messages in `handoff/NN-name/`. Rig files are sent as whole-file replacements (simpler for the Playground agent than many small edits); keep each message under about 14,000 characters and split files that grow past that.
5. When the returned files come back, diff them ignoring whitespace, adopt Playground's formatting locally, and commit.

## Phase A: Horde enemies (instanced crowd rigs)

These only change `crowdRigs.ts`, so each is a small, low-risk batch.

| Step | Model | Status | Notes |
|---|---|---|---|
| A1 | Skeleton (Bone Guard) | Built (batch 07) | Riveted kettle helm, big sockets, toothy jaw, planked shield |
| A2 | Goblin | Next | Huge ears, heavy brows, ragged tunic with "G" buckle belt, wooden club |
| A3 | Goblin Brute | With A2 | Shares the goblin rig; tusks, shoulder plate, studded club, much wider build |
| A4 | Skeleton Archer | Built (batch 36) | `crowdArchers.ts`. Hooded skull, quiver, bow in the left hand. Keeps about 8.5 m away and shows a red aim line on the ground for 0.8 s before each arrow (`enemyKinds.ts`, `enemyKindsView.tsx`). From stage 3 |
| A5 | Bat Imp | Built (batch 36) | `crowdCritters.ts`. Flies (`hover`) and flaps its wing bones (`flap`). Arrives in swarms of 4 to 7, weaves in, bites and darts back. One or two hits. From stage 4 |
| A6 | Pumpkin Bomber | Built (batch 36) | `crowdCritters.ts`. Sprints the last 7 m, lights its fuse at 2 m (a danger ring, arms up, shivering), then bursts into confetti, sparks and pumpkin bits that also hit nearby foes. From stage 5 |
| A7 | Shield Bearer | Built (batch 36) | `crowdArchers.ts`. Kept the barrel: staves wrap the front, the back is open. Turns slowly; hits from the front do 20% and don't push it back, so circling it pays. From stage 6 |

A2 and A3 go together as one batch. A4 to A7 shipped together in batch 36, each model paired with its behaviour.

## Phase B: Heroes, rivals, ally, armor and weapons (shared hero rig)

The player hero, the five rivals and Sir Bumbles currently use the older per-mesh `HeroCharacter3D` (about 84 meshes). They share one body plan in the concept art, so this phase first builds a **shared hero rig** (new `heroRigs.ts` plus a small renderer) with swappable head and hat, outfit colors, armor overlays and weapons, the same way crowd rigs bake parts per bone and material. Only a handful are on screen, so these can carry the most detail.

| Step | What | Depends on |
|---|---|---|
| B1 | Hero rig system + Barbarian | Replaces `HeroCharacter3D` for the player first; keeps the existing attack and Wrath animations |
| B2 | Wizard, Bard, Paladin, Rogue, Monk | B1. Each is a head/hat, outfit and palette on the shared body |
| B3 | Weapons (all 10 from `weapons_sheet`) | B1. Weapons attach to the hand bones and swap with the loadout |
| B4 | Armor: Dad Jeans, Tin Foil Crown, Socks & Sandals, Bathrobe | B1. Overlays that show when owned |
| B5 | Rivals: Sir Grog, Lute-Lord Pip, Dame Aurelia, Arch-Vex, Viper-Step Zane | B2 and B3. Palette plus one signature accessory each, at 1.18x scale |
| B6 | Sir Bumbles, standard and Golden Squire | B1. A shorter, rounder variant of the body |

The model viewer needs a hero mode for this phase (show the shared rig with a chosen class, loadout and armor).

## Phase C: Bosses

| Step | Model | Notes |
|---|---|---|
| C1 | Ignis Rex | Rebuild the 34-mesh dragon from its sheet. The sheet reads cute rather than menacing; consider regenerating with heavier brows, bigger horns and a wider jaw first |
| C2 | Bone Colossus, Goblin King on a War-Pig, Haunted Armor, Queen Bee, Mimic Chest | Each needs its own boss AI and an arena, so they come with the missions-and-bosses gameplay work, one boss per batch |

## Phase D: Arena life

| Step | What | Notes |
|---|---|---|
| D1 | XP crystals | Swap the octahedron pickups in `survivorUi.tsx` for the faceted crystal shape on `arena_props` (blue, purple, gold) |
| D2 | Spectators | **Built (batch 37):** `spectators.tsx`, six bean-shaped team fans instanced into the back and side stands (8 draw calls, about 380 triangles each, fewer seats on the Potato tier); they bob, cheer with Crowd Hype (`crowdHype.ts`) and run a stadium wave when the crowd goes wild |
| D3 | Crowd gifts and tomatoes | **Built (batch 37):** `crowdGifts.ts` / `crowdGiftsView.tsx`. Gift box (gold and XP), drumstick (health), goblet (full Wrath, faster special) and the comedy tomato, whose splat follows the regenerated concept (orange pulp, seeds, stem) |
| D4 | Bees | Replace the projectile bees with the round, big-eyed bee from `arena_props` |

## Suggested order

1. A2 + A3 (goblin and brute), then D1 (crystals): quick visual wins on what's already in the game.
2. B1 to B6 (the hero rig): the biggest visual upgrade, since the player looks at their hero all game.
3. C1 (Ignis Rex), optionally after regenerating its sheet.
4. A4 to A7, C2, D2 and D3 alongside the gameplay batches that add new enemy types, missions and Crowd Hype.

## Concepts to regenerate before building

- ~~`arena_props`: the tomato splat (IARC risk).~~ Done for batch 37: the splat is now orange tomato pulp with seeds and a stem.
- `shield_bearer`: barrel instead of a tower shield (optional; it's funny and readable).
- `ignis_rex`: more menacing (optional).
