import { filter } from './biquad.ts';

export const toDb = (x: number): number => 20 * Math.log10(Math.max(x, 1e-9));
export const fromDb = (db: number): number => 10 ** (db / 20);

export function peak(channels: readonly Float32Array[]): number {
  let p = 0;
  for (const c of channels) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i]!));
  return p;
}

/**
 * Loudest 100 ms in dB, weighted roughly like the ear (K weighting: rumble counts less, 2-5 kHz counts more).
 * This is what makes a click and a rumble with the same number equally loud.
 */
export function loudness(channels: readonly Float32Array[], rate: number): number {
  const window = Math.max(1, Math.round(rate * 0.1)), hop = window >> 2;
  const energy = new Float64Array(Math.ceil(channels[0]!.length / hop));
  for (const channel of channels) {
    const k = filter(channel.slice(), rate, [['high', 60, 0.5], ['peak', 3000, 0.7, 4]]);
    for (let i = 0; i < k.length; i++) energy[Math.floor(i / hop)]! += k[i]! * k[i]!;
  }
  let best = 0;
  for (let i = 0; i < energy.length; i++) {
    let sum = 0;
    for (let j = i; j < Math.min(i + 4, energy.length); j++) sum += energy[j]!;
    best = Math.max(best, sum / window);
  }
  return 10 * Math.log10(best / channels.length + 1e-12);
}

/** Removes the offset, then scales to `level` dB; peaks above 0.7 are bent smoothly below 0.95. */
export function normalise(channels: readonly Float32Array[], rate: number, level: number, periodic: boolean): void {
  for (const c of channels) filter(c, rate, [['high', 18]], periodic);
  const gain = fromDb(level - loudness(channels, rate));
  for (const c of channels) {
    for (let i = 0; i < c.length; i++) {
      const x = c[i]! * gain, a = Math.abs(x);
      c[i] = a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
    }
  }
}
