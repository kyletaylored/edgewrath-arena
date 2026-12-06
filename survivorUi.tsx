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
import {Medallion} from './components/FantasyUi';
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
.ew-upg { --r: #cbd5e1; --g: transparent; position: relative; overflow: hidden; flex: 1; border-radius: 14px; cursor: pointer; text-align: left;
  background: radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, var(--r) 22%, transparent), transparent 65%), linear-gradient(180deg,#2b211a,#150f0b);
  box-shadow: 0 0 0 1px #0b0705, 0 0 0 3px var(--r), 0 0 0 4px #0b0705, inset 0 0 0 1px rgba(255,255,255,.12), inset 0 0 24px rgba(0,0,0,.6), 0 0 22px 2px var(--g), 0 12px 26px rgba(0,0,0,.55);
  transition: transform .12s ease, filter .15s ease; -webkit-tap-highlight-color: transparent; }
.ew-upg:hover { transform: translateY(-3px); filter: brightness(1.12); }
.ew-upg:active { transform: translateY(1px) scale(.985); filter: brightness(.95); }
.ew-upg:focus-visible { outline: 2px solid #fde68a; outline-offset: 5px; }
.ew-upg--rare { --g: rgba(96,165,250,.38); }
.ew-upg--epic { --g: rgba(192,132,252,.55); animation: ew-rise .32s cubic-bezier(.2,.9,.3,1.2) both, ew-epic 1.8s ease-in-out .4s infinite; }
@keyframes ew-epic { 50% { box-shadow: 0 0 0 1px #0b0705, 0 0 0 3px #e9d5ff, 0 0 0 4px #0b0705, inset 0 0 0 1px rgba(255,255,255,.2), inset 0 0 24px rgba(0,0,0,.6), 0 0 34px 6px rgba(192,132,252,.7), 0 12px 26px rgba(0,0,0,.55); } }
.ew-upg-sheen { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.16), transparent); animation: ew-sheen 2.6s ease-in-out infinite; }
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

/** Level-up screen: three cards framed and lit by rarity. */
export function UpgradeCards({level, offer, onChoose}: {level: number; offer: UpgradeOffer[]; onChoose: (index: number) => void}) {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 sm:gap-4 p-4 pointer-events-auto overflow-y-auto"
      style={{background: 'radial-gradient(90% 70% at 50% 50%, rgba(12,8,6,.55), rgba(12,8,6,.88))'}}>
      <div className="flex flex-col items-center gap-1 ew-rise">
        <div className="ew-title text-3xl sm:text-4xl [@media(max-height:450px)]:!text-2xl">Level {level}!</div>
        <div className="ew-divider w-56 text-[11px] uppercase tracking-[.2em] text-amber-200/90 font-semibold">
          <span>Choose an upgrade</span>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-3.5 sm:gap-5 w-full max-w-3xl">
        {offer.map((o, i) => {
          const Icon = UPGRADE_ICONS[o.id] ?? FallbackIcon;
          const gems = RARITY_GEMS[o.rarity] ?? 1;
          return (
            <button
              key={`${o.id}-${i}`}
              type="button"
              onClick={() => onChoose(i)}
              className={`ew-upg ew-rise ew-upg--${o.rarity} min-h-[92px] sm:min-h-[210px] [@media(max-height:450px)]:!min-h-0 px-3.5 py-3 sm:px-4 sm:py-5 [@media(max-height:450px)]:!py-2.5 flex sm:flex-col items-center sm:justify-center gap-3 sm:gap-2 sm:text-center`}
              style={{['--r' as string]: o.color, animationDelay: `${i * 70}ms`} as React.CSSProperties}>
              {o.rarity === 'epic' && <span className="ew-upg-sheen" />}
              <Medallion size={54} color={o.color} className="sm:order-2 sm:my-1 [@media(max-height:450px)]:!hidden">
                <Icon size={26} />
              </Medallion>
              <span className="relative min-w-0 flex flex-col sm:items-center gap-0.5 sm:order-3">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest sm:hidden" style={{color: o.color}}>
                  {o.rarityLabel}
                  {Array.from({length: gems}, (_, g) => (
                    <span key={g} className="w-1.5 h-1.5 rotate-45" style={{background: o.color, boxShadow: `0 0 5px ${o.color}`}} />
                  ))}
                </span>
                <span className="text-amber-50 text-base sm:text-lg font-bold leading-tight" style={{fontFamily: "'Cinzel', 'Georgia', serif"}}>
                  {o.name}
                </span>
                <span className="text-stone-300 text-sm leading-snug">{o.text}</span>
              </span>
              {/* Rarity ribbon: one to three gems by tier (desktop) */}
              <span className="relative hidden sm:flex sm:order-1 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest" style={{color: o.color}}>
                {Array.from({length: gems}, (_, g) => (
                  <span key={g} className="w-2 h-2 rotate-45" style={{background: o.color, boxShadow: `0 0 6px ${o.color}`}} />
                ))}
                <span className="mx-0.5">{o.rarityLabel}</span>
                {Array.from({length: gems}, (_, g) => (
                  <span key={g} className="w-2 h-2 rotate-45" style={{background: o.color, boxShadow: `0 0 6px ${o.color}`}} />
                ))}
              </span>
              <span className="absolute top-2 right-2.5 text-[10px] text-stone-400 font-semibold hidden sm:inline">[{i + 1}]</span>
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