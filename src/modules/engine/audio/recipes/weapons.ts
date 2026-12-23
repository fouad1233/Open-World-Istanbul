import { strike, type Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';
import { shatter } from './vehicle.ts';
import { bubbles } from './steps.ts';

/** Supersonic crack, muzzle blast, the street answering. */
function shot(s: Sketch, o: { crack: number; blast: number; body: number; len: number; tail: number; mech?: number }): void {
  s.noise({ len: 0.02, env: strike(0.0002, 0.012), filters: [['high', 1500]], gain: 1.6 * o.crack });
  s.noise({ len: o.len, env: strike(0.0005, o.len * 0.8), sweep: { kind: 'low', hz: (t) => 400 + o.blast * Math.exp(-t * 26), q: 0.6 }, gain: 2.4 });
  s.tone({ len: o.len, hz: (t) => o.body * (0.45 + 0.55 * Math.exp(-t * 18)), env: strike(0.001, o.len * 0.7), gain: 1.3 });
  for (let i = 0; i < 6; i++) s.noise({ at: s.rng.range(0.03, 0.2), len: o.tail, env: strike(0.01, o.tail), filters: [['band', s.rng.range(350, 1400), 0.6]], gain: 0.2 });
  if (o.mech) s.modes({ at: 0.045, hz: [2350, 3700, 5600], decay: 0.05, gain: o.mech });
}
const click = (s: Sketch, at: number, hz: number, gain: number, decay = 0.035): void => {
  s.modes({ at, hz: [hz, hz * 1.57, hz * 2.6, hz * 4.1], decay, gain });
  s.noise({ at, len: 0.014, env: strike(0.0004, 0.011), filters: [['band', hz * 1.6, 0.8]], gain: gain * 1.2 });
};

export const weapons: RecipeBook = {
  'weapon.pistol': { seconds: 0.8, level: -11, variants: 3, draw: (s) => shot(s, { crack: 1, blast: 6500, body: 190, len: 0.17, tail: 0.45, mech: 0.12 }) },
  'weapon.smg': { seconds: 0.55, level: -12, variants: 4, draw: (s) => shot(s, { crack: 0.9, blast: 7500, body: 230, len: 0.11, tail: 0.3, mech: 0.2 }) },
  'weapon.rifle': { seconds: 1.2, level: -9, variants: 3, draw: (s) => shot(s, { crack: 1.5, blast: 8500, body: 150, len: 0.24, tail: 0.8, mech: 0.08 }) },
  'weapon.shotgun': { seconds: 1.4, level: -8, variants: 3, draw(s) {
    shot(s, { crack: 0.8, blast: 5200, body: 105, len: 0.36, tail: 0.7 });
    click(s, 0.62, 620, 0.16);
    click(s, 0.8, 780, 0.2);
  } },
  'weapon.launcher': { seconds: 1.8, level: -12, draw(s) {
    shot(s, { crack: 0.3, blast: 1600, body: 82, len: 0.45, tail: 0.6 });
    s.noise({ at: 0.06, len: 1.6, env: strike(0.08, 1.3), sweep: { kind: 'band', hz: (t) => 2600 * Math.exp(-t * 1.1), q: 0.6 }, gain: 0.9 });
  } },
  'weapon.thrown': { seconds: 0.4, level: -29, variants: 2, draw: (s) => whoosh(s, 0.34, 900, 1) },
  'weapon.melee': { seconds: 0.35, level: -27, variants: 3, draw: (s) => whoosh(s, 0.26, 1500 * s.rng.range(0.9, 1.15), 1) },
  'weapon.reload': { seconds: 1.3, level: -25, variants: 2, draw(s) {
    click(s, 0.03, 900, 0.5);
    s.noise({ at: 0.07, len: 0.16, env: (t) => Math.sin((Math.PI * t) / 0.16), filters: [['band', 2100, 1]], gain: 0.25 });
    click(s, 0.62, 540, 0.8, 0.06);
    click(s, 0.65, 1300, 0.5);
    s.noise({ at: 0.9, len: 0.09, env: (t) => t / 0.09, filters: [['band', 2600, 1]], gain: 0.4 });
    click(s, 1.0, 1050, 0.9, 0.06);
  } },
  'weapon.empty': { seconds: 0.12, level: -31, variants: 2, draw: (s) => click(s, 0.002, 2300 * s.rng.range(0.96, 1.05), 1, 0.02) },
  // Blast wave, fireball, debris coming down.
  'weapon.explosion': { seconds: 4.2, level: -7, stereo: true, variants: 3, draw(s) {
    s.noise({ len: 0.03, env: strike(0.0003, 0.02), filters: [['high', 900]], gain: 1.6 });
    s.tone({ len: 1.1, hz: (t) => 31 + 75 * Math.exp(-t * 9), env: strike(0.002, 0.95), gain: 2 });
    s.noise({ len: 2.4, env: strike(0.002, 1.7), sweep: { kind: 'low', hz: (t) => 130 + 4200 * Math.exp(-t * 6), q: 0.6 }, gain: 2.6 });
    s.noise({ at: 0.12, len: 3.9, colour: 'brown', env: strike(0.15, 3.3), filters: [['low', 380]], gain: 1.5 });
    for (let i = 0; i < 70; i++) {
      const f = s.rng.range(500, 3200), at = 0.5 + 2.9 * s.rng.next();
      s.modes({ at, hz: [f, f * 1.6, f * 2.5], decay: s.rng.range(0.02, 0.09), gain: 0.16 * s.rng.next() * Math.exp(-(at - 0.5) * 0.7), pan: s.rng.range(-1, 1) });
    }
  } },
  // Passes the ear at 1 m with 350 m/s: a short chirp that falls.
  'weapon.whizz': { seconds: 0.3, level: -22, variants: 4, draw(s) {
    const f = s.rng.range(0.85, 1.2);
    s.noise({ len: 0.02, env: strike(0.0003, 0.01), filters: [['high', 2500]], gain: 0.8 });
    s.noise({ len: 0.26, env: (t) => Math.exp(-(((t - 0.05) / 0.045) ** 2)), sweep: { kind: 'band', hz: (t) => f * (1900 + 3300 / (1 + Math.exp((t - 0.05) * 90))), q: 5 }, gain: 2.4 });
  } },

  'impact.stone': { seconds: 0.5, level: -20, variants: 4, draw(s) {
    s.noise({ len: 0.03, env: strike(0.0003, 0.02), filters: [['band', 3400, 0.6]], gain: 1.6 });
    s.modes({ hz: [410, 980, 2300], decay: 0.04, gain: 0.6 });
    for (let i = 0; i < 12; i++) s.noise({ at: 0.03 + 0.34 * s.rng.next(), len: 0.01, env: strike(0.0004, 0.008), filters: [['band', s.rng.range(2000, 6000), 1.5]], gain: 0.4 * s.rng.next() });
    // Every other bullet sings away.
    if (s.rng.chance(0.5)) s.tone({ at: 0.012, len: 0.4, hz: (t) => 2900 - 2700 * t, env: strike(0.02, 0.34), harmonics: [1, 0.3, 0.2], noise: 0.05, gain: 0.14 });
  } },
  'impact.metal': { seconds: 0.7, level: -18, variants: 4, draw(s) {
    const f = s.rng.range(520, 940);
    s.modes({ hz: [1, 1.59, 2.31, 3.37, 4.6, 6.2].map((r) => f * r), decay: 0.45, damp: 0.7, gain: 0.8 });
    s.noise({ len: 0.02, env: strike(0.0002, 0.012), filters: [['high', 2400]], gain: 1.2 });
  } },
  'impact.wood': { seconds: 0.35, level: -21, variants: 3, draw(s) {
    s.modes({ hz: [235, 420, 690, 1130].map((f) => f * s.rng.range(0.9, 1.12)), decay: 0.09, gain: 1 });
    s.noise({ len: 0.05, env: strike(0.0004, 0.035), filters: [['band', 1700, 0.7]], gain: 2.4 });
  } },
  'impact.dirt': { seconds: 0.35, level: -24, variants: 3, draw(s) {
    s.noise({ len: 0.14, env: strike(0.002, 0.11), filters: [['band', 480, 0.6]], gain: 1.4 });
    s.noise({ at: 0.03, len: 0.28, env: strike(0.03, 0.24), filters: [['band', 2600, 0.6]], gain: 0.3 });
  } },
  'impact.glass': { seconds: 0.9, level: -19, variants: 3, draw: (s) => shatter(s, 0.001, 0.6, 34, 1) },
  'impact.water': { seconds: 0.6, level: -22, variants: 3, draw(s) {
    s.noise({ len: 0.3, env: strike(0.003, 0.24), filters: [['band', 1500, 0.6]], gain: 1 });
    bubbles(s, 0.03, 0.3, 12, 0.4, [500, 2400]);
  } },
  'impact.body': { seconds: 0.25, level: -24, variants: 3, draw(s) {
    s.tone({ len: 0.1, hz: (t) => 170 - 700 * t, env: strike(0.001, 0.08), gain: 1 });
    s.noise({ len: 0.08, env: strike(0.001, 0.06), filters: [['band', 750, 0.8]], gain: 3.5 });
  } },
};

function whoosh(s: Sketch, len: number, hz: number, gain: number): void {
  s.noise({ len, env: (t) => Math.sin((Math.PI * t) / len) ** 2, sweep: { kind: 'band', hz: (t) => hz * (0.6 + 1.1 * Math.sin((Math.PI * t) / len)), q: 1.4 }, gain });
}
