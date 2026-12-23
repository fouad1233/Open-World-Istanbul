import { describe, expect, it } from 'vitest';
import { WakeTrails, wakeLife } from './wake-trails.ts';

const DT = 1 / 60;

/** Sails north for some seconds and returns the end position. */
function sail(t: WakeTrails, id: number, seconds: number, speed: number, width: number, x = 0, z = 0): number {
  for (let s = 0; s < seconds; s += DT) {
    t.update(DT);
    z -= speed * DT;
    t.add(id, x, z, 0, speed, width);
  }
  return z;
}

describe('wake trails', () => {
  it('stays behind a boat for its life and then disappears', () => {
    const t = new WakeTrails(256);
    sail(t, 1, 5, 8, 3);
    expect(t.used.count).toBeGreaterThan(8);
    const life = wakeLife(8, 3);
    expect(life).toBeGreaterThan(8);
    t.update(life - 1);
    expect(t.used.count).toBeGreaterThan(0);
    t.update(1.5);
    expect(t.used.count).toBe(0);
  });

  it('joins its pieces without gaps', () => {
    const t = new WakeTrails(256);
    sail(t, 1, 6, 6, 4);
    const slots = Array.from({ length: 256 }, (_, i) => i).filter((i) => t.isAlive(i)).sort((a, b) => t.times[a * 4]! - t.times[b * 4]!);
    for (let k = 1; k < slots.length; k++) {
      const a = slots[k - 1]! * 4, b = slots[k]! * 4;
      expect([t.ends[b], t.ends[b + 1], t.times[b], t.shapes[b + 2]]).toEqual([t.ends[a + 2], t.ends[a + 3], t.times[a + 2], t.shapes[a + 3]]);
    }
  });

  it('writes only a few slots per frame, however many boats there are', () => {
    const t = new WakeTrails(4096);
    for (let s = 0; s < 3; s += DT) {
      t.update(DT);
      for (let id = 0; id < 40; id++) t.add(id, id * 50, -s * 7, 0, 7, 4);
      expect(t.takeDirty().length).toBeLessThanOrEqual(80);
    }
    expect(t.used.count).toBeGreaterThan(40 * 7);
  });

  it('keeps 40 ferries and 40 speedboats at once', () => {
    const t = new WakeTrails(4096), at = Array.from({ length: 80 }, () => 0);
    for (let s = 0; s < 45; s += 0.1) {
      t.update(0.1);
      for (let id = 0; id < 80; id++) {
        const v = id < 40 ? 7 : 16;
        at[id]! -= v * 0.1;
        t.add(id, id * 60, at[id]!, 0, v, id < 40 ? 12 : 2.5);
      }
    }
    // The oldest piece of a ferry must still be there after 25 s.
    const oldest = Math.min(...Array.from({ length: 4096 }, (_, i) => i).filter((i) => t.isAlive(i)).map((i) => t.times[i * 4]!));
    expect(t.time - oldest).toBeGreaterThan(20);
  });

  it('starts anew after a stop or a teleport and leaves nothing at rest', () => {
    const t = new WakeTrails(256);
    sail(t, 1, 1, 0.3, 3);
    expect(t.used.count).toBe(0);
    sail(t, 1, 2, 8, 3);
    const before = t.used.count;
    sail(t, 1, 2, 8, 3, 5000, 5000);
    for (let i = 0; i < 256; i++) if (t.isAlive(i)) expect(Math.hypot(t.ends[i * 4]! - t.ends[i * 4 + 2]!, t.ends[i * 4 + 1]! - t.ends[i * 4 + 3]!)).toBeLessThan(10);
    expect(t.used.count).toBeGreaterThan(before);
  });
});
