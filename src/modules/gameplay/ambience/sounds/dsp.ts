/** The few building blocks the ambience sounds need; pure, so node can render and measure them. */
export interface Wave { samples: Float32Array<ArrayBuffer>; rate: number }

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** State-variable filter; returns low, band or high pass of one sample. */
export function filter(rate: number, type: 'low' | 'band' | 'high', hz: number, q = 0.8): (x: number) => number {
  const g = Math.tan((Math.PI * Math.min(hz, rate * 0.45)) / rate), k = 1 / q, a = 1 / (1 + g * (g + k));
  let s1 = 0, s2 = 0;
  return (x) => {
    const band = a * (s1 + g * (x - s2)), lowpass = s2 + g * band;
    s1 = 2 * band - s1;
    s2 = 2 * lowpass - s2;
    return type === 'low' ? lowpass : type === 'band' ? band : x - k * band - lowpass;
  };
}

export const hann = (t: number, length: number): number => (t < 0 || t > length ? 0 : Math.sin((Math.PI * t) / length) ** 2);

/** Calls `fn(t)` from `at` for `length` seconds and adds the result; with `wrap` the tail runs on at the start (loops). */
export function add(w: Wave, at: number, length: number, fn: (t: number) => number, wrap = false): void {
  const from = Math.round(at * w.rate), count = Math.round(length * w.rate), n = w.samples.length;
  for (let i = 0; i < count; i++) {
    let j = from + i;
    if (j >= n) {
      if (!wrap) return;
      j %= n;
    }
    if (j >= 0) w.samples[j]! += fn(i / w.rate);
  }
}

/** A throat: a buzz at `hz(t)` through two vowel formants. Murmur and cries, never words. */
export function voice(w: Wave, at: number, length: number, hz: (t: number) => number, vowel: readonly [number, number], gain: number): void {
  const f1 = filter(w.rate, 'band', vowel[0], 6), f2 = filter(w.rate, 'band', vowel[1], 8);
  let phase = 0;
  add(w, at, length, (t) => {
    phase = (phase + hz(t) / w.rate) % 1;
    const buzz = 1 - 2 * phase;
    return (f1(buzz) + 0.7 * f2(buzz)) * gain * Math.min(1, t / 0.05, (length - t) / 0.12);
  });
}

/** Cross-fades the end into the start so a loop has no seam. */
export function seamless(samples: Float32Array<ArrayBuffer>, rate: number, fade = 0.4): Float32Array<ArrayBuffer> {
  const f = Math.round(fade * rate), n = samples.length - f, out = samples.slice(0, n);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    out[i] = out[i]! * Math.sqrt(k) + samples[n + i]! * Math.sqrt(1 - k);
  }
  return out;
}

export function rms(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length);
}

/** Scales to a loudness in dB RMS without letting a peak pass -1 dB. */
export function level(samples: Float32Array<ArrayBuffer>, db: number): Float32Array<ArrayBuffer> {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const k = Math.min(10 ** (db / 20) / (rms(samples) || 1), 0.89 / (peak || 1));
  for (let i = 0; i < samples.length; i++) samples[i]! *= k;
  return samples;
}
