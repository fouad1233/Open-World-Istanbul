import { serveStation } from '@kit/music/engine/worker-host.ts';
import { PROGRAMS } from './programs.ts';

serveStation(PROGRAMS.gramophone);
