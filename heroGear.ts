/**
 * The four gear pieces on the hero rig, each with its own look per class:
 * the Tin Foil Crown (heroGearHead.ts), the Dad Jeans and the Socks & Sandals
 * (heroGearLegs.ts) and the Cozy Bathrobe (heroGearRobe.ts). Each class file
 * hides or recolours what the gear covers; this adds the gear's own pieces.
 */

import {type Armor, type HeroBone, type HeroParts} from './heroParts';
import {CROWNS} from './heroGearHead';
import {jeansParts, sandalParts} from './heroGearLegs';
import {robeGear} from './heroGearRobe';
import {type HeroClassId} from './types';

function merge(parts: HeroParts, add: Partial<HeroParts>) {
  for (const bone of Object.keys(add) as HeroBone[]) parts[bone] = [...parts[bone], ...(add[bone] ?? [])];
}

/** The class parts with the worn gear added. */
export function addGear(classId: HeroClassId, a: Armor, parts: HeroParts): HeroParts {
  const out = {...parts};
  if (a.crown) merge(out, {torso: CROWNS[classId]()});
  if (a.robe) merge(out, robeGear(classId));
  if (a.jeans) merge(out, jeansParts(classId));
  if (a.sandals) merge(out, {leftShin: sandalParts(classId, -0.15), rightShin: sandalParts(classId, 0.15)});
  return out;
}
