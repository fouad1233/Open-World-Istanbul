import type { ModelBuilderApi } from '@contracts';
import { grandStairs, MASONRY, palaceBlock, SEAFRONTS, stairsDepth, templePortico, type FrontSection, type PalaceStorey, type SeafrontOptions } from '@kit/palace/index.ts';
import type { Parts } from '@kit/ottoman/index.ts';

/** Storeys, stone, balustrade and roof of the main palace: cellar, high ground floor, state floor. */
export const PALACE = SEAFRONTS.dolmabahce;

/** Coupled columns with gabled windows below: the projecting pavilions of the sea front. */
export const PAIRS: FrontSection['storeys'] = [undefined, { between: 'pair', window: { kind: 'pediment', w: 1.5, h: 3 } }, { between: 'pair' }];

/** The quieter storeys of the harem: the same heights, flat orders, simple hoods. */
export const HAREM: readonly PalaceStorey[] = [
  PALACE.storeys[0]!,
  { h: 6.7, window: { kind: 'hood', w: 1.45, h: 3 }, sill: 1.1, course: 0.8, between: 'none' },
  { h: 6.9, window: { kind: 'segment', w: 1.45, h: 3.2 }, sill: 1.1, course: 1.3, grand: true, between: 'pilaster', order: 'ionic' },
];

export const palace = (sections: readonly FrontSection[], depth: number, storeys: readonly PalaceStorey[] = PALACE.storeys): SeafrontOptions => ({ ...PALACE, sections, depth, storeys });

/** Two storeys of the offices and annexes around the gates. */
export const OFFICE: readonly PalaceStorey[] = [
  { h: 5, window: { kind: 'segment', w: 1.4, h: 2.7 }, sill: 1.2, course: 0.6, rustic: true },
  { h: 5.4, window: { kind: 'arched', w: 1.4, h: 2.9 }, sill: 1, course: 1.1, grand: true },
];

/** Pavilion with a columned porch and stairs; front line at z = 0, the stairs reach out to -Z. */
export function entrancePavilion(b: ModelBuilderApi, parts: Parts, o: { w: number; d: number; storeys: readonly PalaceStorey[]; porch: number; columns: number }): void {
  const [cellar, ground] = [o.storeys[0]!, o.storeys[1]!], floor = cellar.h, d = 4.2;
  parts.at(b, { x: 0, z: o.d / 2 }, () => palaceBlock(b, { w: o.w, d: o.d, storeys: o.storeys, stone: MASONRY.dolmabahce, front: { bays: Math.round(o.w / 3.3) }, left: { bays: 1 }, right: { bays: 1 }, back: false, crown: 'balustrade', crownHeight: 1.25, urns: 2, roofHeight: 3 }, parts));
  parts.at(b, { x: 0, z: -d }, () => {
    templePortico(b, { w: o.porch, d, columns: o.columns, h: ground.h - (ground.course ?? 0.6) - 0.05, floor, entablature: ground.course ?? 0.8, gable: 'terrace', order: 'composite', stone: MASONRY.dolmabahce }, parts);
    grandStairs(b, { w: o.porch * 0.7, h: floor, tread: 0.34, stone: MASONRY.dolmabahce.trim });
  });
  b.anchor('door.main', [0, 0, -d - stairsDepth(floor, 0.34) - 1]);
}
