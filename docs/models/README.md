# Prop and decor models (from docs/prop-model-brief.md)

Delivered as code models, ready for `<PackedModel model={...} height={...} />` (see AGENTS.md, "Real 3D models as code"). Each file is self-contained (no imports) and fits one Playground message, so send each on its own, before the code that uses it.

| Brief file | Code model | Export | Triangles | Size | Height | Notes |
|---|---|---|---|---|---|---|
| `prop_crate.glb` | `modelPropCrate.ts` | `PROP_CRATE` | 700 | 10.9k | 1.1 | |
| `prop_barrel.glb` | `modelPropBarrel.ts` | `PROP_BARREL` | 700 | 10.3k | 1.2 | Dark lid and bung on top. |
| `prop_pot.glb` | `modelPropPot.ts` | `PROP_POT` | 700 | 10.7k | 1.1 | The leaves read as green flecks at this size, and a little green shows inside the mouth. |
| `prop_gold_vein.glb` | `modelPropGoldVein.ts` | `PROP_GOLD_VEIN` | 700 | 10.9k | 1.6 | Four gold nuggets, each one solid gold for the glow code to pick out. A rounder rock pile than the brief's low 2.3 x 2.0 m boulder: about 1.6 m across at this height. |
| `prop_crystal.glb` | `modelPropCrystal.ts` | `PROP_CRYSTAL` | 700 | 9.9k | 2.4 | Five crystals in one violet; the base is brown rock. About 1.7 m across. |
| `prop_pillar.glb` | `modelPropPillar.ts` | `PROP_PILLAR` | 700 | 10.8k | 3.2 | Orange trim ring and darker slab survive. Slab about 2.1 m square. The capital is cracked rather than tilted. |
| `decor_column.glb` | `modelDecorColumn.ts` | `DECOR_COLUMN` | 700 | 10.4k | 8.4 | Stockier than the brief: at 8.4 m tall it is about 2.4 m wide, not 1.3 m. For the brief's width, scale x and z by 0.55. Gold band near the top. |
| `decor_tunnel_rim.glb` | `modelDecorTunnelRim.ts` | `DECOR_TUNNEL_RIM` | 700 | 9.9k | 0.5 | Open hole straight through the middle (about 1 m across at this size). Dark brown dirt ring and grey flagstones. About 2.2 m across. |
| `decor_banner.glb` | `modelDecorBanner.ts` | `DECOR_BANNER` | 700 | 11.1k | 3.4 | Off-white cloth for tinting, gold trim and finials, solid dark-grey crossed swords. Faces -X: rotate by `rotation={[0, Math.PI / 2, 0]}` to face +Z. About 2.4 m wide at this height, so the crossbar is wider than the brief's 1.6 m. |
| `decor_statue.glb` | `modelDecorStatue.ts` | `DECOR_STATUE` | 780 | 11.8k | 3.5 | Gold laurel and bronze figure on a sandstone plinth. Faces +X: rotate by `-Math.PI / 2` to face +Z. 780 triangles, not 900, to stay under 12k. |
| `decor_gate.glb` | `modelDecorGate.ts` | `DECOR_GATE` | 820 | 11.9k | 6.0 | Reads as a plain sandstone arch closed by a dark door, with no see-through gap. The gold keystone and portcullis bars from the concept don't survive the conversion, even at 820 triangles (the most under 12k); shipped as plain decor. Faces -X: rotate by `Math.PI / 2` to face +Z. About 5.4 m wide and 3.2 m deep at this height. |
| `decor_weapon_rack.glb` | `modelDecorWeaponRack.ts` | `DECOR_WEAPON_RACK` | 700 | 10.9k | 1.8 | Red and blue grips and striped shield survive. Faces +X: rotate by `-Math.PI / 2` to face +Z. The spear tip is pointed, not blunt. |

What differs from the brief:

- **Triangle budgets:** 700 for props, decor and the banner, 780 for the statue and 820 for the gate (the most that fits under 12k), instead of the brief's 200 to 500. At low counts, bands, hoops and trim have no faces left to carry their colour.
- **Size and origin:** the models were generated at about 1 m. `PackedModel` scales each one to `height` and stands it on the ground at its group's origin, so pass the height in the table. Widths follow the model's own proportions (noted where they differ from the brief).
- **Facing:** the round and square props can be turned freely. The banner, statue and weapon rack have a front; the rotations in the table turn that front toward +Z (toward the default camera in `dev/packed.html`). Add `Math.PI` where the game wants it facing -Z.
- **Colours** are baked per face from the texture (`glb-to-ts.py --colors faces`), so colour bands stay sharp under the game's flat shading. The colours are the concept's, close to the brief's hex values.

Source: Tripo image-to-3D (tripo-v3.1, draft tier) from approved Gemini concepts. The working files are in `art-pipeline/assets/<id>/` (not committed).
