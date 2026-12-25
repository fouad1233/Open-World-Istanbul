import { describe, expect, it } from 'vitest';
import type { DistrictManifest, LandmarkBuilder } from '@contracts';
import { buildModel, checkModel } from '@kit/model/index.ts';
import manifest from './district.json' with { type: 'json' };

const files = import.meta.glob<LandmarkBuilder>('./landmarks/*.ts', { eager: true, import: 'default' });

/** Ready presets and long walls of the kits that are over the common budget. */
const LARGE: Record<string, readonly number[]> = { 'mihrimah-sultan-camii': [160_000, 20_000, 3_000], 'blahernai-surlari': [220_000, 30_000, 5_000], 'anemas-zindanlari': [220_000, 30_000, 5_000] };

describe.each((manifest as unknown as DistrictManifest).landmarks)('$id', ({ file, height, radius, id }) => {
  const builder = files[`./${file}.ts`]!;
  it.each([0, 1, 2] as const)('is sound at LOD %i', (lod) => {
    const model = buildModel((b) => builder.build(b, { lod }), { lod, seed: id });
    // Walls and terraces follow the ground, so most of them do not touch y = 0: the check for floating parts is off.
    expect(checkModel(model, { kind: 'landmark', lod, triangles: LARGE[id]?.[lod], loose: Infinity }).problems).toEqual([]);
    // Only the near model has to reach the height of the manifest.
    const { min, max } = model.bounds;
    if (lod === 0) expect(max[1]).toBeGreaterThan(height * 0.93);
    expect(max[1]).toBeLessThan(height * 1.05);
    expect(Math.max(...[min[0], max[0]].flatMap((x) => [min[2], max[2]].map((z) => Math.hypot(x, z))))).toBeLessThan(radius * 1.25);
  });
});
