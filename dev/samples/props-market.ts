/** Catalogue of `@kit/props/market` and `@kit/props/hand`. The default export draws every prop in rows, the named ones one group each. */
import type { ModelBuilderApi } from '@contracts';
import type { PropSet } from '../../src/kit/props/types.ts';
import { buildModel } from '../../src/kit/model/index.ts';
import * as m from '../../src/kit/props/market/index.ts';

/** Props side by side from left to right for the reader, `perRow` in a line, the first line in front. */
function row(b: ModelBuilderApi, set: PropSet, gap: number, perRow = 99, depth = gap * 1.2): void {
  const all = Object.values(set);
  all.forEach((def, i) => {
    const line = Math.floor(i / perRow), n = Math.min(perRow, all.length - line * perRow);
    b.at(((n - 1) / 2 - (i % perRow)) * gap, 0, line * depth, (c) => def.build(c, { seed: i }));
  });
}

const table = (b: ModelBuilderApi, w: number, d: number): void => { b.at({ y: -0.02, z: d / 2 - 0.25 }, () => b.mat('wood-dark', '#7a5236').box(w, 0.02, d)); };

export const tableware = (b: ModelBuilderApi): void => { table(b, 2.6, 1.3); row(b, m.TABLEWARE, 0.42, 6, 0.6); };
export const dishes = (b: ModelBuilderApi): void => { table(b, 3, 1.8); row(b, m.PLATES, 0.42, 6, 0.36); };
