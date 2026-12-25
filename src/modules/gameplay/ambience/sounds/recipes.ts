/** Every sound this module adds to `audio`. All computed here, so all of it is ours. */
import { add, filter, hann, level, random, seamless, voice, type Wave } from './dsp.ts';

export interface Recipe {
  seconds: number;
  rate: number;
  /** dB RMS. */
  db: number;
  loop: boolean;
  draw(w: Wave, rnd: () => number): void;
}

const TAU = Math.PI * 2;
const between = (r: () => number, a: number, b: number): number => a + (b - a) * r();
const VOWELS: ReadonlyArray<readonly [number, number]> = [[720, 1250], [530, 1800], [480, 880], [440, 1500], [330, 800]];
const vowel = (r: () => number): readonly [number, number] => VOWELS[Math.floor(r() * VOWELS.length)]!;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Continuous filtered noise whose strength follows `env`. */
function noise(w: Wave, r: () => number, type: 'low' | 'band' | 'high', f: number, q: number, gain: number, env: (t: number) => number = () => 1): void {
  const fx = filter(w.rate, type, f, q);
  add(w, 0, w.samples.length / w.rate, (t) => fx(r() * 2 - 1) * gain * env(t));
}

/** Hit of a drum skin or a clap: falling tone and a burst of noise. */
function hit(w: Wave, r: () => number, at: number, f: number, seconds: number, gain: number, hiss: number): void {
  let phase = 0;
  const skin = filter(w.rate, 'band', f * 9, 1);
  add(w, at, seconds, (t) => {
    phase += (f * (1 + 1.5 * Math.exp(-t * 40))) / w.rate;
    return gain * Math.exp((-t * 5) / seconds) * (Math.sin(TAU * phase) + hiss * skin(r() * 2 - 1));
  }, true);
}

/** A plucked or blown note; `bite` = how much of the upper harmonics. */
function note(w: Wave, at: number, midi: number, seconds: number, gain: number, bite: number, decay: number, wobble = 0): void {
  const f = hz(midi);
  let phase = 0;
  add(w, at, seconds, (t) => {
    phase += (f * (1 + wobble * Math.sin(TAU * 5.5 * t))) / w.rate;
    const env = Math.min(1, t / 0.008, (seconds - t) / 0.03) * Math.exp(-t * decay);
    return gain * env * (Math.sin(TAU * phase) + bite * Math.sin(TAU * 2 * phase) + bite * 0.6 * Math.sin(TAU * 3 * phase) + bite * bite * Math.sin(TAU * 5 * phase));
  }, true);
}

/** A tune in the hicaz colour that wanders by steps and comes home every bar. */
function tune(w: Wave, r: () => number, root: number, step: number, notes: (midi: number, at: number, long: number) => void): void {
  const scale = [0, 1, 4, 5, 7, 8, 10, 12, 13];
  let i = 4;
  for (let at = 0; at < w.samples.length / w.rate - step; ) {
    const long = r() < 0.25 ? 2 : 1;
    i = Math.max(0, Math.min(scale.length - 1, i + Math.floor(between(r, -2, 3))));
    if (Math.abs((at / (step * 8)) % 1) < 0.01) i = 0;
    if (r() > 0.08) notes(root + scale[i]!, at, long * step);
    at += long * step;
  }
}

