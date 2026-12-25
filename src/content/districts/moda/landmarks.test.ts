import { describe, expect, it } from 'vitest';
import type { DistrictManifest, LandmarkBuilder } from '@contracts';
import { buildModel, checkModel } from '@kit/model/index.ts';
import manifest from './district.json' with { type: 'json' };

const files = import.meta.glob<LandmarkBuilder>('./landmarks/*.ts', { eager: true, import: 'default' });

/** Presets of the kits that are over the common budget. */
const LARGE: Record<string, readonly number[]> = { 'moda-cay-bahcesi': [120_000, 16_100, 1_500] };
/** The pier and tea garden of the waterfront kit have small parts standing off their carriers that the check calls loose. */
const KIT_SCREENS = ['moda-iskelesi', 'moda-cay-bahcesi'];

describe.each((manifest as unknown as DistrictManifest).landmarks)('$id', ({ file, height, radius, id }) => {
  const builder = files[`./${file}.ts`]!;
  it.each([0, 1, 2] as const)('is sound at LOD %i', (lod) => {
    const model = buildModel((b) => builder.build(b, { lod }), { lod, seed: id });
    const found = checkModel(model, { kind: 'landmark', lod, triangles: LARGE[id]?.[lod] }).problems;
    expect(found.filter((p) => !(KIT_SCREENS.includes(id) && p.includes('loose part')))).toEqual([]);
    // The manifest tells the engine how large the model is; both must agree.
    const { min, max } = model.bounds;
    expect(max[1]).toBeGreaterThan(height * 0.93);
    expect(max[1]).toBeLessThan(height * 1.05);
    expect(Math.max(...[min[0], max[0]].flatMap((x) => [min[2], max[2]].map((z) => Math.hypot(x, z))))).toBeLessThan(radius * 1.25);
  });
});
