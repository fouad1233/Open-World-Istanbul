import { clamp } from '@core/math/scalar.ts';
import { fromDb } from '../dsp/level.ts';
import { withRecording } from '../samples/library.ts';
import { ENGINE_TAKES } from '../samples/takes.ts';
import { blend, rateOf, type Blend } from './crossfade.ts';
import type { EngineSpec } from './engine-specs.ts';
import type { LiveFactory } from './rig.ts';

const GLIDE = 0.04, FADE = 0.12;
interface Slot { take: number; source: AudioBufferSourceNode; gain: GainNode; level: number }
const now: Blend = { index: 0, mix: 0 };

/**
 * A recorded engine: loops taken at different speeds, one or two of them at a time, pitched to the crank speed, behind one low-pass
 * that opens with the throttle. Parameters: `rpm`, `load`, `loud` (dB more at full load), `cabin` (1 = heard from inside).
 */
export const engine = (spec: EngineSpec): LiveFactory => (ctx, output) => {
  const takes = ENGINE_TAKES[spec.takes]!, speeds = takes.map((t) => t.rpm!);
  const tone = ctx.createBiquadFilter(), master = ctx.createGain(), born = ctx.currentTime;
  tone.type = 'lowpass';
  tone.Q.value = 0.4;
  master.gain.value = 0;
  tone.connect(master).connect(output);
  /** Neighbouring loops lie in different slots, so a loop keeps playing when the pair moves on. */
  const slots: [Slot | null, Slot | null] = [null, null];
  let buffer: AudioBuffer | null = null, over = false, rpm = spec.idle, load = 0, loud = 0, cabin = 0, doppler = 1;

  const glide = (p: AudioParam, value: number, tau = GLIDE): void => {
    if (ctx.currentTime <= born) p.value = value;
    else p.setTargetAtTime(value, ctx.currentTime, tau);
  };
  const drop = (i: 0 | 1): void => {
    const s = slots[i];
    if (!s) return;
    slots[i] = null;
    s.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 5);
    s.source.onended = () => s.gain.disconnect();
    s.source.stop(ctx.currentTime + FADE);
  };
  const feed = (take: number, level: number): void => {
    const i = (take & 1) as 0 | 1;
    let s = slots[i];
    if (s && (s.take !== take || level < 0.01)) {
      drop(i);
      s = null;
    }
    if (level < 0.01) return;
    const t = takes[take]!, rate = rateOf(rpm, t.rpm!) * doppler;
    if (!s) {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = t.at;
      source.loopEnd = t.at + t.length;
      source.playbackRate.value = rate;
      gain.gain.value = 0;
      source.connect(gain).connect(tone);
      // Two cars of the same kind must not run in step.
      source.start(ctx.currentTime, t.at + Math.random() * t.length);
      slots[i] = s = { take, source, gain, level: 0 };
    } else glide(s.source.playbackRate, rate);
    if (s.level !== level) glide(s.gain.gain, (s.level = level));
  };
  const update = (): void => {
    if (!buffer || over) return;
    const x = clamp((rpm - spec.idle) / (spec.redline - spec.idle), 0, 1.1), { index, mix } = blend(speeds, rpm, now);
    feed(index, Math.cos((mix * Math.PI) / 2));
    if (speeds.length > 1) feed(index + 1, Math.sin((mix * Math.PI) / 2));
    // The throttle opens the sound, the revs hardly do: a car that rolls along at a constant speed stays dull.
    const open = spec.open[0] * (spec.open[1] / spec.open[0]) ** clamp(0.7 * load + 0.3 * x, 0, 1);
    glide(tone.frequency, open * (1 - 0.35 * cabin));
    const running = clamp((rpm / spec.idle - 0.25) / 0.4, 0, 1);
    glide(master.gain, running * fromDb(spec.level + spec.revs * Math.sqrt(x) + (spec.load + loud) * load - 2 * cabin));
  };
  withRecording(ctx, spec.takes, (b) => {
    buffer = b;
    update();
  });
  return {
    setParam(name, value) {
      if (name === 'rpm') rpm = Math.max(0, value);
      else if (name === 'load') load = clamp(value, 0, 1);
      else if (name === 'loud') loud = value;
      else if (name === 'cabin') cabin = value;
      else return;
      update();
    },
    setRate(r) {
      if (Math.abs(r - doppler) < 0.0005) return;
      doppler = r;
      update();
    },
    stop(when) {
      over = true;
      const t = Math.max(when, ctx.currentTime);
      master.gain.setTargetAtTime(0, t, 0.03);
      let left = 0;
      const free = (): void => {
        if (--left > 0) return;
        for (const s of slots) s?.gain.disconnect();
        tone.disconnect();
        master.disconnect();
      };
      for (const s of slots) {
        if (!s) continue;
        left++;
        s.source.onended = free;
        s.source.stop(t + 0.2);
      }
      if (!left) free();
    },
  };
};
