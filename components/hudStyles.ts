/**
 * Stylesheet for the in-game HUD (GameHud.tsx, GameHudBottom.tsx,
 * hudParts.tsx, HypeMeter.tsx): gold-rimmed wooden bars with end caps, a
 * shield level badge, gem sockets, leather counter tags and the equipment
 * tray. Everything is sized in em off `.ew-hud`, whose font size follows the
 * screen, so the HUD reads at a glance on a wide monitor and stays compact on
 * a phone. Injected once as a <style> tag, like fantasyStyles.ts.
 */

import {useEffect} from 'react';

const STYLE_ID = 'edgewrath-hud-ui';

const GOLD_RIM = 'linear-gradient(180deg,#fff1b8 0%,#e0b24a 35%,#a8761f 65%,#f2cf72 100%)';
const IRON_RIM = 'linear-gradient(180deg,#9aa0a8 0%,#5b6068 40%,#2b2e33 70%,#7b8088 100%)';
const WOOD = 'repeating-linear-gradient(90deg,rgba(0,0,0,.0) 0 .9em,rgba(0,0,0,.14) .9em 1em,rgba(255,220,170,.04) 1em 1.6em),linear-gradient(180deg,#5a3a24 0%,#3b2416 50%,#24150c 100%)';

const HUD_CSS = `
.ew-hud { font-size: clamp(13px, calc(.5vw + .5vh + 6px), 24px); line-height: 1.15; color: #fbefd5; }
.ew-hud-cinzel { font-family: 'Cinzel','Georgia',serif; font-weight: 900; letter-spacing: .04em; }

.ew-shield { position: relative; flex: none; width: 3.3em; height: 3.8em; display: grid; place-items: center; padding-top: .85em;
  font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: 1em; color: #fff6d6; text-shadow: 0 .1em 0 #1a0b2e, 0 0 .5em rgba(196,181,253,.6); }
.ew-shield > span { position: relative; font-size: 1.55em; line-height: 1; }
.ew-shield > svg { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 .15em .2em rgba(0,0,0,.65)); }
.ew-shield::before { content: 'LV'; position: absolute; top: 1.75em; left: 0; right: 0; text-align: center; font-size: .55em; letter-spacing: .15em; color: #e9d5ff; z-index: 1; }

.ew-bar { position: relative; height: 2.15em; border-radius: .55em; border: .16em solid transparent;
  background: ${WOOD} padding-box, ${GOLD_RIM} border-box;
  box-shadow: 0 0 0 1px #0b0705, 0 .2em .5em rgba(0,0,0,.6); }
.ew-bar-track { position: absolute; inset: .22em .5em; border-radius: .3em; overflow: hidden; background: linear-gradient(180deg,#0d0805,#1d120a);
  box-shadow: inset 0 .12em .25em rgba(0,0,0,.9), 0 1px 0 rgba(255,220,160,.15); }
.ew-bar-fill { position: absolute; inset: 0 auto 0 0; transition: width .2s linear;
  background: linear-gradient(180deg,rgba(255,255,255,.5) 0,rgba(255,255,255,0) 40%), linear-gradient(90deg,#b45309,#f59e0b 60%,#fcd34d); box-shadow: 0 0 .6em rgba(251,191,36,.6); }
.ew-bar-fill--boss { transition-duration: .1s; background: linear-gradient(180deg,rgba(255,255,255,.4) 0,rgba(255,255,255,0) 40%), linear-gradient(90deg,#7f1d1d,#dc2626 60%,#f87171); box-shadow: 0 0 .6em rgba(239,68,68,.6); }
.ew-cap { position: absolute; top: 50%; width: .75em; height: 2.75em; transform: translateY(-50%); border-radius: .4em; z-index: 2;
  background: linear-gradient(90deg,#5a3d12,#f8dc8c 40%,#c9962f 62%,#5a3d12); box-shadow: 0 0 0 1px #0b0705, 0 .15em .25em rgba(0,0,0,.6); }
.ew-cap::after { content: ''; position: absolute; left: 50%; top: 50%; width: .42em; height: .42em; transform: translate(-50%,-50%) rotate(45deg);
  background: linear-gradient(135deg,#fecaca,#b91c1c); box-shadow: 0 0 0 1px #3b0808; }
.ew-cap--l { left: -.45em; } .ew-cap--r { right: -.45em; }
.ew-bar-label { position: absolute; inset: 0; z-index: 1; display: flex; align-items: center; justify-content: center; gap: .5em; padding: 0 1.1em;
  font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: .9em; letter-spacing: .05em; white-space: nowrap;
  text-shadow: 0 .08em 0 #000, 0 0 .35em rgba(0,0,0,.95), 0 0 .7em rgba(0,0,0,.7); }
.ew-bar-label--split { justify-content: space-between; }

.ew-socket { position: absolute; top: 50%; z-index: 1; width: 1.55em; height: 1.55em; transform: translate(-50%,-50%); border-radius: 9999px; display: grid; place-items: center;
  color: #f8dc8c; background: radial-gradient(circle at 50% 35%,#3c2c20,#120b06 75%); box-shadow: 0 0 0 .1em #0b0705, 0 0 0 .2em #c9962f, 0 0 0 .27em #0b0705, inset 0 .1em .2em rgba(0,0,0,.8); }
.ew-socket--lit { color: #3a1d05; background: radial-gradient(circle at 40% 30%,#fff6d6,#fbbf24 55%,#b45309); box-shadow: 0 0 0 .1em #0b0705, 0 0 0 .2em #fff1b8, 0 0 0 .27em #0b0705, 0 0 .7em rgba(251,191,36,.85); }

.ew-xpbar { position: relative; height: .7em; margin: 0 .45em; border-radius: 9999px; border: .1em solid transparent; overflow: hidden;
  background: linear-gradient(180deg,#07050a,#1a1320) padding-box, ${IRON_RIM} border-box; box-shadow: 0 0 0 1px #0b0705, 0 .1em .3em rgba(0,0,0,.6); }
.ew-xpbar > div { height: 100%; transition: width .2s linear; background: linear-gradient(180deg,rgba(255,255,255,.55) 0,rgba(255,255,255,0) 50%), linear-gradient(90deg,#38bdf8,#818cf8 60%,#c084fc); box-shadow: 0 0 .5em rgba(129,140,248,.8); }
.ew-xpbar::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),rgba(0,0,0,.5) calc(10% - 1px) 10%); }

.ew-orb { flex: none; width: 2.75em; height: 2.75em; border-radius: 9999px; display: grid; place-items: center; color: #fde68a; cursor: pointer;
  background: radial-gradient(circle at 50% 30%,#4a3726,#1a120c 75%); box-shadow: 0 0 0 .12em #120b06, 0 0 0 .26em #d9a93a, 0 0 0 .36em #120b06, inset 0 .15em .3em rgba(0,0,0,.8), 0 .2em .4em rgba(0,0,0,.6);
  transition: filter .15s, transform .07s; -webkit-tap-highlight-color: transparent; }
.ew-orb:hover { filter: brightness(1.2); } .ew-orb:active { transform: translateY(1px) scale(.96); }
.ew-orb:focus-visible { outline: 2px solid #fde68a; outline-offset: .4em; }

.ew-tag { --a: #facc15; position: relative; display: flex; align-items: center; gap: .4em; height: 2em; padding: 0 .7em 0 2.2em; border-radius: .4em;
  border: .1em solid transparent; white-space: nowrap; font-weight: 600; font-size: 1em; font-variant-numeric: tabular-nums; color: #fff3d6; text-shadow: 0 .08em 0 #000;
  background: linear-gradient(180deg,rgba(58,38,24,.94),rgba(26,16,10,.94)) padding-box, linear-gradient(180deg,#e0b24a,#6b4a16) border-box;
  box-shadow: 0 0 0 1px rgba(11,7,5,.9), 0 .15em .35em rgba(0,0,0,.55); }
.ew-tag--r { padding: 0 2.2em 0 .7em; }
.ew-tag-gem { position: absolute; top: 50%; left: -.3em; width: 1.9em; height: 1.9em; transform: translateY(-50%); border-radius: 9999px; display: grid; place-items: center; color: var(--a);
  background: radial-gradient(circle at 50% 30%,#4a3726,#140c07 75%); box-shadow: 0 0 0 .1em #0b0705, 0 0 0 .22em var(--a), 0 0 0 .3em #0b0705, inset 0 .1em .25em rgba(0,0,0,.85), 0 0 .5em color-mix(in srgb,var(--a) 40%,transparent); }
.ew-tag--r .ew-tag-gem { left: auto; right: -.35em; }
.ew-tag-label { font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: .8em; letter-spacing: .05em; }
.ew-stage { font-size: .95em; letter-spacing: .12em; word-spacing: .1em; }
/* The survive timer: a small plaque hanging under the stage and experience bars. */
.ew-plaque { align-self: center; margin-top: .05em; padding: .12em .9em; border-radius: 0 0 .5em .5em; border: .1em solid transparent; border-top: 0;
  font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: .85em; letter-spacing: .06em; white-space: nowrap; text-shadow: 0 .08em 0 #000;
  background: linear-gradient(180deg,rgba(40,26,16,.95),rgba(18,11,6,.95)) padding-box, linear-gradient(180deg,#6b4a16,#e0b24a) border-box;
  box-shadow: 0 .15em .35em rgba(0,0,0,.55); }
.ew-meter { position: relative; display: inline-block; width: 4.2em; height: .6em; border-radius: 9999px; overflow: hidden; border: .08em solid transparent;
  background: linear-gradient(#0d0805,#1d120a) padding-box, ${IRON_RIM} border-box; }
.ew-meter > span { display: block; height: 100%; }

.ew-announce { --a: #fbbf24; position: relative; max-width: min(94vw, 40em); padding: .2em; filter: drop-shadow(0 .3em .5em rgba(0,0,0,.7));
  clip-path: polygon(0 0,100% 0,calc(100% - 1.2em) 50%,100% 100%,0 100%,1.2em 50%); background: ${GOLD_RIM};
  animation: ew-slam .42s cubic-bezier(.2,.9,.3,1.25) both; }
.ew-announce > span { display: block; padding: .5em 2.3em .55em; text-align: center; text-wrap: balance;
  font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: 1.3em; line-height: 1.15; letter-spacing: .06em; color: var(--a);
  clip-path: polygon(0 0,100% 0,calc(100% - 1.05em) 50%,100% 100%,0 100%,1.05em 50%);
  text-shadow: 0 .08em 0 #000, 0 0 .3em rgba(0,0,0,.9), 0 0 .9em color-mix(in srgb, var(--a) 55%, transparent);
  background: linear-gradient(180deg,rgba(255,220,150,.16),transparent 30%), radial-gradient(120% 160% at 50% 0%,#5b1a12,#2a0c08 70%,#160604);
  box-shadow: inset 0 .16em 0 -.06em rgba(248,220,140,.55), inset 0 -.16em 0 -.06em rgba(248,220,140,.4); }
.ew-announce--out { animation: ew-announce-out .38s ease-in both; }
@media (min-width: 640px) { .ew-announce > span { font-size: 1.75em; } }
@keyframes ew-slam { 0% { opacity: 0; transform: scale(1.9); } 55% { opacity: 1; transform: scale(.94); } 100% { transform: none; } }
@keyframes ew-announce-out { to { opacity: 0; transform: translateY(-.8em) scale(.94); } }
@media (prefers-reduced-motion: reduce) { .ew-announce, .ew-announce--out { animation: none; } }

.ew-tray { display: flex; gap: .55em; padding: .5em .7em .4em; border-radius: .7em; border: .14em solid transparent;
  background: ${WOOD} padding-box, ${GOLD_RIM} border-box; box-shadow: 0 0 0 1px #0b0705, 0 .3em .8em rgba(0,0,0,.6); }
.ew-tslot { display: flex; flex-direction: column; align-items: center; gap: .25em; width: 4.4em; }
.ew-tslot-box { --c: #fbbf24; position: relative; width: 3.5em; height: 3.5em; border-radius: .55em; display: grid; place-items: center; overflow: hidden; color: var(--c);
  border: .14em solid transparent; background: radial-gradient(circle at 50% 35%,#3a2a1e,#0f0a06 80%) padding-box, ${IRON_RIM} border-box;
  box-shadow: 0 0 0 1px #0b0705, inset 0 .15em .35em rgba(0,0,0,.85), inset 0 0 0 .1em color-mix(in srgb,var(--c) 55%,transparent); }
.ew-tslot-box--ready { color: #fff7d6; background: radial-gradient(circle at 50% 35%,#7a4a12,#2a1606 80%) padding-box, ${GOLD_RIM} border-box;
  box-shadow: 0 0 0 1px #0b0705, 0 0 .9em .15em rgba(251,191,36,.8), inset 0 0 .6em rgba(251,191,36,.45); }
.ew-tslot-fill { position: absolute; inset: auto 0 0 0; background: linear-gradient(0deg,rgba(245,158,11,.65),rgba(251,191,36,.25)); }
.ew-tslot-key { position: absolute; top: .12em; left: .22em; font-size: .55em; font-weight: 600; color: #d6c3a0; line-height: 1; }
.ew-tslot-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: .7em; letter-spacing: .04em; color: #fde68a; text-shadow: 0 .08em 0 #000; }
.ew-hint { padding: .3em .9em; border-radius: 9999px; font-size: .72em; font-weight: 600; color: #fde68a; white-space: nowrap;
  background: rgba(20,13,8,.85); box-shadow: inset 0 0 0 1px rgba(201,150,47,.5); }
@media (prefers-reduced-motion: reduce) { .ew-bar-fill, .ew-xpbar > div { transition: none; } }
`;

function ensureHudStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = HUD_CSS;
  document.head.appendChild(style);
}
ensureHudStyles();

/** Re-adds the HUD stylesheet if something removed it. */
export function useHudStyles() {
  useEffect(ensureHudStyles, []);
}