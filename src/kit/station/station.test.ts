import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel } from '../model/index.ts';
import * as kit from './index.ts';

type B = ModelBuilderApi;
/** Buildings with the triangles they may cost at detail level 0, 1 and 2. */
const PARTS: Record<string, { draw: (b: B) => void; budget: readonly [number, number, number]; /** Only low or thin things reach the edge: paint, a lift beside the stairs. */ loose?: boolean }> = {
  waterTerminal: { draw: kit.waterTerminal, budget: [120000, 15000, 1500] },
  orientalTerminal: { draw: kit.orientalTerminal, budget: [90000, 15000, 1500] },
  suburbanStation: { draw: kit.suburbanStation, budget: [40000, 9000, 1500] },
  metroEntrance: { draw: kit.metroEntrance, budget: [16000, 5000, 900], loose: true },
  metroPavilion: { draw: kit.metroPavilion, budget: [12000, 5000, 900] },
  metroPlatformHall: { draw: kit.metroPlatformHall, budget: [16000, 6000, 1500] },
  metroConcourse: { draw: kit.metroConcourse, budget: [16000, 6000, 900] },
  tramStop: { draw: kit.tramStop, budget: [14000, 5000, 900] },
  metrobusStation: { draw: kit.metrobusStation, budget: [26000, 8000, 1500] },
  busStop: { draw: kit.busStop, budget: [5000, 1500, 300] },
  taxiRank: { draw: kit.taxiRank, budget: [5000, 1500, 300], loose: true },
  busBays: { draw: kit.busBays, budget: [6000, 2500, 400] },
  coachStation: { draw: kit.coachStation, budget: [20000, 6000, 1200] },
  footbridge: { draw: kit.footbridge, budget: [20000, 6000, 900] },
  airportTerminal: { draw: kit.airportTerminal, budget: [30000, 6000, 900] },
  airportPier: { draw: kit.airportPier, budget: [30000, 8000, 1500] },
  controlTower: { draw: kit.controlTower, budget: [9000, 2500, 500] },
  hangar: { draw: kit.hangar, budget: [9000, 1500, 400] },
  fireStation: { draw: kit.fireStation, budget: [5000, 1500, 400] },
  groundHelipad: { draw: kit.groundHelipad, budget: [1200, 600, 200] },
  apronSet: { draw: kit.apronSet, budget: [16000, 6000, 1500], loose: true },
  petrolStation: { draw: kit.petrolStation, budget: [16000, 4000, 600] },
  tollPlaza: { draw: kit.tollPlaza, budget: [20000, 6000, 1300] },
  parkingGarage: { draw: kit.parkingGarage, budget: [12000, 3000, 900] },
  ventTower: { draw: kit.ventTower, budget: [9000, 3000, 400] },
  cableCarStation: { draw: kit.cableCarStation, budget: [40000, 8000, 900] },
  cableMast: { draw: kit.cableMast, budget: [3500, 900, 200] },
  funicularStation: { draw: kit.funicularStation, budget: [9000, 3000, 900] },
  funicularEntrance: { draw: kit.funicularEntrance, budget: [6000, 1500, 300] },
};
const build = (draw: (b: B) => void, lod: Lod): ModelData => buildModel((b) => draw(b), { lod, seed: 1 });

describe('station kit', () => {
  for (const [name, { draw, budget, loose }] of Object.entries(PARTS)) it(`${name} keeps budget and size at every detail level`, () => {
    const [near, mid, far] = ([0, 1, 2] as const).map((lod) => build(draw, lod)) as [ModelData, ModelData, ModelData];
    [near, mid, far].forEach((m, lod) => {
      expect(m.triangles, `lod ${lod}`).toBeLessThanOrEqual(budget[lod]!);
      expect(m.triangles, `lod ${lod}`).toBeGreaterThan(10);
      expect(m.warnings ?? [], `lod ${lod}`).toEqual([]);
    });
    expect(near.colliders.length).toBeGreaterThan(0);
    if (loose) return;
    // The silhouette stays: no jump when the level of detail changes. Masts and flights of steps may go.
    const size = (m: ModelData, k: 0 | 2): number => m.bounds.max[k] - m.bounds.min[k];
    for (const k of [0, 2] as const) expect(Math.abs(size(near, k) - size(far, k)), `axis ${k}`).toBeLessThan(Math.max(4, size(near, k) * 0.3));
  });

  it('puts the roof deck of a car park two storeys up when there are three levels', () => {
    const m = build((b) => kit.parkingGarage(b, { levels: 3 }), 0);
    expect(m.anchors.find((a) => a.name === 'roof')?.position[1]).toBeCloseTo(6.2);
  });

  it('gives the pit of an entrance that fits the model', () => {
    const pit = kit.metroPit(), m = build(kit.metroEntrance, 0);
    expect(m.bounds.min[1]).toBeGreaterThanOrEqual(-pit.depth - 0.6);
  });
});
