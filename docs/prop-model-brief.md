# EdgeWrath Arena: prop and arena-decor 3D model brief

This brief is for the design agent that makes concept art and 3D models (the same pipeline that made the new Ignis Rex). It lists 13 static models, 6 breakable props and 7 pieces of arena decor, with a concept prompt and 3D specs for each. The finished `.glb` files are converted into code for the game, so the specs below matter more than surface detail.

## How the models are used

- EdgeWrath Arena is a comedic fantasy survivor game in a sun-baked colosseum, played on desktop and phone. The camera looks down at about 45° from roughly 18 m away, so props are seen small and from above.
- Each `.glb` is converted to a few hundred triangles with its colours baked into the vertices, then drawn with flat, toy-like shading. Fine texture detail, small text and thin parts disappear. Big shapes and clear colour blocks survive.
- The models are rigid: no skeleton, rig or animation. The game moves, sways or breaks them as whole pieces in code.
- Breakable props shatter into code-made debris when the hero hits them. Only the intact version is needed.
- Glow is added in code, not in the model. Leave out flames, and give glowing parts (crystals, gold) their own solid colour so the code can pick them out.

## Global style (use for every concept)

Use this as the style prefix for every concept prompt:

> Chunky, toy-like stylized 3D game prop in the style of a vinyl collectible or painted tabletop miniature, for a comedic Saturday-morning-cartoon fantasy colosseum. Big rounded forms, generous bevels, slightly exaggerated proportions, solid colour blocks with soft studio lighting on smooth painted plastic or ceramic. Warm golden-hour palette that still pops against a tan sandstone floor. No text, logos, runes that read as letters, real-world symbols, blood or gore. Single object, centred, full view, plain neutral background, three-quarter view from slightly above.

Rules for every concept:

1. One object per image, nothing else in frame (no ground, no other props).
2. 3 to 5 main colours. Avoid large areas of tan or beige that would vanish against the floor; edge or trim them with a darker or richer colour.
3. Readable silhouette from above: the top of the object matters most.
4. Match the existing treasure chest: chunky, rounded, hand-painted toy look.

## 3D specs (every model)

| Spec | Value |
|---|---|
| Format | `.glb`, one mesh preferred, textures allowed (they get baked to vertex colours) |
| Units and axes | metres, Y up |
| Origin | centre of the base, on the ground (y = 0) |
| Front | facing -Z (the side a viewer sees first) |
| Real size | as listed per model; scale to it, or say what scale you used |
| Source detail | anything is fine; it gets simplified (aim for a clean, watertight shape under about 50k triangles) |
| Rig, animation, lights, cameras | none |
| Transparency | none; every part opaque |
| Thin parts | nothing thinner than about 4 cm at real size; it won't survive simplification |
| File name | exactly as listed below, delivered to `docs/models/` |

The game-side triangle budget is listed per model for reference; you don't need to hit it yourself.

## Breakable props

These stand around the arena floor and break open for gold, XP or health. The hero sees many at once, so they must read instantly.

### 1. `prop_crate.glb`: supply crate

- Real size: 1.1 m cube (fits a 1.5 m circle). Budget about 300 triangles.
- Colours: warm wood `#b7792d`, dark wood bands `#7a4a1c`, small iron corner caps `#57534e`.
- Prompt: *A chunky wooden supply crate with thick dark-wood bands crossing each face, big rounded iron corner caps, and slightly puffy, bevelled planks. Sturdy and a bit cartoonishly over-built.*

### 2. `prop_barrel.glb`: barrel

- Real size: 1.2 m tall, 1.2 m wide at the belly. Budget about 350 triangles.
- Colours: wood `#b7792d`, iron hoops `#57534e`, darker lid `#7a4a1c`.
- Prompt: *A fat, round-bellied wooden barrel with two thick iron hoops and a slightly domed lid with a cork bung. Toy-like and pudgy, wider in the middle than a real barrel.*

### 3. `prop_pot.glb`: clay pot (heals when broken)

- Real size: 1.1 m tall, 1.1 m wide. Budget about 300 triangles.
- Colours: terracotta `#c2410c`, cream painted band `#fde68a`, a small heart or leaf motif in green `#16a34a` (shape, not text).
- Prompt: *A round-bellied terracotta amphora pot with a short neck and rolled lip, a cream painted band around the middle with simple leaf shapes, and two stubby handles. Plump and friendly.*

### 4. `prop_gold_vein.glb`: gold vein rock

- Real size: 2.3 m wide, 1.6 m tall, 2.0 m deep. Budget about 450 triangles.
- Colours: rock `#8a7d6b` with darker cracks `#5b5143`; gold nuggets `#fbbf24` (keep the gold one clean, solid colour; it glows in code).
- Prompt: *A chunky low boulder of faceted grey-brown rock with three or four big, shiny gold nuggets bursting out of its top and sides. Rounded, toy-like facets, not jagged.*

### 5. `prop_crystal.glb`: XP crystal cluster

- Real size: 2.0 m wide, 2.4 m tall. Budget about 450 triangles.
- Colours: rock base `#8a7d6b`; crystals a single solid violet `#a78bfa` (glows in code).
- Prompt: *A small rock base with a cluster of three to five big chunky violet crystals, one tall central crystal and shorter ones leaning out. Smooth faceted gems with bevelled edges, like toy gemstones.*

