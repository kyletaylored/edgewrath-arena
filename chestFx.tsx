/**
 * Treasure chests bursting open: a fountain of spinning gold coins that rain
 * down and bounce, plus a bonus on top of the chest's gold (a heal or a burst
 * of XP crystals, or neither).
 *
 * Game.tsx pays out the chest's gold and puffs its wood and gold debris like
 * any other prop, then calls `openChest` for the rest, and draws <ChestFx />.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {gameAudio} from './utils/helper';
import {dropSurvivorXp} from './survivor';

const MAX_COINS = 64;
const COINS_PER_CHEST = 26;
const COIN_LIFE = 1.7;
const GRAVITY = 15;

interface Coin {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  age: number;
}

const coins: Coin[] = Array.from({length: MAX_COINS}, () => ({active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, age: 0}));
let nextCoin = 0;

type Puff = (x: number, y: number, z: number, color: string, count: number, speed: number, size: number) => void;
type Ring = (x: number, z: number, r: number, color: string, sec: number, danger: boolean) => void;

/** Bursts a chest open at (x, z): coins, sparkle, and the bonus heal or crystals. */
export function openChest(x: number, z: number, sim: {hp: number; maxHp: number; playerPos: {x: number; z: number}}, puff: Puff, ring: Ring) {
  for (let i = 0; i < COINS_PER_CHEST; i++) {
    const c = coins[nextCoin];
    nextCoin = (nextCoin + 1) % MAX_COINS;
    const a = Math.random() * Math.PI * 2;
    const out = 1.2 + Math.random() * 2.6;
    c.active = true;
    c.x = x;
    c.y = 0.9;
    c.z = z;
    c.vx = Math.sin(a) * out;
    c.vz = Math.cos(a) * out;
    c.vy = 6 + Math.random() * 4;
    c.spin = Math.random() * Math.PI * 2;
    c.age = -Math.random() * 0.15;
  }
  puff(x, 1.1, z, '#fde047', 18, 6, 0.16);
  ring(x, z, 2.6, '#fbbf24', 0.45, false);
  gameAudio.playPowerupChime();

  const roll = Math.random();
  if (roll < 0.4 && sim.hp > 0) {
    sim.hp = Math.min(sim.maxHp, sim.hp + Math.max(20, sim.maxHp * 0.2));
    puff(sim.playerPos.x, 1.4, sim.playerPos.z, '#4ade80', 12, 3.5, 0.18);
  } else if (roll < 0.75) {
    // A crystal burst: six XP crystals scattered round the chest.
    dropSurvivorXp(x, z, 12);
    dropSurvivorXp(x, z, 12);
    puff(x, 1.0, z, '#a78bfa', 12, 5, 0.16);
  }
}

export function clearChestFx() {
  for (const c of coins) c.active = false;
}

const _obj = new THREE.Object3D();

export function ChestFx() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const res = useMemo(
    () => ({
      geo: new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10),
      mat: new THREE.MeshStandardMaterial({color: '#fbbf24', emissive: '#b45309', emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3}),
    }),
    [],
  );
  useEffect(
    () => () => {
      res.geo.dispose();
      res.mat.dispose();
    },
    [res],
  );

  useFrame((_, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(rawDt, 0.05);
    for (let i = 0; i < MAX_COINS; i++) {
      const c = coins[i];
      if (c.active) {
        c.age += dt;
        if (c.age >= COIN_LIFE) c.active = false;
      }
      if (!c.active || c.age < 0) {
        _obj.position.set(0, -50, 0);
        _obj.scale.set(0, 0, 0);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
        continue;
      }
      c.vy -= GRAVITY * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 0.04) {
        // Bounce once or twice, losing most of the speed, then settle.
        c.y = 0.04;
        c.vy = Math.abs(c.vy) > 1.5 ? -c.vy * 0.4 : 0;
        c.vx *= 0.55;
        c.vz *= 0.55;
      }
      const resting = c.y <= 0.04 && c.vy === 0;
      if (!resting) c.spin += dt * 14;
      const k = Math.min(1, (COIN_LIFE - c.age) / 0.3);
      _obj.position.set(c.x, c.y, c.z);
      _obj.rotation.set(resting ? 0 : c.spin, c.spin * 0.3, resting ? 0 : Math.PI / 2);
      _obj.scale.set(k, k, k);
      _obj.updateMatrix();
      mesh.setMatrixAt(i, _obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[res.geo, res.mat, MAX_COINS]} castShadow frustumCulled={false} />;
}
