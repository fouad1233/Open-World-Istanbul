import { describe, expect, it } from 'vitest';
import type { Lod } from '@contracts';
import { buildModel } from '../model/index.ts';
import { ivy, PLANTS, potPlant, SHAPES, tulipBed, wisteria } from './index.ts';

const LIMIT = [2500, 400, 20] as const;

describe('plants', () => {
  for (const p of PLANTS) it(`${p.id}: budget, size and determinism`, () => {
    p.sizes.forEach(([height, radius], variant) => {
      for (const lod of [0, 1, 2] as Lod[]) {
        const make = () => buildModel((b) => p.draw(b, { variant }), { lod });
        const m = make();
        expect(m.triangles, `variant ${variant}, LOD ${lod}`).toBeLessThanOrEqual(LIMIT[lod]!);
        if (lod === 2) continue;
        expect(Math.abs(m.bounds.max[1] / height - 1), `height of variant ${variant}, LOD ${lod}: ${m.bounds.max[1]}`).toBeLessThan(lod ? 0.25 : 0.17);
        const r = Math.max(m.bounds.max[0], -m.bounds.min[0], m.bounds.max[2], -m.bounds.min[2]);
        expect(r / radius, `radius of variant ${variant}, LOD ${lod}: ${r}`).toBeGreaterThan(0.8);
        expect(r / radius, `radius of variant ${variant}, LOD ${lod}: ${r}`).toBeLessThan(1.45);
      }
      const a = buildModel((b) => p.draw(b, { variant }), { lod: 1 }), b2 = buildModel((b) => p.draw(b, { variant }), { lod: 1 });
      expect(a.nodes[0]!.meshes.foliage?.positions).toEqual(b2.nodes[0]!.meshes.foliage?.positions);
    });
  });

  it('small things stay small', () => {
    for (const draw of [(b: never) => tulipBed(b), (b: never) => potPlant(b, 'laurel'), (b: never) => ivy(b, { w: 5, h: 4 }), (b: never) => wisteria(b)]) {
      expect(buildModel(draw as never, { lod: 0 }).triangles).toBeLessThan(2600);
      expect(buildModel(draw as never, { lod: 1 }).triangles).toBeLessThan(620);
    }
  });

  it('numbers fit into the instance data of the map', () => expect(SHAPES.length).toBeLessThanOrEqual(32));
});
