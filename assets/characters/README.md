# Character concept sheets

Model sheets for EdgeWrath Arena's characters, generated from [docs/art-brief.md](../../docs/art-brief.md) by the `character-batch` skill (`.agents/skills/character-batch/`). Each sheet is reference art for rebuilding the character as an in-game model; the PNGs are not loaded by the game.

## Files

- `manifest.json`: one entry per sheet, with its prompt, batch number, detail budget, reference images and generation `status` (`pending`, `completed` or `failed`). The script updates it after every image, so a stopped run can resume where it left off.
- `<id>.png`: the generated sheet for each manifest entry, at 2K and 16:9.

## Batches

Generate in order and review each batch before moving on:

| Batch | What | Why this order |
|---|---|---|
| 1 | `skeleton_bone_guard`, `ignis_rex` | Validates the style and pipeline on the most common enemy and the showpiece boss |
| 2 | The six `hero_*` sheets | Sets the shared body plan everything else builds on |
| 3 | `armor_*` and `rival_*` | Uses the Batch 2 hero PNGs as reference images, so those must exist first |
| 4 | Remaining horde, Sir Bumbles, weapons, bosses, arena props | Anything marked "(proposed)" is not final yet |

## Running

From the repo root, with `GEMINI_API_KEY` set in `.env` and the requirements installed:

```bash
python3 -m venv .venv
.venv/bin/pip install -r .agents/skills/character-batch/requirements.txt
```

Batch 1 only:

```bash
.venv/bin/python .agents/skills/character-batch/scripts/generate_characters.py \
  --manifest assets/characters/manifest.json --out-dir assets/characters \
  --only skeleton_bone_guard ignis_rex
```

Running without `--only` generates every entry that isn't `completed`, in manifest order. Use `--only <id> ...` to regenerate a specific sheet; it ignores `status`.

## Reviewing a sheet

Check it against the brief's acceptance checklist (Section 6): recognizable silhouette at 40 px from 45° above, 3 to 5 main colors that contrast with the tan floor, parts that could each be one simple shape, and nothing that breaks the content rules (no blood, gore, text or logos). To redo a sheet, edit its `prompt` in `manifest.json` and rerun it with `--only`.
