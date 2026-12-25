import { describe, expect, it, vi } from 'vitest';
import type { ColliderShape, Vec3 } from '@contracts';
import type { FloorRaster } from '@contracts/ext/landmarks.ts';
import { bakeFloor } from './bake.ts';
import { Floors } from './floors.ts';
import { groundUnder } from './ground-under.ts';

const AT: Vec3 = [1000, 5, -2000];
const box = (x: number, y: number, z: number, w: number, h: number, d: number, rotation?: Vec3): ColliderShape => ({ shape: 'box', center: [x, y + h / 2, z], halfExtents: [w / 2, h / 2, d / 2], ...(rotation && { rotation }) });
const BOUNDS = { min: [-20, 0, -20] as Vec3, max: [20, 10, 20] as Vec3 };

async function floorsOf(shapes: ColliderShape[], yaw = 0, terrain = (_x: number, _z: number): number => 5): Promise<{ floors: Floors; raster: FloorRaster; at: (x: number, z: number) => number }> {
  const raster = bakeFloor(shapes, AT, yaw, await groundUnder(BOUNDS, AT, yaw, terrain, () => Promise.resolve()))!, floors = new Floors(() => {});
  floors.set('it', raster);
  // Relative to the landmark: wall = Infinity, terrain = 0.
  return { floors, raster, at: (x, z) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), px = AT[0] + x * c + z * s, pz = AT[2] + z * c - x * s;
    return floors.blocked(px, pz) ? Infinity : Math.max(0, floors.height(px, pz) - AT[1]);
  } };
}
/** Ten steps of 16 cm up to a plinth of 1.6 m, south to north. */
const plinth = [...Array.from({ length: 10 }, (_, i) => box(0, 0, 9 - i * 0.32, 6, 0.16 * (i + 1), 0.32)), box(0, 0, -1, 14, 1.6, 14)];

describe('floor of a landmark', () => {
  it.each([0, 0.6])('leads up the stairs onto the plinth, turned by %d', async (yaw) => {
    const { at } = await floorsOf(plinth, yaw);
    expect(at(0, 12)).toBe(0);
    expect(at(0, 0)).toBeCloseTo(1.6, 1);
    // Never more than one riser from the drawn step.
    for (let z = 5.9; z < 9; z += 0.1) expect(Math.abs(at(0.2, z) - 0.16 * Math.min(10, Math.floor((9.16 - z) / 0.32) + 1))).toBeLessThan(0.22);
    // Beside the plinth nobody stands in its wall, and nobody climbs it.
    expect(at(7.2, -1)).toBe(Infinity);
    expect(at(9, -1)).toBe(0);
  });

  it('closes what nobody reaches: roofs, high blocks, the inside of buildings', async () => {
    const { at } = await floorsOf([box(0, 0, 0, 10, 6, 10)]);
    expect(at(0, 0)).toBe(Infinity);
    expect(at(4.8, 0)).toBe(Infinity);
    expect(at(6, 0)).toBe(0);
  });

  it('lets people through a gate and under a roof, around columns, not over benches', async () => {
    const { at } = await floorsOf([box(-6, 0, 0, 8, 4, 0.6), box(6, 0, 0, 8, 4, 0.6), box(0, 3, 0, 4, 1, 0.6), box(0, 4, 10, 30, 0.3, 8), { shape: 'cylinder', center: [5, 2, 10], radius: 0.3, halfHeight: 2 }, box(-5, 0, 10, 2, 0.45, 0.5)]);
    expect(at(0, 0)).toBe(0);
    expect(at(6, 0)).toBe(Infinity);
    expect(at(0, 10)).toBe(0);
    expect(at(5, 10)).toBe(Infinity);
    expect(at(-5, 10)).toBe(Infinity);
  });

  it('is the terrain where a slope is higher than the slab', async () => {
    const { floors } = await floorsOf([box(0, -1, 0, 20, 2, 20)], 0, (x) => 5 + (x - AT[0]) * 0.2);
    expect(floors.height(AT[0] + 8, AT[2])).toBe(-Infinity);
    expect(floors.height(AT[0] + 3, AT[2])).toBeCloseTo(6, 1);
    // On the low side it is a wall from below.
    expect(floors.blocked(AT[0] - 10.2, AT[2])).toBe(true);
  });

  it('tells the map of people in square metres and keeps only what differs from the terrain', async () => {
    const { raster } = await floorsOf(plinth), { foot } = raster, code = (x: number, z: number): number => foot.cells[(AT[2] + z - foot.z) * foot.columns + AT[0] + x - foot.x]!;
    expect([code(0, 0), code(0, 15), code(7, -1)]).toEqual([2, 0, 1]);
    expect(raster.data.length).toBeLessThan(foot.cells.length * 4);
    expect(raster.start.some((s) => s < 0)).toBe(true);
  });

  it('offers seats on wide stairs, looking down', async () => {
    const { seats } = (await floorsOf(plinth, 0.6)).raster;
    expect(seats.length).toBeGreaterThanOrEqual(4);
    // The stairs lead down to the south of the model: yaw π from its front.
    for (let i = 0; i < seats.length; i += 4) expect(Math.cos(seats[i + 3]! - 0.6 - Math.PI)).toBeCloseTo(1, 3);
    expect((await floorsOf([box(0, 0, 0, 10, 0.4, 10)])).raster.seats).toHaveLength(0);
  });

  it('reports changes and forgets', async () => {
    const { raster } = await floorsOf(plinth), changed = vi.fn(), floors = new Floors(changed);
    floors.set('a', raster);
    floors.set('a', null);
    floors.set('b', null);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(floors.height(AT[0], AT[2])).toBe(-Infinity);
    expect([floors.bytes, floors.patches.size]).toEqual([0, 0]);
  });
});
