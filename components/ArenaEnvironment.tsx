/**
 * Picks the arena for a stage (arenaThemes.ts): the colosseum as it always was, or one of the themed arenas.
 * `ThemeTintGroup` tints what's inside it (props, tunnel rims) to match the arena, checking twice a second
 * for models that finished loading since.
 */

import {useFrame} from '@react-three/fiber';
import React, {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {getConfig} from '../constants';
import {themeIdForLevel, themeLighting, tintMaterial, useArenaTheme, type ArenaThemeId} from '../arenaThemes';
import {DungeonArena} from '../arenaDungeon';
import {ForestArena} from '../arenaForest';
import {FrostArena} from '../arenaFrost';
import {ColosseumEnvironment} from './ColosseumEnvironment';

export const ArenaEnvironment = React.memo(function ArenaEnvironment({level, theme}: {level: number; theme?: ArenaThemeId}) {
  const id = theme ?? themeIdForLevel(level);
  const arenaR = getConfig('arenaRadius');
  const sky = themeLighting(id).sky;
  if (id === 'frost') return <FrostArena arenaR={arenaR} sky={sky} />;
  if (id === 'forest') return <ForestArena arenaR={arenaR} sky={sky} />;
  if (id === 'dungeon') return <DungeonArena arenaR={arenaR} sky={sky} />;
  return <ColosseumEnvironment />;
});

export function ThemeTintGroup({children}: {children: React.ReactNode}) {
  const theme = useArenaTheme();
  const ref = useRef<THREE.Group>(null);
  const timer = useRef(0);

  const apply = () => {
    ref.current?.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      if (!mat) return;
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        if (m.userData.themeTint !== theme.propTint || !m.userData.themeBase) tintMaterial(m, theme.propTint);
      }
    });
  };

  useEffect(apply);
  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < 0.5) return;
    timer.current = 0;
    apply();
  });

  return <group ref={ref}>{children}</group>;
}
