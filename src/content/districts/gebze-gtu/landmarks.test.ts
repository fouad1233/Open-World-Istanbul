import { describe, expect, it } from 'vitest';
import type { DistrictManifest, LandmarkBuilder } from '@contracts';
import { buildModel, checkModel } from '@kit/model/index.ts';
import manifest from './district.json' with { type: 'json' };

const files = import.meta.glob<LandmarkBuilder>('./landmarks/*.ts', { eager: true, import: 'default' });

/** Landmarks over the common budget, with the numbers of LOD 0, 1 and 2. */
const LARGE: Record<string, readonly number[]> = {};

describe.each((manifest as unknown as DistrictManifest).landmarks)('$id', ({ file, height, radius, id }) => {
  const builder = files[`./${file}.ts`]!;
  it.each([0, 1, 2] as const)('is sound at LOD %i', (lod) => {
    const model = buildModel((b) => builder.build(b, { lod }), { lod, seed: id });
    if (process.env.SIZES) console.log(`SIZE ${file} ${lod} ${model.triangles} ${model.bounds.max[1].toFixed(1)} ${Math.max(...[model.bounds.min[0], model.bounds.max[0]].flatMap((x) => [model.bounds.min[2], model.bounds.max[2]].map((z) => Math.hypot(x, z)))).toFixed(1)}`);
    expect(checkModel(model, { kind: 'landmark', lod, triangles: LARGE[id]?.[lod] }).problems).toEqual([]);
    // The manifest tells the engine how large the model is; both must agree.
    const { min, max } = model.bounds;
    expect(max[1]).toBeGreaterThan(height * 0.93);
    expect(max[1]).toBeLessThan(height * 1.05);
    expect(Math.max(...[min[0], max[0]].flatMap((x) => [min[2], max[2]].map((z) => Math.hypot(x, z))))).toBeLessThan(radius * 1.25);
  });
});
