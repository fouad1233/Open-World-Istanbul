import { describe, expect, it } from 'vitest';
import { hoursUntil, turnClock } from './devices/bed.ts';
import { findDoorstep } from './doors/doorstep.ts';
import { wallBehind } from './doors/entrance.ts';
import { freeBay, readCars, repairPrice } from './garage/stored-cars.ts';
import { HATS, readLook, step } from './panels/outfits.ts';
import { Frame, offset } from './room/frame.ts';
import { newSave, readSaved } from './saved.ts';

/** One house, 10 x 10 m around the origin, on ground at y = 5; the sea begins at x = 20. */
const world = {
  isInsideBuilding: (x: number, z: number) => Math.abs(x) < 5 && Math.abs(z) < 5,
  isWater: (x: number) => x > 20,
  surfaceHeight: () => 5,
};

describe('doorstep', () => {
  it('stands outside with the back to the house', () => {
    const step = findDoorstep(world, 1, 0, 90)!;
    expect(step.position[0]).toBeGreaterThan(5.5);
    expect(step.position[0]).toBeLessThan(6.5);
    expect(step.position[1]).toBe(5);
    // Looks east: -Z turned right by 90 degrees.
    expect([-Math.sin(step.yaw), -Math.cos(step.yaw)].map((v) => Math.round(v))).toEqual([1, -0]);
  });
  it('finds the nearest wall when the door has no direction', () => {
    const step = findDoorstep(world, 0, 4)!;
    expect(step.position[2]).toBeGreaterThan(5.5);
    expect(Math.abs(step.position[0])).toBeLessThan(0.5);
  });
  it('comes to the house from a point on the pavement', () => {
    const step = findDoorstep(world, 0, -8)!;
    expect(step.position[2]).toBeLessThan(-5.5);
    expect(step.position[2]).toBeGreaterThan(-6.5);
  });
  it('never stands in the water', () => {
    expect(findDoorstep(world, 30, 0)).toBeNull();
  });
});

describe('frame', () => {
  it('goes to the world and back, with the windows towards their heading', () => {
    const f = new Frame(100, -40, 110), there = f.toWorld([1, 2, -3]), back = f.toLocal(there);
    back.forEach((v, i) => expect(v).toBeCloseTo([1, 2, -3][i]!));
    const [x, , z] = f.toWorld([0, 0, -1]), heading = (Math.atan2(x - 100, -(z + 40)) * 180) / Math.PI;
    expect(heading).toBeCloseTo(110);
  });
  it('places a point in front of something that is turned', () => {
    const [x, , z] = offset([2, 0, 0], Math.PI / 2, [0, 0, -1]);
    expect(x).toBeCloseTo(1);
    expect(z).toBeCloseTo(0);
  });
});

describe('garage', () => {
  it('keeps every car in a bay of its own', () => {
    const cars = readCars([{ id: 'taxi', bay: 1, health: 500 }, { id: 'taxi', bay: 1 }, { id: 'ferry', bay: 9 }, null, { bay: 0 }, { id: 'dolmus', bay: 0 }], 3);
    expect(cars.map((c) => [c.id, c.bay])).toEqual([['taxi', 1], ['taxi', 0], ['ferry', 2]]);
    expect(freeBay([0, 1, 2], 3)).toBe(-1);
  });
  it('asks a fair price', () => {
    expect(repairPrice(1000, 4500)).toBe(0);
    expect(repairPrice(0, 4500)).toBe(4500);
    expect(repairPrice(990, 4500)).toBe(50);
  });
});

describe('save', () => {
  it('survives anything', () => {
    for (const junk of [null, 7, 'x', [], { rooms: 3, owned: 'a', paid: [], look: {}, clock: -4, inside: { id: 'a' } }]) expect(readSaved(junk)).toEqual(newSave());
  });
  it('gives back what was stored', () => {
    const state = { ...newSave(), rooms: { 'home-cihangir': { rubbish: 0.5 } }, owned: ['home-balat'], paid: { 'hotel-room': 4 }, clock: 99, inside: { id: 'home-balat', seed: 3, exit: { position: [1, 2, 3] as [number, number, number], yaw: 1 } } };
    expect(readSaved(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });
});

it('wakes up at the right time', () => {
  expect(hoursUntil(23, 7.5)).toBe(8.5);
  expect(hoursUntil(7.5, 7.5)).toBe(24);
});

it('walks round and round through the hats', () => {
  expect(step(HATS, 'none', -1)).toBe('captain');
  expect(step(HATS, 'captain', 1)).toBe('none');
  expect(readLook({ top: {} })).toBeNull();
});

it('wakes up on the next day of the calendar', async () => {
  // Like the real one: a new day begins only when the clock itself runs over midnight.
  const environment = { timeOfDay: 23, day: 4, setTime(h: number) {
    this.timeOfDay = h;
    if (h > 23.9) setTimeout(() => this.day++, 5);
  } };
  await turnClock(environment, 8.5);
  expect([environment.day, environment.timeOfDay]).toEqual([5, 7.5]);
  await turnClock(environment, 4.5);
  expect([environment.day, environment.timeOfDay]).toEqual([5, 12]);
});

it('hangs the entrance flat on the wall', () => {
  // A wall along x at z = -1, and one that runs away by 0.2 m per metre; the body looks to +z, away from the house.
  const at = { position: [0, 0, 0] as [number, number, number], yaw: Math.PI };
  const flat = wallBehind({ isInsideBuilding: (_, z) => z < -1 }, at)!, slanted = wallBehind({ isInsideBuilding: (x, z) => z < -1 + x * 0.2 }, at)!;
  expect(flat.z).toBeCloseTo(-1, 1);
  expect(flat.yaw).toBeCloseTo(Math.PI, 5);
  // Its front must be square to the wall: along the wall nothing of it is seen.
  const front = [-Math.sin(slanted.yaw), -Math.cos(slanted.yaw)];
  expect(front[0]! * 1 + front[1]! * 0.2).toBeCloseTo(0, 1);
  expect(wallBehind({ isInsideBuilding: () => false }, at)).toBeNull();
});
