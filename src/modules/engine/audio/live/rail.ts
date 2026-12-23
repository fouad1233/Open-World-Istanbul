import { clamp } from '@core/math/scalar.ts';
import { cached, Rig, type LiveFactory } from './rig.ts';

interface RailSpec {
  /** Distance the wheel pattern repeats over, and where its axles hit the joint. */
  length: number;
  axles: readonly number[];
  /** Rolling noise: rumble and rail tone. */
  rumble: number;
  ring: number;
  clack: number;
  /** Sound steps of the traction inverter: metres per second per step, lowest and highest pitch. */
  step: number;
  pitch: readonly [number, number];
  traction: number;
  hum: number;
  level: number;
}

const RAIL: Record<'tram' | 'metro' | 'train', RailSpec> = {
  tram: { length: 18, axles: [0, 1.8, 7.4, 9.2], rumble: 210, ring: 1150, clack: 0.5, step: 3.6, pitch: [270, 760], traction: 0.24, hum: 0.05, level: 0.36 },
  metro: { length: 22, axles: [0, 2.2, 13.2, 15.4], rumble: 130, ring: 820, clack: 0.6, step: 5.2, pitch: [190, 640], traction: 0.24, hum: 0.06, level: 0.34 },
  train: { length: 25, axles: [0, 2.5, 17.5, 20], rumble: 95, ring: 640, clack: 0.6, step: 8, pitch: [120, 420], traction: 0.16, hum: 0.05, level: 0.28 },
};

/** Envelope of wheels over a rail joint; one metre of track = one hundredth of a second at rate 1. */
const METRE = 0.01;
function joints(ctx: BaseAudioContext, id: string, spec: RailSpec): AudioBuffer {
  return cached(ctx, `joints/${id}`, () => {
    const n = Math.round(spec.length * METRE * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    spec.axles.forEach((metre, k) => {
      const at = Math.round((metre + 1) * METRE * ctx.sampleRate);
      for (let i = 0; i < n; i++) d[(at + i) % n]! += (k % 2 ? 0.8 : 1) * Math.min(1, i / (0.03 * METRE * ctx.sampleRate)) * Math.exp(-i / (0.45 * METRE * ctx.sampleRate));
    });
    return b;
  });
}

/** Everything a rail vehicle does by moving: `speed` m/s, `load` = traction. */
export function rail(id: keyof typeof RAIL): LiveFactory {
  const spec = RAIL[id];
  return (ctx, output) => {
    const rig = new Rig(ctx, output), master = rig.gain(spec.level);
    const rumble = rig.gain(0, rig.filter('peaking', spec.rumble, 1, rig.filter('lowpass', 1600, 0.5, master), 9)), ring = rig.gain(0, rig.filter('bandpass', spec.ring, 1.2, master));
    rig.noise('pink', rumble);
    rig.noise('pink', ring, 0.4);
    const hit = rig.gain(0, rig.gain(3.2 * spec.clack, master)), hitTone = rig.filter('peaking', 430, 2.2, hit, 9), clack = rig.gain(0, rig.gain(1, hit.gain));
    rig.noise('pink', rig.filter('lowpass', 1500, 0.6, hitTone), 0.7);
    const wheels = rig.loop(joints(ctx, id, spec), 0.1, clack);
    const traction = rig.gain(0, rig.filter('lowpass', 2600, 0.6, master)), t1 = rig.osc('triangle', 100, traction), t2 = rig.osc('sine', 200, rig.gain(0.5, traction)), t3 = rig.osc('sine', 300, rig.gain(0.22, traction));
    const hum = rig.gain(spec.hum, master);
    rig.osc('sine', 100, hum);
    rig.osc('sine', 200, rig.gain(0.4, hum));
    let speed = 0, load = 0;
    const update = (): void => {
      const v = Math.abs(speed), x = clamp(v / 22, 0, 1.4), moving = clamp(v / 1.5, 0, 1);
      rig.glide(rumble.gain, 0.5 * x ** 0.9);
      rig.glide(ring.gain, 0.9 * x ** 1.5);
      rig.tune(wheels, Math.max(0.001, v * METRE));
      rig.glide(clack.gain, moving * (0.35 + 0.65 * x));
      // The inverter changes its pulse pattern: the pitch climbs, drops back and climbs again.
      const phase = (v % spec.step) / spec.step, stage = Math.floor(v / spec.step);
      const hz = (spec.pitch[0] + (spec.pitch[1] - spec.pitch[0]) * phase) * (1 + 0.12 * Math.min(stage, 4));
      const jump = 0.03;
      rig.tune(t1, hz, jump);
      rig.tune(t2, hz * 2.01, jump);
      rig.tune(t3, hz * 3.02, jump);
      rig.glide(traction.gain, spec.traction * moving * (0.2 + 0.8 * load) * (1 - 0.35 * Math.min(1, x)));
    };
    update();
    return rig.voice((name, value) => {
      if (name === 'speed') speed = value;
      else if (name === 'load') load = clamp(value, 0, 1);
      else return;
      update();
    }, 0.2);
  };
}
