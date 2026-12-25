/** Worker side of a station. A station's `worker.ts` is one line: `serveStation(program)`. */
import { openBank } from '../instruments/bank.ts';
import { BLOCK } from '../instruments/types.ts';
import type { StationProgram } from './programme.ts';
import type { Chunk, ToWorker } from './protocol.ts';
import { StationRenderer } from './renderer.ts';

/** The first chunks are short so that music starts quickly after tuning in. */
const LENGTHS = [0.3, 0.3, 0.3, 0.5, 0.5];
const NORMAL = 1;
/** Milliseconds a station waits for the recorded notes; later ones serve the next song. */
const BANK_WAIT = 2500;

async function fetchBank(url: string): Promise<void> {
  const answer = await fetch(url);
  if (answer.ok) openBank(await answer.arrayBuffer());
}

export function serveStation(program: StationProgram): void {
  const scope = self as unknown as { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage(m: Chunk, transfer: Transferable[]): void };
  let renderer: StationRenderer | null = null;
  let rate = 48000;
  let run = 0;
  let sent = 0;
  let ready: Promise<unknown> = Promise.resolve();
  scope.onmessage = ({ data }) => {
    if (data.type === 'open' && data.bank) {
      const wait = new Promise((done) => setTimeout(done, BANK_WAIT));
      // Without the file the instruments are computed: worse, but music.
      ready = Promise.race([fetchBank(data.bank).catch(() => {}), wait]);
    }
    void ready.then(() => handle(data));
  };
  const handle = (m: ToWorker): void => {
    if (m.type === 'open') {
      rate = m.sampleRate;
      renderer = new StationRenderer(program, m.seed, rate);
      return;
    }
    if (!renderer) return;
    if (m.type === 'lost') {
      renderer.lose(m.start);
      return;
    }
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
    const { start, seconds, kind, title, artist, lines, file } = renderer.programme.at(time);
    scope.postMessage({ type: 'chunk', run, time, left, right, item: { start, seconds, kind, title, artist, lines, file } }, [left.buffer, right.buffer]);
  };
}
