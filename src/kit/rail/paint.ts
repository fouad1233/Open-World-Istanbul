import type { ModelBuilderApi } from '@contracts';

/**
 * A surface in one word: `'#c8102e'` = smooth painted panel, `'steel'` = a material of the table, `'fabric#1f4f8f'` = a material in
 * a colour, `'paint'` = the vehicle colour that the game may change.
 */
export type Paint = string;

/** Switches the builder to a {@link Paint}. */
export function dip<B extends ModelBuilderApi>(b: B, paint: Paint): B {
  const [id, tint] = paint.split('#');
  return b.mat(id || 'plastic', tint === undefined ? undefined : `#${tint}`);
}
