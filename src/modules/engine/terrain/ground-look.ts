/** How each ground class looks. Pure numbers, shared by the worker that paints tiles and the shader tables. */
import type { GroundId } from '@contracts';
import { material } from '@kit/index.ts';
import { GROUND } from '@kit/world/index.ts';

export type Rgb = readonly [number, number, number];

export interface GroundLook {
  /** Linear colour under the player's feet. */
  near: Rgb;
  /** Linear colour from far away, tree tops included. */
  far: Rgb;
  /** Entry of `@kit/materials` that gives texture, repeat, roughness and bump. */
  material: string;
  /** 0 = laid by people, sharp edges; 1 = grown, soft and patchy edges. */
  natural: number;
  /** 0 = even, 1 = strong patches of dry and lush. */
  patches: number;
}

const srgb = (hex: string): Rgb => {
  const channel = (at: number): number => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const NATURAL: Partial<Record<GroundId, number>> = {
  grass: 0.9, park: 0.9, garden: 1, forest: 1, scrub: 1, cemetery: 1, farmland: 0.8, sand: 1, rock: 1, dirt: 1, track: 0.8, 'pitch-grass': 0.1, water: 1, sea: 1, rail: 0.4, grove: 1,
};
const PATCHES: Partial<Record<GroundId, number>> = {
  grass: 0.7, park: 0.55, garden: 0.9, forest: 0.9, scrub: 1, cemetery: 0.8, farmland: 0.9, dirt: 0.8, track: 0.6, 'pitch-grass': 0.2, yard: 0.45, building: 0.6, sand: 0.3, rock: 0.5, rail: 0.4, industrial: 0.6, sea: 0.4, water: 0.4,
};
const GREEN: ReadonlySet<GroundId> = new Set<GroundId>(['grass', 'park', 'garden', 'forest', 'grove', 'scrub', 'cemetery', 'farmland', 'pitch-grass']);
/** What shows of a building plot around the walls is the yard, not the floor of the house. */
const YARD = 'paving-interlock';
/** Brown needles below planted pines, where hardly anything grows. */
const NEEDLES = srgb('#6a5a46');
/** What lies under water when the water module draws the surface. */
const BED = srgb('#8d8468');

/**
 * Built-up ground from far away. Where small houses are left out the plot keeps the average colour of their roofs, and the
 * ground between the houses lies in shade, which no shadow map draws at that distance.
 */
const FROM_AFAR: Partial<Record<GroundId, Rgb>> = { building: srgb('#8a7465'), yard: srgb('#7f7a72'), sidewalk: srgb('#878078'), industrial: srgb('#7e7b75'), parking: srgb('#5c5b5e') };

/** The map colours of plants are meant for a map: real leaves are darker and greyer. */
const muted = (c: Rgb): Rgb => {
  const grey = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;
  return mix([c[0] * 0.8, c[1] * 0.8, c[2] * 0.8], [grey * 0.8, grey * 0.8, grey * 0.8], 0.16);
};

export const LOOKS: readonly GroundLook[] = GROUND.map((g): GroundLook => {
  const far = GREEN.has(g.id) ? muted(srgb(g.color)) : srgb(g.color), wet = g.surface === 'water';
  // Below trees the ground is leaf litter, not the green of the canopy.
  const near = wet ? BED : g.id === 'grove' ? NEEDLES : g.id === 'forest' ? mix(far, srgb(material(g.mat).tint), 0.55) : far;
  return { near, far: wet ? BED : FROM_AFAR[g.id] ?? far, material: wet ? 'sand' : g.id === 'building' ? YARD : g.mat, natural: NATURAL[g.id] ?? 0, patches: PATCHES[g.id] ?? 0.25 };
});

/** Linear 0..1 to an sRGB byte. */
export function toByte(v: number): number {
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, Math.round(s * 255)));
}
