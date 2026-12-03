# Batch 01: Graphics quality settings (first upload test)

## Steps

1. Make sure the game in Playground still matches the copy here. If you've changed anything in Playground since downloading, download the files again first so we're working from the same code.
2. Playground's chat only accepts image uploads, so the code goes in as pasted text. Paste the whole of `message-1-create-quality-file.txt` into the chat, send it, and wait for the agent to finish.
3. Then paste the whole of `message-2-connect-it.txt` and send it. (The "Prompt" section below is the same content, kept for reference.)
4. When the agent is done, test it in Playground: start a round, open Menu, and click "Graphics" a few times. It should cycle Auto → Potato → Balanced → High → Auto. Potato should look softer, with no shadows and no glow.
5. Check the Game Editor panel for a new "Default Graphics Quality" setting.
6. Download these five files from the file explorer into `handoff/01-quality-settings/returned/`: `quality.ts`, `Game.tsx`, `App.tsx`, `constants.ts`, `playground_config.json`. Then tell me, and I'll compare them line by line against what we intended.

## Prompt

Copy from the next line to the end of this file.

---

Please make exactly the changes below and nothing else. This is a precise code update, so don't refactor, reformat, rename, or "improve" anything beyond what's listed. When you're done, list each file you changed.

**1. New file `quality.ts` (project root).** Create it with exactly the contents of the attached `quality.ts`, character for character. Don't edit it.

**2. `constants.ts`.** In the `CONFIG` object, add this entry after `bossMusicUrl` (the last entry), before the closing `};`:

```ts
  // --- Graphics ---
  defaultQuality: {
    value: 'Auto',
    type: 'select',
    label: 'Default Graphics Quality',
    group: 'GRAPHICS',
    options: ['Auto', 'Potato', 'Balanced', 'High'],
  },
```

**3. `playground_config.json`.** Add a Game Editor dropdown for the same setting. Append this object to the end of the `schema` array:

```json
{
  "name": "defaultQuality",
  "type": "select",
  "label": "Default Graphics Quality",
  "default": "Auto",
  "options": ["Auto", "Potato", "Balanced", "High"]
}
```

and add `"defaultQuality": "Auto"` to the `values` object. If Playground's Game Editor uses a different format for dropdown settings, use the correct format and tell me what you changed.

**4. `Game.tsx`.** Five small edits:

a) After the line `import {type InputSnapshot, useInput} from './input';` add:

```ts
import {QualityMonitor, useQuality} from './quality';
```

b) In `function SunLight()`, after `const {camera} = useThree();` add:

```ts
  const {preset} = useQuality();
```

c) In the same function's `<directionalLight ...>` JSX, replace these two props:

```tsx
      castShadow
      shadow-mapSize={[1024, 1024]}
```

with:

```tsx
      castShadow={preset.shadows}
      shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
```

and add these two lines as the first props of that `<directionalLight`, before `ref={lightRef}`:

```tsx
      // Remount when the shadow map size changes so Three.js allocates a new map.
      key={preset.shadowMapSize}
```

d) In the exported `Game` component, after `const bgColor = getConfig('backgroundColor');` add:

```ts
  const {preset: quality} = useQuality();
```

and on the `<Canvas>`, change `dpr={[1, 1.25]}` to `dpr={quality.dpr}`. Keep the `shadows` prop on the Canvas as it is.

e) Replace the whole `<EffectComposer multisampling={4}> ... </EffectComposer>` block with:

```tsx
              {quality.bloom && (
                // Keyed so a multisampling change rebuilds the composer's render targets.
                <EffectComposer
                  key={quality.multisampling}
                  multisampling={quality.multisampling}>
                  <Bloom
                    luminanceThreshold={1.15}
                    luminanceSmoothing={0.85}
                    intensity={0.42}
                    mipmapBlur
                  />
                </EffectComposer>
              )}
              <QualityMonitor />
```

`<QualityMonitor />` must stay inside the `<Canvas>`, right after the composer and before `</Suspense>`.

**5. `App.tsx`.** Three small edits:

a) After the line `import {createInitialInputSnapshot, type InputSnapshot} from './input';` add:

```ts
import {cycleQualityPreference, qualityLabel, useQuality} from './quality';
```

b) In the `App` component, right before `const [assistOn, setAssistOn] = useState(false);` add:

```ts
  const quality = useQuality();
```

c) In the GAME MENU's two-column button grid, add this button after the "Audio: On/Off" button and before the "Quit to Menu" button:

```tsx
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  cycleQualityPreference();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                <Settings size={15} />
                Graphics: {qualityLabel(quality)}
              </button>
```

`Settings` is already imported from `lucide-react` in `App.tsx`.

That's the full change. Don't touch any other file or code.
