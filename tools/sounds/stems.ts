/**
 * One scene of the stand, faster than real time and always the same, taken apart: every group of sounds runs through a desk of its own, all
 * desks get the same orders, so the stems add up to what the player hears. `stems.mjs` opens the page, `stems.py` measures.
 */
import { SeededRng } from '@core/math/rng.ts';
import { Desk } from '@modules/engine/audio/mix/desk.ts';
import { Reverb } from '@modules/engine/audio/mix/reverb.ts';
import { Sound } from '@modules/engine/audio/mix/sound.ts';
import { impulseResponse, SPACES } from '@modules/engine/audio/mix/impulse.ts';

export const GROUPS = ['music', 'motor', 'road', 'outside'] as const;
const RATE = 48000;

/** On foot: the beds of the city; its single sounds; vehicles; what the player does. */
function placeOf(s: Sound): number {
  if (s.inside) return 3;
  if (/^(engine|tyre|horn|siren|vehicle|rail)\./.test(s.id)) return 2;
  return s.loop && s.bus === 'ambience' ? 0 : 1;
}
/** What sounds, and once a second the beds with their gain at the ear. */
const sounding = new Set<Sound>(), diary: Array<[second: number, beds: string[]]> = [];

/** Own engine with starter and gear lever; own tyres and the air around the car; everything else. */
function groupOf(s: Sound): number {
  if (s.bus === 'music') return 0;
  if (s.inside && /^(engine\.|vehicle\.(gear|starter|reverse|back|blow))/.test(s.id)) return 1;
  return s.inside && /^(tyre\.|wind\.|weather\.)/.test(s.id) ? 2 : 3;
}

/** An `OfflineAudioContext` that tells the stage it is running. */
class Offline extends OfflineAudioContext {
  static last: Offline;
  static seconds = 0;
  constructor() {
    super(GROUPS.length * 2, Math.round(Offline.seconds * RATE), RATE);
    Offline.last = this;
  }
  override get state(): AudioContextState {
    return 'running';
  }
  override resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
}

/** Call before the first context is made. `onFoot`: the groups of `placeOf`. */
export function takeApart(seconds: number, onFoot: boolean): void {
  Offline.seconds = seconds;
  globalThis.AudioContext = Offline as unknown as typeof AudioContext;
  const rng = new SeededRng('stems');
  Math.random = () => rng.next();
  const desks: Desk[] = [], { connect } = AudioNode.prototype;
  let merger: ChannelMergerNode | null = null, group = 0;
  const wire = connect as (this: AudioNode, to: AudioNode, from?: number, into?: number) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode, ...rest: number[]) {
    if (to !== this.context.destination || this === merger) return wire.call(this, to, ...rest);
    if (!merger) wire.call((merger = this.context.createChannelMerger(GROUPS.length * 2)), this.context.destination);
    const split = this.context.createChannelSplitter(2);
    wire.call(this, split);
    for (const side of [0, 1]) wire.call(split, merger, side, group * 2 + side);
    group++;
    return to;
  } as never;
  /** The desk of the stage gets the orders, the others repeat them. */
  const mirror = (on: object, names: readonly string[], twins: (main: unknown) => readonly object[]): void => {
    for (const name of names) {
      const f = (on as Record<string, (...a: unknown[]) => unknown>)[name]!;
      (on as Record<string, unknown>)[name] = function (this: unknown, ...a: unknown[]) {
        for (const twin of twins(this)) f.apply(twin, a);
        return f.apply(this, a);
      };
    }
  };
  mirror(Desk.prototype, ['setting', 'setBus', 'duck', 'focus', 'steered', 'underWater', 'paused'], (d) => (d === desks[0] ? desks.slice(1) : []));
  mirror(Reverb.prototype, ['set', 'sweep', 'prepare'], (r) => (r === desks[0]?.reverb ? desks.slice(1).map((d) => d.reverb) : []));
  const { begin, end } = Sound.prototype;
  Sound.prototype.end = function (...a) {
    sounding.delete(this);
    return end.apply(this, a);
  };
  Sound.prototype.begin = function (ctx, desk, make) {
    if (!desks.length) desks.push(desk, ...GROUPS.slice(1).map(() => new Desk(ctx, async (space, rate) => impulseResponse(SPACES[space], rate, space))));
    sounding.add(this);
    begin.call(this, ctx, desks[(onFoot ? placeOf : groupOf)(this)]!, make);
  };
}

/** A song from its file instead of a station, from second `from` on. */
export async function loadSong(name: string, from: number): Promise<(ctx: AudioContext, output: AudioNode) => { stop(when: number): void }> {
  const answer = await fetch(new URL(`${import.meta.env.BASE_URL}music/${name}.mp3`, document.baseURI)), song = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await answer.arrayBuffer());
  return (ctx, output) => {
    const source = ctx.createBufferSource();
    source.buffer = song;
    source.connect(output);
    source.start(ctx.currentTime, from + ctx.currentTime);
    return { stop: (when) => source.stop(when) };
  };
}

/** Calls `tick` for every picture while the clock stands still; `ready` once before the first. Returns all stems as 16 bit, base64, and the diary. */
export async function render(fps: number, ready: () => Promise<void>, tick: (dt: number, t: number) => void): Promise<{ pcm: string; diary: typeof diary }> {
  const ctx = Offline.last, step = 1 / fps;
  for (let k = 0; k * step < Offline.seconds - 0.05; k++) {
    void OfflineAudioContext.prototype.suspend.call(ctx, k * step).then(async () => {
      if (!k) await ready();
      tick(step, k * step);
      if (k % fps === 0) diary.push([k / fps, [...sounding].filter((s) => s.loop && s.bus === 'ambience').map((s) => `${s.id} ${s.gain.toFixed(2)}`)]);
      if (k % 30 === 0) await new Promise((r) => setTimeout(r));
      await OfflineAudioContext.prototype.resume.call(ctx);
    });
  }
  const b = await ctx.startRendering(), n = b.numberOfChannels, out = new Int16Array(b.length * n);
  for (let c = 0; c < n; c++) b.getChannelData(c).forEach((x, i) => (out[i * n + c] = Math.round(Math.max(-1, Math.min(1, x)) * 32767)));
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { pcm: btoa(s), diary };
}
