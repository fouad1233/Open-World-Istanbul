import { srgbToLinear } from './color.ts';
import { CELL } from '../atlas/cells.ts';

/** `soft`: sorted sprites that face the camera. `streak`: lines along the path of the particle. `chunk`: small solid bodies. */
export type Pool = 'soft' | 'streak' | 'chunk';

/** What the ground does. A number is a bounce that keeps this share of the speed. */
export type Ground = 'ignore' | 'die' | 'rest' | number;

/** How one kind of particle moves and looks; every particle of the kind shares it. Colours are sRGB, sizes are diameters in metres. */
export interface Style {
  pool: Pool;
  /** How the size follows the scale of an effect, as an exponent (1 = with it). Drops of a big splash are no bigger drops. */
  grain?: number;
  /** First cell of the sprite sheet and number of variants. */
  sprite: readonly [first: number, count: number];
  /** 1/s: how fast the start speed is lost. */
  drag: number;
  /** m/s² downwards; negative rises like hot air. */
  gravity: number;
  /** 0..1 share of the wind it reaches. */
  wind?: number;
  /** Metres it wanders around its path. */
  turbulence?: number;
  /** At birth and at death, for a particle of size 1. */
  size: readonly [number, number];
  /** Exponent of growth: 0.4 = opens fast, then slowly. */
  growth?: number;
  /** rad/s */
  spin?: number;
  /** Shares of life: fully visible after the first, fading from the second. */
  fade: readonly [number, number];
  opacity: number;
  /** 1 = covers what is behind, 0 = only adds light. */
  body?: number;
  color: readonly [string, string];
  /** 0..1 share of sun and sky it takes; glowing gas takes none. */
  lit?: number;
  /** Radiance of its own light; a white wall in the sun has about 1. */
  glow?: number;
  /** Exponent of cooling. */
  cooling?: number;
  /** `true`: glow colour follows the heat (white, yellow, orange, red); `false`: `color`. */
  fire?: boolean;
  /** 0..1 how much noise eats into the sprite while it ages. */
  erode?: number;
  /** Speed of the noise through the sprite. */
  churn?: number;
  /** Metres before a surface where a sprite starts to fade. */
  soft?: number;
  /** Soft: keeps its lower edge down. */
  upright?: boolean;
  /** Chunk: thickness as a share of its width. */
  thickness?: number;
  ground?: Ground;
  /** Streak: seconds of its path that are visible at once. */
  exposure?: number;
  /** 0..1 flicker of single particles. */
  twinkle?: number;
  roughness?: number;
}

const SMOKE = { pool: 'soft', sprite: [CELL.billow, CELL.billowCount], lit: 1, wind: 0.75, growth: 0.55, spin: 0.35, soft: 0.6, erode: 0.55, churn: 0.05 } as const;
const VEIL = { ...SMOKE, sprite: [CELL.wisp, CELL.wispCount], erode: 0.4 } as const;
const WATER = { pool: 'streak', sprite: [CELL.drop, 1], lit: 1, color: ['#dfeaf0', '#dfeaf0'], ground: 'die', body: 0.8 } as const;
const SOLID = { pool: 'chunk', fade: [0, 0.9], opacity: 1, lit: 1 } as const;

