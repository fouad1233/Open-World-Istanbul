/** Worker side of a station. A station's `worker.ts` is one line: `serveStation(program)`. */
import { BLOCK } from '../instruments/types.ts';
import type { StationProgram } from './programme.ts';
import type { Chunk, ToWorker } from './protocol.ts';
import { StationRenderer } from './renderer.ts';

/** The first chunks are short so that music starts quickly after tuning in. */
const LENGTHS = [0.3, 0.3, 0.3, 0.5, 0.5];
const NORMAL = 1;

export function serveStation(program: StationProgram): void {
  const scope = self as unknown as { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage(m: Chunk, transfer: Transferable[]): void };
  let renderer: StationRenderer | null = null;
  let rate = 48000;
  let run = 0;
  let sent = 0;
  scope.onmessage = ({ data: m }) => {
    if (m.type === 'open') {
      rate = m.sampleRate;
      renderer = new StationRenderer(program, m.seed, rate);
      return;
    }
    if (!renderer) return;
    if (m.type === 'seek') {
      run = m.run;
      sent = 0;
      renderer.seek(m.time);
    } else if (m.run !== run) return;
    const n = Math.round(((LENGTHS[sent++] ?? NORMAL) * rate) / BLOCK) * BLOCK;
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    const { time } = renderer;
    renderer.render(left, right);
    const { start, seconds, kind, title, artist, lines } = renderer.programme.at(time);
    scope.postMessage({ type: 'chunk', run, time, left, right, item: { start, seconds, kind, title, artist, lines } }, [left.buffer, right.buffer]);
  };
}
