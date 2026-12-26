import { OTHER_TAKES } from './takes.ts';

interface File { buffer: AudioBuffer | null; pending: Promise<AudioBuffer> }

const files = new WeakMap<BaseAudioContext, Map<string, File>>();

/** One file of `public/sounds`, fetched and decoded once per context; the browser decodes on a thread of its own. */
export function recording(ctx: BaseAudioContext, name: string): Promise<AudioBuffer> {
  let map = files.get(ctx);
  if (!map) files.set(ctx, (map = new Map()));
  let file = map.get(name);
  if (!file) {
    const own = map, fresh: File = { buffer: null, pending: fetchBuffer(ctx, name) };
    own.set(name, (file = fresh));
    fresh.pending.then((b) => (fresh.buffer = b), () => own.delete(name));
  }
  return file.pending;
}

async function fetchBuffer(ctx: BaseAudioContext, name: string): Promise<AudioBuffer> {
  const answer = await fetch(new URL(`${import.meta.env.BASE_URL}sounds/${name}.mp3`, document.baseURI));
  if (!answer.ok) throw new Error(`sounds/${name}.mp3: ${answer.status}`);
  return ctx.decodeAudioData(await answer.arrayBuffer());
}

/** Calls `use` at once if the file is there, otherwise when it arrives. Without the file the sound stays silent. */
export function withRecording(ctx: BaseAudioContext, name: string, use: (buffer: AudioBuffer) => void): void {
  const ready = files.get(ctx)?.get(name)?.buffer;
  if (ready) use(ready);
  else recording(ctx, name).then(use, () => {});
}

export const isRecorded = (id: string): boolean => id in OTHER_TAKES;

/** One take as samples of its own, for sounds that are played from memory. */
export async function cutTake(ctx: BaseAudioContext, id: string, variant: number): Promise<{ channels: Float32Array[]; sampleRate: number }> {
  const { file, takes } = OTHER_TAKES[id]!, buffer = await recording(ctx, file), take = takes[variant % takes.length]!;
  const from = Math.round(take.at * buffer.sampleRate);
  return { channels: [buffer.getChannelData(0).slice(from, from + Math.round(take.length * buffer.sampleRate))], sampleRate: buffer.sampleRate };
}
