import { describe, expect, it } from 'vitest';
import { HEIGHT_ROW } from '@kit/world/index.ts';
import { yieldTo, type ShoreEdge } from './edge.ts';

const node = 20 * HEIGHT_ROW + 20;
const edge: ShoreEdge = {
  node: Uint16Array.of(node, node + 40), move: Float32Array.of(2, 0, 2, 0), y: Float32Array.of(-1.5, 1.3), farNode: Uint16Array.of(node), farY: Float32Array.of(-0.4),
  walls: [Float32Array.of(0, 76, 400, 76)],
};
const source = { tx: 0, tz: 0, patches: [], clears: [] };

describe('edge of the sea', () => {
  it('stays whole where no district shapes the ground', () => expect(yieldTo(source, edge)).toBe(edge));

  it('gives way to a district that has its own quay', () => {
    const own = yieldTo({ ...source, clears: [{ what: ['surfaces'], circle: [76, 76, 20] }] }, edge);
    expect(Array.from(own.move)).toEqual([0, 0, 2, 0]);
    expect(own.farNode.length).toBe(0);
    expect(own.walls.length).toBe(2);
    expect(own.walls[0]!.at(-2)!).toBeLessThanOrEqual(56);
    expect(own.walls[1]![0]!).toBeGreaterThanOrEqual(96);
  });
});
