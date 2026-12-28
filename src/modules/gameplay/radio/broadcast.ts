/** The stations on the air. One player per station feeds every radio in the world that is tuned to it. */
import type { RadioStation } from '@contracts';
import type { OnAir, StationVoice } from '@contracts/ext/radio.ts';

/** Seconds a station keeps running after the last radio left it: quick return, no cold start. */
const LINGER = 25;
/** ... but only so many wait like that while somebody turns the dial through all of them. */
const MOST_IDLE = 2;
/** Each one costs a worker about 2 to 4 % of a core. */
export const MOST_STATIONS = 2;

interface Live {
  voice: StationVoice;
  output: GainNode;
  users: number;
  idleSince: number;
}

export class Broadcast {
  private readonly live = new Map<string, Live>();
  private readonly stations: ReadonlyMap<string, RadioStation>;
  private readonly seed: number;

  constructor(stations: ReadonlyMap<string, RadioStation>, seed: number) {
    this.stations = stations;
    this.seed = seed;
  }

  get running(): readonly string[] {
    return [...this.live.keys()];
  }

  has(id: string): boolean {
    return this.stations.has(id);
  }

  /** Signal of a station. Call `close` once for every `open`. */
  open(ctx: AudioContext, id: string): AudioNode {
    let l = this.live.get(id);
    if (!l) {
      this.trim(MOST_IDLE - 1);
      const output = ctx.createGain();
      l = { output, voice: this.stations.get(id)!.start(ctx, output, this.seed) as StationVoice, users: 0, idleSince: 0 };
      this.live.set(id, l);
    }
    l.users++;
    return l.output;
  }

  close(id: string, now: number): void {
    const l = this.live.get(id);
    if (l && --l.users <= 0) l.idleSince = now;
  }

  onAir(id: string): OnAir | null {
    const voice = this.live.get(id)?.voice;
    if (!voice) return null;
    if (voice.onAir) return voice.onAir();
    return { kind: 'song', ...voice.nowPlaying(), seconds: 0, elapsed: 0, lines: [] };
  }

  /** False while a station is on the air but its recording still loads. */
  ready(id: string): boolean {
    return this.live.get(id)?.voice.ready?.() ?? true;
  }

  update(now: number): void {
    for (const [id, l] of this.live) if (l.users <= 0 && now - l.idleSince > LINGER) this.stop(id, l);
  }

  dispose(): void {
    for (const [id, l] of this.live) this.stop(id, l);
  }

  /** Stops the longest idle stations until `keep` are left. */
  private trim(keep: number): void {
    const idle = [...this.live].filter(([, l]) => l.users <= 0).sort((a, b) => b[1].idleSince - a[1].idleSince);
    for (const [id, l] of idle.slice(keep)) this.stop(id, l);
  }

  private stop(id: string, l: Live): void {
    l.voice.stop();
    l.output.disconnect();
    this.live.delete(id);
  }
}
