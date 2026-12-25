import { SURFACE_SOUND_ORDER } from '@contracts/ext/audio.ts';
import type { SurfaceType } from '@contracts';
import { SeededRng } from '@core/math/rng.ts';
import { clamp } from '@core/math/scalar.ts';
import { cached, Rig, type LiveFactory } from './rig.ts';

interface Rolling { rumble: number; hum: number; humHz: number; grit: number; bumps: number; stone: number }
/** Tyre noise by surface. `stone` = distance between bumps in metres. */
const ROLLING: Record<SurfaceType, Rolling> = {
  asphalt: { rumble: 0.35, hum: 0.55, humHz: 850, grit: 0, bumps: 0, stone: 1 },
  concrete: { rumble: 0.4, hum: 0.7, humHz: 1050, grit: 0, bumps: 0.12, stone: 3 },
  cobble: { rumble: 0.75, hum: 0.35, humHz: 600, grit: 0.06, bumps: 1, stone: 0.12 },
  grass: { rumble: 0.35, hum: 0.12, humHz: 420, grit: 0.12, bumps: 0.3, stone: 0.5 },
  sand: { rumble: 0.3, hum: 0.3, humHz: 1300, grit: 0.3, bumps: 0.1, stone: 0.6 },
  dirt: { rumble: 0.6, hum: 0.2, humHz: 500, grit: 0.55, bumps: 0.5, stone: 0.4 },
  rock: { rumble: 0.7, hum: 0.2, humHz: 700, grit: 0.7, bumps: 0.8, stone: 0.35 },
  rail: { rumble: 0.7, hum: 0.2, humHz: 700, grit: 0.8, bumps: 1, stone: 0.6 },
  wood: { rumble: 0.6, hum: 0.3, humHz: 350, grit: 0, bumps: 0.9, stone: 0.14 },
  metal: { rumble: 0.5, hum: 0.9, humHz: 480, grit: 0, bumps: 0.5, stone: 0.09 },
  water: { rumble: 0.3, hum: 0.5, humHz: 1500, grit: 0.1, bumps: 0, stone: 1 },
};
const LOOSE = new Set<SurfaceType>(['grass', 'sand', 'dirt', 'rock', 'rail', 'water']);

/** Envelope of 40 uneven stones; one stone = 10 ms at rate 1. */
const STONE = 0.01;
function stones(ctx: BaseAudioContext): AudioBuffer {
  return cached(ctx, 'stones', () => {
    const gap = Math.round(STONE * ctx.sampleRate), b = ctx.createBuffer(1, gap * 40, ctx.sampleRate), d = b.getChannelData(0), rng = new SeededRng('stones');
    for (let k = 0; k < 40; k++) {
      const amp = rng.range(0.35, 1), at = k * gap + rng.range(0, gap * 0.35);
      for (let i = 0; i < gap * 2; i++) d[Math.floor(at + i) % d.length]! += amp * Math.min(1, i / (gap * 0.06)) * Math.exp(-i / (gap * 0.22));
    }
    return b;
  });
}
/** Gravel under a tyre: dense random clicks. */
function gravel(ctx: BaseAudioContext): AudioBuffer {
  return cached(ctx, 'gravel', () => {
    const n = Math.round(ctx.sampleRate * 2.5), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), rng = new SeededRng('gravel');
    for (let k = 0; k < 900; k++) {
      const at = rng.int(0, n - 1), len = rng.range(0.0008, 0.004) * ctx.sampleRate, amp = rng.next() ** 2;
      for (let i = 0; i < len * 5; i++) d[(at + i) % n]! += amp * (rng.next() * 2 - 1) * Math.exp(-i / len);
    }
    return b;
  });
}

export const roll: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), master = rig.gain(0);
  const rumble = rig.gain(0, rig.filter('lowpass', 190, 0.7, master)), hum = rig.gain(0, master), humBand = rig.filter('bandpass', 850, 0.75, hum);
  rig.noise('pink', rumble);
  rig.noise('pink', humBand, 0.3);
  const bump = rig.gain(0, master), bumpDepth = rig.gain(0, bump.gain), grit = rig.gain(0, rig.filter('bandpass', 2600, 0.5, master)), wet = rig.gain(0, rig.filter('highpass', 2400, 0.5, master));
  rig.noise('pink', rig.filter('bandpass', 260, 0.8, bump), 0.6);
  const stone = rig.loop(stones(ctx), 1, bumpDepth), pebbles = rig.loop(gravel(ctx), 1, grit);
  rig.noise('white', wet, 0.8);
  let speed = 0, surface: SurfaceType = 'asphalt', soaked = 0;
  const update = (): void => {
    const s = ROLLING[surface], v = Math.abs(speed), x = clamp(v / 30, 0, 2);
    // A real tyre gains 30 dB per decade; a loudspeaker next to a radio takes two thirds of that.
    rig.glide(master.gain, 0.14 * x ** 0.95 * clamp(v / 0.6, 0, 1), 0.08);
    rig.glide(rumble.gain, 1.3 * s.rumble, 0.1);
    rig.glide(hum.gain, 1.9 * s.hum, 0.1);
    rig.glide(humBand.frequency, s.humHz * (0.75 + 0.35 * Math.min(x, 1.5)), 0.1);
    rig.glide(bumpDepth.gain, 7 * s.bumps, 0.1);
    rig.tune(stone, clamp((v / s.stone) * STONE, 0.001, 6), 0.08);
    rig.glide(grit.gain, 4 * s.grit, 0.1);
    rig.tune(pebbles, 0.55 + 0.6 * Math.min(x, 1.5), 0.1);
    rig.glide(wet.gain, LOOSE.has(surface) ? 0 : 0.5 * soaked, 0.2);
  };
  update();
  return rig.voice((name, value) => {
    if (name === 'speed') speed = value;
    else if (name === 'surface') surface = SURFACE_SOUND_ORDER[Math.round(value)] ?? 'asphalt';
    else if (name === 'wet') soaked = clamp(value, 0, 1);
    else return;
    update();
  }, 0.1);
};

