/** Catalogue of `@kit/props/street`. The default export draws every prop in rows, the named ones one group each. */
import type { ModelBuilderApi } from '@contracts';
import type { PropSet } from '../../src/kit/props/types.ts';
import * as k from '../../src/kit/props/street/index.ts';

/** Props side by side from left to right for the reader, each in a space of its own width. */
function row(b: ModelBuilderApi, set: PropSet, gap: number, perRow = 99, depth = gap * 1.6): void {
  const all = Object.values(set);
  all.forEach((def, i) => {
    const line = Math.floor(i / perRow), n = Math.min(perRow, all.length - line * perRow);
    b.at(((n - 1) / 2 - (i % perRow)) * gap, 0, line * depth, (c) => def.build(c, { seed: i }));
  });
}

const only = (set: PropSet, keep: (id: string) => boolean): PropSet => Object.fromEntries(Object.entries(set).filter(([id]) => keep(id)));

export const lamps = (b: ModelBuilderApi): void => row(b, k.LAMPS, 2.4);

export default lamps;
export const signals = (b: ModelBuilderApi): void => row(b, k.SIGNALS, 2.6);
export const signs = (b: ModelBuilderApi): void => row(b, only(k.SIGNS, (id) => id.startsWith('sign-')), 0.9, 17, 3);
export const directions = (b: ModelBuilderApi): void => row(b, only(k.SIGNS, (id) => !id.startsWith('sign-')), 2.8);
