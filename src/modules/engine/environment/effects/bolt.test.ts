import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core';
import { lightningBolt } from './bolt.ts';

describe('lightning bolt', () => {
  it('leads from the cloud to the ground and its branches end above it', () => {
    const lines = lightningBolt({ x: 100, y: 900, z: 0 }, { x: 0, y: 0, z: 50 }, new SeededRng('bolt'));
    expect(lines[0]![0]).toMatchObject({ x: 100, y: 900, z: 0 });
    expect(lines[0]!.at(-1)).toMatchObject({ x: 0, y: 0, z: 50 });
    expect(lines).toHaveLength(6);
    for (const branch of lines.slice(1)) {
      expect(branch.at(-1)!.y).toBeGreaterThanOrEqual(20);
      expect(branch.at(-1)!.strength).toBeLessThan(branch[0]!.strength);
    }
    // Fits into the buffers of `Lightning`.
    expect(lines.reduce((n, l) => n + l.length, 0)).toBeLessThanOrEqual(220);
  });
});
