import { describe, expect, it } from 'vitest';
import { Scene } from 'three/webgpu';
import type { EnvironmentService, ItemDef, TileData, TileView } from '@contracts';
import { EDGE, groundIndex, TILE_SIZE } from '@kit/world/index.ts';
import { fitting, isContainer } from './bins.ts';
import { makeLook } from './looks.ts';
import { OWN_MODELS, rubbishBag } from './models.ts';
import { doorsteps, STEP_STRIDE } from './street/doorsteps.ts';
import { EveningBags } from './street/evening-bags.ts';
import { bagsOut, eveningOf } from './street/schedule.ts';
import { along, flight, launch, lob, type Arrow } from './throwing/ballistics.ts';

const O: Arrow = { x: 0, y: 1.6, z: 0 };

describe('throwing', () => {
  it('looks north and throws north, looks west and throws west', () => {
    const north = launch(0, 0, 8), west = launch(Math.PI / 2, 0, 8);
    expect(north.z).toBeLessThan(-6);
    expect(north.y).toBeGreaterThan(2);
    expect(west.x).toBeLessThan(-6);
    expect(Math.hypot(west.x, west.y, west.z)).toBeCloseTo(8, 6);
  });

  it('lobs into the target from above', () => {
    for (const to of [{ x: 4, y: 0.95, z: -3 }, { x: 0.8, y: 0.95, z: 0 }, { x: -6, y: 3, z: 2 }]) {
      const v = lob(O, to, 8.5), t = Math.hypot(to.x, to.z) / Math.hypot(v.x, v.z), end = along(O, v, t, { x: 0, y: 0, z: 0 });
      expect(end.x).toBeCloseTo(to.x, 6);
      expect(end.y).toBeCloseTo(to.y, 6);
      expect(end.z).toBeCloseTo(to.z, 6);
      expect(v.y - 9.81 * t).toBeLessThan(0);
    }
  });

  it('ends the arc on the ground, or after a while where there is none', () => {
    const ground = (_: Arrow, b: Arrow): Arrow | null => (b.y <= 0 ? { ...b, y: 0 } : null), v = launch(0, 0, 8.5);
    const land = flight(O, v, ground);
    expect(land.y).toBe(0);
    expect(-land.z).toBeGreaterThan(6);
    expect(-land.z).toBeLessThan(12);
    expect(flight(O, v, () => null).t).toBe(3);
  });
});

describe('bins', () => {
  const def = (id: string, kind: ItemDef['kind']): { item: ItemDef; count: number } => ({ item: { id, kind, name: { tr: id, en: id }, icon: id, price: 0 }, count: 1 });
  const bag = [def('simit', 'food'), def('simit-paper', 'trash'), def('garbage-bag', 'trash'), { ...def('can', 'trash'), count: 0 }];

  it('takes rubbish only, and household bags only into containers', () => {
    expect(fitting(bag, false).map((e) => e.item.id)).toEqual(['simit-paper']);
    expect(fitting(bag, true).map((e) => e.item.id)).toEqual(['simit-paper', 'garbage-bag']);
    expect(isContainer({ kind: 'bin', position: [0, 0, 0], yaw: 0, tags: ['container'] })).toBe(true);
    expect(isContainer({ kind: 'bin', position: [0, 0, 0], yaw: 0 })).toBe(false);
  });
});

/** Forty houses of 10 x 10 m, the door on the south side. */
function street(): TileData {
  const houses = 40, ground = new Uint8Array(TILE_SIZE ** 2).fill(groundIndex('sidewalk')), xz: number[] = [], edges: number[] = [];
  const ringStart = [0], polyStart = [0];
  for (let i = 0; i < houses; i++) {
    const x = 10 + (i % 8) * 25, z = 10 + Math.floor(i / 8) * 25;
    // West, south (door), east, north.
    xz.push(x, z, x, z + 10, x + 10, z + 10, x + 10, z);
    edges.push(0, EDGE.door, 0, 0);
    ringStart.push(ringStart.at(-1)! + 4);
    polyStart.push(i + 1);
  }
  const buildings = { count: houses, xz: Float32Array.from(xz), edges: Uint8Array.from(edges), ringStart: Uint32Array.from(ringStart), polyStart: Uint32Array.from(polyStart) };
  return { x: 0, z: 0, ground, heights: new Float32Array(200_000), buildings } as unknown as TileData;
}

describe('evening rubbish', () => {
  it('comes out between seven and half past ten and is collected in the night', () => {
    expect(bagsOut(12, 0, 0)).toBe(false);
    expect(bagsOut(19.1, 0, 0)).toBe(true);
    expect(bagsOut(19.1, 1, 0)).toBe(false);
    for (const habit of [0, 0.5, 1]) expect(bagsOut(23, habit, habit)).toBe(true);
    expect(bagsOut(1, 0, 0)).toBe(false);
    expect(bagsOut(1, 0, 1)).toBe(true);
    expect(bagsOut(4, 0, 1)).toBe(false);
  });

  it('counts the hours after midnight to the evening before', () => {
    expect(eveningOf(3, 23)).toBe(3);
    expect(eveningOf(4, 1)).toBe(3);
  });

  it('stands outside, beside the door', () => {
    const tile = street();
    const steps = doorsteps(tile), n = steps.length / STEP_STRIDE;
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThan(25);
    for (let i = 0; i < n; i++) {
      const x = steps[i * STEP_STRIDE]!, z = steps[i * STEP_STRIDE + 1]!;
      expect((z - 10) % 25).toBeCloseTo(10.55, 3);
      expect((x - 10) % 25).toBeCloseTo(6.5, 3);
    }
  });

  it('is on the street at night only, and never comes or goes before the eyes of the player', () => {
    const clock = { timeOfDay: 15, day: 1 }, bags = new EveningBags(clock as EnvironmentService, new Scene()), away = { x: -60, y: 0, z: 60 };
    void bags.layer().build({ data: street(), onDispose: () => {} } as unknown as TileView);
    const at = (hour: number, eye = away): number => {
      clock.timeOfDay = hour;
      bags.update(2, eye);
      return bags.count;
    };
    expect(at(15)).toBe(0);
    const late = at(23.5);
    expect(late).toBeGreaterThan(2);
    expect(at(1.5)).toBeLessThanOrEqual(late);
    clock.day = 2;
    expect(at(8)).toBe(0);
    bags.dispose();
  });
});

describe('looks', () => {
  it('turns every shape around its middle and keeps it small', () => {
    for (const [id, draw] of [...Object.entries(OWN_MODELS), ['rubbish', rubbishBag('#222')] as const]) {
      const look = makeLook(`test-${id}`, draw);
      let low = Infinity, high = -Infinity, triangles = 0;
      for (const [, mesh] of look.meshes) {
        for (let i = 1; i < mesh.positions.length; i += 3) [low, high] = [Math.min(low, mesh.positions[i]!), Math.max(high, mesh.positions[i]!)];
        triangles += mesh.indices.length / 3;
      }
      expect(low + high, id).toBeCloseTo(0, 4);
      expect(triangles, id).toBeLessThan(900);
    }
  });
});