export const STYLES = {
  smoke: { ...SMOKE, drag: 0.7, gravity: -0.75, turbulence: 0.5, size: [0.5, 3], fade: [0.1, 0.3], opacity: 0.55, color: ['#8d8b88', '#a3a29f'] },
  engine: { ...SMOKE, drag: 1.1, gravity: -1.9, turbulence: 0.25, size: [0.24, 1.7], fade: [0.08, 0.25], opacity: 0.62, color: ['#ffffff', '#ffffff'] },
  exhaust: { ...VEIL, drag: 2.6, gravity: -0.35, turbulence: 0.12, size: [0.09, 0.75], fade: [0.05, 0.1], opacity: 0.4, soft: 0.2, color: ['#c9ccd0', '#dfe2e5'] },
  dust: { ...SMOKE, drag: 1.7, gravity: 0.12, turbulence: 0.3, size: [0.35, 2], fade: [0.08, 0.15], opacity: 0.42, color: ['#aa9c86', '#b9ae9c'] },
  tire: { ...SMOKE, drag: 1.5, gravity: -0.22, turbulence: 0.35, size: [0.35, 2.5], fade: [0.07, 0.12], opacity: 0.5, soft: 0.4, color: ['#d8dadd', '#eceef0'] },
  steam: { ...VEIL, drag: 1.4, gravity: -0.8, turbulence: 0.22, size: [0.14, 0.95], fade: [0.18, 0.25], opacity: 0.6, soft: 0.25, erode: 0.75, churn: 0.12, color: ['#f4f7fa', '#f4f7fa'] },
  haze: { ...VEIL, drag: 0.9, gravity: 0.5, turbulence: 0.2, wind: 0.8, size: [0.5, 2.2], fade: [0.08, 0.12], opacity: 0.4, color: ['#eef4f7', '#eef4f7'] },
  splash: { ...SMOKE, sprite: [CELL.splash, CELL.splashCount], drag: 0.6, gravity: 9, wind: 0.05, size: [0.8, 2.3], growth: 0.45, spin: 0, fade: [0.02, 0.45], opacity: 0.8, erode: 0.5, churn: 0, soft: 0.1, upright: true, color: ['#e4eef2', '#f2f7f9'] },
  drops: { ...SMOKE, sprite: [CELL.droplets, 1], drag: 0.35, gravity: 9.4, wind: 0.1, size: [0.5, 1.6], spin: 0.8, fade: [0.02, 0.5], opacity: 0.7, grain: 0.6, erode: 0, churn: 0, soft: 0.1, color: ['#e4eef2', '#eef5f8'] },
  bloodmist: { ...VEIL, drag: 5, gravity: 2.5, turbulence: 0.04, size: [0.09, 0.42], fade: [0.02, 0.1], opacity: 0.55, soft: 0.15, color: ['#5e0d0c', '#6d1614'] },
  gunsmoke: { ...VEIL, drag: 5, gravity: -0.5, turbulence: 0.08, size: [0.06, 0.6], fade: [0.03, 0.05], opacity: 0.3, soft: 0.2, color: ['#c4c6c9', '#d5d7da'] },

  flash: { pool: 'soft', sprite: [CELL.glow, 1], drag: 0, gravity: 0, size: [1, 1.5], fade: [0, 0], opacity: 1, body: 0, color: ['#fff1cf', '#ff9a3c'], glow: 30, cooling: 2.2, soft: 6 },
  fireball: { ...SMOKE, drag: 2.4, gravity: -4.2, wind: 0.5, turbulence: 0.5, size: [0.4, 1.5], growth: 0.36, spin: 0.9, fade: [0.015, 0.45], opacity: 0.96, color: ['#2b2320', '#57524d'], glow: 11, cooling: 3.6, fire: true, erode: 0.7, churn: 0.16, soft: 1.1 },
  column: { ...SMOKE, drag: 0.85, gravity: -2.7, turbulence: 1.2, size: [0.7, 3.2], growth: 0.6, fade: [0.08, 0.35], opacity: 0.88, color: ['#1b1917', '#5f5b57'], soft: 1.2 },
  flame: { ...SMOKE, sprite: [CELL.flame, CELL.flameCount], drag: 1.6, gravity: -3.6, wind: 0.3, turbulence: 0.09, size: [0.75, 0.95], growth: 0.6, spin: 0, lit: 0, fade: [0.12, 0.35], opacity: 1, body: 0.12, color: ['#201612', '#201612'], glow: 5, cooling: 0.75, fire: true, erode: 0.85, churn: 0.9, soft: 0.25, upright: true },
  soot: { ...SMOKE, drag: 0.9, gravity: -2.1, turbulence: 0.4, size: [0.45, 2.3], fade: [0.22, 0.3], opacity: 0.42, color: ['#2a2826', '#5d5a57'] },
  muzzle: { pool: 'soft', sprite: [CELL.muzzle, 1], drag: 0, gravity: 0, size: [0.7, 1], growth: 0.4, spin: 0, fade: [0, 0.4], opacity: 1, body: 0, color: ['#ffd9a0', '#ff8a3a'], glow: 20, cooling: 0.8, soft: 0.1 },

  /** Tongue of fire at a barrel. */
  jet: { pool: 'streak', sprite: [CELL.streak, 1], drag: 22, gravity: 0, size: [0.12, 0.2], fade: [0, 0.4], opacity: 1, body: 0, color: ['#ffe2ae', '#ff9a4a'], glow: 24, cooling: 0.5, exposure: 0.03 },
  spark: { pool: 'streak', sprite: [CELL.streak, 1], drag: 0.9, gravity: 9.8, size: [0.026, 0.014], fade: [0, 0.6], opacity: 1, body: 0, color: ['#ffd890', '#ff7a26'], glow: 34, cooling: 1.1, fire: true, ground: 0.42, exposure: 0.028, twinkle: 0.25 },
  ember: { pool: 'streak', sprite: [CELL.dot, 1], drag: 1, gravity: -1.3, wind: 0.7, turbulence: 0.7, size: [0.035, 0.018], fade: [0.03, 0.6], opacity: 1, body: 0, color: ['#ffb050', '#ff5a18'], glow: 14, cooling: 0.8, fire: true, exposure: 0.02, twinkle: 0.6 },
  comet: { pool: 'streak', sprite: [CELL.dot, 1], drag: 0.35, gravity: 9.8, size: [0.6, 0.25], fade: [0, 0.5], opacity: 1, body: 0, color: ['#ffd9a0', '#ff7a30'], glow: 16, cooling: 1, fire: true, exposure: 0.04, twinkle: 0.4 },
  drop: { ...WATER, drag: 0.25, gravity: 9.8, wind: 0.05, size: [0.028, 0.02], grain: 0.3, fade: [0, 0.8], opacity: 0.55, exposure: 0.045 },
  /** Water a tyre tears off a wet road. */
  roadmist: { ...VEIL, drag: 2.2, gravity: -0.1, turbulence: 0.25, wind: 0.6, size: [0.3, 1.8], fade: [0.06, 0.15], opacity: 0.28, soft: 0.35, color: ['#c3cad1', '#d3d9de'] },
  /** Pollen and dust that one sees only against a low sun. */
  mote: { pool: 'streak', sprite: [CELL.dot, 1], drag: 0.8, gravity: 0.02, wind: 0.12, turbulence: 0.45, size: [0.016, 0.016], fade: [0.25, 0.7], opacity: 0.85, body: 0, color: ['#ffe4b0', '#ffd690'], glow: 2.2, cooling: 0, exposure: 0.02, twinkle: 0.12 },
  blooddrop: { ...WATER, drag: 0.4, gravity: 9.8, size: [0.022, 0.018], fade: [0, 0.8], opacity: 0.95, body: 1, color: ['#4a0605', '#4a0605'], exposure: 0.014 },
  rocket: { pool: 'streak', sprite: [CELL.dot, 1], drag: 0, gravity: 0, size: [0.7, 0.6], fade: [0, 0.9], opacity: 1, body: 0, color: ['#ffdf9e', '#ffb45e'], glow: 26, cooling: 0, exposure: 0.05, twinkle: 0.5 },
  trail: { pool: 'streak', sprite: [CELL.dot, 1], drag: 1.6, gravity: 2.5, wind: 0.8, turbulence: 0.6, size: [0.32, 0.1], fade: [0, 0.2], opacity: 0.8, body: 0, color: ['#ffc070', '#c4502a'], glow: 7, cooling: 1.4, exposure: 0.04, twinkle: 0.7 },
  shell: { pool: 'streak', sprite: [CELL.streak, 1], drag: 1.15, gravity: 3.4, wind: 0.6, size: [0.95, 0.42], fade: [0, 0.6], opacity: 1, body: 0, color: ['#ffffff', '#ffffff'], glow: 15, cooling: 0.8, exposure: 0.55 },
  willow: { pool: 'streak', sprite: [CELL.streak, 1], drag: 1.25, gravity: 6, wind: 0.8, size: [0.75, 0.3], fade: [0, 0.45], opacity: 1, body: 0, color: ['#ffd27a', '#ff8d3a'], glow: 10, cooling: 0.9, exposure: 1.1, twinkle: 0.4 },
  crackle: { pool: 'streak', sprite: [CELL.star, 1], drag: 1.3, gravity: 3, wind: 0.6, size: [2.2, 1.2], fade: [0.02, 0.4], opacity: 1, body: 0, color: ['#ffffff', '#fff0d0'], glow: 16, cooling: 0.4, exposure: 0.02, twinkle: 1 },
  firefly: { pool: 'streak', sprite: [CELL.dot, 1], drag: 0.2, gravity: 0, wind: 0.05, turbulence: 0.9, size: [0.05, 0.05], fade: [0.35, 0.55], opacity: 1, body: 0, color: ['#c9ff5e', '#a8f03c'], glow: 5, cooling: 0, exposure: 0.02, twinkle: 0 },

  rubble: { ...SOLID, sprite: [CELL.rubble, 1], drag: 0.25, gravity: 9.8, size: [1, 1], spin: 9, thickness: 0.7, color: ['#b3a99c', '#9c958b'], ground: 0.32, roughness: 0.95 },
  wreck: { ...SOLID, sprite: [CELL.rubble, 1], drag: 0.25, gravity: 9.8, size: [1, 1], spin: 13, thickness: 0.18, color: ['#2b2a2a', '#1d1b1a'], ground: 0.3, roughness: 0.6, glow: 3.5, cooling: 5, fire: true },
  shard: { ...SOLID, sprite: [CELL.shard, 1], drag: 0.3, gravity: 9.8, size: [1, 1], spin: 15, thickness: 0.06, color: ['#cfe3dc', '#cfe3dc'], ground: 0.22, roughness: 0.06 },
  leaf: { ...SOLID, sprite: [CELL.leaf, CELL.leafCount], drag: 3.2, gravity: 3.4, wind: 0.85, turbulence: 0.7, size: [0.13, 0.13], spin: 3.4, thickness: 0.02, fade: [0.02, 0.92], color: ['#a9702c', '#8a5a24'], ground: 'rest', roughness: 0.8 },
  confetto: { ...SOLID, sprite: [CELL.paper, 1], drag: 2.6, gravity: 2.6, wind: 0.7, turbulence: 0.45, size: [0.07, 0.07], spin: 8, thickness: 0.02, color: ['#ffffff', '#ffffff'], ground: 'rest', roughness: 0.5 },
} satisfies Record<string, Style>;

