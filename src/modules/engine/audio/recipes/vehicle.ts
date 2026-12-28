import { line, strike, type Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';

/** Sheet metal folding: a cloud of bent-panel modes, each squeezed again and again while the body collapses. */
export function crumple(s: Sketch, at: number, len: number, hits: number, size: number, gain: number): void {
  for (let i = 0; i < hits; i++) {
    const t = at + len * s.rng.next() ** 1.8, f = s.rng.range(170, 620) / size, k = gain * s.rng.range(0.3, 1) * Math.exp((-2.2 * (t - at)) / len);
    s.modes({ at: t, hz: [1, 1.47, 2.09, 2.83, 3.9, 5.3].map((r) => f * r * s.rng.range(0.95, 1.05)), amps: [1, 0.9, 0.7, 0.6, 0.4, 0.3], decay: s.rng.range(0.06, 0.24), damp: 0.6, gain: 0.4 * k });
    s.noise({ at: t, len: 0.05, env: strike(0.0008, 0.04), filters: [['band', s.rng.range(700, 3200), 0.8]], gain: 0.9 * k });
  }
}

/** Tempered glass: one crack, then a rain of crumbs. */
export function shatter(s: Sketch, at: number, len: number, count: number, gain: number): void {
  s.noise({ at, len: 0.07, env: strike(0.0005, 0.06), filters: [['high', 2600]], gain: 1.1 * gain });
  for (let i = 0; i < count; i++) {
    const f = s.rng.range(2600, 7800);
    s.modes({ at: at + len * s.rng.next() ** 1.7, hz: [f, f * 1.37, f * 1.93], decay: s.rng.range(0.015, 0.09), gain: 0.22 * gain * s.rng.next() ** 1.4 });
  }
}

const thud = (s: Sketch, at: number, hz: number, decay: number, gain: number): void =>
  s.tone({ at, len: decay, hz: (t) => hz * (1 - (0.45 * t) / decay), env: strike(0.0015, decay), gain });

/** Heavy door: seal, latch, body. */
function door(s: Sketch, o: { body: number; decay: number; latch: number; rattle: number }): void {
  s.noise({ len: 0.05, env: strike(0.012, 0.035), filters: [['band', 900, 0.8]], gain: 0.25 });
  s.modes({ at: 0.035, hz: [o.body, o.body * 1.6, o.body * 2.35, o.body * 3.6], amps: [1, 0.7, 0.45, 0.25], decay: o.decay, gain: 1 });
  s.noise({ at: 0.035, len: 0.09, env: strike(0.0012, 0.07), filters: [['band', 420, 0.7]], gain: 3 });
  for (const dt of [0.03, 0.052]) s.modes({ at: dt, hz: [o.latch, o.latch * 1.52, o.latch * 2.2], decay: 0.03, gain: 0.3 });
  for (let i = 0; i < o.rattle; i++) s.modes({ at: 0.06 + s.rng.next() * 0.14, hz: [s.rng.range(900, 2600)], decay: 0.03, gain: 0.08 });
}

export const vehicle: RecipeBook = {
  'crash.light': { seconds: 0.7, level: -19, variants: 4, draw(s) {
    thud(s, 0, 125, 0.12, 0.8);
    crumple(s, 0, 0.12, 5, 0.8, 0.8);
    s.noise({ len: 0.05, env: strike(0.001, 0.04), filters: [['band', 850, 0.7]], gain: 1 });
  } },
  'crash.medium': { seconds: 1.4, level: -13, variants: 3, draw(s) {
    thud(s, 0, 92, 0.24, 1.3);
    crumple(s, 0, 0.36, 17, 1, 1);
    s.noise({ len: 0.2, env: strike(0.001, 0.16), filters: [['band', 600, 0.5]], gain: 1.5 });
    shatter(s, 0.05, 0.6, 22, 0.35);
  } },
  'crash.heavy': { seconds: 2.6, level: -9, variants: 3, draw(s) {
    thud(s, 0, 72, 0.4, 1.8);
    crumple(s, 0, 0.7, 40, 1.2, 1.2);
    s.noise({ len: 0.45, env: strike(0.001, 0.36), filters: [['low', 1500]], gain: 1.8 });
    shatter(s, 0.06, 1.3, 90, 0.7);
    // A hubcap or a bumper keeps rolling.
    for (let i = 0, at = 0.9; i < 9; i++, at += 0.17 * 0.86 ** i) s.modes({ at, hz: [760, 1240, 2130, 3350], decay: 0.16, gain: 0.24 * 0.84 ** i });
  } },
  // Only recorded; `live/road.ts` plays it as fast as the car slides.
  'crash.scrape': { seconds: 3.2, level: -18, loop: true },
  'crash.glass': { seconds: 1.6, level: -17, variants: 3, draw: (s) => shatter(s, 0.002, 1.2, 110, 1) },

  'vehicle.door-open': { seconds: 0.45, level: -36, variants: 2, draw(s) {
    for (const [at, f] of [[0.005, 1500], [0.06, 1050]] as const) s.modes({ at, hz: [f, f * 1.6, f * 2.7], decay: 0.04, gain: 0.6 });
    s.noise({ at: 0.01, len: 0.06, env: strike(0.002, 0.05), filters: [['band', 700, 0.8]], gain: 0.8 });
    s.noise({ at: 0.08, len: 0.3, env: (t) => Math.sin((Math.PI * t) / 0.3), filters: [['band', 380, 2.5]], gain: 0.2 });
  } },
  'vehicle.door-close': { seconds: 0.55, level: -32, variants: 3 },
  'vehicle.door-heavy': { seconds: 0.7, level: -31, variants: 2, draw: (s) => door(s, { body: 61, decay: 0.24, latch: 850, rattle: 9 }) },
  // Compressed air, folding leaves, rubber edges meet.
  'vehicle.bus-door': { seconds: 2, level: -29, draw(s) {
    s.noise({ len: 0.55, env: line([0, 0], [0.02, 1], [0.35, 0.5], [0.55, 0]), sweep: { kind: 'band', hz: (t) => 5200 - 3400 * t, q: 0.6 }, gain: 0.7 });
    s.noise({ at: 0.3, len: 1.1, env: (t) => Math.sin((Math.PI * t) / 1.1) * (0.7 + 0.3 * Math.sin(t * 60)), filters: [['band', 520, 1.4]], gain: 0.35 });
    s.modes({ at: 1.38, hz: [96, 152, 240, 410], decay: 0.16, gain: 0.8 });
    s.noise({ at: 1.4, len: 0.35, env: strike(0.004, 0.3), filters: [['high', 3000]], gain: 0.35 });
  } },
  'vehicle.air-brake': { seconds: 1.5, level: -27 },
  'vehicle.starter': { seconds: 1.18, level: -31 },
  'vehicle.gear': { seconds: 0.75, level: -39, variants: 4 },
  // Valves in an oil bath: hardly more than a nudge.
  'vehicle.gear-soft': { seconds: 0.25, level: -42, variants: 3, draw(s) {
    s.noise({ len: 0.03, env: strike(0.003, 0.02), filters: [['band', 900, 0.8]], gain: 0.25 });
    thud(s, 0.03, 92 * s.rng.range(0.95, 1.05), 0.12, 0.9);
  } },
  // Dog rings slam home, the interrupted ignition cracks in the pipe.
  'vehicle.gear-race': { seconds: 0.36, level: -32, variants: 4, draw(s) {
    s.modes({ hz: [640, 1390, 2280, 3100], amps: [1, 0.7, 0.35, 0.15], decay: 0.03, gain: 0.7 });
    s.noise({ len: 0.02, env: strike(0.0006, 0.015), filters: [['band', 1700, 0.7]], gain: 1 });
    thud(s, 0.003, 165, 0.07, 1);
    const at = s.rng.range(0.055, 0.075);
    s.noise({ at, len: 0.16, env: strike(0.001, 0.09), filters: [['low', 1300], ['peak', 280, 1, 8]], gain: 1.1 });
  } },
  // The lever of a truck works on valves: clunk, then the air leaves the cylinder.
  'vehicle.gear-air': { seconds: 0.95, level: -34, variants: 3, draw(s) {
    s.modes({ hz: [230, 470, 980], amps: [1, 0.7, 0.3], decay: 0.05, gain: 0.6 });
    thud(s, 0.004, 95, 0.12, 1);
    s.noise({ at: 0.09, len: 0.7, env: strike(0.006, s.rng.range(0.3, 0.5)), filters: [['high', 1800], ['low', 7000]], gain: 0.5 });
    s.noise({ at: 0.32, len: 0.08, env: strike(0.004, 0.06), filters: [['band', 190, 0.8]], gain: 1 });
  } },
  'vehicle.handbrake': { seconds: 0.66, level: -34 },
  'vehicle.backfire': { seconds: 0.55, level: -29, variants: 4, draw(s) {
    for (let i = 0, at = 0; i < s.rng.int(1, 3); i++, at += s.rng.range(0.05, 0.12)) {
      s.noise({ at, len: 0.18, env: strike(0.0006, 0.12), filters: [['low', 1400], ['peak', 320, 1, 7]], gain: 1.2 / (i + 1) });
      thud(s, at, 145, 0.09, 1 / (i + 1));
    }
  } },
  'vehicle.blowoff': { seconds: 0.6, level: -34, variants: 2, draw(s) {
    s.noise({ len: 0.5, env: strike(0.012, 0.42), sweep: { kind: 'band', hz: (t) => 5200 - 5200 * t, q: 1.3 }, gain: 1 });
  } },
  'vehicle.bicycle-bell': { seconds: 1.3, level: -23, variants: 2, draw(s) {
    for (let i = 0; i < 6; i++) s.modes({ at: 0.005 + i * 0.055, hz: [2140, 2163, 4720, 7810], amps: [1, 0.8, 0.5, 0.2], decay: 0.9, damp: 0.8, gain: i ? 0.5 : 0.8 });
  } },
  'vehicle.reverse-beep': { seconds: 1.2, level: -33, loop: true, draw(s) {
    s.tone({ at: 0.05, len: 0.45, hz: 980, env: (t) => Math.min(1, t / 0.02, (0.45 - t) / 0.03), harmonics: [1, 0, 0.12], gain: 1 });
  } },
  // Two short soft chirps, then a pause: tells the neighbours, wakes nobody.
  'vehicle.alarm': { seconds: 1.6, level: -36, loop: true, draw(s) {
    for (const at of [0.05, 0.27]) s.tone({ at, len: 0.13, hz: (t) => 1050 + 2600 * t, env: (t) => Math.sin((Math.PI * t) / 0.13) ** 0.7, harmonics: [1, 0.15], gain: 1 });
  } },
  // Relay click-clack, 90 per minute.
  'vehicle.indicator': { seconds: 0.68, level: -41, loop: true, draw(s) {
    s.modes({ at: 0.02, hz: [2050, 3300, 5200], decay: 0.016, gain: 1 });
    s.modes({ at: 0.36, hz: [1580, 2650, 4400], decay: 0.018, gain: 0.8 });
  } },

  // Bronze gong of the red tram: strike note, hum and the slow beat of two nearly equal modes.
  'rail.tram-bell': { seconds: 2.6, level: -16, variants: 2, draw(s) {
    const n = s.rng.int(2, 3);
    for (let i = 0; i < n; i++) s.modes({ at: 0.004 + i * 0.27, hz: [742, 747, 1486, 1980, 2790, 3930, 5240], amps: [1, 0.7, 0.8, 0.5, 0.45, 0.3, 0.15], decay: 2.1, damp: 0.9, gain: 0.7 });
    for (let i = 0; i < n; i++) s.noise({ at: 0.003 + i * 0.27, len: 0.012, env: strike(0.0004, 0.01), filters: [['band', 3100, 0.8]], gain: 0.8 });
  } },
  'rail.door-chime': { seconds: 1.8, level: -25, draw(s) {
    for (const [at, hz] of [[0, 1047], [0.32, 831], [0.64, 659]] as const) s.tone({ at, len: 0.95, hz, env: strike(0.004, 0.85), harmonics: [1, 0.12, 0.2, 0.03] });
  } },
  // Flange against the rail in a tight curve: unstable, almost pure high tones.
  'rail.squeal': { seconds: 5, level: -22, loop: true, draw(s) {
    for (const [hz, cycles, phase] of [[2260, 3, 0], [3480, 4, 2], [5130, 5, 4]] as const) {
      // Whole numbers of periods in the loop keep the phase continuous.
      const f = Math.round(hz * 5) / 5, wave = new Float32Array(s.length);
      for (let i = 0; i < wave.length; i++) {
        const t = i / s.rate, a = Math.max(0, 0.45 + 0.55 * Math.sin((2 * Math.PI * cycles * t) / 5 + phase));
        wave[i] = a * a * Math.sin(2 * Math.PI * f * t + 4 * Math.sin((2 * Math.PI * 7 * t) / 5));
      }
      s.add(wave, 0, 1300 / hz);
    }
    s.bed({ filters: [['band', 2700, 1.2]], gain: 0.25 });
  } },
};
