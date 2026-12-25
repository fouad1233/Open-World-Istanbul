import { describe, expect, it } from 'vitest';
import type { DistrictManifest, LandmarkBuilder } from '@contracts';
import { buildModel, checkModel } from '@kit/model/index.ts';
import manifest from './district.json' with { type: 'json' };

const files = import.meta.glob<LandmarkBuilder>('./landmarks/*.ts', { eager: true, import: 'default' });

/** 460 m of railing, 38 dining rooms and the four leaves of the lifting span are more than one monument. */
const LARGE: Record<string, readonly number[]> = { 'galata-koprusu': [165_000, 20_000, 1500] };
/** Lamps stand on the road of the map, which is not part of the model. */
const LOOSE: Record<string, number> = { 'galata-koprusu': 14 };

describe.each((manifest as unknown as DistrictManifest).landmarks)('$id', ({ file, height, radius, id }) => {
  const builder = files[`./${file}.ts`]!;
  it.each([0, 1, 2] as const)('is sound at LOD %i', (lod) => {
    const model = buildModel((b) => builder.build(b, { lod }), { lod, seed: id });
    expect(checkModel(model, { kind: 'landmark', lod, triangles: LARGE[id]?.[lod], loose: lod === 0 ? LOOSE[id] : undefined }).problems).toEqual([]);
    // The manifest tells the engine how large the model is; both must agree.
    const { min, max } = model.bounds;
    expect(max[1]).toBeGreaterThan(height * 0.93);
    expect(max[1]).toBeLessThan(height * 1.05);
    expect(Math.max(...[min[0], max[0]].flatMap((x) => [min[2], max[2]].map((z) => Math.hypot(x, z))))).toBeLessThan(radius * 1.25);
  });
});
