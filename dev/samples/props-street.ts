/** Catalogue of `@kit/props/street`. The default export draws every prop in rows, the named ones one group each. */
import type { ModelBuilderApi } from '@contracts';
import type { PropSet } from '../../src/kit/props/types.ts';
import { buildModel } from '../../src/kit/model/index.ts';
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

export const signals = (b: ModelBuilderApi): void => row(b, k.SIGNALS, 2.6);
export const signs = (b: ModelBuilderApi): void => row(b, only(k.SIGNS, (id) => id.startsWith('sign-')), 0.9, 17, 3);
export const directions = (b: ModelBuilderApi): void => row(b, only(k.SIGNS, (id) => !id.startsWith('sign-')), 2.8);
export const seats = (b: ModelBuilderApi): void => row(b, k.SEATS, 3.2, 4, 2.6);
export const bins = (b: ModelBuilderApi): void => row(b, k.BINS, 2.6, 5, 2.4);
export const barriers = (b: ModelBuilderApi): void => row(b, k.BARRIERS, 2.7, 6, 2.2);
export const adverts = (b: ModelBuilderApi): void => row(b, k.ADVERTS, 5.4, 3, 7);
export const flags = (b: ModelBuilderApi): void => row(b, only(k.FLAGS, (id) => id !== 'flag-pole-giant'), 9, 3, 4);
export const stops = (b: ModelBuilderApi): void => row(b, k.STOPS, 3.6, 4, 4);
export const cabinets = (b: ModelBuilderApi): void => row(b, k.CABINETS, 3.4, 4, 4);
export const water = (b: ModelBuilderApi): void => row(b, k.WATER, 2.7, 5, 2.6);
export const greens = (b: ModelBuilderApi): void => row(b, k.GREENS, 2.9, 4, 2.8);
export const cycles = (b: ModelBuilderApi): void => row(b, k.CYCLES, 3.4, 3, 3.6);
export const works = (b: ModelBuilderApi): void => row(b, k.WORKS, 6.4, 5, 5.5);
export const monuments = (b: ModelBuilderApi): void => row(b, k.MONUMENTS, 3.6);
export const play = (b: ModelBuilderApi): void => row(b, k.PLAY, 4.6, 4, 5);
export const animals = (b: ModelBuilderApi): void => row(b, k.ANIMALS, 2.5, 5, 2.6);
export const rooftop = (b: ModelBuilderApi): void => row(b, k.ROOFTOP, 3.2, 6, 3.4);

/** All props sorted by height, the low ones in front, in lines of about 46 m: one picture shows the whole kit. */
export default function catalogue(b: ModelBuilderApi): void {
  const all = Object.entries(k.street).filter(([id]) => id !== 'flag-pole-giant' && id !== 'lamp-high-mast').map(([id, def], seed) => ({ def, seed, id, ...buildModel((c) => def.build(c, { seed }), { lod: 1 }).bounds }));
  all.sort((p, q) => p.max[1] - q.max[1]);
  let x = 0, z = 0, line: typeof all = [];
  const flush = (): void => {
    const front = Math.max(...line.map((p) => -p.min[2])), back = Math.max(...line.map((p) => p.max[2]));
    let at = x / 2;
    z += front;
    for (const p of line) { b.at(at - p.max[0], 0, z, (c) => p.def.build(c, { seed: p.seed })); at -= p.max[0] - p.min[0] + 0.5; }
    z += back + 0.6;
    x = 0; line = [];
  };
  for (const p of all) { line.push(p); x += p.max[0] - p.min[0] + 0.5; if (x > 46) flush(); }
  if (line.length) flush();
}
