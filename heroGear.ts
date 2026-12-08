/**
 * Class gear on the hero rig: each class has its own head, body, legs and feet
 * piece (classGear.ts), drawn in heroGearHats.ts, heroGearBodies.ts,
 * heroGearPants.ts and heroGearBoots.ts. Each class file hides or recolours
 * what the gear covers; this adds the gear's own pieces.
 */

import {type Armor, type HeroBone, type HeroParts} from './heroParts';
import {bodyGear} from './heroGearBodies';
import {bootParts} from './heroGearBoots';
import {HATS} from './heroGearHats';
import {pantsGear} from './heroGearPants';
import {type HeroClassId} from './types';

function merge(parts: HeroParts, add: Partial<HeroParts>) {
  for (const bone of Object.keys(add) as HeroBone[]) parts[bone] = [...parts[bone], ...(add[bone] ?? [])];
}

/** The class parts with the worn gear added. */
export function addGear(classId: HeroClassId, a: Armor, parts: HeroParts): HeroParts {
  const out = {...parts};
  if (a.head) merge(out, {torso: HATS[classId]()});
  if (a.body) merge(out, bodyGear(classId));
  if (a.legs) merge(out, pantsGear(classId));
  if (a.feet) merge(out, {leftShin: bootParts(classId, -0.15), rightShin: bootParts(classId, 0.15)});
  return out;
}
