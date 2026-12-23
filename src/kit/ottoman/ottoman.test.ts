import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as kit from './index.ts';

const LODS = [0, 1, 2] as const satisfies readonly Lod[];
const height = (m: ModelData): number => m.bounds.max[1] - m.bounds.min[1];

/** Every stand-alone part with its defaults. */
const PARTS: Record<string, (b: ModelBuilderApi) => void> = {
  leadDome: (b) => kit.leadDome(b, { r: 8 }), lobedDome: (b) => kit.leadDome(b, { r: 2, lobes: 8 }), drum: (b) => kit.drum(b, { r: 8, h: 3, windows: 16 }), semiDome: (b) => kit.semiDome(b, { r: 6 }),
  weightTower: (b) => kit.weightTower(b, { r: 2, h: 10 }), pendentiveMass: (b) => kit.pendentiveMass(b, { span: 26, h: 16, drumR: 13, tympana: [true, true, true, true] }),
  facade: (b) => kit.facade(b, { length: 20, h: 9, rows: (['grille', 'lattice', 'glass', 'tall', 'round'] as const).map((kind, i) => ({ kind, w: 1.2, h: 1.2, y: 0.5 + i * 1.6, count: 4 })) }),
  portico: (b) => kit.portico(b, { bays: 5, bay: 4, depth: 5 }), courtyard: (b) => kit.courtyard(b, { width: 40, depth: 34, bays: [7, 6] }), portal: (b) => kit.portal(b, { w: 7, h: 11, d: 2.5 }), gate: (b) => kit.gate(b),
  ablutionFountain: (b) => kit.ablutionFountain(b), wallFountain: (b) => kit.wallFountain(b), sebil: (b) => kit.sebil(b), squareFountain: (b) => kit.squareFountain(b), wellHead: (b) => kit.wellHead(b),
  courtyardWall: (b) => kit.courtyardWall(b, { length: 20 }), graveyard: (b) => kit.graveyard(b, { width: 14, depth: 10 }), tomb: (b) => kit.tomb(b), madrasa: (b) => kit.madrasa(b), library: (b) => kit.library(b),
  soupKitchen: (b) => kit.soupKitchen(b), hammam: (b) => kit.hammam(b), han: (b) => kit.han(b), clockTower: (b) => kit.clockTower(b), aqueduct: (b) => kit.aqueduct(b, { length: 40 }),
};

describe('parts', () => {
  for (const [name, draw] of Object.entries(PARTS)) it(`${name} is sound at every level of detail`, () => {
    let last = Infinity;
    for (const lod of LODS) {
      const m = buildModel(draw, { lod });
      expect(checkModel(m, { lod, triangles: 40_000 }).problems).toEqual([]);
      expect(m.triangles).toBeLessThanOrEqual(last);
      last = m.triangles;
    }
  });

  it('minarets keep the asked height in every style', () => {
    for (const style of ['classical', 'fluted', 'baroque', 'empire', 'brick'] as const) for (const lod of [0, 1] as const) {
      expect(height(buildModel((b) => kit.minaret(b, { height: 60, style }), { lod }))).toBeCloseTo(60, 0);
    }
  });
});

describe('great mosques', () => {
  const all = [
    ...Object.entries(kit.IMPERIAL_MOSQUES).map(([id, s]) => [id, (b: ModelBuilderApi) => kit.imperialMosque(b, s)] as const),
    ...Object.entries(kit.BAROQUE_MOSQUES).map(([id, s]) => [id, (b: ModelBuilderApi) => kit.baroqueMosque(b, s)] as const),
  ];
  // The two largest courts exceed the landmark budget; the numbers here keep them from growing.
  const limits = [160_000, 17_000, 2_500];
  for (const [id, draw] of all) it(`${id} is sound and within its budget`, () => {
    for (const lod of LODS) {
      const r = checkModel(buildModel(draw, { lod }), { lod, triangles: limits[lod] });
      expect(r.problems).toEqual([]);
      expect(r.draws).toBeLessThanOrEqual(12);
    }
  });

  it('domes and minarets have the measured heights', () => {
    const s = kit.IMPERIAL_MOSQUES.suleymaniye, floor = s.platform ?? 0;
    expect(height(buildModel((b) => kit.imperialMosque(b, s))) - floor).toBeCloseTo(76, 0);
    const bare = buildModel((b) => kit.imperialMosque(b, { ...s, minarets: [] }));
    // Crown of the dome at 53 m plus its finial.
    expect(height(bare) - floor).toBeGreaterThan(53);
    expect(height(bare) - floor).toBeLessThan(59);
  });
});

describe('neighbourhoodMosque', () => {
  it('fits any footprint cheaply and in one draw call', () => {
    for (let i = 0; i < 40; i++) {
      const width = 8 + ((i * 7.3) % 32), depth = 8 + ((i * 11.7) % 32), seed = i * 131 + 7;
      for (const lod of LODS) {
        const m = buildModel((b) => kit.neighbourhoodMosque(b, { width, depth, seed }), { lod });
        expect(m.triangles).toBeLessThan([8000, 1500, 250][lod]);
        expect(m.instances).toHaveLength(0);
        const { min, max } = m.bounds;
        // Eaves may hang over the plot a little.
        expect(Math.max(max[0] - width / 2, -min[0] - width / 2, max[2] - depth / 2, -min[2] - depth / 2)).toBeLessThan(0.85);
      }
    }
  });

  it('repeats itself for one seed and differs between seeds', () => {
    const build = (seed: number): string => buildModel((b) => kit.neighbourhoodMosque(b, { width: 20, depth: 24, seed })).bounds.max.join();
    expect(build(5)).toBe(build(5));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(build)).size).toBeGreaterThan(5);
  });
});
