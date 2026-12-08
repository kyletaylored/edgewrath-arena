/**
 * Import this first in any demo that imports the game's own modules. constants.ts reads the values the
 * Playground host injects as globalThis.playgroundConfig when it loads, so they must be set before it.
 * This mirrors dev/main.tsx. ES modules run their imports in order, so a side-effect import at the top
 * of the demo file is enough:
 *   import '../../../lib/playgroundConfig';
 *   import {CrowdRenderer} from '../../../../../crowd';
 */
import config from '../../../playground_config.json';

(globalThis as any).playgroundConfig = (config as any).values;
