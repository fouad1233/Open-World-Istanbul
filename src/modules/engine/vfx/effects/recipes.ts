import type { AmbientVfxId } from '@contracts/ext/vfx.ts';
import type { VfxId } from '@contracts';
import type { StyleId } from '../particles/styles.ts';

type Range = readonly [number, number];

/** One group of equal particles inside an effect. Metres, seconds; everything scales with the `scale` of the call. */
export interface Layer {
  style: StyleId;
  /** Burst: particles at once. Emitter: particles per second. */
  count: number;
  life: Range;
  /** Factor on the size in the style. */
  size: Range;
  speed: Range;
  /** 0 = straight along the direction of the effect, 1 = everywhere. */
  spread: number;
  /** Extra speed upwards. */
  lift?: Range;
  /** Start inside a ball of this radius. `flat` presses the ball onto the ground. */
  radius?: number;
  flat?: boolean;
  /** Metres above the point. */
  above?: number;
  /** Seconds until birth. */
  delay?: Range;
  /** Start speed only sideways, as a ring. */
  ring?: boolean;
  /** Takes the colour given by the caller; without one, one of these. */
  colors?: readonly string[];
  tinted?: boolean;
}

export interface Glow {
  color: string;
  /** Candela at scale 1. */
  intensity: number;
  range: number;
  /** Burst: seconds until dark. Emitter: burns, with this much flicker 0..1. */
  seconds: number;
  flicker: number;
  above: number;
}

export interface Recipe {
  layers: readonly Layer[];
  /** Nobody notices it beyond this distance (metres, scale 1). */
  reach: number;
  glow?: Glow;
  /** Emitter: works only for `seconds` out of `every`. */
  pulse?: { every: number; seconds: number };
  /** Leaves a mark on the ground. */
  mark?: { kind: 'scorch' | 'blood'; size: number };
  /** Burning pieces that drag smoke behind them. */
  comets?: number;
}

const PARTY = ['#e63946', '#f4b400', '#1d9a6c', '#2a6fdb', '#e76ab5', '#f2f2f2', '#ff7a1a'] as const;
const AUTUMN = ['#ffffff', '#ffd9a0', '#d8ff9a', '#ff9d6b', '#c8a07a'] as const;

