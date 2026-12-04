// Local test harness only. Mimics what the Playground host injects, then boots the game.
import './styles.css';
import config from '../playground_config.json';
import {installPerfOverlay} from './perf-overlay';

(globalThis as any).playgroundConfig = config.values;
// ?stage=N starts the run at that stage, the way a Playground save/resume would.
const stage = Number(new URLSearchParams(location.search).get('stage'));
if (stage > 0) (globalThis as any).__PLAYGROUND_BOOT_STATE__ = {unlockedLevel: stage, score: 0};
installPerfOverlay();

// Imported after the config is set, because constants.ts reads it at load time.
import('../index');
