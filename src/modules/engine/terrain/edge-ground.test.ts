import { describe, expect, it } from 'vitest';
import type { ColliderShape, WorldIndex } from '@contracts';
import { EdgeGround } from './edge-ground.ts';

describe('ground past the last street', () => {
  it('is solid where there is land without a tile, and gone when nobody is near', () => {
    const solid = new Map<string, ColliderShape>();
    const index = { tiles: { '0_0': { bytes: 1, buildings: 0, land: 1, top: 9 } } } as unknown as WorldIndex;
    // Land rises to the north, everything south of z = 512 is sea.
    const edge = new EdgeGround({ index, groundHeight: (_x, z) => (z < 512 ? 12 - z / 100 : -5) }, {
      addStatic: ([shape], { position: [x, , z] }) => {
        const key = `${x / 512}_${z / 512}`;
        solid.set(key, shape!);
        return () => void solid.delete(key);
      },
    });
    edge.update(300, 300);
    // The own tile brings its own ground, the sea needs none.
    expect([...solid.keys()].sort()).toEqual(['-1_-1', '-1_0', '0_-1', '1_-1', '1_0']);
    const shape = solid.get('1_0')! as { cells: number; size: number; heights: Float32Array };
    expect([shape.cells, shape.size, shape.heights.length]).toEqual([16, 512, 289]);
    expect(shape.heights[0]).toBeCloseTo(12);
    expect(shape.heights[17]).toBeCloseTo(12 - 0.32);
    edge.update(310, 310);
    expect(edge.count).toBe(5);
    edge.update(300, 9000);
    expect(solid.size).toBe(0);
  });
});