export const BURSTS: Record<VfxId, Recipe> = {
  smoke: { reach: 500, layers: [{ style: 'smoke', count: 12, life: [2.2, 4.5], size: [0.7, 1.2], speed: [0.3, 1.6], spread: 0.9, radius: 0.35, delay: [0, 0.25] }] },
  'engine-smoke': { reach: 350, layers: [{ style: 'engine', count: 8, life: [1.4, 2.8], size: [0.8, 1.3], speed: [0.5, 1.4], spread: 0.4, radius: 0.2, delay: [0, 0.3], tinted: true, colors: ['#e9ebee'] }] },
  exhaust: { reach: 90, layers: [{ style: 'exhaust', count: 9, life: [0.5, 1.2], size: [0.8, 1.4], speed: [1.2, 3], spread: 0.12, radius: 0.03, delay: [0, 0.12], tinted: true, colors: ['#ffffff'] }] },
  dust: { reach: 220, layers: [{ style: 'dust', count: 14, life: [0.9, 2.2], size: [0.6, 1.1], speed: [0.8, 3], spread: 0.55, radius: 0.25, flat: true, tinted: true, colors: ['#ffffff'] }] },
  'tire-smoke': { reach: 260, layers: [{ style: 'tire', count: 7, life: [1, 2.4], size: [0.6, 1], speed: [0.4, 1.8], spread: 0.6, radius: 0.15, delay: [0, 0.15], tinted: true, colors: ['#ffffff'] }] },
  sparks: {
    reach: 160, glow: { color: '#ffb257', intensity: 14, range: 5, seconds: 0.12, flicker: 0, above: 0.1 },
    layers: [
      { style: 'spark', count: 34, life: [0.35, 1.3], size: [0.7, 1.4], speed: [2, 8.5], spread: 0.42, lift: [0, 2] },
      { style: 'flash', count: 1, life: [0.07, 0.09], size: [0.3, 0.4], speed: [0, 0], spread: 0 },
    ],
  },
  explosion: {
    reach: 2500, glow: { color: '#ffa04a', intensity: 9000, range: 60, seconds: 1.5, flicker: 0.25, above: 2.2 }, mark: { kind: 'scorch', size: 6 }, comets: 7,
    layers: [
      { style: 'flash', count: 1, life: [0.16, 0.16], size: [9, 9], speed: [0, 0], spread: 0, above: 1.2 },
      { style: 'fireball', count: 34, life: [1, 2.3], size: [2.6, 4.2], speed: [4, 14], spread: 0.88, lift: [0.5, 4], radius: 0.6, above: 0.8, delay: [0, 0.07] },
      { style: 'fireball', count: 18, life: [1.5, 2.8], size: [2.2, 3.4], speed: [1, 5], spread: 0.3, lift: [4, 10], radius: 0.6, above: 1, delay: [0.04, 0.22] },
      { style: 'column', count: 66, life: [4.5, 10], size: [1.9, 3.2], speed: [0.2, 1.8], spread: 0.8, lift: [1.2, 6], radius: 1.4, above: 1.2, delay: [0.2, 2.6] },
      { style: 'column', count: 22, life: [2.5, 5], size: [1.1, 1.9], speed: [0.4, 1.8], spread: 0.8, lift: [0, 0.8], radius: 1.7, above: 0.5, delay: [0.5, 3.4] },
      { style: 'dust', count: 30, life: [1.2, 3], size: [1.3, 2.2], speed: [7, 13], spread: 0.1, ring: true, lift: [0.2, 1.3], radius: 0.7, flat: true, above: 0.25 },
      { style: 'spark', count: 70, life: [0.7, 2.4], size: [1.5, 3], speed: [6, 19], spread: 0.8, lift: [1, 7], above: 0.6 },
      { style: 'ember', count: 36, life: [1.6, 4.5], size: [1, 2], speed: [2, 7], spread: 0.8, lift: [2, 5], radius: 1, above: 1, delay: [0.1, 0.8] },
      { style: 'wreck', count: 26, life: [7, 13], size: [0.09, 0.42], speed: [4, 13], spread: 0.75, lift: [3, 8.5], above: 0.6 },
      { style: 'rubble', count: 26, life: [5, 11], size: [0.04, 0.16], speed: [4, 12], spread: 0.8, lift: [2, 8], above: 0.3 },
    ],
  },
  fire: {
    reach: 500, glow: { color: '#ff8a35', intensity: 90, range: 14, seconds: 1.4, flicker: 0.35, above: 0.8 },
    layers: [
      { style: 'flame', count: 14, life: [0.5, 1.1], size: [0.9, 1.7], speed: [0.2, 0.9], spread: 0.3, radius: 0.35, flat: true, delay: [0, 0.7] },
      { style: 'soot', count: 6, life: [1.6, 3], size: [0.8, 1.2], speed: [0.3, 1], spread: 0.3, radius: 0.3, above: 1.1, delay: [0.2, 0.9] },
      { style: 'ember', count: 10, life: [0.8, 2.2], size: [0.6, 1.1], speed: [0.5, 1.8], spread: 0.5, radius: 0.3, above: 0.4, delay: [0, 0.8] },
    ],
  },
  splash: {
    reach: 350,
    layers: [
      { style: 'splash', count: 13, life: [0.5, 0.95], size: [0.8, 1.35], speed: [1.6, 3.4], spread: 0.3, radius: 0.3, flat: true },
      { style: 'drops', count: 9, life: [0.6, 1.05], size: [0.6, 1.1], speed: [2.4, 4.8], spread: 0.35, radius: 0.2, flat: true },
      { style: 'drop', count: 90, life: [1.4, 1.9], size: [0.5, 1.5], speed: [2, 6.2], spread: 0.36, radius: 0.25, flat: true },
      { style: 'haze', count: 7, life: [0.9, 1.9], size: [0.5, 0.9], speed: [0.7, 2], spread: 0.6, radius: 0.35, above: 0.2 },
    ],
  },
  spray: {
    reach: 400,
    layers: [
      { style: 'haze', count: 8, life: [0.8, 1.8], size: [0.5, 1.1], speed: [1.2, 3], spread: 0.35, radius: 0.3 },
      { style: 'drops', count: 6, life: [0.6, 1.1], size: [0.5, 1], speed: [1.6, 3.6], spread: 0.3, radius: 0.2 },
      { style: 'drop', count: 22, life: [1, 1.6], size: [0.4, 1.1], speed: [1.8, 5], spread: 0.32, radius: 0.2 },
    ],
  },
  blood: {
    reach: 70,
    layers: [
      { style: 'bloodmist', count: 4, life: [0.25, 0.5], size: [0.7, 1.2], speed: [0.5, 1.6], spread: 0.35, radius: 0.03 },
      { style: 'blooddrop', count: 14, life: [0.9, 1.3], size: [0.6, 1.5], speed: [0.8, 3.2], spread: 0.32, lift: [0, 0.9] },
    ],
  },
  debris: {
    reach: 180,
    layers: [
      { style: 'rubble', count: 20, life: [4, 8], size: [0.03, 0.13], speed: [1.5, 6], spread: 0.55, lift: [0.5, 3], radius: 0.15, tinted: true, colors: ['#ffffff', '#cfc4b4', '#e8ddd0'] },
      { style: 'dust', count: 6, life: [0.7, 1.7], size: [0.4, 0.8], speed: [0.5, 1.8], spread: 0.7, radius: 0.15 },
    ],
  },
  muzzle: {
    reach: 300, glow: { color: '#ffc273', intensity: 55, range: 10, seconds: 0.06, flicker: 0, above: 0 },
    layers: [
      { style: 'jet', count: 2, life: [0.04, 0.055], size: [0.7, 1.1], speed: [10, 18], spread: 0.03 },
      { style: 'muzzle', count: 1, life: [0.04, 0.055], size: [0.3, 0.45], speed: [0, 0], spread: 0 },
      { style: 'flash', count: 1, life: [0.05, 0.05], size: [0.24, 0.3], speed: [2, 3], spread: 0 },
      { style: 'spark', count: 6, life: [0.05, 0.16], size: [0.4, 0.8], speed: [8, 22], spread: 0.14 },
      { style: 'gunsmoke', count: 4, life: [0.4, 1], size: [0.7, 1.1], speed: [1, 4.5], spread: 0.12, delay: [0.01, 0.05] },
    ],
  },
  steam: { reach: 90, layers: [{ style: 'steam', count: 8, life: [1, 2], size: [0.7, 1.3], speed: [0.2, 0.7], spread: 0.3, radius: 0.1, delay: [0, 0.35] }] },
  leaves: { reach: 90, layers: [{ style: 'leaf', count: 24, life: [6, 11], size: [0.7, 1.25], speed: [0.6, 2.6], spread: 0.75, lift: [0.4, 1.8], radius: 0.9, tinted: true, colors: AUTUMN }] },
  confetti: { reach: 140, layers: [{ style: 'confetto', count: 130, life: [6, 11], size: [0.7, 1.3], speed: [4, 12], spread: 0.26, delay: [0, 0.08], tinted: true, colors: PARTY }] },
  glass: {
    reach: 130,
    layers: [
      { style: 'shard', count: 70, life: [5, 9], size: [0.015, 0.075], speed: [0.8, 4.2], spread: 0.45, lift: [0, 1.4], radius: 0.28 },
      { style: 'gunsmoke', count: 2, life: [0.4, 0.7], size: [0.5, 0.7], speed: [0.2, 0.8], spread: 0.6, radius: 0.15 },
    ],
  },
};

