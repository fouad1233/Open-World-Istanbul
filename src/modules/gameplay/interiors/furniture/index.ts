import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Furnishing } from '@contracts/ext/interiors.ts';
import * as garage from './garage.ts';
import * as kitchen from './kitchen.ts';
import * as living from './living.ts';
import * as modern from './modern.ts';
import * as seats from './seats.ts';
import * as small from './small.ts';

/** Sizes and colours a piece may ask for; every piece has its own defaults. */
export type Look = Pick<Furnishing, 'w' | 'd' | 'h' | 'color' | 'color2'>;
export type Piece = (b: ModelBuilderApi, look: Look) => void;

/** `kind` = name of the function in kebab-case. */
export const FURNITURE: ReadonlyMap<string, Piece> = new Map(
  [seats, living, kitchen, small, modern, garage].flatMap((set) => Object.entries(set as Record<string, Piece>).map(([name, piece]) => [name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), piece] as const)),
);

export function furnish(b: ModelBuilderApi, list: readonly Furnishing[]): void {
  for (const f of list) {
    const piece = FURNITURE.get(f.kind);
    if (!piece) throw new Error(`Unknown furniture "${f.kind}"; known: ${[...FURNITURE.keys()].join(', ')}`);
    const [x, y, z]: Vec3 = f.at.length === 2 ? [f.at[0], 0, f.at[1]] : f.at;
    b.at({ x, y, z, ry: f.yaw ?? 0 }, (c) => piece(c, f));
  }
}
