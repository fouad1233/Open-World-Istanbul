/** What lies between two stations: hiss, crackle and a heterodyne whistle that slides past. */
import { SeededRng } from '@core/math/rng.ts';

export class StaticNoise {
  readonly output: GainNode;
  private readonly source: AudioBufferSourceNode;
  private readonly whistle: OscillatorNode;
  private readonly whistleGain: GainNode;
  private readonly band: BiquadFilterNode;
  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext, to: AudioNode) {
    this.ctx = ctx;
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(to);
    const n = Math.round(ctx.sampleRate * 1.7);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const rng = new SeededRng(1923), noise = (): number => rng.range(-1, 1);
    let burst = 0;
    for (let i = 0; i < n; i++) {
      if (noise() > 0.9994) burst = 1;
      burst *= 0.9985;
      data[i] = noise() * (0.22 + 0.7 * burst);
    }
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.band = ctx.createBiquadFilter();
    this.band.type = 'bandpass';
    this.band.frequency.value = 1900;
    this.band.Q.value = 0.5;
    this.source.connect(this.band).connect(this.output);
    this.whistle = ctx.createOscillator();
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    this.whistle.connect(this.whistleGain).connect(this.output);
    this.source.start();
    this.whistle.start();
  }

  /** The dial moves: `up` decides which way the whistle slides. */
  sweep(up: boolean): void {
    const t = this.ctx.currentTime;
    const g = this.output.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.5, t, 0.02);
    // A slow machine may search for seconds; nobody wants to hear that at full level.
    g.setTargetAtTime(0.12, t + 0.7, 0.5);
    const f = this.whistle.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(up ? 380 : 3100, t);
    f.exponentialRampToValueAtTime(up ? 3100 : 380, t + 0.38);
    const w = this.whistleGain.gain;
    w.cancelScheduledValues(t);
    w.setValueAtTime(0, t);
    w.linearRampToValueAtTime(0.05, t + 0.12);
    w.linearRampToValueAtTime(0, t + 0.4);
    this.band.frequency.setValueAtTime(up ? 1100 : 2900, t);
    this.band.frequency.linearRampToValueAtTime(1900, t + 0.4);
  }

  /** Nothing comes from the station, but it will. */
  wait(): void {
    const t = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(t);
    this.output.gain.setTargetAtTime(0.1, t, 0.15);
  }

  /** The station has been found; the hiss sinks under it. */
  settle(seconds: number): void {
    const t = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(t);
    this.output.gain.setTargetAtTime(0, t, seconds / 3);
  }

  dispose(): void {
    this.source.stop();
    this.whistle.stop();
    this.output.disconnect();
  }
}