/** A wave that breaks against a quay. */
export const WAVE: Recipe = {
  reach: 260,
  layers: [
    { style: 'splash', count: 7, life: [0.8, 1.3], size: [1.3, 2.4], speed: [3.5, 6.5], spread: 0.16, radius: 1.1, flat: true },
    { style: 'drops', count: 9, life: [0.9, 1.5], size: [1, 2], speed: [4, 7.5], spread: 0.18, radius: 1, flat: true },
    { style: 'haze', count: 7, life: [1.2, 2.6], size: [0.9, 1.6], speed: [2.5, 5], spread: 0.2, radius: 1 },
    { style: 'drop', count: 34, life: [1.2, 2.2], size: [0.7, 1.8], speed: [3, 8], spread: 0.2, radius: 1 },
  ],
};

/** Behind one wheel on a wet road: 'spray' over land. It stays where it was born, so the car draws it out into a trail. */
export const ROAD_SPRAY: Recipe = {
  reach: 120,
  layers: [
    { style: 'roadmist', count: 11, life: [0.4, 0.9], size: [0.7, 1.2], speed: [0.4, 1.6], spread: 0.7, lift: [0.2, 0.9], radius: 0.18, flat: true, above: 0.1 },
    { style: 'drop', count: 45, life: [0.3, 0.6], size: [0.5, 1], speed: [1.2, 3.2], spread: 0.55, lift: [0.4, 1.8], radius: 0.15, flat: true, above: 0.05 },
  ],
};

