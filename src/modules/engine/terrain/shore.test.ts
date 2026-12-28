import { describe, expect, it } from 'vitest';
import type { ShoreEdge } from '@kit/waterfront/edge.ts';
import { HEIGHT_ROW } from '@kit/world/index.ts';
import { calmBed, drawnHeights, FAR_STEP, MOVE_STEP, shoreBody, stoneCells } from './shore.ts';

/** Land west of x = 42 at 1.3 m, sea east of it: column 10 (x = 40) is the last on land, column 11 (x = 44) the first in the sea. */
function quay(): { heights: Float32Array; edge: ShoreEdge } {
  const heights = new Float32Array(HEIGHT_ROW ** 2), node: number[] = [], move: number[] = [], y: number[] = [];
  for (let j = 0, n = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++, n++) {
    heights[n] = i <= 12 ? 1.3 : -4;
    if (i === 11) node.push(n), move.push(2, 0), y.push(1.25);
    if (i === 12) node.push(n), move.push(-2, 0), y.push(-1.5);
  }
  return { heights, edge: { node: Uint16Array.from(node), move: Float32Array.from(move), y: Float32Array.from(y), farNode: Uint16Array.of(node[1]!), farY: Float32Array.of(-0.65), walls: [] } };
}

describe('edge of the sea in the ground', () => {
  it('packs three moves beside the height', () => {
    const { heights, edge } = quay(), out = drawnHeights(heights, edge), n = edge.node[1]!, code = out[n * 2 + 1]!;
    const up = Math.floor(code / 65536), rest = code - up * 65536, south = Math.floor(rest / 256);
    expect(out[n * 2]).toBeCloseTo(-1.5);
    expect((rest - south * 256 - 128) * MOVE_STEP).toBeCloseTo(-2);
    expect((south - 128) * MOVE_STEP).toBe(0);
    expect(-1.5 + (up - 128) * FAR_STEP).toBeCloseTo(-0.6, 1);
    expect(out[1]).toBe(128 + 128 * 256 + 128 * 65536);
  });

  it('makes the ground in front of the wall stone and lights it like level ground', () => {
    const { heights, edge } = quay(), ground = new Uint8Array(512 * 512).fill(9), normals = new Uint16Array(129 * 129 * 2).fill(1);
    for (let k = 0; k < ground.length; k++) if (k % 512 >= 42) ground[k] = 1;
    const cells = stoneCells(ground, edge, 1);
    expect(cells.has(100 * 512 + 43) && !cells.has(100 * 512 + 41) && !cells.has(100 * 512 + 60)).toBe(true);
    calmBed(normals, heights, edge);
    expect([10, 11, 12, 13].map((i) => normals[(50 * 129 + i) * 2])).toEqual([1, 0, 0, 1]);
  });

  it('bodies find flat ground up to an upright wall, and nothing in the water before it', () => {
    const { heights, edge } = quay(), body = shoreBody(heights, edge), walls = new Set<number>();
    for (let i = 0; i < body.positions.length; i += 3) if (Math.abs(body.positions[i]! - 42) < 1e-6) walls.add(Math.round(body.positions[i + 1]! * 100));
    expect([...walls].sort((a, b) => a - b)).toEqual([-150, 130]);
    // The height field below: level at x = 36, gone at x = 40.
    expect(body.heights[9]).toBeCloseTo(1.3);
    expect(body.heights[10]).toBeLessThan(-2.9);
    expect(body.indices.length / 6).toBe(3 * 128);
  });
});
