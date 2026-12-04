/**
 * Stylesheet for the fantasy menu kit in FantasyUi.tsx: stone panels, metal
 * buttons with hover and pressed states, banners, parchment, tabs and
 * medallions. Injected once as a <style> tag so it doesn't depend on
 * Tailwind arbitrary values.
 */

import {useEffect} from 'react';

const STYLE_ID = 'edgewrath-fantasy-ui';

// Inline SVG noise for the stone and parchment grain (no image files).
const noise = (alpha: number) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${alpha} 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")`;

const FANTASY_CSS = `
.ew-panel {
  --ew-rim: #c9962f; --ew-rim-dark: #5a3d12; --ew-glow: rgba(251,191,36,.16);
  position: relative; color: #fbefd5; border-radius: 16px;
  background:
    radial-gradient(120% 70% at 50% -10%, var(--ew-glow), transparent 60%),
    ${noise(0.55)},
    linear-gradient(180deg, #2d221b 0%, #1f1712 50%, #150f0b 100%);
  background-size: auto, 160px 160px, auto;
  box-shadow:
    0 0 0 1px #0d0805, 0 0 0 3px var(--ew-rim), 0 0 0 4px var(--ew-rim-dark), 0 0 0 6px #120c08,
    inset 0 0 0 1px rgba(255,214,140,.22), inset 0 0 28px rgba(0,0,0,.65),
    0 22px 60px rgba(0,0,0,.7);
}
.ew-panel--danger { --ew-rim: #c2412d; --ew-rim-dark: #4a120b; --ew-glow: rgba(239,68,68,.2); }
.ew-panel--victory { --ew-rim: #d9a93a; --ew-rim-dark: #1f4d33; --ew-glow: rgba(52,211,153,.18); }
.ew-corner { position: absolute; width: 34px; height: 34px; pointer-events: none; color: var(--ew-rim); filter: drop-shadow(0 1px 0 #000); }

.ew-btn {
  --b-hi: #4a3b30; --b-mid: #34291f; --b-lo: #281f17; --b-base: #1d1610; --b-rim: #8f6a2a; --b-ink: #f6e3b4; --b-glow: rgba(251,191,36,.35);
  position: relative; display: flex; align-items: center; justify-content: center; gap: .5rem;
  min-height: 46px; padding: .5rem .9rem; border-radius: 10px; border: 1px solid rgba(0,0,0,.6);
  font-family: 'Cinzel', 'Georgia', serif; font-weight: 700; letter-spacing: .05em; line-height: 1.1;
  color: var(--b-ink); text-shadow: 0 1px 0 rgba(0,0,0,.55); cursor: pointer;
  background: linear-gradient(180deg, var(--b-hi) 0%, var(--b-mid) 46%, var(--b-lo) 54%, var(--b-base) 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.28), inset 0 -2px 0 rgba(0,0,0,.35),
    0 0 0 2px #140d07, 0 0 0 3px var(--b-rim), 0 4px 0 1px #0b0704, 0 7px 14px rgba(0,0,0,.45);
  transition: transform .07s ease, filter .15s ease, box-shadow .15s ease;
  -webkit-tap-highlight-color: transparent;
}
.ew-btn:hover:not(:disabled) { filter: brightness(1.14) saturate(1.05);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.34), inset 0 -2px 0 rgba(0,0,0,.35),
    0 0 0 2px #140d07, 0 0 0 3px var(--b-rim), 0 4px 0 1px #0b0704, 0 0 18px 2px var(--b-glow); }
.ew-btn:active:not(:disabled) { transform: translateY(3px); filter: brightness(.94);
  box-shadow: inset 0 2px 6px rgba(0,0,0,.45), 0 0 0 2px #140d07, 0 0 0 3px var(--b-rim), 0 1px 0 1px #0b0704; }
.ew-btn:focus-visible { outline: 2px solid #fde68a; outline-offset: 4px; }
.ew-btn:disabled { cursor: default; filter: saturate(.35) brightness(.8); }
.ew-btn--gold { --b-hi: #fde68a; --b-mid: #f5c542; --b-lo: #e0a422; --b-base: #b7791f; --b-rim: #f8dc8c; --b-ink: #2a1605; text-shadow: 0 1px 0 rgba(255,240,200,.6); }
.ew-btn--emerald { --b-hi: #a7f3d0; --b-mid: #34d399; --b-lo: #10b981; --b-base: #047857; --b-rim: #d1fae5; --b-ink: #052e1c; --b-glow: rgba(52,211,153,.45); text-shadow: 0 1px 0 rgba(220,255,240,.5); }
.ew-btn--danger { --b-hi: #9b2c2c; --b-mid: #7f1d1d; --b-lo: #6b1717; --b-base: #4c0f0f; --b-rim: #e0795f; --b-ink: #fee2e2; --b-glow: rgba(239,68,68,.45); }
.ew-btn--arcane { --b-hi: #a78bfa; --b-mid: #7c3aed; --b-lo: #6d28d9; --b-base: #4c1d95; --b-rim: #ddd6fe; --b-ink: #faf5ff; --b-glow: rgba(167,139,250,.5); }
.ew-btn--on { --b-hi: #3f6b4f; --b-mid: #2c5039; --b-lo: #24432f; --b-base: #183223; --b-rim: #6ee7b7; --b-ink: #d1fae5; --b-glow: rgba(52,211,153,.4); }
.ew-btn--sm { min-height: 44px; padding: .35rem .6rem; font-size: .75rem; border-radius: 8px; }
.ew-btn--lg { min-height: 54px; font-size: 1.05rem; letter-spacing: .08em; }
.ew-btn-gem { width: 10px; height: 10px; transform: rotate(45deg); background: linear-gradient(135deg,#fff7d1,#d97706); box-shadow: 0 0 0 1px #3b2208; flex: none; }

.ew-banner { position: relative; display: flex; align-items: center; justify-content: center; margin: 0 auto; min-height: 46px; padding: 0 2.6rem; color: #fde68a; }
.ew-banner > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 4px 4px rgba(0,0,0,.55)); }
.ew-banner > span { position: relative; font-family: 'Cinzel', 'Georgia', serif; font-weight: 900; letter-spacing: .08em; text-shadow: 0 2px 0 #2a0a04, 0 0 12px rgba(251,191,36,.35); white-space: nowrap; }

.ew-title { font-family: 'Cinzel', 'Georgia', serif; font-weight: 900; letter-spacing: .06em; line-height: 1.02;
  background: linear-gradient(180deg, #fff6d6 0%, #fcd34d 38%, #d68a16 62%, #fbbf24 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 #3a1d05) drop-shadow(0 0 14px rgba(251,191,36,.35)); }

.ew-title--danger { background: linear-gradient(180deg, #ffe4e1 0%, #fca5a5 35%, #dc2626 65%, #f87171 100%); -webkit-background-clip: text; background-clip: text;
  filter: drop-shadow(0 2px 0 #3a0505) drop-shadow(0 0 14px rgba(239,68,68,.4)); }

.ew-slot { position: relative; border-radius: 12px; background: linear-gradient(180deg, rgba(64,48,36,.85), rgba(30,22,16,.92));
  box-shadow: inset 0 1px 0 rgba(255,220,160,.12), inset 0 0 0 1px rgba(201,150,47,.28), 0 2px 6px rgba(0,0,0,.4); }
.ew-slot--active { box-shadow: inset 0 1px 0 rgba(255,236,180,.3), inset 0 0 0 2px #f5c542, 0 0 16px rgba(251,191,36,.35); background: linear-gradient(180deg, rgba(120,80,25,.55), rgba(45,30,14,.95)); }
button.ew-slot { cursor: pointer; transition: transform .07s ease, filter .15s ease; -webkit-tap-highlight-color: transparent; }
button.ew-slot:hover { filter: brightness(1.15); }
button.ew-slot:active { transform: translateY(2px); filter: brightness(.95); }
button.ew-slot:focus-visible { outline: 2px solid #fde68a; outline-offset: 3px; }

.ew-medal { --m: #f5c542; position: relative; display: grid; place-items: center; flex: none; border-radius: 9999px; color: var(--m);
  background: radial-gradient(circle at 50% 35%, #3c2c20 0%, #1a120c 70%);
  box-shadow: 0 0 0 2px #120b06, 0 0 0 3.5px var(--m), 0 0 0 5px #120b06, inset 0 2px 5px rgba(0,0,0,.8), 0 0 10px color-mix(in srgb, var(--m) 35%, transparent); }

.ew-parchment { color: #3a2312; border-radius: 10px;
  background: ${noise(0.22)}, radial-gradient(130% 90% at 50% 40%, #f4e6c3 0%, #e6cf9c 70%, #caa766 100%);
  background-size: 160px 160px, auto; background-blend-mode: multiply, normal;
  box-shadow: inset 0 0 0 1px rgba(90,55,20,.45), inset 0 0 22px rgba(120,72,22,.45), 0 3px 10px rgba(0,0,0,.45); }

.ew-input { background: linear-gradient(180deg,#0f0a07,#1b130d); border: 1px solid #6b4c1e; border-radius: 8px; color: #fff7e0; outline: none;
  box-shadow: inset 0 2px 4px rgba(0,0,0,.7); font-weight: 600; }
.ew-input:focus { border-color: #fbbf24; box-shadow: inset 0 2px 4px rgba(0,0,0,.7), 0 0 0 2px rgba(251,191,36,.3); }

.ew-tab { position: relative; min-height: 44px; border-radius: 10px 10px 4px 4px; font-family: 'Cinzel','Georgia',serif; font-weight: 700; font-size: .75rem; letter-spacing: .04em;
  color: #e8cf98; background: linear-gradient(180deg,#3a2c21,#211810); box-shadow: inset 0 0 0 1px rgba(201,150,47,.4), 0 2px 0 #0b0704; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: .35rem; transition: filter .15s, transform .07s; }
.ew-tab:hover { filter: brightness(1.18); }
.ew-tab:active { transform: translateY(2px); }
.ew-tab--active { color: #2a1605; background: linear-gradient(180deg,#fde68a,#e0a422 60%,#b7791f); box-shadow: inset 0 0 0 1px #fff1b8, 0 0 12px rgba(251,191,36,.45), 0 2px 0 #0b0704; }
.ew-tab:focus-visible { outline: 2px solid #fde68a; outline-offset: 3px; }

.ew-chip { display: inline-flex; align-items: center; gap: .3rem; padding: .2rem .6rem; border-radius: 9999px; font-weight: 600; white-space: nowrap;
  background: linear-gradient(180deg,#2a1e15,#140e0a); box-shadow: inset 0 0 0 1px rgba(251,191,36,.55), 0 1px 0 #000; color: #fde68a; }

.ew-divider { display: flex; align-items: center; gap: .5rem; width: 100%; color: #c9962f; }
.ew-divider::before, .ew-divider::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, currentColor 40%, currentColor 60%, transparent); }

@keyframes ew-rise { from { opacity: 0; transform: translateY(14px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes ew-pulse { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
@keyframes ew-sheen { from { transform: translateX(-120%) skewX(-18deg); } to { transform: translateX(260%) skewX(-18deg); } }
@keyframes ew-spin { to { transform: rotate(360deg); } }
.ew-rise { animation: ew-rise .32s cubic-bezier(.2,.9,.3,1.2) both; }
@media (prefers-reduced-motion: reduce) { .ew-rise, .ew-anim { animation: none !important; } }
`;

function ensureFantasyStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = FANTASY_CSS;
  document.head.appendChild(style);
}
// Injected at import so the loading screen's first paint is already styled.
ensureFantasyStyles();

/** Re-adds the kit's stylesheet if something removed it. Call from App. */
export function useFantasyStyles() {
  useEffect(ensureFantasyStyles, []);
}
