import React, {useEffect, useRef, useState} from 'react';
import DemoFrame, {Toggle} from '../DemoFrame';
import {circle, grid, label, useCanvas2D} from '../useCanvas2D';

/**
 * Keyboard lab. Keys are looked up by `event.key` and then `event.code`, like ACTION_KEYS in input.ts, and set
 * a held flag per action. Each frame the flags become a direction exactly as stepHeroMovement does in Game.tsx:
 * add ±1 per held key, then normalise only if the length is over 1. Focus the stage (click or Tab) to use it;
 * losing focus clears every key, as input.ts does on blur. The buttons below the stage work on touch.
 */
const SPEED = 5.8; // playerMoveSpeed
type Action = 'left' | 'right' | 'up' | 'down' | 'attackLeft' | 'attackRight' | 'special';
const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  a: 'left', A: 'left', KeyA: 'left', d: 'right', D: 'right', KeyD: 'right',
  w: 'up', W: 'up', KeyW: 'up', s: 'down', S: 'down', KeyS: 'down',
  j: 'attackLeft', J: 'attackLeft', KeyJ: 'attackLeft', k: 'attackRight', K: 'attackRight', KeyK: 'attackRight',
  e: 'special', E: 'special', KeyE: 'special', ' ': 'special', Space: 'special',
};
const LABELS: Record<Action, string> = {left: '←/A', right: '→/D', up: '↑/W', down: '↓/S', attackLeft: 'J / left click', attackRight: 'K / right click', special: 'E / Space'};

export default function KeyboardLab() {
  const [normalise, setNormalise] = useState(true);
  const held = useRef<Record<Action, boolean>>({left: false, right: false, up: false, down: false, attackLeft: false, attackRight: false, special: false});
  const press = (a: Action, v: boolean) => (held.current[a] = v);
  const pad = (a: Action, text: string) => (
    <button
      type="button"
      className="ew-btn"
      aria-label={`Hold to press ${a}`}
      onPointerDown={() => press(a, true)}
      onPointerUp={() => press(a, false)}
      onPointerLeave={() => press(a, false)}
      onPointerCancel={() => press(a, false)}
      style={{touchAction: 'none', minWidth: 44}}
    >
      {text}
    </button>
  );

  return (
    <DemoFrame
      title="Keys to a move direction"
      badge="standalone"
      height={300}
      controls={
        <>
          <Toggle label="normalise diagonals (length > 1)" value={normalise} onChange={setNormalise} />
          <span style={{display: 'flex', gap: '0.35rem', flexWrap: 'wrap'}}>
            {pad('left', '←')}
            {pad('up', '↑')}
            {pad('down', '↓')}
            {pad('right', '→')}
            {pad('attackLeft', 'J')}
            {pad('special', 'E')}
          </span>
        </>
      }
      note="Click the stage (or Tab to it) and use WASD or the arrow keys; J, K, E, Space and the mouse buttons light up their actions. Hold two keys for a diagonal and compare the speed with normalising on and off. Click outside the stage while holding a key: focus is lost and every key is released."
    >
      {({resetKey, paused}) => <Stage key={resetKey} held={held} normalise={normalise} paused={paused} />}
    </DemoFrame>
  );
}

function Stage({held, normalise, paused}: {held: React.MutableRefObject<Record<Action, boolean>>; normalise: boolean; paused: boolean}) {
  const hero = useRef({x: 0, z: 0});
  const [focused, setFocused] = useState(false);
  const ref = useCanvas2D(
    (v, dt) => {
      grid(v);
      const h = held.current;
      // Exactly the stepHeroMovement recipe.
      let x = 0;
      let z = 0;
      if (h.left) x -= 1;
      if (h.right) x += 1;
      if (h.up) z -= 1;
      if (h.down) z += 1;
      const lenSq = x * x + z * z;
      if (normalise && lenSq > 1) {
        const len = Math.sqrt(lenSq);
        x /= len;
        z /= len;
      }
      const p = hero.current;
      p.x = Math.max(-7, Math.min(7, p.x + x * SPEED * dt));
      p.z = Math.max(-4, Math.min(4, p.z + z * SPEED * dt));
      circle(v, p.x, p.z, 0.6, h.special ? '#fde68a' : '#f59e0b', '#fde68a', 2);
      if (h.attackLeft) circle(v, p.x - 0.9, p.z, 0.3, '#34d399');
      if (h.attackRight) circle(v, p.x + 0.9, p.z, 0.3, '#60a5fa');
      label(v, `speed ${(Math.hypot(x, z) * SPEED).toFixed(1)} m/s`, p.x, p.z - 1);
      let row = 0;
      for (const a of Object.keys(LABELS) as Action[]) {
        label(v, `${h[a] ? '●' : '○'} ${a} (${LABELS[a]})`, -v.w / 2 / v.scale + 0.4, -v.h / 2 / v.scale + 0.8 + row++ * 0.6, h[a] ? '#fde68a' : '#6e5a47', 'left');
      }
      if (!focused) label(v, 'Click here to focus, then use the keys', 0, 3.4, '#d6c4ad');
    },
    {metresAcross: 18, paused},
  );

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const clear = () => {
      for (const k of Object.keys(held.current) as Action[]) held.current[k] = false;
    };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      const a = KEYS[e.key] ?? KEYS[e.code];
      if (!a) return;
      e.preventDefault(); // stop arrows and Space scrolling the page while the demo has focus
      held.current[a] = down;
    };
    const kd = onKey(true);
    const ku = onKey(false);
    const md = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0) held.current.attackLeft = true;
      if (e.button === 2) held.current.attackRight = true;
    };
    const mu = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0) held.current.attackLeft = false;
      if (e.button === 2) held.current.attackRight = false;
    };
    const noMenu = (e: MouseEvent) => e.preventDefault();
    const onFocus = () => setFocused(true);
    const onBlur = () => (clear(), setFocused(false));
    c.addEventListener('keydown', kd);
    c.addEventListener('keyup', ku);
    c.addEventListener('pointerdown', md);
    c.addEventListener('pointerup', mu);
    c.addEventListener('contextmenu', noMenu);
    c.addEventListener('focus', onFocus);
    c.addEventListener('blur', onBlur);
    return () => {
      c.removeEventListener('keydown', kd);
      c.removeEventListener('keyup', ku);
      c.removeEventListener('pointerdown', md);
      c.removeEventListener('pointerup', mu);
      c.removeEventListener('contextmenu', noMenu);
      c.removeEventListener('focus', onFocus);
      c.removeEventListener('blur', onBlur);
    };
  }, [ref, held]);

  return <canvas ref={ref} tabIndex={0} style={{width: '100%', height: '100%', outline: focused ? '2px solid #f59e0b' : 'none'}} aria-label="Keyboard demo: focus here and use WASD or arrow keys to move the hero" />;
}
