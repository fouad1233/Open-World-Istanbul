import { expect, it } from 'vitest';
import type { MeshData } from '@contracts';
import { material } from '@kit/materials/table.ts';
import { GLASS, PAINT, PAINT_2, TRIM, farGeometry } from './far-material.ts';

const triangle = (id: number): MeshData => ({
  positions: Float32Array.of(id, 0, 0, 1, 0, 0, 0, 1, 0), normals: new Float32Array(9).fill(1), uvs: new Float32Array(6), colors: new Uint8Array(12).fill(200),
  materials: new Float32Array(3).fill(id), indices: Uint32Array.of(0, 1, 2),
});

it('one geometry for all parts: indices follow, every vertex knows what it is', () => {
  const at = (id: string): number => material(id).index;
  const g = farGeometry({ solid: triangle(at('rubber')), paint: triangle(at('paint')), glass: triangle(at('glass')) }, triangle(1));
  expect([...g.index!.array]).toEqual([...Array(12).keys()]);
  const look = g.attributes.look!;
  expect([0, 3, 6, 9].map((v) => look.getW(v))).toEqual([TRIM, PAINT, GLASS, 1]);
  expect(look.getX(0)).toBeCloseTo(material('rubber').roughness);
  expect(farGeometry({ paint: triangle(at('paint-2')) }, null).attributes.look!.getW(0)).toBe(PAINT_2);
});
