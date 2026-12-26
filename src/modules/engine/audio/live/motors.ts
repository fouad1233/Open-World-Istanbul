import { clamp } from '@core/math/scalar.ts';
import { SeededRng } from '@core/math/rng.ts';
import { filter } from '../dsp/biquad.ts';
import { fromDb } from '../dsp/level.ts';
import { cached, Rig, type LiveFactory } from './rig.ts';

/** Speed below which electric cars must hum so that people hear them (UN R138), m/s. */
const HUM_BELOW = 6;

/** A soft whine under the noise of the tyres. */
const ELECTRIC = 0.03;

/** Motor orders sing with the speed. */
export const electric: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), master = rig.gain(ELECTRIC), body = rig.filter('lowpass', 1800, 0.5, master);
  const tones = [[8, 0.5], [12, 0.16], [24, 0.2]].map(([order, amp]) => {
    const level = rig.gain(0, body);
    return { order: order!, amp: amp!, level, osc: rig.osc('sine', 40, level) };
  });
  const hum = rig.gain(0, rig.filter('lowpass', 900, 0.5, master)), air = rig.gain(0, rig.filter('bandpass', 2400, 0.8, master));
  const chord = [233, 349.6, 466.5].map((hz) => ({ hz, osc: rig.osc('triangle', hz, hum) }));
  rig.noise('pink', air);
  let rpm = 0, load = 0, speed = 0;
  const update = (): void => {
    const x = clamp(rpm / 14000, 0, 1.1), sing = clamp(rpm / 900, 0, 1);
    for (const t of tones) {
      const hz = (t.order * rpm) / 60;
      rig.tune(t.osc, clamp(hz, 5, 15000));
      rig.glide(t.level.gain, t.amp * sing * (0.16 + 0.84 * load) * (0.45 + 0.55 * x) * clamp((13000 - hz) / 5000, 0, 1));
    }
    rig.glide(air.gain, 0.5 * x * x);
    rig.glide(hum.gain, 0.4 * clamp((HUM_BELOW - speed) / 2, 0, 1) * clamp(speed * 2, 0.12, 1));
    for (const c of chord) rig.tune(c.osc, c.hz * (1 + 0.05 * Math.min(speed, 12)));
  };
  update();
  return rig.voice((name, v) => {
    if (name === 'rpm') rpm = v;
    else if (name === 'load') load = clamp(v, 0, 1);
    else if (name === 'speed') speed = Math.abs(v);
    else return;
    update();
  }, 0.1);
};

/** `rpm` 0..10000 = fan speed in 0.01 %. Roar behind, whine and buzz in front. */
export const jet: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output);
  const roar = rig.gain(0, rig.filter('lowpass', 400, 0.5)), roarFilter = rig.filter('lowpass', 900, 0.5, roar);
  rig.noise('pink', roarFilter);
  const hiss = rig.gain(0), hissBand = rig.filter('bandpass', 3400, 0.5, hiss);
  rig.noise('white', hissBand, 0.4);
  const fan = rig.gain(0), fanTone = rig.osc('sine', 100, fan), fan2 = rig.osc('sine', 100, rig.gain(0.45, fan));
  const buzz = rig.gain(0, rig.filter('bandpass', 1100, 0.7)), buzzTone = rig.osc('sawtooth', 40, buzz);
  let rpm = 2200, load = 0;
  const update = (): void => {
    const n = clamp(rpm / 10000, 0, 1.1);
    rig.glide(roarFilter.frequency, 160 + 2600 * n * n + 1500 * load * n, 0.2);
    rig.glide(roar.gain, 0.28 * n * n * (0.6 + 0.9 * load), 0.2);
    rig.glide(hiss.gain, 0.22 * n ** 1.5, 0.2);
    rig.tune(fanTone, 60 + 3100 * n, 0.2);
    rig.tune(fan2, 90 + 5230 * n, 0.2);
    rig.glide(fan.gain, 0.045 * clamp(n * 3, 0, 1) * (1 + 0.5 * n), 0.2);
    rig.tune(buzzTone, 20 + 135 * n, 0.2);
    rig.glide(buzz.gain, 0.35 * clamp((n - 0.72) * 4, 0, 1) * load, 0.2);
  };
  update();
  return rig.voice((name, v) => {
    if (name === 'rpm') rpm = Math.max(0, v);
    else if (name === 'load') load = clamp(v, 0, 1);
    else return;
    update();
  }, 0.4);
};
