# Prop and decor models (from docs/prop-model-brief.md)

Delivered as code models, ready for `<PackedModel model={...} height={...} />` (see AGENTS.md, "Real 3D models as code"). Each file is self-contained (no imports) and fits one Playground message, so send each on its own, before the code that uses it.

| Brief file | Code model | Export | Triangles | Size | Notes |
|---|---|---|---|---|---|
| `prop_crate.glb` | `modelPropCrate.ts` | `PROP_CRATE` | 700 | 10.9k | Use `height={1.1}`. |
| `prop_barrel.glb` | `modelPropBarrel.ts` | `PROP_BARREL` | 700 | 10.3k | Use `height={1.2}`. Dark lid and bung on top. |
| `prop_pot.glb` | `modelPropPot.ts` | `PROP_POT` | 700 | 10.7k | Use `height={1.1}`. The leaves read as green flecks at this size, and a little green shows inside the mouth. |
| `decor_brazier.glb` | `modelDecorBrazier.ts` | `DECOR_BRAZIER` | 700 | 10.1k | Use `height={1.7}`. No flame; the bowl is open with dark coals, ready for the fire added in code. |

What differs from the brief:

- **Triangle budgets:** 700 each instead of the brief's 300 to 450. At 300 triangles the crate's bands and the barrel's hoops have no faces left to carry their colour. 700 keeps them and still fits one message per model.
- **Size and origin:** the models were generated at about 1 m. `PackedModel` scales each one to `height` and stands it on the ground at its group's origin, so pass the brief's real height.
- **Facing:** all four are close to round or square from above. Turn them freely with `rotation`; none has a front that needs to face -Z.
- **Colours** are baked per face from the texture (`glb-to-ts.py --colors faces`, now the default), so colour bands stay sharp under the game's flat shading. The colours are the concept's, close to the brief's hex values.

Source: Tripo image-to-3D (tripo-v3.1, draft tier) from approved Gemini concepts. The working files are in `art-pipeline/assets/<id>/` (not committed).