/** Rubber that sticks and slips about 700 times a second; on loose ground only the spray of stones. */
export const skid: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), squeal = rig.gain(0);
  const body = rig.filter('peaking', 1450, 2, rig.filter('lowpass', 4200, 0.7, squeal), 7), mix = rig.gain(0.13, body);
  const a = rig.osc('sawtooth', 700, mix), b = rig.osc('sawtooth', 890, rig.gain(0.7, mix)), c = rig.osc('triangle', 1330, rig.gain(0.5, mix));
  // Slow noise bends every oscillator a little, otherwise it would be an organ.
  for (const s of [a, b, c]) rig.noise('white', rig.filter('lowpass', 14, 0.7, rig.gain(1500, s.node.frequency)), s.base / 2000);
  const scrub = rig.gain(0, rig.filter('bandpass', 950, 0.7)), loose = rig.gain(0, rig.filter('bandpass', 1900, 0.5));
  rig.noise('pink', scrub);
  rig.loop(gravel(ctx), 1.3, loose);
  let slip = 0.5, surface: SurfaceType = 'asphalt';
  const update = (): void => {
    const soft = LOOSE.has(surface);
    rig.tune(a, 610 + 190 * slip, 0.08);
    rig.tune(b, 782 + 230 * slip, 0.08);
    rig.tune(c, 1180 + 330 * slip, 0.08);
    rig.glide(squeal.gain, soft ? 0 : clamp(slip * 1.6 - 0.25, 0, 1), 0.05);
    rig.glide(scrub.gain, (soft ? 0.6 : 0.3) * slip, 0.05);
    rig.glide(loose.gain, soft ? 1.1 * slip : 0, 0.05);
  };
  update();
  return rig.voice((name, value) => {
    if (name === 'slip') slip = clamp(value, 0, 1);
    else if (name === 'surface') surface = SURFACE_SOUND_ORDER[Math.round(value)] ?? 'asphalt';
    else return;
    update();
  }, 0.09);
};

/** Air around the ears or the car body. */
export const windSpeed: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), air = rig.gain(0.5), low = rig.gain(0, rig.filter('lowpass', 260, 0.6, air)), mid = rig.gain(0, air), band = rig.filter('bandpass', 500, 0.6, mid), whistle = rig.gain(0, air), narrow = rig.filter('bandpass', 1600, 7, whistle);
  rig.noise('pink', low);
  rig.noise('pink', band, 0.3);
  rig.noise('white', narrow, 0.6);
  let speed = 0;
  const update = (): void => {
    const x = clamp(speed / 55, 0, 1.6);
    rig.glide(low.gain, 0.45 * x ** 1.7, 0.12);
    rig.glide(mid.gain, 0.5 * x ** 2.2, 0.12);
    rig.glide(band.frequency, 320 + 900 * x, 0.12);
    rig.glide(whistle.gain, 0.12 * x ** 3, 0.12);
    rig.glide(narrow.frequency, 1050 + 900 * x, 0.12);
  };
  update();
  return rig.voice((name, value) => {
    if (name !== 'speed') return;
    speed = Math.abs(value);
    update();
  }, 0.15);
};

/** Bodywork along a wall. */
export const scrape: LiveFactory = (ctx, output) => {
  const rig = new Rig(ctx, output), master = rig.gain(0), rough = rig.gain(0.35, master), depth = rig.gain(2.4, rough.gain);
  const teeth = rig.loop(stones(ctx), 1, depth), modes = [610, 1430, 2380, 3720, 5600].map((hz) => rig.filter('bandpass', hz, 9, rig.gain(1, rough)));
  for (const m of modes) rig.noise('white', m, m.frequency.value / 6000);
  rig.noise('pink', rig.filter('bandpass', 900, 0.5, rig.gain(0.4, rough)));
  let speed = 5;
  const update = (): void => {
    const x = clamp(speed / 20, 0, 1.3);
    rig.tune(teeth, 0.25 + 1.5 * x, 0.05);
    modes.forEach((m, i) => rig.glide(m.frequency, [610, 1430, 2380, 3720, 5600][i]! * (0.85 + 0.25 * x), 0.05));
    rig.glide(master.gain, 0.7 * x ** 0.6, 0.04);
  };
  update();
  return rig.voice((name, value) => {
    if (name !== 'speed') return;
    speed = Math.abs(value);
    update();
  }, 0.08);
};