export const RECIPES: Readonly<Record<string, Recipe>> = {
  'ambience.traffic': { seconds: 9, rate: 16000, db: -28, loop: true, draw(w, r) {
    noise(w, r, 'low', 190, 0.7, 1.6, (t) => 0.8 + 0.2 * Math.sin((TAU * t * 2) / 9));
    noise(w, r, 'band', 900, 0.5, 0.18, (t) => 0.6 + 0.4 * Math.sin((TAU * t * 3) / 9 + 1));
    // Cars passing somewhere.
    for (let i = 0; i < 7; i++) {
      const fx = filter(w.rate, 'band', between(r, 350, 1100), 0.9), len = between(r, 1.5, 3.5);
      add(w, between(r, 0, 9), len, (t) => fx(r() * 2 - 1) * 0.45 * hann(t, len), true);
    }
  } },
  // A radio somewhere inside a shop: saz-like plucks and a soft drum, thin and muffled.
  'ambience.shop-music': { seconds: 9.6, rate: 16000, db: -31, loop: true, draw(w, r) {
    tune(w, r, 62, 0.3, (m, at, long) => {
      note(w, at, m, long + 0.25, 0.3, 0.6, 5);
      if (long > 0.3) note(w, at + 0.15, m, 0.3, 0.18, 0.6, 9);
    });
    for (let at = 0; at < 9.6; at += 1.2) {
      hit(w, r, at, 90, 0.22, 0.45, 0.2);
      hit(w, r, at + 0.6, 180, 0.1, 0.22, 0.9);
      hit(w, r, at + 0.9, 180, 0.08, 0.15, 0.9);
    }
    const wall = filter(w.rate, 'low', 1700, 0.7), thin = filter(w.rate, 'high', 220, 0.7);
    w.samples.forEach((s, i) => (w.samples[i] = wall(thin(s))));
  } },
  'ambience.tower-wind': { seconds: 11, rate: 16000, db: -27, loop: true, draw(w, r) {
    const gust = (t: number): number => 0.6 + 0.25 * Math.sin((TAU * t) / 11) + 0.15 * Math.sin((TAU * t * 3) / 11 + 2);
    noise(w, r, 'low', 320, 0.8, 0.9, gust);
    noise(w, r, 'band', 640, 14, 0.5, (t) => gust(t) ** 3);
    noise(w, r, 'band', 1150, 22, 0.25, (t) => gust(t + 4) ** 4);
  } },
  'ambience.awning-rain': { seconds: 7, rate: 24000, db: -27, loop: true, draw(w, r) {
    noise(w, r, 'band', 2600, 0.6, 0.12);
    for (let i = 0; i < 1100; i++) {
      const f = between(r, 180, 750), g = between(r, 0.05, 0.5) ** 2;
      add(w, between(r, 0, 7), 0.035, (t) => g * Math.exp(-t * 160) * (Math.sin(TAU * f * t) + (r() - 0.5)), true);
    }
  } },
  'ambience.surf': { seconds: 12, rate: 16000, db: -26, loop: true, draw(w, r) {
    noise(w, r, 'low', 260, 0.7, 0.8);
    for (const at of [0.4, 3.1, 5.2, 8.4, 10.1]) {
      const len = between(r, 1.4, 2.4), body = filter(w.rate, 'low', 900, 0.8), foam = filter(w.rate, 'high', 1800, 0.7), g = between(r, 0.5, 1);
      add(w, at, len, (t) => {
        const n = r() * 2 - 1;
        return g * (body(n) * 2 * Math.exp(-t * 3) + foam(n) * 0.5 * hann(t - 0.15, len - 0.15));
      }, true);
    }
  } },
  // Air in a room: the city behind the walls and a fridge-like hum.
  'ambience.room': { seconds: 5, rate: 8000, db: -42, loop: true, draw(w, r) {
    noise(w, r, 'low', 160, 0.7, 1);
    add(w, 0, 5, (t) => 0.02 * Math.sin(TAU * 100 * t));
  } },
  // A seller's call: two short syllables and a long rising one. Vowels only.
  'ambience.market-cry': { seconds: 2.2, rate: 16000, db: -22, loop: false, draw(w, r) {
    const pitch = between(r, 170, 240), a = vowel(r), b = vowel(r), c = vowel(r);
    voice(w, 0.05, 0.2, () => pitch, a, 1);
    voice(w, 0.29, 0.18, () => pitch * 1.06, b, 1);
    voice(w, 0.52, 0.85, (t) => pitch * (1.33 + 0.02 * Math.sin(34 * t)), c, 1);
    voice(w, 1.45, 0.55, (t) => pitch * (1.15 - 0.15 * t), a, 0.8);
  } },
  'ambience.children': { seconds: 3, rate: 16000, db: -26, loop: false, draw(w, r) {
    for (let i = 0; i < 9; i++) {
      const f = between(r, 330, 520), up = between(r, -0.2, 0.5), len = between(r, 0.12, 0.45);
      voice(w, between(r, 0, 2.5), len, (t) => f * (1 + (up * t) / len), vowel(r), between(r, 0.3, 1));
    }
    // The ball against a wall.
    for (const at of [0.9, 2.1]) hit(w, r, at, 110, 0.14, 0.25, 0.3);
  } },
  'ambience.football': { seconds: 5.5, rate: 16000, db: -23, loop: false, draw(w, r) {
    const swell = (t: number): number => Math.min(1, t / 0.7) * Math.exp(-Math.max(0, t - 1.6) * 0.7) * Math.min(1, (5.5 - t) / 0.5);
    noise(w, r, 'band', 560, 1.2, 1.2, swell);
    noise(w, r, 'band', 1250, 2, 0.6, swell);
    for (let i = 0; i < 24; i++) voice(w, between(r, 0, 1), between(r, 1.5, 4), () => between(r, 140, 300), r() < 0.7 ? [720, 1250] : [480, 880], 0.12);
  } },
  'ambience.church-bell': { seconds: 4.5, rate: 16000, db: -24, loop: false, draw(w) {
    const f = 392;
    for (const [ratio, gain, decay] of [[0.5, 0.5, 0.5], [1, 1, 0.8], [1.19, 0.6, 1], [1.5, 0.35, 1.3], [2, 0.6, 1.5], [2.74, 0.25, 2.4], [4.07, 0.15, 3.5]] as const) {
      add(w, 0.02, 4.4, (t) => gain * Math.min(1, t / 0.004) * Math.exp(-t * decay) * Math.sin(TAU * f * ratio * t));
    }
  } },

  /* ------------------------------------------------ for the street scenes of `city-events` */
  // Davul and zurna: the heavy stroke, the thin stroke, and a reed that never stops.
  'ambience.davul-zurna': { seconds: 9.6, rate: 22050, db: -19, loop: true, draw(w, r) {
    for (let at = 0; at < 9.6; at += 1.2) {
      for (const beat of [0, 0.45, 0.6]) hit(w, r, at + beat, 68, 0.35, 1, 0.3);
      for (const beat of [0.3, 0.75, 0.9, 1.05]) hit(w, r, at + beat, 210, 0.08, 0.35, 1.2);
    }
    tune(w, r, 74, 0.15, (m, at, long) => note(w, at, m, long + 0.02, 0.17, 0.9, 0.3, 0.012));
  } },
  'ambience.street-band': { seconds: 9.6, rate: 22050, db: -22, loop: true, draw(w, r) {
    tune(w, r, 69, 0.3, (m, at, long) => note(w, at, m, long * 0.95, 0.2, 0.35, 1.2, 0.006));
    for (let at = 0; at < 9.6; at += 0.3) note(w, at, [50, 57, 55, 57][Math.round(at / 0.3) % 4]!, 0.28, 0.25, 0.5, 6);
    for (let at = 0; at < 9.6; at += 0.6) hit(w, r, at, 190, 0.09, 0.2, 1);
  } },
  // Supporters: a two-note song over claps, many throats.
  'ambience.fans': { seconds: 9.6, rate: 16000, db: -20, loop: true, draw(w, r) {
    const line = [0, 0, 3, 0, 5, 3, 0, -2];
    for (let i = 0; i < 16; i++) for (let v = 0; v < 7; v++) voice(w, i * 0.6 + between(r, 0, 0.05), i % 8 === 7 ? 0.9 : 0.5, () => hz(52 + line[i % 8]!) * between(r, 0.98, 1.03), [620, 1100], 0.14);
    for (let at = 0; at < 9.6; at += 0.6) {
      for (let v = 0; v < 6; v++) hit(w, r, at + 0.3 + between(r, 0, 0.03), 500, 0.05, 0.12, 2);
      hit(w, r, at, 70, 0.3, 0.6, 0.3);
    }
  } },
  'ambience.cheer': { seconds: 3.5, rate: 16000, db: -20, loop: false, draw(w, r) {
    const env = (t: number): number => Math.min(1, t / 0.15) * Math.exp(-t * 0.9);
    noise(w, r, 'band', 900, 0.9, 0.7, env);
    for (let i = 0; i < 16; i++) voice(w, between(r, 0, 0.3), between(r, 0.6, 2.6), () => between(r, 160, 420), vowel(r), 0.22);
    for (let i = 0; i < 90; i++) hit(w, r, between(r, 0.3, 3), 600, 0.04, between(r, 0.05, 0.14), 2.5);
  } },
  'ambience.generator': { seconds: 3, rate: 8000, db: -27, loop: true, draw(w, r) {
    for (let at = 0; at < 3; at += 1 / 25) hit(w, r, at, 75, 0.05, between(r, 0.6, 1), 0.5);
  } },
};

export function render(name: string, variant: number): Wave {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`unknown ambience sound "${name}"`);
  const tail = recipe.loop ? 0.4 : 0;
  const w: Wave = { rate: recipe.rate, samples: new Float32Array(Math.round((recipe.seconds + tail) * recipe.rate)) };
  let seed = variant * 7919 + 17;
  for (const c of name) seed = (seed * 31 + c.charCodeAt(0)) | 0;
  recipe.draw(w, random(seed));
  return { rate: w.rate, samples: level(recipe.loop ? seamless(w.samples, w.rate, tail) : w.samples, recipe.db) };
}
