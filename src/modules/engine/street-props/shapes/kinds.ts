/**
 * Kinds of props as strings. A kind is either an id of `@kit/props`, `id#seed` for another look, or `@name:options` for the
 * variants below, which need more than an id. The planner writes kinds, `jobs/shapes.ts` builds them.
 */
import type { ModelBuilderApi } from '@contracts';
import { PROPS, type PropDef } from '@kit/props/index.ts';
import { roadLamp } from '@kit/props/street/lamps.ts';
import { pedestrianSignal, trafficLight, trafficLightArm } from '@kit/props/street/signals.ts';
import { streetName } from '@kit/props/street/signs.ts';
import { busShelter, stopPole, taxiRankSign, transitTotem } from '@kit/props/street/stops.ts';

/** Texts of a prop are written later, one per copy: line n replaces a sign that starts with this. */
export const slot = (n: number): string => `{${n}}`;
export const slotOf = (text: string): number => (/^\{\d\}/.test(text) ? Number(text[1]) : -1);

/** The three states of a light follow each other in this order; the planner writes the first one. */
export const LIT = ['red', 'yellow', 'green'] as const;
type Lit = (typeof LIT)[number];

/** Width of a name plate follows the length of the name in steps of three letters. */
export const plate = (name: string, post: boolean): string =>
  `@name-${post ? 'post' : 'wall'}:${/cadde|bulvar/i.test(name) ? 'avenue' : 'street'}:${Math.min(30, Math.max(9, Math.ceil(name.length / 3) * 3))}`;
export const signal = (type: 'light' | 'arm' | 'walk', lit: Lit = 'red'): string => `@${type}:${lit}`;

type Variant = Pick<PropDef, 'breaksAt' | 'mass' | 'spots'> & { build(b: ModelBuilderApi, options: string[]): void };

const LINES = ['28 · 30D · 43R', '15 · 15F · 25E', '500T · 76D', '4 · 17 · ER1', '37E · 77A · 86V', '129T · 256', '16D · KM12', '99A · 41ST'];
/** Bus lines that stop here, by any number. */
export const linesOf = (n: number): string => LINES[Math.abs(n) % LINES.length]!;

const VARIANTS: Record<string, Variant> = {
  /** Slim lamp of side streets, 7.5 m. */
  'lamp-street': { breaksAt: 11, mass: 90, build: (b) => roadLamp(b, { h: 7.5, reach: 1.1, color: '#6c7478' }) },
  'name-wall': { build: (b, [kind, length]) => streetName(b, slot(0).padEnd(Number(length), ' '), { district: slot(1), kind: kind as 'street' }) },
  'name-post': { breaksAt: 5, mass: 20, build: (b, [kind, length]) => streetName(b, slot(0).padEnd(Number(length), ' '), { district: slot(1), kind: kind as 'street', post: true }) },
  'stop-bus': { breaksAt: 7, mass: 35, spots: PROPS['bus-stop']!.spots, build: (b) => stopPole(b, { name: slot(0), lines: slot(1) }) },
  'stop-tram': { breaksAt: 7, mass: 35, spots: PROPS['tram-stop']!.spots, build: (b) => stopPole(b, { name: slot(0), lines: slot(1), kind: 'tram' }) },
  shelter: { spots: PROPS['bus-shelter']!.spots, build: (b, [seed]) => busShelter(b, { name: slot(0), seed: Number(seed) }) },
  taxi: { breaksAt: 8, mass: 60, spots: PROPS['taxi-rank']!.spots, build: (b) => taxiRankSign(b, { name: slot(0) }) },
  metro: { build: (b) => transitTotem(b, { letter: 'M', name: slot(0) }) },
  ferry: { build: (b) => transitTotem(b, { picture: 'anchor', name: slot(0), color: '#0f4c6b' }) },
  light: { breaksAt: 9, mass: 80, build: (b, [lit]) => trafficLight(b, { lit: lit as Lit }) },
  arm: { breaksAt: 15, mass: 260, build: (b, [lit]) => trafficLightArm(b, { lit: lit as Lit, reach: 4.8 }) },
  walk: { breaksAt: 8, mass: 55, build: (b, [lit]) => pedestrianSignal(b, { lit: lit === 'green' ? 'green' : 'red' }) },
  /** What an angler has around him: a rod against the wall, a bucket, a box to sit on. The sea is at -Z. */
  angler: {
    breaksAt: 2, mass: 8, spots: [{ position: [0, 0, 0.35], yaw: 0, pose: 'idle', kind: 'fishing' }],
    build(b) {
      if (b.lod === 2) return void b.mat('plastic', '#2f7ac0').box(0.3, 0.3, 0.3, { x: 0.5 });
      b.at({ x: 0.5, y: 0.52, z: 0.1 }, (c) => PROPS.bucket!.build(c, { seed: 1 }));
      b.at({ x: -0.15, y: 0.75, z: -0.1, rx: -0.25 }, (c) => PROPS['fishing-rod']!.build(c, { seed: 1 }));
      b.mat('plastic', '#e9e6dc').box(0.46, 0.32, 0.3, { x: -0.55, z: 0.25, bevel: b.detail ? 0.02 : 0 }).mat('plastic', '#b8352c').box(0.48, 0.05, 0.32, { x: -0.55, y: 0.32, z: 0.25 });
      b.collideBox(0.46, 0.36, 0.3, { x: -0.55, z: 0.25 }).collideBox(0.3, 0.3, 0.3, { x: 0.5, z: 0.1 });
    },
  },
};

export interface Kind extends Pick<PropDef, 'breaksAt' | 'mass' | 'spots'> {
  build(b: ModelBuilderApi): void;
}

/** Null for an id that nobody knows; district files are written by hand. */
export function kindOf(kind: string): Kind | null {
  if (kind.startsWith('@')) {
    const [name, ...options] = kind.slice(1).split(':'), v = VARIANTS[name!];
    return v ? { ...v, build: (b) => v.build(b, options) } : null;
  }
  const [id, seed = '0'] = kind.split('#'), def = PROPS[id!];
  return def ? { ...def, build: (b) => def.build(b, { seed: Number(seed) }) } : null;
}
