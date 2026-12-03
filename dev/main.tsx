// Local test harness only. Mimics what the Playground host injects, then boots the game.
import './styles.css';
import config from '../playground_config.json';
import {installPerfOverlay} from './perf-overlay';

(globalThis as any).playgroundConfig = config.values;
installPerfOverlay();

// Imported after the config is set, because constants.ts reads it at load time.
import('../index');
