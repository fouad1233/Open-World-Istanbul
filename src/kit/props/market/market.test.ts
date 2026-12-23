import { describe, expect, it } from 'vitest';
import type { Lod } from '@contracts';
import { buildModel, checkModel } from '../../model/index.ts';
import { furniture } from '../furniture/index.ts';
import { hand } from '../hand/index.ts';
import { street } from '../street/index.ts';
import type { PropSet } from '../types.ts';
import * as kit from './index.ts';

const build = (set: PropSet, id: string, lod: Lod, seed = 1): ReturnType<typeof buildModel> => buildModel((b) => set[id]!.build(b, { seed }), { lod, seed: 1 });
/** Triangles close by: a whole stall with all its goods may cost more than one thing. */
const limit = (id: string): number => (/^(stall|simit-cart)/.test(id) ? 13000 : /-(cart|stand|stall)$|counter|souvenir|corn-pot|simit-rack/.test(id) ? 10500 : /-set-|tea-house|crate-|street-(fridge|grill)|board|carpet-stack|toy-stand/.test(id) ? 5500 : /^dish-/.test(id) ? 3600 : 3400);

describe('market props', () => {
  const ids = Object.keys(kit.market);

  it('there are at least 90 of them with ids that no other group uses', () => {
    expect(ids.length).toBeGreaterThanOrEqual(180);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const other of [street, furniture, hand]) expect(ids.filter((id) => id in other)).toEqual([]);
    expect(Object.keys(hand).filter((id) => id in street || id in furniture)).toEqual([]);
  });

  for (const id of ids) {
    it(`${id} is sound and cheap at every detail level`, () => {
      const def = kit.market[id]!, max = limit(id);
      expect(def.about.length).toBeGreaterThan(8);
      for (const seed of [0, 1, 2]) {
        const [near, mid, away] = ([0, 1, 2] as const).map((lod) => build(kit.market, id, lod, seed));
        for (const m of [near, mid, away]) expect(m!.warnings ?? []).toEqual([]);
        expect(near!.triangles).toBeLessThanOrEqual(max);
        expect(mid!.triangles).toBeLessThanOrEqual(Math.max(800, max / 4));
        expect(away!.triangles).toBeLessThanOrEqual(60);
        const { problems } = checkModel(near!, { kind: 'prop', triangles: max, loose: 0, gap: 0.04 });
        expect(problems, `seed ${seed}`).toEqual([]);
        expect(near!.bounds.min[1]).toBeGreaterThan(-0.06);
      }
      if (def.breaksAt !== undefined) expect(def.mass).toBeGreaterThan(0);
    });
  }

  it('carts and stalls shine at night, spits turn, smoke has a place', () => {
    for (const [id, def] of Object.entries(kit.market)) if (def.tags?.includes('light')) expect(build(kit.market, id, 0).lights.length, id).toBeGreaterThan(0);
    for (const [id, node] of [['doner-spit', 'doner.spin'], ['kebab-counter', 'doner.spin'], ['kokorec-stand', 'kokorec.spin']] as const) expect(build(kit.market, id, 0).nodes.map((n) => n.name)).toContain(node);
    for (const id of ['chestnut-cart', 'corn-cart', 'samovar', 'street-grill', 'salep-urn']) expect(build(kit.market, id, 1).anchors.map((a) => a.name), id).toContain('steam');
  });

  it('chairs offer a seat, groups one for every chair', () => {
    for (const [id, def] of Object.entries(kit.market)) if (def.tags?.includes('seat')) expect(def.spots?.length, id).toBeGreaterThan(0);
    expect(kit.market['cafe-set-4']!.spots).toHaveLength(4);
    expect(kit.market['restaurant-set-6']!.spots).toHaveLength(6);
  });

  it('awnings and tables take their size', () => {
    const wide = (w: number): number => { const { bounds } = buildModel((b) => kit.awning(b, { w }), {}); return bounds.max[0] - bounds.min[0]; };
    expect(wide(6)).toBeCloseTo(6, 1);
    expect(kit.shade('#808080', 0.5)).toBe('#404040');
    expect(kit.shade('#ffffff', 2)).toBe('#ffffff');
  });
});
