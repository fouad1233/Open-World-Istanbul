import type { ModelBuilderApi } from '@contracts';

/**
 * A surface in one word: `'#f4f1e8'` = painted steel in that colour, `'wood-dark'` = a material of the table,
 * `'wood-painted#2f6fae'` = a material in a colour.
 */
export type Paint = string;

/** Switches the builder to a {@link Paint}. */
export function dip<B extends ModelBuilderApi>(b: B, paint: Paint): B {
  const [id, tint] = paint.split('#');
  return b.mat(id || 'metal-painted', tint === undefined ? undefined : `#${tint}`);
}

/** Colours most boats of the Bosphorus share. */
export const PALETTE = {
  white: '#f1efe8', cream: '#efe4c6', ochre: '#e2a52c', black: '#1a1b1d', red: '#a5241f', antifouling: '#7c2b22',
  navy: '#1d3150', green: '#2f5d4a', turquoise: '#2f8f9c', orange: '#e2571e', grey: '#8f979c', deckGreen: '#4d6b5b',
  teak: 'wood-deck', varnish: 'wood-dark#8a5230', steel: 'steel',
} as const satisfies Record<string, Paint>;
