import { describe, expect, it } from 'vitest';
import type { Lod, ModelData } from '@contracts';
import { buildModel, checkModel } from '../../model/index.ts';
import { drawProp } from '../index.ts';
import * as kit from './index.ts';
import { dice } from './parts.ts';

/** Shop windows and lamp rings are the show pieces of their room: one or two of them stand in it. */
const LARGE: Record<string, number> = { 'bakery-rack': 9900, 'pastry-counter': 10500, 'simit-counter': 10500, 'sweets-counter': 12500, 'greengrocer-stand': 12500, 'deli-counter': 8000, 'nut-stand': 9000, 'drinks-fridge-double': 6500, 'jeweller-window': 12500, 'back-bar': 8200, 'lamp-ring': 6300, 'lamp-ring-large': 11500 };
/** Hangs from the ceiling (y = 0) or on a wall. */
const HANGING = /ceiling|wall/;
const build = (id: string, lod: Lod, seed = 1): ModelData => buildModel((b) => kit.furniture[id]!.build(b, { seed }), { lod, seed: 1 });

describe('furniture', () => {
  it('has at least 200 props with ids in lower case and a line for the Atlas', () => {
    const ids = Object.keys(kit.furniture);
    expect(ids.length).toBeGreaterThanOrEqual(200);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(kit.furniture[id]!.about.length, id).toBeGreaterThan(10);
      expect(kit.furniture[id]!.tags?.length, id).toBeGreaterThan(0);
    }
  });

  for (const [id, def] of Object.entries(kit.furniture)) {
    it(`${id} is sound and cheap at every detail level`, () => {
      for (const seed of [0, 1, 2]) {
        const m = build(id, 0, seed), max = LARGE[id] ?? 6000;
        expect(checkModel(m, { kind: 'prop', triangles: max, gap: 0.04 }).problems, `seed ${seed}`).toEqual([]);
        expect(m.warnings ?? []).toEqual([]);
        if (!HANGING.test(def.tags!.join())) expect(m.bounds.min[1]).toBeGreaterThan(-0.02);
      }
      for (const lod of [1, 2] as const) {
        const { triangles } = build(id, lod);
        expect(triangles, `lod ${lod}`).toBeGreaterThan(0);
        expect(triangles, `lod ${lod}`).toBeLessThanOrEqual(lod === 1 ? 300 : 40);
      }
      if (def.breaksAt !== undefined) expect(def.mass).toBeGreaterThan(0);
      for (const tag of ['seat', 'bed'] as const) if (def.tags!.includes(tag) && id !== 'baby-cot' && id !== 'high-chair') expect(def.spots?.length, tag).toBeGreaterThan(0);
    });
  }

  it('looks the same for the same seed, wherever it stands in a model', () => {
    const alone = build('shelf-grocery', 0, 5).triangles;
    const second = buildModel((b) => { b.random(); drawProp(b, 'shelf-grocery', {}, 5); }, { lod: 0, seed: 9 }).triangles;
    expect(second).toBe(alone);
    expect(build('shelf-grocery', 0, 6).triangles).not.toBe(alone);
  });

  it('names the moving parts and keeps the names free when a prop stands twice in a room', () => {
    const names = (id: string): string[] => build(id, 0).nodes.map((n) => n.name);
    expect(names('cooker')).toEqual(expect.arrayContaining(['door', 'rack', 'light', 'flame']));
    expect(names('fridge')).toEqual(expect.arrayContaining(['door', 'door2', 'light']));
    for (const [id, node] of [['pedal-bin', 'lid'], ['doner-grill', 'spit'], ['cell-bars', 'door'], ['television', 'picture'], ['pide-oven', 'flame'], ['car-lift', 'lift']] as const) expect(names(id)).toContain(node);
    const twice = buildModel((b) => { drawProp(b, 'pedal-bin'); drawProp(b, 'pedal-bin', { x: 1 }); }, { lod: 0 });
    expect(twice.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(['lid', 'lid2']));
  });

  it('throws even dice', () => {
    const roll = dice(3), all = Array.from({ length: 4000 }, roll);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThan(1);
    expect(all.reduce((a, v) => a + v, 0) / all.length).toBeCloseTo(0.5, 1);
  });
});
