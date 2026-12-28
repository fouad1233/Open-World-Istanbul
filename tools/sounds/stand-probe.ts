/** Counts what the page asks of Web Audio and records what leaves the last node. Call `probe()` before the first context is made. */
export interface Second { t: number; sources: number; nodes: Record<string, number>; automations: number; voices: number; sounds: number; lag: number; load: number | null }

const live = new Map<AudioNode, string>(), playing = new Set<AudioNode>();
let automations = 0, lag = 0, base = NaN, load: number | null = null;
const blocks: Array<{ frame: number; l: Float32Array; r: Float32Array }> = [];

export function probe(): void {
  const { connect, disconnect } = AudioNode.prototype, { start } = AudioScheduledSourceNode.prototype, target = AudioParam.prototype.setTargetAtTime;
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode & AudioParam, ...rest: number[]) {
    live.set(this, this.constructor.name.replace(/Node$/, ''));
    if (to === (this.context.destination as AudioNode) && this.context instanceof AudioContext) void tap(this.context, this);
    return (connect as (...a: unknown[]) => never).call(this, to, ...rest);
  } as never;
  AudioNode.prototype.disconnect = function (this: AudioNode, ...a: unknown[]) {
    if (!a.length) live.delete(this);
    (disconnect as (...b: unknown[]) => void).apply(this, a);
  } as never;
  const begin = function (original: (...a: never[]) => void) {
    return function (this: AudioScheduledSourceNode, ...a: never[]) {
      playing.add(this);
      this.addEventListener('ended', () => {
        playing.delete(this);
        live.delete(this);
      });
      original.apply(this, a);
    };
  };
  AudioScheduledSourceNode.prototype.start = begin(start as never) as never;
  AudioBufferSourceNode.prototype.start = begin(AudioBufferSourceNode.prototype.start as never) as never;
  AudioParam.prototype.setTargetAtTime = function (...a) {
    automations++;
    return target.apply(this, a);
  };
}

async function tap(ctx: AudioContext, last: AudioNode): Promise<void> {
  await ctx.audioWorklet.addModule(new URL('./stand-tap.js', import.meta.url));
  const node = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 });
  node.port.onmessage = ({ data }) => {
    blocks.push(data);
    const off = data.wall / 1000 - data.frame / ctx.sampleRate;
    if (Number.isNaN(base) || off < base) base = off;
    lag = Math.max(lag, off - base);
  };
  last.connect(node);
  const capacity = (ctx as unknown as { renderCapacity?: EventTarget & { start(o: object): void } }).renderCapacity;
  capacity?.addEventListener('update', (e) => (load = (e as unknown as { averageLoad: number }).averageLoad));
  capacity?.start({ updateInterval: 1 });
}

export function second(t: number, stats: { voices: number; sounds: number }): Second {
  const nodes: Record<string, number> = {};
  for (const name of live.values()) nodes[name] = (nodes[name] ?? 0) + 1;
  const out = { t: Math.round(t * 10) / 10, sources: playing.size, nodes, automations, voices: stats.voices, sounds: stats.sounds, lag: Math.round(lag * 1000), load };
  automations = lag = 0;
  // A suspended context stops its clock: that is no lag.
  base = NaN;
  return out;
}

/** All recorded blocks since the last call as 16 bit stereo, base64. */
export function drain(): { from: number; pcm: string } | null {
  if (!blocks.length) return null;
  const list = blocks.splice(0), out = new Int16Array(list.length * 8192);
  let clipped = 0;
  list.forEach((b, k) => {
    for (let i = 0; i < 4096; i++) {
      out[(k * 4096 + i) * 2] = Math.round(Math.max(-1, Math.min(1, b.l[i]!)) * 32767);
      out[(k * 4096 + i) * 2 + 1] = Math.round(Math.max(-1, Math.min(1, b.r[i]!)) * 32767);
      if (Math.abs(b.l[i]!) >= 1) clipped++;
    }
  });
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { from: list[0]!.frame, pcm: btoa(s) };
}