/** In the air of a park, against the evening or morning sun. */
export const MOTES: Recipe = {
  reach: 30,
  layers: [{ style: 'mote', count: 40, life: [3, 6], size: [0.6, 1.6], speed: [0.02, 0.15], spread: 1, radius: 4.5 }],
};

type Lasting = VfxId | AmbientVfxId;

/** `count` is particles per second. A kind that is not listed repeats its burst once per second, spread evenly. */
const LASTING: Partial<Record<Lasting, Recipe>> = {
  smoke: { reach: 900, layers: [{ style: 'smoke', count: 9, life: [3, 6.5], size: [0.8, 1.4], speed: [0.4, 1.2], spread: 0.35, radius: 0.25 }] },
  'engine-smoke': { reach: 350, layers: [{ style: 'engine', count: 24, life: [1.5, 3.2], size: [0.75, 1.35], speed: [0.6, 1.5], spread: 0.3, radius: 0.22, tinted: true, colors: ['#e9ebee'] }] },
  exhaust: { reach: 70, layers: [{ style: 'exhaust', count: 13, life: [0.5, 1.3], size: [0.7, 1.2], speed: [0.6, 1.6], spread: 0.1, radius: 0.02, tinted: true, colors: ['#ffffff'] }] },
  dust: { reach: 260, layers: [{ style: 'dust', count: 16, life: [1, 2.6], size: [0.7, 1.3], speed: [0.4, 1.8], spread: 0.6, radius: 0.3, flat: true, tinted: true, colors: ['#ffffff'] }] },
  'tire-smoke': { reach: 300, layers: [{ style: 'tire', count: 26, life: [1.1, 2.7], size: [0.7, 1.15], speed: [0.3, 1.6], spread: 0.6, radius: 0.14, tinted: true, colors: ['#ffffff'] }] },
  sparks: {
    reach: 200, glow: { color: '#ffb257', intensity: 8, range: 5, seconds: 0, flicker: 0.8, above: 0.1 },
    layers: [{ style: 'spark', count: 110, life: [0.3, 1], size: [0.6, 1.2], speed: [2, 7], spread: 0.22, radius: 0.04 }],
  },
  fire: {
    reach: 700, glow: { color: '#ff8a35', intensity: 90, range: 14, seconds: 0, flicker: 0.35, above: 0.9 },
    layers: [
      { style: 'flame', count: 24, life: [0.5, 1.15], size: [0.9, 1.75], speed: [0.2, 1], spread: 0.25, radius: 0.36, flat: true },
      { style: 'soot', count: 13, life: [2, 4.5], size: [0.75, 1.4], speed: [0.6, 1.5], spread: 0.25, radius: 0.25, above: 1.4 },
      { style: 'ember', count: 11, life: [0.8, 2.6], size: [0.6, 1.1], speed: [0.6, 2], spread: 0.4, radius: 0.3, above: 0.5 },
    ],
  },
  splash: { reach: 300, layers: BURSTS.splash.layers.map((l) => ({ ...l, count: l.count * 1.6 })) },
  spray: {
    reach: 400,
    layers: [
      { style: 'haze', count: 20, life: [0.8, 1.9], size: [0.5, 1.1], speed: [1.4, 3.2], spread: 0.3, radius: 0.25 },
      { style: 'drops', count: 14, life: [0.6, 1.1], size: [0.5, 1], speed: [1.8, 3.8], spread: 0.26, radius: 0.18 },
      { style: 'drop', count: 40, life: [1, 1.6], size: [0.4, 1.1], speed: [2, 5], spread: 0.28, radius: 0.18 },
    ],
  },
  steam: { reach: 60, layers: [{ style: 'steam', count: 5, life: [1, 2.1], size: [0.7, 1.3], speed: [0.15, 0.4], spread: 0.18, radius: 0.05 }] },
  leaves: { reach: 80, layers: [{ style: 'leaf', count: 3, life: [6, 12], size: [0.7, 1.25], speed: [0.2, 1.4], spread: 0.8, radius: 2.5, tinted: true, colors: AUTUMN }] },
  confetti: { reach: 140, layers: [{ style: 'confetto', count: 60, life: [6, 11], size: [0.7, 1.3], speed: [2, 6], spread: 0.35, radius: 0.5, tinted: true, colors: PARTY }] },

  fountain: {
    reach: 220,
    layers: [
      { style: 'drop', count: 190, life: [1.35, 1.5], size: [0.8, 1.6], speed: [5.7, 6.4], spread: 0.045 },
      { style: 'drops', count: 26, life: [0.95, 1.25], size: [0.28, 0.5], speed: [5.3, 6.2], spread: 0.035 },
      { style: 'splash', count: 10, life: [0.3, 0.5], size: [0.25, 0.4], speed: [0.5, 1], spread: 0.4, radius: 0.55, flat: true },
      { style: 'haze', count: 4, life: [0.8, 1.6], size: [0.3, 0.6], speed: [0.2, 0.8], spread: 0.6, radius: 0.4, above: 0.4 },
    ],
  },
  chimney: { reach: 700, layers: [{ style: 'smoke', count: 8, life: [4.5, 9], size: [0.5, 1.05], speed: [0.5, 1.1], spread: 0.1, radius: 0.08, tinted: true, colors: ['#f4f5f7'] }] },
  fireflies: { reach: 70, layers: [{ style: 'firefly', count: 4.5, life: [2.2, 5], size: [0.8, 1.3], speed: [0.05, 0.4], spread: 1, radius: 6, flat: true, above: 0.3, lift: [0, 0.25] }] },
  manhole: { reach: 130, layers: [{ style: 'steam', count: 9, life: [1.6, 3.6], size: [1.1, 2.2], speed: [0.4, 1.2], spread: 0.2, radius: 0.26, flat: true }] },
  'fire-pit': {
    reach: 140, glow: { color: '#ff8a35', intensity: 14, range: 6, seconds: 0, flicker: 0.3, above: 0.4 },
    layers: [
      { style: 'flame', count: 11, life: [0.35, 0.7], size: [0.32, 0.55], speed: [0.1, 0.4], spread: 0.2, radius: 0.16, flat: true },
      { style: 'smoke', count: 2, life: [2, 4], size: [0.25, 0.5], speed: [0.4, 0.9], spread: 0.15, radius: 0.1, above: 0.4 },
      { style: 'ember', count: 3, life: [0.6, 1.5], size: [0.4, 0.7], speed: [0.4, 1.1], spread: 0.3, radius: 0.12, above: 0.2 },
    ],
  },
  'sea-spray': { reach: WAVE.reach, pulse: { every: 6, seconds: 0.4 }, layers: WAVE.layers.map((l) => ({ ...l, count: l.count * 2.5 })) },
};

export function lasting(id: Lasting): Recipe {
  return LASTING[id] ?? BURSTS[id as VfxId];
}

/** Particle counts of a burst; the tests keep the sum of every effect inside the budget. */
export function countOf(recipe: Recipe): number {
  return recipe.layers.reduce((n, l) => n + l.count, 0);
}
