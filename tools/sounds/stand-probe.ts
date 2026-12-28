/** Counts what the page asks of Web Audio and records what leaves the last node. Call `probe()` before the first context is made. */
export interface Second { t: number; sources: number; nodes: Record<string, number>; automations: number; voices: number; sounds: number; lag: number; load: number | null; squeezed: number }

const live = new Map<AudioNode, string>(), playing = new Set<AudioNode>();
/** Where each node was connected to last. */
const next = new Map<AudioNode, AudioNode>();
/** Bus -> its power in steps of 10 ms from the second `from` of the context on. */
export const buses: Record<string, { from: number; power: number[] }> = {};
/** Calls that kept the main thread for more than 30 ms: name, second of the page, milliseconds. */
export const slow: Array<[name: string, at: number, ms: number]> = [];
let plain: (this: AudioNode, to: AudioNode) => AudioNode, first = -1, limiter: DynamicsCompressorNode | null = null, squeezed = 0;
let automations = 0, lag = 0, base = NaN, load: number | null = null;
const blocks: Array<{ frame: number; l: Float32Array; r: Float32Array }> = [];

/** Wraps methods and properties with a stop watch. */
function time(on: object, names: readonly string[]): void {
  const watch = <T>(name: string, f: () => T): T => {
    const from = performance.now(), out = f(), ms = performance.now() - from;
    if (ms > 30) slow.push([name, Math.round(from / 100) / 10, Math.round(ms)]);
    return out;
  };
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(on, name);
    if (!d) continue;
    if (typeof d.value === 'function') {
      const f = d.value as (...a: unknown[]) => unknown;
      d.value = function (this: unknown, ...a: unknown[]) { return watch(name, () => f.apply(this, a)); };
    } else {
      const { get, set } = d;
      if (get) d.get = function (this: unknown) { return watch(`get ${name}`, () => get.call(this)); };
      if (set) d.set = function (this: unknown, v: unknown) { watch(`set ${name}`, () => set.call(this, v)); };
    }
    Object.defineProperty(on, name, d);
  }
}

/** `record`: also puts a recorder behind the last node. Its thread starts with a short break, so a count of breaks is made without it. */
export function probe(record: boolean): void {
  const { connect, disconnect } = AudioNode.prototype;
  plain = connect as typeof plain;
  time(HTMLMediaElement.prototype, ['load', 'play', 'pause', 'currentTime', 'src', 'readyState', 'paused', 'ended']);
  time(BaseAudioContext.prototype, ['createBuffer', 'createConvolver', 'decodeAudioData']);
  time(AudioContext.prototype, ['createMediaElementSource', 'resume', 'suspend', 'currentTime']);
  time(AudioBuffer.prototype, ['copyToChannel', 'getChannelData']);
  time(ConvolverNode.prototype, ['buffer']);
  time(Worker.prototype, ['postMessage', 'terminate']);
  const { start } = AudioScheduledSourceNode.prototype, target = AudioParam.prototype.setTargetAtTime;
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode & AudioParam, ...rest: number[]) {
    live.set(this, this.constructor.name.replace(/Node$/, ''));
    if (to instanceof AudioNode) next.set(this, to);
    if (this instanceof DynamicsCompressorNode && this.context instanceof AudioContext) limiter = this;
    if (record && to === (this.context.destination as AudioNode) && this.context instanceof AudioContext) void tap(this.context, this);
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
    if (first < 0) first = data.frame / ctx.sampleRate;
    const off = data.wall / 1000 - data.frame / ctx.sampleRate;
    if (Number.isNaN(base) || off < base) base = off;
    lag = Math.max(lag, off - base);
  };
  plain.call(last, node);
  const capacity = (ctx as unknown as { renderCapacity?: EventTarget & { start(o: object): void } }).renderCapacity;
  capacity?.addEventListener('update', (e) => (load = (e as unknown as { averageLoad: number }).averageLoad));
  capacity?.start({ updateInterval: 1 });
}

/** Puts a meter behind the last node that only this bus uses, whatever the desk looks like inside. */
export async function meterBuses(audio: { context: AudioContext | null; register(id: string, f: (c: AudioContext, out: AudioNode) => object): void; play(id: string, o: object): unknown }): Promise<void> {
  const ways = new Map<string, AudioNode[]>(), names = ['sfx', 'engine', 'ambience', 'music', 'voice', 'ui'];
  await audio.context!.audioWorklet.addModule(new URL('./stand-tap.js', import.meta.url));
  for (const bus of names) {
    audio.register(`probe.${bus}`, (_c, out) => {
      const way: AudioNode[] = [];
      for (let n: AudioNode | undefined = out; n && !(n instanceof AudioDestinationNode); n = next.get(n)) way.push(n);
      ways.set(bus, way);
      return { stop() {}, duration: 0.01 };
    });
    audio.play(`probe.${bus}`, { bus, loop: false });
  }
  for (const [bus, way] of ways) {
    const others = new Set([...ways].filter(([b]) => b !== bus).flatMap(([, w]) => w)), ear = new AudioWorkletNode(audio.context!, 'ear', { numberOfOutputs: 0, processorOptions: { bus } });
    ear.port.onmessage = ({ data }) => (buses[bus] ??= { from: data.from, power: [] }).power.push(...data.power);
    plain.call(way.filter((n) => !others.has(n)).at(-1)!, ear);
  }
}

/** Second of the context at which the recording begins. */
export const recordedFrom = (): number => first;
/** Call every frame: how far the limiter pushes, dB. */
export const watchLimiter = (): void => void (squeezed = Math.min(squeezed, limiter?.reduction ?? 0));

export function second(t: number, stats: { voices: number; sounds: number }): Second {
  const nodes: Record<string, number> = {};
  for (const name of live.values()) nodes[name] = (nodes[name] ?? 0) + 1;
  const out = { t: Math.round(t * 10) / 10, sources: playing.size, nodes, automations, voices: stats.voices, sounds: stats.sounds, lag: Math.round(lag * 1000), load, squeezed: Math.round(squeezed * 10) / 10 };
  automations = lag = squeezed = 0;
  // A suspended context stops its clock: that is no lag.
  base = NaN;
  return out;
}

/** All recorded blocks since the last call as 16 bit stereo, base64. */
export function drain(): { from: number; pcm: string } | null {
  if (!blocks.length) return null;
  const list = blocks.splice(0), out = new Int16Array(list.length * 8192);
  list.forEach((b, k) => {
    for (let i = 0; i < 4096; i++) {
      out[(k * 4096 + i) * 2] = Math.round(Math.max(-1, Math.min(1, b.l[i]!)) * 32767);
      out[(k * 4096 + i) * 2 + 1] = Math.round(Math.max(-1, Math.min(1, b.r[i]!)) * 32767);
    }
  });
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { from: list[0]!.frame, pcm: btoa(s) };
}
