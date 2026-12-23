import { describe, expect, it } from 'vitest';
import type { GameContext } from '@contracts';
import { SeededRng } from '@core';
import type { Creature } from './creature.ts';
import type { Picture } from './picture.ts';
import { SQUARES } from './population.ts';
import { Roster } from './roster.ts';
import { Settlers } from './settlers.ts';
import type { Surroundings } from './surroundings.ts';

/** `ahead` = metres to an animal that appeared in front of the camera, 0 behind it. */
/** A stone square without end; the camera sees everything north of the player. */
function town(square = 1e6): { settlers: Settlers; roster: Roster; at: { x: number; y: number; z: number }; walk(seconds: number, speed: number): Array<{ c: Creature; ahead: number }> } {
  const at = { x: 0, y: 0, z: 0 };
  const world = { surfaceHeight: () => 0, groundAt: () => ({ id: 'plaza', walk: 1 }), isInsideBuilding: () => false, isWater: () => false, waterDepth: () => 0, districtAt: () => null, isReady: () => true, toLocal: ([lat]: readonly [number, number]) => ({ x: 0, z: lat === SQUARES[0]!.at[0] ? -square : 1e6 }) };
  const services: Record<string, unknown> = { world, render: { camera: {} } };
  const ctx = { services: { get: (n: string) => services[n], tryGet: (n: string) => services[n] }, time: { elapsed: 0 }, rng: (s: string) => new SeededRng(s) } as unknown as GameContext;
  const w = { now: 0, night: 0, rain: 0, wind: at, player: null, movers: [], vessels: [], food: [], ground: () => 0, water: () => false, walkable: () => 1, clear: () => true, top: () => null, voice: () => {}, perch: () => null, roost: () => null } as unknown as Surroundings & { food: [] };
  const roster = new Roster(w, undefined, () => {}), picture = { sees: (_c: unknown, _x: number, _y: number, z: number, _s: number, far: number) => z < at.z && at.z - z < far } as unknown as Picture, settlers = new Settlers(ctx, roster, picture);
  return {
    settlers, roster, at,
    walk(seconds, speed) {
      const fresh: Array<{ c: Creature; ahead: number }> = [];
      for (let t = 0; t < seconds; t += 0.05) {
        const before = new Set(roster.list);
        at.z -= speed * 0.05;
        settlers.update(0.05, at);
        for (const c of roster.list) if (!before.has(c)) fresh.push({ c, ahead: at.z - c.home.z > 0 ? Math.hypot(c.home.x - at.x, c.home.z - at.z) : 0 });
      }
      return fresh;
    },
  };
}
const names = (r: Roster): string => r.list.filter((c) => c.species === 'cat').map((c) => `${c.coat}${c.home.x.toFixed(1)},${c.home.z.toFixed(1)}`).sort().join(' ');

describe('settlers', () => {
  it('fill the square at once after an arrival and respect the limit', () => {
    const { settlers, roster, walk } = town();
    settlers.limit = 120;
    walk(1, 0);
    expect(roster.list.length).toBeGreaterThan(70);
    expect(roster.list.length).toBeLessThanOrEqual(120);
  });

  it('leave room for the flock of a famous square ahead', () => {
    for (const metres of [40, 300]) {
      const { roster, walk } = town(metres);
      let most = 0;
      for (let i = 0; i < 100; i++) {
        walk(1, metres > 100 ? 3 : 0);
        most = Math.max(most, roster.list.length);
      }
      expect(most).toBeLessThanOrEqual(250);
      expect([...roster.flocks].some((f) => f.birds.length === 150)).toBe(true);
    }
  });

  it('let nobody appear before the eyes of a walker', () => {
    const { walk } = town();
    walk(3, 0);
    const seen = walk(60, 5).filter((f) => f.c.species === 'cat');
    expect(seen.length).toBeGreaterThan(5);
    for (const f of seen) expect(f.ahead === 0 || f.ahead > 70).toBe(true);
  });

  it('meet the same cats after a walk around the block', () => {
    const { roster, at, settlers, walk } = town();
    settlers.limit = 5000;
    walk(1, 0);
    const first = names(roster);
    at.z -= 2000;
    walk(1, 0);
    expect(names(roster)).not.toBe(first);
    at.z = 0.05;
    walk(1, 0);
    expect(first.length).toBeGreaterThan(50);
    expect(names(roster)).toBe(first);
  });
});
