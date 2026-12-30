import { describe, expect, it } from 'vitest';
import type { Lod, ModelData } from '@contracts';
import { buildModel } from '../model/index.ts';
import { ivy, PLANTS, potPlant, SHAPES, tulipBed, wisteria } from './index.ts';

const LIMIT = [2500, 400, 20] as const;

/** Outline of the leaves from one side, `size` steps to the metre. */
function outline(m: ModelData, turn: number, size: number): Set<number> {
  const out = new Set<number>(), { positions: p, indices } = m.nodes[0]!.meshes.foliage!, c = Math.cos(turn), s = Math.sin(turn);
  const at = (i: number): [number, number] => [(p[i * 3]! * c + p[i * 3 + 2]! * s + 40) * size, (p[i * 3 + 1]! + 2) * size];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, d] = [at(indices[i]!), at(indices[i + 1]!), at(indices[i + 2]!)], area = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(Math.min(a[1], b[1], d[1])); y <= Math.max(a[1], b[1], d[1]); y++) for (let x = Math.floor(Math.min(a[0], b[0], d[0])); x <= Math.max(a[0], b[0], d[0]); x++) {
      const u = ((x - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (y - a[1])) / area, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) out.add(y * 4096 + x);
    }
  }
  return out;
}

describe('plants', () => {
  it('keep their outline when they change to fewer leaves', () => {
    // A bed is a carpet of single blades and has no crown.
    for (const p of PLANTS.filter((q) => q.id !== 'tulips')) p.sizes.forEach(([height, radius], variant) => {
      const [fine, few] = ([0, 1] as const).map((lod) => buildModel((b) => p.draw(b, { variant }), { lod, seed: p.id })), size = 90 / Math.max(height, radius * 2);
      for (const turn of [0, 1.1, 2.3]) {
        const a = outline(fine!, turn, size), b = outline(few!, turn, size), both = [...a].filter((c) => b.has(c)).length;
        expect(both / (a.size + b.size - both), `${p.id} ${variant}: shared part of both outlines`).toBeGreaterThan(0.76);
        expect(b.size / a.size, `${p.id} ${variant}: size of the outline`).toBeGreaterThan(0.82);
        expect(b.size / a.size, `${p.id} ${variant}: size of the outline`).toBeLessThan(1.25);
      }
    });
  });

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

  it('numbers fit into the instance data of the map', () => expect(SHAPES.length).toBeLessThanOrEqual(64));
});
