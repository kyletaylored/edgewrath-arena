---
name: character-batch
description: Parses EdgeWrath Arena's art-brief.md into a phased JSON manifest and batch-generates model sheets using Nano Banana. Use when generating, regenerating, or expanding character, armor, weapon, or boss concept sheets.
---

# EdgeWrath Arena Asset Batch Pipeline

## Phase 1: Parse Brief to Phased Manifest

1. Read `art-brief.md` in the project root (or `docs/art-brief.md`).
2. Populate `assets/characters/manifest.json` following the brief's **Section 5 Priority Order**:
   - **Batch 1 (Pipeline Validation):** `skeleton_bone_guard`, `ignis_rex`
   - **Batch 2 (Core Heroes):** `hero_barbarian`, `hero_wizard`, `hero_bard`, `hero_paladin`, `hero_rogue`, `hero_monk`
   - **Batch 3 (Base-Body Derivatives):** Wearable armor items (`armor_dad_jeans`, `armor_tin_foil_crown`, `armor_socks_sandals`, `armor_bathrobe`) and Rival Champions (`rival_sir_grog`, `rival_lute_lord_pip`, `rival_dame_aurelia`, `rival_arch_vex`, `rival_viper_step_zane`). **Crucial:** Set `ref_images` on these entries to point to their corresponding Batch 2 hero PNG (e.g., `["assets/characters/hero_barbarian.png"]`).
   - **Batch 4 (Remaining Horde, Allies, Weapons, Bosses & Arena Life):** Remaining enemies, `ally_sir_bumbles`, `weapons_sheet`, proposed bosses, and arena props.
3. Format every entry's `prompt` using the brief's **Prompt Template**:
   `Character model sheet for a stylized 3D fantasy arena game. [CHARACTER DESCRIPTION]. Chunky toy-like proportions, big head and hands, built from simple rounded shapes (spheres, capsules, cylinders, cones), smooth solid-color surfaces like painted vinyl, soft studio lighting, 3-5 main colors: [PALETTE WITH HEX CODES]. Front view, three-quarter view and small 45-degree top-down view, neutral A-pose, plain light gray background, color swatch strip on the side. Cartoon fantasy, family friendly, no blood, no text.`
4. Set `style_lock` in `manifest.json` to enforce the brief's negative constraints:
   `"Strictly avoid realistic or photorealistic rendering, gritty textures, fabric patterns, fur strands, scratches, rust, blood, gore, horror, text, labels, logos, watermarks, busy backgrounds, dramatic lighting, motion blur, long flowing capes, long hair, thin spindly limbs, anime proportions, sexualized outfits, or cropped feet."`
5. Use `"aspect_ratio": "16:9"` (best fit for a 3-view model sheet + side color swatch strip) and `"image_size": "2K"`.

## Phase 2: Execute Batch Runner

Run the script in batches (or with `--only`) so you can validate Batch 1 and Batch 2 before generating derivatives:

```bash
python .agents/skills/character-batch/scripts/generate_characters.py \
  --manifest assets/characters/manifest.json \
  --out-dir assets/characters
```
