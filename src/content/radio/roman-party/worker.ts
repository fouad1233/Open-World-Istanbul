/** Runs in its own thread and composes this station's sound. */
import { serveStation } from '@kit/music/engine/worker-host.ts';
import { program } from './program.ts';

serveStation(program);
