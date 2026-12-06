/**
 * Visuals for the survivor loop in survivor.ts: XP crystals rendered inside
 * the Canvas, and the DOM overlay with the XP bar, survival timer and
 * level-up cards.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {chooseUpgrade, MAX_GEMS, survivorGems, useSurvivorUi} from './survivor';
import {Hourglass} from 'lucide-react';
import {FallbackIcon, UPGRADE_ICONS} from './components/fantasyIcons';
import type {UpgradeOffer} from './survivorUpgrades';

// ============================================================================
// Crystal rendering (inside the Canvas)
// ============================================================================

const GEM_STYLE = [
  {minValue: 5, size: 0.5, color: new THREE.Color('#f5b82e')},
  {minValue: 2, size: 0.42, color: new THREE.Color('#b062f5')},
  {minValue: 0, size: 0.34, color: new THREE.Color('#4a9dff')},
];
const _obj = new THREE.Object3D();

/**
 * Hexagonal crystal from the arena_props concept: a six-sided prism with a
 * tall point on top and a short one below. The material is unlit so the
 * crystal glows, so each facet's light and shade is baked into vertex colours;
 * as the crystal spins, the facets catch the light.
 */
function createCrystalGeometry() {
  const profile = [
    new THREE.Vector2(0, -0.55),
    new THREE.Vector2(0.34, -0.3),
    new THREE.Vector2(0.34, 0.3),
    new THREE.Vector2(0, 0.75),
  ];
  const geo = new THREE.LatheGeometry(profile, 6).toNonIndexed();
  geo.computeVertexNormals();
  const normals = geo.getAttribute('normal');
  const light = new THREE.Vector3(0.45, 0.75, -0.5).normalize();
  const n = new THREE.Vector3();
  const colors = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    n.fromBufferAttribute(normals, i);
    const shade = 0.55 + 0.5 * Math.max(0, n.dot(light)) + 0.12 * Math.max(0, n.y);
    colors.set([shade, shade, shade], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function SurvivorPickups() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({toneMapped: false, vertexColors: true});
    // Bright enough to bloom on Balanced and High without washing out to white.
    m.color.setScalar(1.35);
    return m;
  }, []);
  const geometry = useMemo(createCrystalGeometry, []);
  useEffect(
    () => () => {
      material.dispose();
      geometry.dispose();
    },
    [material, geometry],
  );

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    let n = 0;
    for (const g of survivorGems) {
      if (!g.active) continue;
      const style = GEM_STYLE.find((s) => g.value >= s.minValue)!;
      // While pulled it rises in a small arc, spins faster and shrinks a little as it arrives.
      const pull = g.pulled ? Math.min(1, g.pullT / 0.35) : 0;
      _obj.position.set(g.x, 0.45 + Math.sin(g.age * 4 + g.x) * 0.08 * (1 - pull) + Math.sin(pull * Math.PI) * 0.6 + pull * 0.35, g.z);
      _obj.rotation.set(0, g.age * 2.5 + g.pullT * 14, 0);
      _obj.scale.setScalar(style.size * Math.min(1, g.age * 6) * (1 - pull * 0.25));
      _obj.updateMatrix();
      mesh.setMatrixAt(n, _obj.matrix);
      mesh.setColorAt(n, style.color);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, MAX_GEMS]} frustumCulled={false} />
  );
}

// ============================================================================
// HUD overlay and upgrade cards (DOM, outside the Canvas)
// ============================================================================

