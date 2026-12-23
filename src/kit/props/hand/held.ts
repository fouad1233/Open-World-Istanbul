import type { ModelBuilderApi } from '@contracts';
import type { PropDef } from '../types.ts';
import { SATIN } from '../market/shapes.ts';

/** Box round a thing in the hand, drawn instead of it on the horizon: size, colour and middle. */
export interface Outline { size: readonly [number, number, number]; color: string; at?: readonly [number, number, number] }

/** One thing for the hand: the fist closes round the origin, +Y is the side of the thumb, -Z points away from the body. */
export function held(about: string, mass: number, outline: Outline, draw: (b: ModelBuilderApi, seed: number) => void, tags: readonly string[] = []): PropDef {
  const { size: [w, h, d], color, at: [x, y, z] = [0, 0, 0] } = outline;
  return { about, mass, tags: ['hand', ...tags], build: (b, { seed }) => { if (b.lod === 2) b.mat(SATIN, color).box(w, h, d, { x, y: y - h / 2, z }); else draw(b, seed); } };
}

/** Straight bar from the fist, along y, from `low` to `high`. */
export function shaft(b: ModelBuilderApi, r: number, low: number, high: number, segments = 7): void {
  b.cylinder(r, high - low, { y: low, segments });
}
