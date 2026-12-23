import { describe, expect, it } from 'vitest';
import type { TileKey } from '@contracts';
import { share } from './live/city-lights.ts';
import { city, hasMap, index, misplaced, planReal } from './plan/real-tiles.ts';
import { quarterOf, RULES, STALLS, PLACES, CAFES } from './plan/rules.ts';
import { buildShape, footOf } from './shapes/build.ts';
import { linesOf, plate, slotOf } from './shapes/kinds.ts';

describe('kinds', () => {
  it('every kind in the rules exists', () => {
    const kinds = [...RULES.flatMap((r) => r.kinds), ...STALLS, ...Object.values(PLACES).flatMap((p) => p.kinds), ...Object.values(CAFES).flat()].filter((k) => k !== '@bench');
    for (const k of kinds) expect(footOf(k), k).not.toBeNull();
  });

  it('a name plate waits for its text', () => {
    const shape = buildShape(plate('ISTIKLAL CADDESI', false))!;
    expect(shape.signs.map((s) => slotOf(s.text)).sort()).toEqual([0, 1]);
    expect(shape.lods).toHaveLength(3);
    expect(linesOf(-7)).toBeTypeOf('string');
  });

  it('a lamp needs only the ground under its post', () => {
    const foot = footOf('lamp-road')!;
    expect(foot.z1 - foot.z0).toBeLessThan(0.6);
    expect(foot.height).toBeGreaterThan(10);
  });
});

it('quarters without a district file follow the municipality', () => {
  expect(quarterOf(undefined, 'Fatih')).toBe('ottoman');
  expect(quarterOf(undefined, undefined)).toBe('dense');
});

it('distant lamps thin out', () => {
  expect(share(200)).toBe(1);
  expect(share(5000)).toBeLessThan(0.25);
});

describe.skipIf(!hasMap)('50 tiles of the real map', () => {
  it('nothing stands on a carriageway or in a house, and a plan repeats itself', { timeout: 240_000 }, async () => {
    const world = index(), streets = await city(), keys = (Object.keys(world.tiles) as TileKey[]).filter((k) => world.tiles[k]!.buildings > 150);
    let count = 0;
    const wrong: ReturnType<typeof misplaced> = [];
    for (let i = 0; i < 50; i++) {
      const { tile, props } = await planReal(keys[Math.floor(((i + 0.5) * keys.length) / 50)]!, world, streets);
      count += props.count;
      wrong.push(...misplaced(tile, props));
      if (i === 25) expect((await planReal(tile.key, world, streets)).props.place).toEqual(props.place);
    }
    expect(count).toBeGreaterThan(20_000);
    expect(wrong).toEqual([]);
  });
});