export type StyleId = keyof typeof STYLES;
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
export const STYLE_INDEX = Object.fromEntries(STYLE_IDS.map((id, i) => [id, i])) as Record<StyleId, number>;

/** vec4 rows per style in the shader table; the meaning of every column is in `encodeStyles`. */
export const STYLE_ROWS = 8;

export const GROUND = { ignore: -3, die: -2, rest: -1 } as const;

/** The style table as the shaders and `motion.ts` read it. */
export function encodeStyles(): Float32Array {
  const out = new Float32Array(STYLE_IDS.length * STYLE_ROWS * 4);
  STYLE_IDS.forEach((id, i) => {
    const s: Style = STYLES[id];
    const ground = typeof s.ground === 'number' ? s.ground : GROUND[s.ground ?? 'ignore'];
    out.set([
      // Zero drag would divide by zero.
      Math.max(s.drag, 0.02), s.gravity, s.wind ?? 0, s.turbulence ?? 0,
      s.size[0], s.size[1], s.growth ?? 1, s.spin ?? 0,
      Math.max(s.fade[0], 1e-3), Math.min(s.fade[1], 0.999), s.opacity, s.body ?? 1,
      ...srgbToLinear(s.color[0]), s.lit ?? 0,
      ...srgbToLinear(s.color[1]), s.fire ? 1 : 0,
      s.glow ?? 0, s.cooling ?? 0, s.erode ?? 0, s.soft ?? 0.5,
      s.sprite[0], s.sprite[1], s.pool === 'chunk' ? s.thickness ?? 0.5 : s.upright ? 1 : 0, ground,
      s.exposure ?? 0, s.twinkle ?? 0, s.churn ?? 0, s.roughness ?? 0.9,
    ], i * STYLE_ROWS * 4);
  });
  return out;
}