function formatTime(sec: number) {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const SURVIVOR_CSS = `
.ew-xp { position: relative; flex: 1; height: 14px; border-radius: 9999px; overflow: hidden;
  background: linear-gradient(180deg,#07050a,#1a1320);
  box-shadow: 0 0 0 1px #0b0705, 0 0 0 2.5px #b98a2e, 0 0 0 3.5px #2a1a0c, inset 0 2px 3px rgba(0,0,0,.8), 0 2px 6px rgba(0,0,0,.5); }
.ew-xp-fill { height: 100%; border-radius: 9999px; transition: width .12s linear;
  background: linear-gradient(180deg, rgba(255,255,255,.55) 0, rgba(255,255,255,0) 45%), linear-gradient(90deg,#38bdf8,#818cf8 60%,#c084fc);
  box-shadow: 0 0 10px rgba(129,140,248,.7); }
.ew-xp::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgba(0,0,0,.45) calc(10% - 1px) 10%); }
.ew-plaque { display: flex; align-items: center; gap: .3rem; flex: none; padding: .15rem .55rem; border-radius: 8px; font-size: .75rem; font-weight: 600;
  background: linear-gradient(180deg,#2d221b,#140e0a); box-shadow: 0 0 0 1px #0b0705, 0 0 0 2px var(--p, #b98a2e), 0 2px 6px rgba(0,0,0,.5); }
.ew-upgs { font-size: clamp(14px, calc(.45vw + .55vh + 6px), 22px); }
.ew-upg { --r: #cbd5e1; --g: transparent; position: relative; flex: 1; display: flex; padding: .32em; border-radius: .9em; cursor: pointer; text-align: left;
  border: .2em solid transparent;
  background: linear-gradient(180deg,#4a3020,#24150c) padding-box,
    linear-gradient(180deg, color-mix(in srgb, var(--r) 40%, #fff1b8), color-mix(in srgb, var(--r) 45%, #a8761f) 50%, #3a2608) border-box;
  box-shadow: 0 0 0 1px #0b0705, 0 0 1.3em .15em var(--g), 0 .8em 1.6em rgba(0,0,0,.6);
  transition: transform .12s ease, filter .15s ease; -webkit-tap-highlight-color: transparent; }
.ew-upg:hover { transform: translateY(-.25em); filter: brightness(1.08); }
.ew-upg:active { transform: translateY(1px) scale(.985); filter: brightness(.95); }
.ew-upg:focus-visible { outline: 2px solid #fde68a; outline-offset: .35em; }
.ew-upg--rare { --g: rgba(96,165,250,.5); }
.ew-upg--epic { --g: rgba(192,132,252,.65); animation: ew-rise .32s cubic-bezier(.2,.9,.3,1.2) both, ew-epic 1.8s ease-in-out .4s infinite; }
@keyframes ew-epic { 50% { box-shadow: 0 0 0 1px #0b0705, 0 0 2.2em .45em rgba(192,132,252,.85), 0 .8em 1.6em rgba(0,0,0,.6); } }
.ew-upg-face { position: relative; flex: 1; display: grid; grid-template-columns: auto 1fr; grid-template-areas: 'band band' 'icon name' 'icon text';
  align-items: center; column-gap: .8em; row-gap: .15em; padding: .55em .8em .7em; border-radius: .6em; overflow: hidden; }
.ew-upg-face::before { content: ''; position: absolute; inset: .3em; border-radius: .4em; pointer-events: none;
  box-shadow: inset 0 0 0 1px rgba(110,66,20,.55), inset 0 0 0 .22em rgba(244,230,195,.35), inset 0 0 0 calc(.22em + 1px) color-mix(in srgb, var(--r) 55%, rgba(110,66,20,.6)); }
.ew-upg-band { grid-area: band; justify-self: start; position: relative; display: inline-flex; align-items: center; gap: .45em; padding: .22em .7em; margin-bottom: .2em; border-radius: .3em;
  font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: .68em; letter-spacing: .2em; text-transform: uppercase; color: var(--r);
  background: linear-gradient(180deg,#3a2618,#1a1009); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r) 55%, transparent), 0 1px 2px rgba(0,0,0,.45); }
.ew-gem { width: .62em; height: .62em; flex: none; transform: rotate(45deg);
  background: linear-gradient(135deg,#fff 0%, var(--r) 45%, color-mix(in srgb, var(--r) 55%, #000) 100%); box-shadow: 0 0 0 1px #2a1605, 0 0 .45em var(--r); }
.ew-upg-icon { grid-area: icon; position: relative; display: grid; place-items: center; width: 3em; height: 3em; border-radius: 9999px; color: var(--r);
  background: radial-gradient(circle at 50% 35%,#3c2c20,#140c07 75%);
  box-shadow: 0 0 0 .12em #2a1605, 0 0 0 .26em var(--r), 0 0 0 .34em #2a1605, inset 0 .12em .3em rgba(0,0,0,.85), 0 .15em .4em rgba(60,30,5,.5); }
.ew-upg-name { grid-area: name; position: relative; align-self: end; font-family: 'Cinzel','Georgia',serif; font-weight: 900; font-size: 1.12em; line-height: 1.1; color: #3a1a06; text-shadow: 0 1px 0 rgba(255,244,214,.7); }
.ew-upg-text { grid-area: text; position: relative; align-self: start; font-size: .9em; font-weight: 600; line-height: 1.3; color: #5a3517; }
.ew-upg-crest { display: none; }
.ew-upg-key { position: absolute; top: .55em; right: .75em; font-size: .62em; font-weight: 600; color: rgba(90,53,23,.75); }
@media (min-width: 640px) {
  .ew-upg { min-height: 16em; }
  .ew-upg-face { grid-template-columns: 1fr; grid-template-areas: 'band' 'icon' 'name' 'text'; justify-items: center; text-align: center; align-content: center; row-gap: .55em; padding: 1.6em 1.1em 1.4em; }
  .ew-upg-band { justify-self: center; margin-bottom: .4em; }
  .ew-upg-icon { width: 4.2em; height: 4.2em; margin-bottom: .3em; }
  .ew-upg-name { align-self: auto; font-size: 1.3em; }
  .ew-upg-text { align-self: auto; font-size: .95em; }
  .ew-upg-crest { display: block; position: absolute; top: -.62em; left: 50%; z-index: 1; width: 1.15em; height: 1.15em; transform: translateX(-50%) rotate(45deg);
    background: linear-gradient(135deg,#fff 0%, var(--r) 45%, color-mix(in srgb, var(--r) 55%, #000) 100%);
    box-shadow: 0 0 0 .14em #2a1605, 0 0 0 .3em #e0b24a, 0 0 0 .38em #2a1605, 0 0 .8em var(--r); }
}
@media (max-height: 450px) {
  .ew-upg { min-height: 0; }
  .ew-upg-face { grid-template-columns: auto 1fr; grid-template-areas: 'icon band' 'icon name' 'icon text'; justify-items: start; text-align: left; row-gap: .1em; padding: .5em .8em; }
  .ew-upg-band { justify-self: start; margin-bottom: 0; }
  .ew-upg-icon { width: 2.6em; height: 2.6em; margin: 0; }
  .ew-upg-crest { display: none; }
}
.ew-upg-sheen { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; pointer-events: none; z-index: 2;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.28), transparent); animation: ew-sheen 2.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .ew-upg--epic, .ew-upg-sheen { animation: none; } }
`;

export function useSurvivorStyles() {
  useEffect(() => {
    const id = 'edgewrath-survivor-ui';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = SURVIVOR_CSS;
    document.head.appendChild(style);
  }, []);
}

const RARITY_GEMS: Record<string, number> = {common: 1, rare: 2, epic: 3};

/** Hexagonal level badge at the left end of the XP bar. */
function LevelGem({level}: {level: number}) {
  return (
    <div className="relative shrink-0 w-[46px] h-[30px] grid place-items-center">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 46 30" aria-hidden="true" style={{filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.6))'}}>
        <defs>
          <linearGradient id="ew-lvgem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4c1d95" />
            <stop offset="1" stopColor="#1e1b4b" />
          </linearGradient>
        </defs>
        <path d="M9 1H37L45 15L37 29H9L1 15Z" fill="url(#ew-lvgem)" stroke="#e0b24a" strokeWidth="2" />
        <path d="M11 4H35" stroke="#c4b5fd" strokeWidth="1" opacity=".6" />
      </svg>
      <span className="relative text-[11px] text-violet-100 font-bold tracking-wide" style={{fontFamily: "'Cinzel', 'Georgia', serif"}}>
        LV {level}
      </span>
    </div>
  );
}

/** XP bar with level gem and the horde survival timer. */
export function SurvivorHudBar({level, xpRatio, timeLeft}: {level: number; xpRatio: number; timeLeft: number | null}) {
  const hurry = timeLeft !== null && timeLeft <= 10;
  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-14 sm:top-16 w-[min(94vw,440px)] flex items-center gap-2.5">
      <LevelGem level={level} />
      <div className="ew-xp" role="progressbar" aria-label="Experience" aria-valuenow={Math.round(xpRatio * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="ew-xp-fill" style={{width: `${xpRatio * 100}%`}} />
      </div>
      {timeLeft !== null && (
        <div
          className={`ew-plaque tabular-nums ${hurry ? 'text-red-200' : 'text-emerald-100'}`}
          style={{['--p' as string]: hurry ? '#ef4444' : '#34d399', animation: hurry ? 'ew-pulse 1s ease-in-out infinite' : undefined} as React.CSSProperties}>
          <Hourglass size={13} className={hurry ? 'text-red-300' : 'text-emerald-300'} />
          Survive {formatTime(timeLeft)}
        </div>
      )}
    </div>
  );
}

/** Level-up screen: three parchment cards in metal frames tinted, gemmed and lit by rarity. */
export function UpgradeCards({level, offer, onChoose}: {level: number; offer: UpgradeOffer[]; onChoose: (index: number) => void}) {
  return (
    <div
      className="ew-upgs absolute inset-0 flex flex-col items-center justify-center gap-[1em] p-4 pointer-events-auto overflow-y-auto"
      style={{background: 'radial-gradient(90% 70% at 50% 50%, rgba(12,8,6,.55), rgba(12,8,6,.88))'}}>
      <div className="flex flex-col items-center gap-[.3em] ew-rise">
        <div className="ew-title text-[2.3em] sm:text-[2.9em] [@media(max-height:450px)]:!text-[1.7em]">Level {level}!</div>
        <div className="ew-divider w-[17em] text-[.72em] uppercase tracking-[.2em] text-amber-200/90 font-semibold">
          <span>Choose an upgrade</span>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-[.9em] sm:gap-[1.3em] w-full max-w-[min(100%,52em)] [@media(max-height:450px)]:!flex-row [@media(max-height:450px)]:!gap-[.6em]">
        {offer.map((o, i) => {
          const Icon = UPGRADE_ICONS[o.id] ?? FallbackIcon;
          const gems = Array.from({length: RARITY_GEMS[o.rarity] ?? 1}, (_, g) => <span key={g} className="ew-gem" />);
          return (
            <button
              key={`${o.id}-${i}`}
              type="button"
              onClick={() => onChoose(i)}
              className={`ew-upg ew-rise ew-upg--${o.rarity}`}
              style={{['--r' as string]: o.color, animationDelay: `${i * 70}ms`} as React.CSSProperties}>
              <span className="ew-upg-crest" />
              <span className="ew-upg-face ew-parchment">
                {o.rarity === 'epic' && <span className="ew-upg-sheen" />}
                <span className="ew-upg-band">
                  {gems}
                  <span>{o.rarityLabel}</span>
                  <span className="contents max-sm:hidden">{gems}</span>
                </span>
                <span className="ew-upg-icon">
                  <Icon size="1.55em" />
                </span>
                <span className="ew-upg-name">{o.name}</span>
                <span className="ew-upg-text">{o.text}</span>
              </span>
              <span className="ew-upg-key hidden sm:inline">[{i + 1}]</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SurvivorOverlay({visible}: {visible: boolean}) {
  const s = useSurvivorUi();
  useSurvivorStyles();

  // Number keys 1-3 pick a card.
  useEffect(() => {
    if (!s.offer) return;
    const onKey = (ev: KeyboardEvent) => {
      const i = ['1', '2', '3'].indexOf(ev.key);
      if (i >= 0) chooseUpgrade(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s.offer]);

  
  if (!visible) return null;

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20">
      {s.offer && <UpgradeCards level={s.level} offer={s.offer} onChoose={chooseUpgrade} />}
    </div>
  );
}