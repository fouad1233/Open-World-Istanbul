import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi } from '@contracts';
import { buildModel, checkModel } from '../../model/index.ts';
import * as kit from './index.ts';
import { crescent } from './adverts.ts';
import { ROAD_SIGNS } from './sign-table.ts';

/** Whole groups of things in one prop may cost more than a single one. */
const LARGE: Record<string, number> = { 'bike-stand-used': 7500, 'bike-dock': 7500, bicycle: 2400, 'road-works': 3400, 'play-tower': 2600, scaffolding: 2000, statue: 2600, 'antenna-mast': 1800, 'ac-unit': 1700, 'ac-unit-wall': 1700 };
/** Hanging things: they have no foot of their own. */
const OVERHEAD = /string|bunting|laundry|wall|bird-house$|bird-palace|meter-cabinet/;
const lods = [0, 1, 2] as const;
const build = (id: string, lod: Lod, seed = 1): ReturnType<typeof buildModel> => buildModel((b) => kit.street[id]!.build(b, { seed }), { lod, seed: 1 });

describe('street props', () => {
  it('there are at least 70 of them, named in lower case with dashes', () => {
    const ids = Object.keys(kit.street);
    expect(ids.length).toBeGreaterThanOrEqual(150);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const id of ids) expect(kit.street[id]!.about.length, id).toBeGreaterThan(10);
  });

  for (const [id, def] of Object.entries(kit.street)) {
    it(`${id} is sound and cheap at every detail level`, () => {
      for (const lod of lods) for (const seed of [0, 1, 2]) {
        const m = build(id, lod, seed);
        const max = lod === 0 ? (LARGE[id] ?? 1500) : lod === 1 ? Math.max(450, (LARGE[id] ?? 0) / 3) : 160;
        expect(m.triangles, `lod ${lod}`).toBeLessThanOrEqual(max);
        expect(m.warnings ?? [], `lod ${lod}`).toEqual([]);
        if (lod === 0) {
          const { problems } = checkModel(m, { kind: 'prop', triangles: max, loose: OVERHEAD.test(id) ? Infinity : 0, gap: 0.04 });
          expect(problems, `seed ${seed}`).toEqual([]);
          expect(m.bounds.min[1]).toBeGreaterThan(-0.12);
        }
      }
      // What a vehicle can knock over has a weight.
      if (def.breaksAt !== undefined) expect(def.mass).toBeGreaterThan(0);
    });
  }

  it('lamps carry real lights, seats carry spots', () => {
    for (const [id, def] of Object.entries(kit.street)) {
      if (def.tags?.includes('light')) expect(build(id, 0).lights.length, id).toBeGreaterThan(0);
      if (def.tags?.includes('seat')) expect(def.spots?.length, id).toBeGreaterThan(0);
    }
  });

  it('signals have a node for every lens, and two of them fit into one model', () => {
    const m = buildModel((b) => { kit.trafficLight(b); b.at(3, 0, 0, () => kit.trafficLight(b)); }, {});
    const names = m.nodes.map((n) => n.name);
    for (const n of ['signal.red', 'signal.yellow', 'signal.green', 'signal2.red']) expect(names).toContain(n);
    expect(buildModel((b) => kit.trafficLight(b, { lit: 'green' }), {}).nodes.length).toBe(1);
  });

  it('shows at least 25 different road signs', () => expect(Object.keys(ROAD_SIGNS).length).toBeGreaterThanOrEqual(25));

  it('the crescent follows the law of the flag', () => {
    // Radius 1/4 of the height outside, 1/5 inside, middles 1/16 apart: the sickle is 0.1125 thick at its belly.
    const points = crescent(0.25), left = points.filter(([, v]) => Math.abs(v) < 0.02).map(([u]) => u).sort((a, b) => a - b);
    expect(left[0]).toBeCloseTo(-0.25, 2);
    expect(left.at(-1)! - left[0]!).toBeCloseTo(0.1125, 2);
  });

  it('free functions take their options', () => {
    const wide = (draw: (b: ModelBuilderApi) => void): number => { const { bounds } = buildModel(draw, {}); return bounds.max[0] - bounds.min[0]; };
    expect(wide((b) => kit.ironBench(b, { w: 3 }))).toBeCloseTo(3, 1);
    expect(wide((b) => kit.billboard(b, { w: 9 }))).toBeGreaterThan(9);
    expect(wide((b) => kit.scaffolding(b, { bays: 5 }))).toBeGreaterThan(12.4);
  });
});
