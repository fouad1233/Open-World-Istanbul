interface File { buffer: AudioBuffer | null; pending: Promise<AudioBuffer> }

const files = new WeakMap<BaseAudioContext, Map<string, File>>();

/** All recordings are stored at this rate or less; decoded at the rate of the device they would need half as much memory again. */
const RATE = 32000;

/** One file of `public/sounds`, fetched and decoded once per context; the browser decodes on a thread of its own. */
export function recording(ctx: BaseAudioContext, name: string, rate = RATE): Promise<AudioBuffer> {
  let map = files.get(ctx);
  if (!map) files.set(ctx, (map = new Map()));
  let file = map.get(name);
  if (!file) {
    const own = map, fresh: File = { buffer: null, pending: fetchBuffer(name, rate) };
    own.set(name, (file = fresh));
    fresh.pending.then((b) => (fresh.buffer = b), () => own.delete(name));
  }
  return file.pending;
}

/** The file if it is there already. */
export const ready = (ctx: BaseAudioContext, name: string): AudioBuffer | null => files.get(ctx)?.get(name)?.buffer ?? null;

async function fetchBuffer(name: string, rate: number): Promise<AudioBuffer> {
  const answer = await fetch(new URL(`${import.meta.env.BASE_URL}sounds/${name}.mp3`, document.baseURI), { priority: 'high' });
  if (!answer.ok) throw new Error(`sounds/${name}.mp3: ${answer.status}`);
  // A context decodes to its own rate.
  return new OfflineAudioContext(1, 1, rate).decodeAudioData(await answer.arrayBuffer());
}

/** Calls `use` at once if the file is there, otherwise when it arrives. Without the file the sound stays silent. */
export function withRecording(ctx: BaseAudioContext, name: string, use: (buffer: AudioBuffer) => void, rate = RATE): void {
  const there = ready(ctx, name);
  if (there) use(there);
  else recording(ctx, name, rate).then(use, () => {});
}
