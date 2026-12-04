/**
 * Visuals for the survivor loop in survivor.ts: XP crystals rendered inside
 * the Canvas, and the DOM overlay with the XP bar, survival timer and
 * level-up cards.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {chooseUpgrade, MAX_GEMS, survivorGems, useSurvivorUi} from './survivor';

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
      _obj.position.set(g.x, 0.45 + Math.sin(g.age * 4 + g.x) * 0.08, g.z);
      _obj.rotation.set(0, g.age * 2.5, 0);
      _obj.scale.setScalar(style.size * Math.min(1, g.age * 6));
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

export function SurvivorOverlay({visible}: {visible: boolean}) {
  const s = useSurvivorUi();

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
  const xpRatio = Math.min(1, s.xp / Math.max(1, s.xpNext));

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20">
      {/* XP bar and timer, just under the top HUD */}
      <div className="absolute left-1/2 -translate-x-1/2 top-14 sm:top-16 w-[min(92vw,420px)] flex items-center gap-2">
        <div className="shrink-0 px-2 py-0.5 rounded-md bg-stone-950/85 border border-sky-400/70 text-sky-200 text-xs font-semibold">
          LV {s.level}
        </div>
        <div className="flex-1 h-2.5 rounded-full bg-stone-950/80 border border-stone-600 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-sky-400 to-violet-400" style={{width: `${xpRatio * 100}%`}} />
        </div>
        {s.timeLeft !== null && (
          <div className="shrink-0 px-2 py-0.5 rounded-md bg-stone-950/85 border border-emerald-400/70 text-emerald-200 text-xs font-semibold tabular-nums">
            Survive {formatTime(s.timeLeft)}
          </div>
        )}
      </div>

      {/* Level-up cards */}
      {s.offer && (
        <div className="absolute inset-0 bg-stone-950/60 flex flex-col items-center justify-center gap-4 p-4 pointer-events-auto">
          <div className="text-amber-300 text-2xl sm:text-3xl font-black tracking-wide" style={{fontFamily: "'Cinzel', 'Georgia', serif"}}>
            Level {s.level}!
          </div>
          <div className="text-stone-300 text-sm">Choose an upgrade</div>
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-3xl">
            {s.offer.map((o, i) => (
              <button
                key={`${o.id}-${i}`}
                type="button"
                onClick={() => chooseUpgrade(i)}
                className="flex-1 min-h-[88px] sm:min-h-[150px] rounded-xl bg-stone-900/95 hover:bg-stone-800 border-2 px-4 py-3 text-left sm:text-center flex flex-col sm:items-center justify-center gap-1 transition-colors"
                style={{borderColor: o.color}}>
                <span className="text-[11px] font-semibold uppercase tracking-widest" style={{color: o.color}}>
                  {o.rarityLabel}
                  <span className="text-stone-500 ml-2 hidden sm:inline">[{i + 1}]</span>
                </span>
                <span className="text-amber-100 text-lg font-bold">{o.name}</span>
                <span className="text-stone-300 text-sm">{o.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}