/**
 * What the round intro from intro.ts looks like:
 * - `IntroFx` (inside the Canvas) draws its sparkles, dust, rings and the
 *   Paladin's column of light.
 * - `IntroOverlay` (over the Canvas) draws the letterbox bars, the title card,
 *   the 3-2-1-GO countdown and the skip hint, and turns taps and keys into a skip.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HERO_CLASSES} from './constants';
import {COUNT_START, GO_AT, skipIntro, useIntroUi} from './intro';
import {INTRO_MAX_PARTICLES, INTRO_MAX_RINGS, introBeam, introParticles, introRings} from './introFx';

const _obj = new THREE.Object3D();
const _col = new THREE.Color();

export function IntroFx() {
  const partRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.InstancedMesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const beamMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fde68a',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  );

  useFrame(() => {
    const parts = partRef.current;
    if (parts) {
      for (let i = 0; i < INTRO_MAX_PARTICLES; i++) {
        const p = introParticles[i];
        if (!p.active) {
          _obj.position.set(0, -50, 0);
          _obj.scale.setScalar(0);
        } else {
          // Shrink away over the particle's life.
          const k = p.life / p.maxLife;
          _obj.position.set(p.x, p.y, p.z);
          _obj.scale.setScalar(p.size * (p.floaty ? 0.5 + 0.5 * k : k));
          parts.setColorAt(i, _col.set(p.color));
        }
        _obj.updateMatrix();
        parts.setMatrixAt(i, _obj.matrix);
      }
      parts.instanceMatrix.needsUpdate = true;
      if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
    }

    const rings = ringRef.current;
    if (rings) {
      for (let i = 0; i < INTRO_MAX_RINGS; i++) {
        const r = introRings[i];
        if (!r.active) {
          _obj.position.set(0, -50, 0);
          _obj.scale.setScalar(0);
        } else {
          // Grows out fast, fading (additive, so darker means fainter).
          const k = 1 - r.life / r.maxLife;
          const radius = 0.4 + (r.maxRadius - 0.4) * (1 - (1 - k) * (1 - k));
          _obj.position.set(r.x, 0.06, r.z);
          _obj.scale.set(radius, radius, radius);
          rings.setColorAt(i, _col.set(r.color).multiplyScalar(1 - k));
        }
        _obj.rotation.set(-Math.PI / 2, 0, 0);
        _obj.updateMatrix();
        rings.setMatrixAt(i, _obj.matrix);
      }
      rings.instanceMatrix.needsUpdate = true;
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    }

    const beam = beamRef.current;
    if (beam) {
      beam.visible = introBeam.strength > 0.01;
      beam.position.set(introBeam.x, 6, introBeam.z);
      beamMat.opacity = 0.45 * introBeam.strength;
    }
  });

  return (
    <group>
      <instancedMesh ref={partRef} args={[undefined, undefined, INTRO_MAX_PARTICLES]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={ringRef} args={[undefined, undefined, INTRO_MAX_RINGS]} frustumCulled={false}>
        <ringGeometry args={[0.86, 1, 40]} />
        <meshBasicMaterial
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </instancedMesh>
      <mesh ref={beamRef} material={beamMat} visible={false}>
        <cylinderGeometry args={[1.1, 1.6, 12, 20, 1, true]} />
      </mesh>
    </group>
  );
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function IntroOverlay({
  stageLevel,
  stageName,
  stageCount,
  arenaName,
  arenaAccent = '#fbbf24',
}: {
  stageLevel: number;
  stageName: string;
  stageCount: number;
  /** The stage's arena (arenaThemes.ts), shown as a location card at the top. */
  arenaName?: string;
  arenaAccent?: string;
}) {
  const s = useIntroUi();


  // Any key (except the pause key) skips to the countdown.
  useEffect(() => {
    if (!s.running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') skipIntro();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s.running]);

  if (!s.visible) return null;
  const t = s.t;
  const cls = HERO_CLASSES[s.classId];

  // Letterbox bars slide in at the start and out as the camera pulls back.
  const bars = Math.min(clamp01(t / 0.35), 1 - clamp01((t - COUNT_START - 0.2) / 0.4));
  // Title card from the entrance until the countdown.
  const card = Math.min(clamp01((t - 1.55) / 0.3), 1 - clamp01((t - COUNT_START + 0.1) / 0.3));
  // The arena's name drops in at the top as the shot opens.
  const place = Math.min(clamp01((t - 0.35) / 0.35), 1 - clamp01((t - COUNT_START + 0.1) / 0.3));
  const counting = t >= COUNT_START;
  const step = Math.floor((t - COUNT_START) / ((GO_AT - COUNT_START) / 3));
  const label = t >= GO_AT ? 'GO!' : counting ? String(3 - step) : '';
  // Each number pops in big and settles; GO fades out after the fight starts.
  const local = t >= GO_AT ? t - GO_AT : (t - COUNT_START) % ((GO_AT - COUNT_START) / 3);
  const pop = 1 + 0.6 * Math.max(0, 1 - local / 0.18);
  const countAlpha = t >= GO_AT ? 1 - clamp01((t - GO_AT - 0.25) / 0.4) : 1;

  return (
    <div
      className="absolute inset-0 z-30 select-none overflow-hidden"
      style={{pointerEvents: t < COUNT_START ? 'auto' : 'none'}}
      onPointerDown={() => skipIntro()}>
      <div
        className="absolute left-0 right-0 top-0 bg-black"
        style={{height: '13%', transform: `translateY(${(bars - 1) * 100}%)`}}
      />
      <div
        className="absolute left-0 right-0 bottom-0 bg-black"
        style={{height: '13%', transform: `translateY(${(1 - bars) * 100}%)`}}
      />

      {arenaName && (
        <div className="absolute left-0 right-0 top-[15%] flex flex-col items-center text-center px-4" style={{opacity: place, transform: `translateY(${(1 - place) * -16}px)`}}>
          <div className="text-[10px] sm:text-xs uppercase tracking-[.35em] font-semibold text-amber-100/80" style={{textShadow: '0 1px 3px #000'}}>
            Now entering
          </div>
          <div className="ew-title text-2xl sm:text-4xl" style={{color: arenaAccent}}>
            {arenaName}
          </div>
        </div>
      )}

      {/* Fighting-game style name card, lower left */}
      <div
        className="absolute left-[6%] bottom-[17%] max-w-[88%]"
        style={{opacity: card, transform: `translateX(${(1 - card) * -40}px)`}}>
        <div className="text-[11px] sm:text-xs uppercase tracking-[.3em] font-semibold" style={{color: cls.accentColor}}>
          Stage {stageLevel} of {stageCount} · {stageName}
        </div>
        <div className="ew-title text-4xl sm:text-6xl">{cls.name}</div>
        <div className="mt-1 h-[3px] w-40 sm:w-64" style={{background: `linear-gradient(90deg, ${cls.accentColor}, transparent)`}} />
        <div className="mt-1.5 text-sm sm:text-base italic text-amber-100/90" style={{textShadow: '0 1px 3px #000'}}>
          {cls.tagline}
        </div>
      </div>

      {label && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="ew-title text-7xl sm:text-9xl"
            style={{transform: `scale(${pop})`, opacity: countAlpha}}>
            {label}
          </div>
        </div>
      )}

      {t > 0.4 && t < COUNT_START && (
        <div className="absolute right-[4%] bottom-[3.5%] text-[11px] uppercase tracking-[.25em] text-amber-100/70">
          Tap to skip
        </div>
      )}
    </div>
  );
}