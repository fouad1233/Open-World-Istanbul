import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData, Vec3 } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as kit from './index.ts';

const LODS = [0, 1, 2] as const satisfies readonly Lod[];
const height = (m: ModelData): number => m.bounds.max[1];
const path: Vec3[] = [[30, 0, 0], [5, 2, 3], [-30, 6, 0]];

/** Every part with its defaults and the triangles it may cost at LOD 0, 1 and 2. */
const PARTS: Record<string, readonly [draw: (b: ModelBuilderApi) => void, limits: readonly [number, number, number]]> = {
  curtainWall: [(b) => void kit.curtainWall(b, { path, decay: 0.4, ivy: 0.4, breaches: [{ s: 30, w: 12 }] }), [22_000, 2_500, 250]],
  climbingWall: [(b) => void kit.curtainWall(b, { path: [[20, 0, 0], [-20, 18, 0]], style: 'ottoman', battlements: { cap: 'pitched' } }), [9_000, 1_200, 320]],
  innerWall: [(b) => kit.innerWall(b, { path }), [36_000, 4_000, 500]], outerWall: [(b) => kit.outerWall(b, { path }), [30_000, 4_000, 700]], seaWall: [(b) => kit.seaWall(b, { path }), [30_000, 4_000, 500]], genoeseWall: [(b) => kit.genoeseWall(b, { path }), [30_000, 4_000, 500]],
  moat: [(b) => kit.moat(b, { path, depth: 3 }), [30_000, 3_500, 400]],
  square: [(b) => kit.wallTower(b, { decay: 0.3 }), [13_500, 1_300, 200]], octagon: [(b) => kit.wallTower(b, { shape: 'octagon' }), [9_000, 1_300, 320]], split: [(b) => kit.wallTower(b, { decay: 0.6, split: 0.2, ivy: 0.4 }), [18_000, 1_800, 200]],
  greatTower: [(b) => kit.greatTower(b), [16_000, 3_500, 700]], genoeseTower: [(b) => kit.genoeseTower(b), [50_000, 8_000, 800]], isletTower: [(b) => kit.isletTower(b), [25_000, 6_000, 900]],
  wallGate: [(b) => kit.wallGate(b), [32_000, 3_500, 700]], lintelGate: [(b) => kit.wallGate(b, { head: 'lintel', style: 'restored' }), [32_000, 3_500, 700]], goldenGate: [(b) => kit.goldenGate(b), [40_000, 5_500, 1_000]],
  aqueduct: [(b) => kit.valensAqueduct(b, { length: 77 }), [30_000, 4_500, 900]], slopingAqueduct: [(b) => kit.valensAqueduct(b, { path: [[60, 0, 0], [-60, 14, 0]], crest: 28 }), [45_000, 7_000, 1_200]],
  cistern: [(b) => kit.cistern(b), [30_000, 12_000, 6_000]],
  egyptianObelisk: [(b) => kit.egyptianObelisk(b), [9_000, 700, 150]], walledObelisk: [(b) => kit.walledObelisk(b), [9_000, 700, 150]], serpentColumn: [(b) => kit.serpentColumn(b), [7_000, 1_500, 150]],
  hooped: [(b) => kit.honorificColumn(b), [12_000, 4_000, 500]], granite: [(b) => kit.honorificColumn(b, { kind: 'granite' }), [5_000, 900, 250]], goths: [(b) => kit.honorificColumn(b, { kind: 'goths' }), [5_000, 900, 250]],
  foundations: [(b) => kit.foundations(b, { apse: true }), [16_000, 2_500, 600]], ruinedHall: [(b) => kit.ruinedHall(b), [18_000, 2_200, 400]], rubbleHeap: [(b) => kit.rubbleHeap(b), [1_500, 250, 30]],
  bombard: [(b) => kit.cannon(b), [2_000, 900, 500]], carriage: [(b) => kit.cannon(b, { kind: 'carriage' }), [2_000, 900, 500]], field: [(b) => kit.cannon(b, { kind: 'field' }), [3_500, 1_500, 700]], gunPlatform: [(b) => kit.gunPlatform(b), [300, 300, 30]],
};

describe('parts', () => {
  for (const [name, [draw, limits]] of Object.entries(PARTS)) it(`${name} is sound at every level of detail`, () => {
    let last = Infinity;
    for (const lod of LODS) {
      const m = buildModel(draw, { lod });
      // Plants and single stones may stand clear of the wall by a hand.
      expect(checkModel(m, { lod, triangles: limits[lod], gap: 0.5, loose: lod ? undefined : 3 }).problems, `${name} at LOD ${lod}`).toEqual([]);
      expect(m.triangles).toBeLessThanOrEqual(last);
      last = m.triangles;
    }
  });

  it('monuments have their measured heights', () => {
    expect(height(buildModel((b) => kit.egyptianObelisk(b)))).toBeCloseTo(25.6, 0);
    expect(height(buildModel((b) => kit.walledObelisk(b)))).toBeCloseTo(32, 0);
    expect(height(buildModel((b) => kit.honorificColumn(b)))).toBeCloseTo(34.8, 0);
    // Tip of the roof at 62.6 m, finial above it.
    expect(height(buildModel((b) => kit.genoeseTower(b)))).toBeCloseTo(66.3, 0);
  });
});

describe('PlanLine', () => {
  it('has the outside on the right of the way and keeps corners parallel', () => {
    const line = new kit.PlanLine([[5, 0, 5], [5, 0, -5], [-5, 0, -5], [-5, 0, 5]], true);
    expect(line.length).toBeCloseTo(40);
    expect(line.offset(1).map(([x, , z]) => [Math.round(x), Math.round(z)])).toEqual([[6, 6], [6, -6], [-6, -6], [-6, 6]]);
    expect(line.frame(15, 0).ry).toBeCloseTo(0);
  });

  it('follows the ground', () => {
    const line = new kit.PlanLine([[0, 0, 0], [-10, 5, 0]]);
    expect(line.at(4).y).toBeCloseTo(2);
    expect(line.point(4, 9, 2)).toEqual([-4, 9, -2]);
  });
});

describe('crestLoss', () => {
  it('leaves a sound wall whole and tears a breach to its depth', () => {
    expect(kit.crestLoss(12, 10, {})).toBe(0);
    const inside = kit.crestLoss(20, 10, { breaches: [{ s: 20, w: 12, depth: 0.8 }] });
    expect(inside).toBeGreaterThan(5);
    expect(inside).toBeLessThan(9.7);
    expect(kit.crestLoss(40, 10, { breaches: [{ s: 20, w: 12 }] })).toBe(0);
  });
});
