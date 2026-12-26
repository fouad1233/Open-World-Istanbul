import { clamp, lerp } from '@core/math/scalar.ts';
import { fromDb } from '../dsp/level.ts';
import { crankLoop } from './crank.ts';
import { LEVELS } from './engine-levels.ts';
import { ENGINES, type CombustionId } from './engine-specs.ts';
import { cached, Rig, type LiveFactory } from './rig.ts';

/** Cut in the band that tires the ear, 1.5 to 4 kHz, dB. */
const HARSH = -11;
/** Brightness without load, as share of `open[0]`. */
const SHUT = 0.8;
const refRpm = new Map<string, number>();

/** Pulses of all cylinders -> a little saturation -> pipe resonances. One buffer source carries everything, so the pitch follows `rpm` exactly. */
export function combustion(id: CombustionId): LiveFactory {
  const spec = ENGINES[id], level = LEVELS[id];
  return (ctx, output) => {
    const rig = new Rig(ctx, output), key = `crank/${id}`;
    const buffer = cached(ctx, key, () => {
      const loop = crankLoop(spec, ctx.sampleRate, id), b = ctx.createBuffer(3, loop.channels[0].length, ctx.sampleRate);
      loop.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
      refRpm.set(`${key}/${ctx.sampleRate}`, loop.refRpm);
      return b;
    });
    const ref = refRpm.get(`${key}/${ctx.sampleRate}`)!;

    const master = rig.gain(0), low = rig.filter('lowpass', spec.open[0], 0.6, rig.filter('highpass', spec.floor ?? 55, 0.7, master));
    // The open pipe end radiates treble better than bass.
    let pipe: AudioNode = rig.filter('highshelf', 700, 1, rig.filter('peaking', 2500, 0.6, low, HARSH), 5);
    for (const [hz, q, db] of spec.formants) pipe = rig.filter('peaking', hz, q, pipe, db);
    const drive = rig.drive(spec.drive * 0.4, pipe), mix = rig.gain(1, drive);
    const soft = rig.gain(1, mix), hard = rig.gain(0, mix);
    // Noise bypasses the saturation, otherwise it would swallow the pulses.
    const hiss = rig.gain(0, pipe), burst = rig.gain(0, hiss), noiseBand = rig.filter('bandpass', spec.noise.hz, 0.7, burst);
    rig.noise('white', noiseBand, 0.37);
    const split = rig.splitter(3);
    split.connect(soft, 0);
    split.connect(hard, 1);
    split.connect(burst.gain, 2);
    const crank = rig.loop(buffer, 1, split);
    const whines = (spec.whine ?? []).map(([order, gain]) => {
      const level = rig.gain(0, master);
      return { order, gain, level, osc: rig.osc('sine', 100, level) };
    });

    let rpm = spec.idle, load = 0, loud = 0, cabin = 0;
    const update = (): void => {
      const x = clamp((rpm - spec.idle) / (spec.redline - spec.idle), 0, 1.15);
      rig.tune(crank, Math.max(rpm, 1) / ref);
      rig.glide(soft.gain, 1 - 0.55 * load);
      rig.glide(hard.gain, 0.25 + 0.55 * load);
      rig.glide(mix.gain, 0.5 + 0.35 * x + 0.75 * load);
      rig.glide(hiss.gain, lerp(spec.noise.idle, spec.noise.load, load) * (0.8 + 0.9 * x) * 3.4);
      // The throttle opens the sound, the revs hardly do: a car that rolls along at a constant speed stays dull.
      const open = spec.open[0] * SHUT * (spec.open[1] / spec.open[0]) ** clamp(0.65 * load + 0.3 * x, 0, 1);
      rig.glide(low.frequency, open * (1 - 0.5 * cabin));
      // A real engine gets about 30 dB louder from idle to full power; a loudspeaker in a room takes half of that.
      const running = clamp((rpm / spec.idle - 0.25) / 0.4, 0, 1);
      rig.glide(master.gain, running * fromDb(level[0] + level[1] * Math.sqrt(Math.min(1, x)) + level[2] * Math.sqrt(load) + level[3] * x * load + loud * load - 2 * cabin));
      for (const w of whines) {
        rig.tune(w.osc, Math.min(16000, (w.order * rpm) / 60));
        rig.glide(w.level.gain, w.gain * (0.35 + 0.65 * load) * (0.3 + x));
      }
    };
    update();
    return rig.voice((name, value) => {
      if (name === 'rpm') rpm = Math.max(0, value);
      else if (name === 'load') load = clamp(value, 0, 1);
      else if (name === 'loud') loud = value;
      else if (name === 'cabin') cabin = value;
      else return;
      update();
    }, 0.12);
  };
}
