import { clamp } from '@core/math/scalar.ts';
import { Rig, type LiveFactory } from './rig.ts';

/** Tooth contacts of the straight-cut reverse gear for every metre: about 27 teeth behind a final drive of 4.5. */
const TEETH_PER_METRE = 62;

/** Only reverse has straight teeth: all of a tooth meets at once, so it sings with the speed. */
export const reverseWhine: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), level = rig.gain(0, rig.filter('lowpass', 1900, 0.7));
  const tones = [[1, 0.6], [2, 0.3], [3, 0.1]].map(([order, amp]) => ({ order: order!, osc: rig.osc('sine', 60, rig.gain(amp!, level)) }));
  // Shafts are never quite round: once per turn the teeth press harder.
  const depth = rig.gain(0, level.gain), rough = rig.osc('sine', 9, depth);
  let speed = 0;
  const update = (): void => {
    const v = Math.abs(speed), gain = 0.03 * clamp(v / 2.5, 0, 1) ** 0.7;
    for (const t of tones) rig.tune(t.osc, Math.max(20, t.order * v * TEETH_PER_METRE), 0.06);
    rig.tune(rough, 1 + v * 2.3);
    rig.glide(level.gain, gain, 0.06);
    rig.glide(depth.gain, gain * 0.3, 0.06);
  };
  update();
  return rig.voice((name, value) => {
    if (name !== 'speed') return;
    speed = value;
    update();
  }, 0.12);
};
