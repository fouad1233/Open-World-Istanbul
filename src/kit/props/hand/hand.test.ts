import { describe, expect, it } from 'vitest';
import { buildModel, checkModel } from '../../model/index.ts';
import { hand } from './index.ts';

/** Seen from close by: kernels, beads and the parts of a sandwich. */
const LARGE: Record<string, number> = { corn: 3300, 'half-bread': 2000 };
const build = (id: string, lod: 0 | 1 | 2, seed = 1): ReturnType<typeof buildModel> => buildModel((b) => hand[id]!.build(b, { seed }), { lod, seed: 1 });

describe('hand props', () => {
  for (const id of Object.keys(hand)) {
    it(`${id} is sound, cheap and lies in the hand`, () => {
      const max = LARGE[id] ?? 1500;
      for (const seed of [0, 1, 2]) {
        const [near, mid, away] = ([0, 1, 2] as const).map((lod) => build(id, lod, seed));
        for (const m of [near, mid, away]) expect(m!.warnings ?? []).toEqual([]);
        expect(near!.triangles).toBeLessThanOrEqual(max);
        expect(mid!.triangles).toBeLessThanOrEqual(960);
        expect(away!.triangles).toBeLessThanOrEqual(12);
        expect(checkModel(near!, { kind: 'prop', triangles: max, loose: Infinity }).problems, `seed ${seed}`).toEqual([]);
        // The fist at the origin touches the thing; the box of the horizon is not far from its size.
        for (const axis of [0, 1, 2] as const) {
          expect(near!.bounds.min[axis]).toBeLessThan(0.06);
          expect(near!.bounds.max[axis]).toBeGreaterThan(-0.06);
          const size = near!.bounds.max[axis] - near!.bounds.min[axis], box = away!.bounds.max[axis] - away!.bounds.min[axis];
          expect(Math.abs(size - box), `axis ${axis}`).toBeLessThan(Math.max(0.13, size * 0.75));
        }
        // Whoever throws or drops a thing copies its meshes, not its instances.
        expect(near!.instances).toEqual([]);
      }
      expect(hand[id]!.mass).toBeGreaterThan(0);
    });
  }

  it('guns point away from the body and mark their muzzle', () => {
    const guns = Object.entries(hand).filter(([, def]) => def.tags?.includes('gun') || def.tags?.includes('heavy'));
    expect(guns.length).toBeGreaterThanOrEqual(6);
    for (const [id] of guns) {
      const m = build(id, 0), muzzle = m.anchors.find((a) => a.name === 'muzzle');
      expect(muzzle!.position[2], id).toBeLessThan(-0.1);
      expect(Math.abs(muzzle!.position[0]), id).toBeLessThan(0.01);
    }
  });
});
