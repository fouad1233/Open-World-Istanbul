import { describe, expect, it } from 'vitest';
import { glowSeeds } from './glow-seeds.ts';
import { material } from './table.ts';

const window = material('window').index, brick = material('brick').index;

/** Two window quads and a brick triangle; the second quad is cut along the other diagonal. */
const materials = Float32Array.from([...Array<number>(8).fill(window), brick, brick, brick]);
const positions = Array.from({ length: 33 }, (_, i) => (i * 0.37) % 5);
const indices = [0, 1, 2, 0, 2, 3, 5, 6, 7, 7, 4, 5, 8, 9, 10];

describe('glowSeeds', () => {
  const out = glowSeeds(materials, positions, indices);

  it('gives one number to all corners of a pane and another to the next pane', () => {
    expect(new Set(out.slice(0, 4)).size).toBe(1);
    expect(new Set(out.slice(4, 8)).size).toBe(1);
    expect(out[0]).not.toBe(out[4]);
  });

  it('keeps the table index and leaves everything else alone', () => {
    expect([...out].map(Math.floor)).toEqual([...materials]);
    expect(out[0]! % 1).toBeGreaterThan(0.01);
    expect([...out.slice(8)]).toEqual([brick, brick, brick]);
    expect(materials[0]).toBe(window);
  });

  it('returns the same array when nothing can choose', () => {
    const plain = new Float32Array(3).fill(brick);
    expect(glowSeeds(plain, positions, [0, 1, 2])).toBe(plain);
  });
});
