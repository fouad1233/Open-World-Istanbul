import { describe, expect, it } from 'vitest';
import { ShelfPacker, type AtlasSlot } from './shelf-packer.ts';

const overlap = (a: AtlasSlot, b: AtlasSlot): boolean => a.page === b.page && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('ShelfPacker', () => {
  it('never lets two pictures overlap, also after places were freed', () => {
    const p = new ShelfPacker(512);
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const live: AtlasSlot[] = [];
    for (let i = 0; i < 1500; i++) {
      if (live.length > 60 && random() < 0.6) p.release(live.splice(Math.floor(random() * live.length), 1)[0]!);
      else {
        const w = 20 + random() * 200, h = 16 + random() * 70, slot = p.allocate(w, h);
        expect(slot.w).toBeGreaterThanOrEqual(w);
        expect(slot.h).toBeGreaterThanOrEqual(h);
        expect(slot.x + slot.w).toBeLessThanOrEqual(512);
        expect(slot.y + slot.h).toBeLessThanOrEqual(512);
        expect(live.some((s) => overlap(s, slot))).toBe(false);
        live.push(slot);
      }
    }
    expect(p.pages).toBeLessThan(9);
  });

  it('uses an emptied page again for another size', () => {
    const p = new ShelfPacker(256);
    const small = Array.from({ length: 16 }, () => p.allocate(128, 32));
    expect(p.pages).toBe(1);
    small.forEach((s) => p.release(s));
    p.allocate(256, 256);
    expect(p.pages).toBe(1);
  });

  it('refuses what is larger than a page', () => {
    expect(() => new ShelfPacker(128).allocate(200, 10)).toThrow(/does not fit/);
  });
});
