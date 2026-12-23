import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel } from '../model/index.ts';
import * as kit from './index.ts';

/** Every ready-made house with the triangles it may cost at detail level 0, 1 and 2. */
const HOUSES: Record<string, { draw: (b: ModelBuilderApi, seed: number) => void; budget: readonly [number, number, number] }> = {
  timberHouse: { draw: (b, seed) => kit.timberHouse(b, { seed }), budget: [16000, 1500, 260] },
  timberRuin: { draw: (b, seed) => kit.timberHouse(b, { seed, wear: 1, attic: true }), budget: [16000, 1500, 260] },
  woodenMansion: { draw: (b, seed) => kit.woodenMansion(b, { seed }), budget: [45000, 5000, 900] },
  yali: { draw: (b, seed) => kit.yali(b, { seed, garden: [8, 8] }), budget: [40000, 5000, 900] },
  rowHouse: { draw: (b, seed) => kit.rowHouse(b, { seed }), budget: [16000, 1500, 260] },
  beyogluApartment: { draw: (b, seed) => kit.beyogluApartment(b, { seed }), budget: [60000, 5000, 900] },
  beyogluCorner: { draw: (b, seed) => kit.beyogluApartment(b, { seed, corner: 'left' }), budget: [70000, 6500, 1300] },
  passage: { draw: (b, seed) => kit.passage(b, { seed }), budget: [70000, 6000, 900] },
  galataHouse: { draw: (b, seed) => kit.galataHouse(b, { seed }), budget: [20000, 1500, 260] },
  sixtiesBlock: { draw: (b, seed) => kit.sixtiesBlock(b, { seed }), budget: [35000, 4000, 900] },
};

const build = (draw: (b: ModelBuilderApi, seed: number) => void, lod: Lod, seed: number): ModelData => buildModel((b) => draw(b, seed), { lod, seed: 1 });

describe('houses', () => {
  for (const [name, { draw, budget }] of Object.entries(HOUSES)) {
    it(`${name} keeps its budget at every detail level`, () => {
      for (const lod of [0, 1, 2] as const) for (const seed of [1, 2, 3, 4]) {
        const m = build(draw, lod, seed);
        expect(m.triangles, `lod ${lod} seed ${seed}`).toBeLessThan(budget[lod]);
        expect(m.triangles).toBeGreaterThan(20);
        expect(m.colliders.length).toBeGreaterThan(0);
      }
    });

    it(`${name} is the same for the same seed and keeps its size when seen from far`, () => {
      const [a, b, far] = [build(draw, 0, 7), build(draw, 0, 7), build(draw, 1, 7)];
      expect(a.triangles).toBe(b.triangles);
      expect(Array.from(a.nodes[0]!.meshes.solid!.positions.slice(0, 300))).toEqual(Array.from(b.nodes[0]!.meshes.solid!.positions.slice(0, 300)));
      for (const k of [0, 1, 2] as const) expect(Math.abs(a.bounds.max[k] - far.bounds.max[k])).toBeLessThan(2.6);
    });
  }

  it('street shares equal parts between houses', () => {
    const one = (b: ModelBuilderApi): void => kit.timberHouse(b, { seed: 2 });
    const alone = buildModel((b) => one(b), {});
    const shared = buildModel((b) => kit.street(b, () => b.repeat(5, [10, 0, 0], () => one(b))), {});
    expect(shared.instances.length).toBeLessThanOrEqual(alone.instances.length + 8);
    expect(shared.bounds.max[0]).toBeCloseTo(alone.bounds.max[0] + 40, 1);
  });

  it('the builder is untouched afterwards', () => {
    buildModel((b) => {
      const { at, ring } = b;
      kit.timberHouse(b, { seed: 1 });
      expect(b.at).toBe(at);
      expect(b.ring).toBe(ring);
      expect(Object.keys(b)).not.toContain('at');
    }, {});
  });

  it('mirrored and leaning frames draw their parts on the spot', () => {
    const plan = (b: ModelBuilderApi): void => kit.facade(b, { w: 20, h: 4, mat: 'plaster', openings: kit.row(10, 20, 1, { w: 1, h: 2 }) });
    const m = buildModel((b) => kit.street(b, () => b.at({ s: [-1, 1, 1] }, () => plan(b)).at({ rx: 0.2 }, () => plan(b))), {});
    expect(m.instances.length).toBe(0);
  });

  it('parts follow a turned house', () => {
    const m = buildModel((b) => kit.street(b, () => b.at({ x: 100, ry: Math.PI / 2 }, () => kit.facade(b, { w: 30, h: 4, mat: 'plaster', openings: kit.row(10, 30, 1, { w: 1, h: 2 }) }))), {});
    expect(m.instances.length).toBe(1);
    expect(m.bounds.max[0] - m.bounds.min[0]).toBeLessThan(1);
    expect(m.bounds.max[2] - m.bounds.min[2]).toBeCloseTo(30, 0);
  });
});

describe('colours', () => {
  it('blend and shade', () => {
    expect(kit.blend('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(kit.shade('#808080', 0)).toBe('#000000');
    expect(kit.shade('#808080', 2)).toBe('#ffffff');
  });
});
