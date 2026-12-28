import { describe, expect, it } from 'vitest';
import { hash2 } from '@core';
import { landShares } from './far-surface.ts';

const SEA = 9;

describe('share of land around the nodes of the far terrain', () => {
  it('is what counting 64 places per node gives, borders included', () => {
    const ground = { cell: 8, width: 160, height: 128, x: -512, z: 512, data: new Uint8Array(160 * 128) };
    for (let j = 0; j < ground.height; j++) for (let i = 0; i < ground.width; i++) ground.data[j * ground.width + i] = hash2(i >> 3, j >> 3, 5) < 0.5 ? SEA : 1;
    const nodes = { x: -512, z: 512, cell: 32, width: 41, height: 33 }, share = landShares(ground, SEA, nodes);
    const at = (v: number, corner: number, size: number): number => Math.min(size - 1, Math.max(0, Math.floor((v - corner) / 8)));
    for (let j = 0; j < nodes.height; j++) for (let i = 0; i < nodes.width; i++) {
      let land = 0;
      for (let dz = -56; dz < 64; dz += 16) for (let dx = -56; dx < 64; dx += 16) if (ground.data[at(512 + j * 32 + dz, 512, 128) * 160 + at(-512 + i * 32 + dx, -512, 160)] !== SEA) land++;
      expect(share[j * nodes.width + i]).toBeCloseTo(land / 64, 6);
    }
  });
});