### 6. `prop_pillar.glb`: broken arena pillar

- Real size: 3.2 m tall; base slab 2.0 m square. Budget about 500 triangles.
- Colours: column sandstone `#b89b78`, darker base slab `#8a7d6b`, a coloured trim ring `#b45309`.
- Prompt: *A short, sturdy sandstone colosseum column on a square base slab, with a chunky capital that sits slightly tilted and a chipped top. A painted orange trim ring near the base. Cartoon-chunky, with soft bevels.*

## Arena decor

These dress the arena's edge and walls. They don't break, and each one is drawn at most a few dozen times.

### 7. `decor_brazier.glb`: fire brazier

- Real size: 1.7 m tall; bowl 1.2 m wide. Budget about 450 triangles.
- Colours: stone pedestal `#8c7355`, iron bowl `#334155`, gold rim `#d97706`.
- **No flame:** the game adds the fire and its light in code. Leave the bowl's top open (filled with dark coals `#3f1d0b` is fine).
- Prompt: *A stone brazier: a tapered round stone pedestal holding a wide iron fire bowl with a gold rim and four stubby clawed feet, empty of flame, with dark coals inside. Chunky and toy-like.*

### 8. `decor_column.glb`: colosseum wall column

- Real size: 8.4 m tall, 1.3 m wide at the base. Budget about 500 triangles.
- Colours: sandstone `#b89b78`, darker capital and base `#a68967`, thin gold band `#d97706`.
- Prompt: *A tall, slightly tapered sandstone colosseum column with a chunky square base, a rounded capital, and one gold band near the top. Clean and stylized, soft bevels, a few chunky chips. Shown full height.*

### 9. `decor_banner.glb`: tournament banner

- Real size: 1.4 m wide, 3.2 m tall, hanging from a 1.6 m crossbar. Budget about 200 triangles.
- Colours: **cloth in plain off-white `#f5f0e6`** so the game can tint each copy to a team colour (a coloured cloth can't be recoloured), gold trim `#fbbf24`, and a simple emblem shape (crossed swords, sun or crown) in a darker warm grey `#6b6256` so it stays visible after tinting.
- Rigid: model the cloth with a gentle static wave, and give it real thickness (about 8 cm).
- Prompt: *A hanging tournament banner of plain off-white cloth on a wooden crossbar with gold finials, a swallow-tailed bottom edge and gold trim, with a big simple dark-grey crossed-swords emblem in the middle. Thick, cartoony cloth with a soft static ripple.*

### 10. `decor_statue.glb`: champion statue

- Real size: 3.5 m tall including a 1.0 m plinth. Budget about 900 triangles.
- Colours: weathered bronze `#a16207` and `#78350f` for the figure, sandstone plinth `#b89b78`, a laurel in gold `#fbbf24`.
- Prompt: *A heroic but silly bronze statue of a stout cartoon gladiator flexing one arm and holding a giant laurel wreath aloft, on a chunky sandstone plinth. Proud pose, puffed chest, big helmet with a crest. Toy-like proportions.*

### 11. `decor_gate.glb`: arena gate

- Real size: 5.0 m wide, 6.0 m tall, 1.2 m deep. Budget about 900 triangles.
- Colours: sandstone arch `#b89b78` with darker blocks `#9a7d5e`, iron portcullis `#334155`, a gold keystone `#d97706`.
- The gate's open space must be closed by the portcullis bars (thick, at least 12 cm), not left as a hole the camera sees through.
- Prompt: *A chunky sandstone archway entrance to a colosseum with a lowered iron portcullis of thick bars, a big gold keystone at the top and two small stone lion-head reliefs on the sides. Cartoon-chunky blocks with soft bevels.*

### 12. `decor_weapon_rack.glb`: weapon rack

- Real size: 2.0 m wide, 1.8 m tall, 0.7 m deep. Budget about 500 triangles.
- Colours: wood `#b7792d` and `#7a4a1c`, weapon metal `#94a3b8`, grips in red `#b91c1c` and blue `#1d4ed8`.
- Prompt: *A sturdy wooden weapon rack holding three oversized cartoon training weapons: a wooden sword, a round-headed club and a spear with a blunt tip, plus a round shield leaning against one end. Chunky, toy-like, friendly.*

### 13. `decor_tunnel_rim.glb`: burrow-hole rim

- Real size: 2.6 m across, 0.5 m tall, as a ring around an open centre (the game draws the dark hole inside). Budget about 400 triangles.
- Colours: packed dirt `#7c5a3a`, broken flagstones `#9a7d5e`, a few rocks `#8a7d6b`.
- Prompt: *A ring of broken, upturned sandstone flagstones and piled dirt around a round burrow hole in an arena floor, as if something dug its way up from below. The middle is an open hole. Chunky, cartoony chunks, seen from above.*

## Delivery

1. Make the concept for each model first, using the global style prefix plus its prompt, and get it approved, as with Ignis Rex.
2. Generate the 3D model from the approved concept, check it against the specs table, and export each as a `.glb` named exactly as above into `docs/models/`.
3. Add a line per model to `docs/models/README.md`: file name, the scale used, and anything that differs from the spec.

Models can arrive in any order and in batches; each becomes its own Playground message. A good first batch is the crate, barrel, pot and brazier.
