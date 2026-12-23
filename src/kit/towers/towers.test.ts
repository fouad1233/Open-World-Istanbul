import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as kit from './index.ts';

type Draw = (b: ModelBuilderApi) => void;
const build = (draw: Draw, lod: Lod): ModelData => buildModel(draw, { lod, seed: 3 });

/** Everything big in the kit with the triangles it may cost at detail level 0, 1 and 2. */
const WORKS: Record<string, { draw: Draw; budget: readonly [number, number, number] }> = {
  ...Object.fromEntries((Object.keys(kit.FACADES) as kit.FacadeName[]).map((facade) => [`tower ${facade}`, { draw: (b: ModelBuilderApi) => void kit.tower(b, { facade }), budget: [30000, 14000, 1000] as const }])),
  'tower twisted': { draw: (b) => void kit.tower(b, { twist: 1, taper: 0.8, facade: 'fins', crown: 'screen', podium: {} }), budget: [60000, 15000, 1500] },
  'tower round': { draw: (b) => void kit.tower(b, { plan: kit.ovalPlan(36, 36), facade: 'fins', gardens: [{ at: 0.4 }] }), budget: [60000, 15000, 1500] },
};

describe('towers', () => {
  for (const [name, { draw, budget }] of Object.entries(WORKS)) {
    it(`${name} keeps budget, size and form at every level`, () => {
      const all = ([0, 1, 2] as const).map((lod) => build(draw, lod));
      if (process.env['SHOW']) console.log(name, all.map((m) => `${m.triangles} t ${m.instances.length} i`).join(' | '));
      all.forEach((m, lod) => {
        expect(m.warnings ?? [], `lod ${lod}`).toEqual([]);
        expect(m.triangles, `lod ${lod}`).toBeLessThan(budget[lod]!);
        for (const k of [0, 1, 2] as const) expect(Math.abs(m.bounds.max[k] - all[0]!.bounds.max[k]), `lod ${lod} axis ${k}`).toBeLessThan(8);
      });
      const { problems } = checkModel(all[0]!, { kind: 'landmark', lod: 0 });
      expect(problems).toEqual([]);
    });
  }
});
