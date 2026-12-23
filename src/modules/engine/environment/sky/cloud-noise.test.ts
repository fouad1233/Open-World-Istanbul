import { describe, expect, it } from 'vitest';
import { cloudNoise } from './cloud-noise.ts';

describe('cloud noise', () => {
  const size = 32, data = cloudNoise(size);
  const at = (x: number, y: number, z: number, c: number): number => data[(z * size * size + y * size + x) * 4 + c]!;

  it('uses the whole range of every channel', () => {
    for (let c = 0; c < 4; c++) {
      let min = 255, max = 0, sum = 0;
      for (let i = c; i < data.length; i += 4) {
        min = Math.min(min, data[i]!);
        max = Math.max(max, data[i]!);
        sum += data[i]!;
      }
      expect(max - min).toBeGreaterThan(130);
      expect(sum / size ** 3).toBeGreaterThan(70);
      expect(sum / size ** 3).toBeLessThan(180);
    }
  });

  it('tiles without a seam', () => {
    let seam = 0, inside = 0;
    for (let y = 0; y < size; y++) for (let z = 0; z < size; z++) {
      seam += Math.abs(at(0, y, z, 0) - at(size - 1, y, z, 0));
      inside += Math.abs(at(10, y, z, 0) - at(11, y, z, 0));
    }
    expect(seam).toBeLessThan(inside * 1.6);
  });
});
