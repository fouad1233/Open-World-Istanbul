import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '@contracts/ext/landmarks.ts';
import { mapExists, openCity, type City } from './dev/city.ts';
import type { Crowd } from './life/crowd.ts';
import { Sit } from './mind/tasks/act.ts';

/** The New Mosque on its square in Eminönü: 23 steps on both sides of the court, passers-by all day. */
describe.skipIf(!mapExists)('people on the stairs of a real landmark', () => {
  let city: City, npcs: Crowd;

  beforeAll(async () => {
    city = await openCity(41.01736, 28.9716, ['world', 'roads', 'entities', 'interaction', 'npcs', 'landmarks']);
    city.sky.timeOfDay = 15;
    npcs = city.kernel.context.services.get('npcs') as unknown as Crowd;
    const { patches } = city.kernel.context.services.get('floors');
    await vi.waitFor(() => {
      city.step();
      expect(patches.has('yeni-cami') && npcs.list.length > 40).toBe(true);
    }, { timeout: 90000, interval: 5 });
  }, 200000);
  afterAll(() => {
    vi.stubGlobal('cancelAnimationFrame', () => {});
    city?.kernel.dispose();
    vi.unstubAllGlobals();
  });

  it('stand on the steps, walk up and down, and never through walls', async () => {
    const { services } = city.kernel.context, world = services.get('world'), floors = services.get('floors'), map = npcs.street.map;
    let sunk = 0, walls = 0, above = 0, seen = 0, jumps = 0;
    const rested = new Set<number>(), up = new Set<number>(), last = new Map<number, number>();
    for (let i = 0; i < 30 * 60; i++) {
      city.step();
      if (i % 10) continue;
      await new Promise((r) => setTimeout(r));
      for (const p of npcs.list) {
        const { x, y, z } = p.position, floor = floors.height(x, z);
        if (p.fixed && p.task instanceof Sit && p.task.spot.tags?.includes('landmark')) rested.add(p.id);
        if (p.flying || p.fixed || !p.alive) continue;
        seen++;
        if (!map.free(x, z)) walls++;
        if (floor > -Infinity) {
          if (y < floor - 0.25) sunk++;
          if (floor > world.groundHeight(x, z) + 0.3) {
            above++;
            up.add(p.id);
          }
        }
        const before = last.get(p.id);
        if (before !== undefined && Math.abs(before - y) > 1.2) jumps++;
        last.set(p.id, y);
      }
    }
    console.info(`${rested.size} sat down on a landmark`);
    console.info(`${seen} samples, ${walls} in walls, ${above} on the landmark by ${up.size} people, ${sunk} sunk, ${jumps} jumps`);
    expect(sunk / Math.max(1, above)).toBeLessThan(0.01);
    expect(walls / seen).toBeLessThan(0.005);
    expect(up.size).toBeGreaterThan(2);
    // A steep bank of the terrain now and then, but nobody falls off the court.
    expect(jumps).toBeLessThan(10);
  }, 200000);
});
