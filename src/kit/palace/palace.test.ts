import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel } from '../model/index.ts';
import * as kit from './index.ts';

/** Ready-made compositions with the triangles they may cost at detail level 0, 1 and 2. */
const WORKS: Record<string, { draw: (b: ModelBuilderApi) => void; budget: readonly [number, number, number] }> = {
  dolmabahce: { draw: (b) => kit.seafrontPalace(b, kit.SEAFRONTS.dolmabahce), budget: [330000, 30000, 1500] },
  ciragan: { draw: (b) => kit.seafrontPalace(b, kit.SEAFRONTS.ciragan), budget: [240000, 20000, 1500] },
  beylerbeyi: { draw: (b) => kit.seafrontPalace(b, kit.SEAFRONTS.beylerbeyi), budget: [120000, 15000, 1500] },
  kucuksu: { draw: (b) => kit.gardenPavilion(b), budget: [70000, 6000, 1500] },
  ihlamur: { draw: (b) => kit.gardenPavilion(b, { style: 'ihlamur' }), budget: [40000, 4000, 1500] },
  sultanGate: { draw: (b) => kit.palaceGate(b), budget: [30000, 4000, 1000] },
  treasuryGate: { draw: (b) => kit.palaceGate(b, { style: 'treasury' }), budget: [30000, 4000, 1000] },
  universityGate: { draw: (b) => kit.universityGate(b), budget: [43000, 6000, 1500] },
  sublimePorte: { draw: (b) => kit.sublimePorte(b), budget: [8000, 1500, 400] },
  clockTower: { draw: (b) => kit.hamidiyeClockTower(b), budget: [25000, 4000, 1000] },
  tileKiosk: { draw: (b) => kit.tileKiosk(b), budget: [25000, 4000, 1000] },
  towerOfJustice: { draw: (b) => kit.towerOfJustice(b), budget: [15000, 2000, 500] },
  palaceKitchens: { draw: (b) => kit.palaceKitchens(b), budget: [40000, 10000, 1500] },
  twinTowerGate: { draw: (b) => kit.twinTowerGate(b), budget: [12000, 2000, 500] },
  bankHouse: { draw: (b) => kit.bankHouse(b), budget: [70000, 8000, 1000] },
  embassy: { draw: (b) => kit.embassy(b), budget: [70000, 8000, 1000] },
  grandHotel: { draw: (b) => kit.grandHotel(b), budget: [110000, 10000, 1500] },
  museum: { draw: (b) => kit.museum(b), budget: [80000, 10000, 1500] },
  nationalHall: { draw: (b) => kit.nationalHall(b), budget: [120000, 15000, 1500] },
  palaceGarden: { draw: (b) => kit.palaceGarden(b), budget: [30000, 9500, 500] },
  palaceFence: { draw: (b) => kit.palaceFence(b, { length: 60 }), budget: [15000, 3000, 10] },
};

const build = (draw: (b: ModelBuilderApi) => void, lod: Lod): ModelData => buildModel(draw, { lod, seed: 1 });

describe('palace kit', () => {
  for (const [name, { draw, budget }] of Object.entries(WORKS)) it(`${name} keeps its budget and its size at every detail level`, () => {
    const levels = ([0, 1, 2] as const).map((lod) => build(draw, lod));
    levels.forEach((m, lod) => expect(m.triangles, `lod ${lod}`).toBeLessThanOrEqual(budget[lod]!));
    expect(levels[0]!.colliders.length).toBeGreaterThan(0);
    for (const k of [0, 1] as const) expect(Math.abs(levels[0]!.bounds.max[k] - levels[1]!.bounds.max[k]), `axis ${k}`).toBeLessThan(2.6);
  });

  it('fronts have the measured length', () => {
    const length = (id: keyof typeof kit.SEAFRONTS): number => kit.SEAFRONTS[id].sections.reduce((s, q) => s + q.w, 0);
    expect(length('dolmabahce')).toBe(285);
    expect(length('ciragan')).toBe(126);
    expect(length('beylerbeyi')).toBe(65);
  });

  it('shafts stand straight for a third of their height and end at 5/6 of the lower radius', () => {
    const p = kit.shaftProfile(0.6, 9);
    expect(p[1]).toEqual([0.6, 3]);
    expect(p.at(-1)![0]).toBeCloseTo(0.5);
    expect(p.at(-1)![1]).toBeCloseTo(9);
  });

  it('the holes of a three-light window run from left to right', () => {
    const xs = kit.palaceHoles({ kind: 'triple', w: 3, h: 3 }, 0, 1, 8).map((o) => o.x);
    expect(xs).toEqual([...xs].sort((p, q) => p - q));
  });

  it('steps are comfortable whatever the height', () => {
    for (const h of [0.3, 1.2, 3.2]) expect(h / Math.round(kit.stairsDepth(h) / 0.36)).toBeLessThan(0.19);
  });
});
