import React, {useState} from 'react';
import DemoFrame from '../DemoFrame';

/**
 * The batch workflow from AGENTS.md as a clickable step diagram. Each step shows where it happens, the
 * command (from dev/handoff/ and the repo's npm scripts) and why it's there. Batch 69 is an example number.
 */
const STEPS: {name: string; where: 'local' | 'Playground'; cmd: string; why: string}[] = [
  {
    name: 'Build locally',
    where: 'local',
    cmd: 'mkdir -p scratch/base69 && cp Game.tsx survivor.ts scratch/base69/\n# …edit, then test\nnpm run dev\nnpm run typecheck',
    why: 'Copy every file you will touch into a base folder before editing: the messages are generated against those originals. Then make and test the change with the local harness, which mirrors Playground’s file tree.',
  },
  {
    name: 'mkpart',
    where: 'local',
    cmd: 'python3 dev/handoff/mkpart.py scratch/base69 handoff/69-name/part-1-what.txt \\\n  "This is part 1 of 2 for batch 69 (...). It only adds new files that nothing uses yet." \\\n  new:newFile.ts,edit:survivor.ts\nwc -c handoff/69-name/*.txt',
    why: 'Turns the change into a paste-ready message: a fixed header (apply exactly, keep formatting, list what you changed), your intro sentence, then new files, whole-file replacements or exact find/replace blocks. Keep each part’s new code under about 14k characters.',
  },
  {
    name: 'Replay check',
    where: 'local',
    cmd: 'python3 dev/handoff/replay.py scratch/base69 handoff/69-name/part-1-what.txt handoff/69-name/part-2-switch-on.txt\n# Game.tsx True\n# newFile.ts True',
    why: 'Applies the parts, in order, to the base copies and compares the result with your working files. Every file must print True: that proves the messages reproduce exactly the code you tested.',
  },
  {
    name: 'Paste',
    where: 'Playground',
    cmd: '1. Refresh the Playground tab\n2. Paste part 1, send, wait for "Game ready"\n3. Check the file explorer, not the chat\n4. Repeat for each part in order',
    why: 'Playground’s chat agent is the only way code reaches the game. Its chat can hang after sending, and a message sent from a hung page can vanish, so refresh first and confirm from the file explorer.',
  },
  {
    name: 'Download returned',
    where: 'Playground',
    cmd: '# save what Playground actually applied into\nhandoff/69-name/returned/\n# strip a stray first line that is just the file name, if present',
    why: 'What Playground saved is the truth, not what you sent. Download the changed files (or the whole project) so you can compare.',
  },
  {
    name: 'diff -w -B',
    where: 'local',
    cmd: 'diff -w -B handoff/69-name/returned/Game.tsx Game.tsx\ndiff -w -B handoff/69-name/returned/survivor.ts survivor.ts',
    why: 'Playground reformats every file it saves (indentation, brace spacing, blank lines). Ignoring whitespace and blank lines shows whether anything real differs. If something does, find out why before adopting.',
  },
  {
    name: 'Adopt',
    where: 'local',
    cmd: 'cp handoff/69-name/returned/Game.tsx handoff/69-name/returned/survivor.ts .\nmv handoff/69-name/returned ../returned-69   # out of the repo, or tsc trips on it\nnpm run typecheck\ngit commit -am "Adopt Playground\'s formatting of the batch 69 files"',
    why: 'Replace your copies with Playground’s, so the next batch’s find blocks match its files character for character. The returned/ copies break the type check because their relative imports don’t resolve, so move them out.',
  },
];

export default function HandoffFlow() {
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  return (
    <DemoFrame
      title="The batch workflow, step by step"
      badge="standalone"
      height={360}
      note="Click a step to see the command and the reason for it. Steps outlined in blue happen in Playground; the rest happen on your machine."
    >
      {() => (
        <div style={{display: 'flex', flexDirection: 'column', height: '100%', padding: '0.8rem', gap: '0.7rem', color: '#f1e6d6', overflowY: 'auto', touchAction: 'pan-y', userSelect: 'text'}}>
          <ol style={{display: 'flex', flexWrap: 'wrap', gap: '0.35rem', listStyle: 'none', margin: 0, padding: 0, alignItems: 'center'}} aria-label="Workflow steps">
            {STEPS.map((s, i) => (
              <li key={s.name} style={{display: 'flex', alignItems: 'center', gap: '0.35rem', margin: 0}}>
                <button
                  type="button"
                  className="ew-btn"
                  aria-pressed={i === at}
                  aria-current={i === at ? 'step' : undefined}
                  onClick={() => setAt(i)}
                  style={s.where === 'Playground' && i !== at ? {borderColor: '#60a5fa'} : undefined}
                >
                  {i + 1}. {s.name}
                </button>
                {i < STEPS.length - 1 && <span aria-hidden="true">→</span>}
              </li>
            ))}
          </ol>
          <div aria-live="polite">
            <p style={{margin: '0 0 0.4rem', fontWeight: 700, color: '#fde68a'}}>
              Step {at + 1}: {step.name} <small style={{fontWeight: 400, color: step.where === 'local' ? '#fbbf24' : '#93c5fd'}}>· {step.where === 'local' ? 'on your machine' : 'in Playground'}</small>
            </p>
            <pre style={{margin: '0 0 0.5rem', padding: '0.6rem', background: '#0b0705', borderRadius: '0.4rem', fontSize: '0.78rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word'}}>
              <code>{step.cmd}</code>
            </pre>
            <p style={{margin: 0, fontSize: '0.9rem'}}>{step.why}</p>
          </div>
          <div style={{display: 'flex', gap: '0.4rem', marginTop: 'auto'}}>
            <button type="button" className="ew-btn" disabled={at === 0} onClick={() => setAt(at - 1)}>
              ← Back
            </button>
            <button type="button" className="ew-btn ew-primary" disabled={at === STEPS.length - 1} onClick={() => setAt(at + 1)}>
              Next →
            </button>
          </div>
        </div>
      )}
    </DemoFrame>
  );
}
