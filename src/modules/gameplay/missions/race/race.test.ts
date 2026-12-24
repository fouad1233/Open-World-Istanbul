import { describe, expect, it } from 'vitest';
import type { CarPhysics, Vec3, Vehicle } from '@contracts';
import { GHOST_STEP, Records } from '../records.ts';
import { Ride } from '../run/ride-watch.ts';
import { countdown, lapTime, withKeys } from '../run/words.ts';
import { GhostRecorder, ghostAt } from './ghost.ts';
import { layOut, medalFor, medalTimes, withoutSpurs } from './lay-out.ts';
import { Rival } from './rival.ts';
import { curve, timeFor, Track } from './track.ts';

const CAR = { type: 'car', mass: 1200, power: 150, topSpeedKmh: 200, grip: 1 } as CarPhysics;
const straight: Vec3[] = [[0, 0, 0], [0, 0, -1000]];
const corner: Vec3[] = [[0, 0, 0], [0, 0, -500], [500, 0, -500]];

describe('track', () => {
  it('puts the right-hand side to the right', () => {
    const t = new Track(straight), p = t.at(100, 2, { x: 0, y: 0, z: 0, yaw: 9 });
    expect(p.x).toBeCloseTo(2);
    expect(p.z).toBeCloseTo(-100);
    expect(p.yaw).toBeCloseTo(0);
  });
  it('slows down for a corner and not on a straight', () => {
    const a = new Track(straight).speeds(CAR), b = new Track(corner).speeds(CAR);
    expect(Math.max(...a)).toBeGreaterThan(38);
    expect(b[125]).toBeLessThan(14);
    expect(timeFor(b)).toBeGreaterThan(timeFor(a) + 3);
  });
  it('finds the progress of a car beside the line', () => {
    expect(new Track(straight).progress(6, -300, 250)).toBeCloseTo(300, -1);
  });
  it('cuts off a dead end but keeps a real corner', () => {
    const spur: Vec3[] = [[0, 0, 0], [0, 0, -300], [40, 0, -300], [0, 0, -300], [0, 0, -600]];
    expect(new Track(withoutSpurs(spur)).length).toBeLessThan(620);
    expect(new Track(withoutSpurs(corner)).length).toBeGreaterThan(980);
  });
  it('a curve goes through its places', () => {
    const via: Vec3[] = [[0, 5, 0], [100, 9, 0], [100, 5, 100]];
    for (const v of via) expect(curve(via).some((p) => Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) < 0.01)).toBe(true);
  });
  it('laps give every gate again, the last one at the very end', () => {
    const { track, checks } = layOut({ id: 'x', kind: 'water', laps: 2, vehicle: 'jet-ski', rivals: [], pace: 1, via: [[0, 0], [0, 200], [200, 200], [0, 0]] }, ([a, b]) => [a, 0, b], undefined);
    expect(checks).toHaveLength(6);
    expect(checks.at(-1)!.s).toBeCloseTo(track.length);
    for (let i = 1; i < 6; i++) expect(checks[i]!.s).toBeGreaterThan(checks[i - 1]!.s);
  });
});

describe('rival', () => {
  const race = (block: number | null): { seconds: number; most: number } => {
    const track = new Track(straight), r = new Rival(track, track.speeds(CAR), { s: 0, side: 1.7 }, 0.8, 4);
    let seconds = 0, most = 0;
    for (; r.s < track.length - 1 && seconds < 200; seconds += 1 / 60) {
      r.step(1 / 60, r.s, block === null ? [] : [{ ahead: block - r.s, side: 1.7, speed: 0 }]);
      if (block !== null && Math.abs(block - r.s) < 3) most = Math.max(most, 2.9 - Math.abs(r.side - 1.7));
    }
    return { seconds, most };
  };
  it('reaches the finish in the time of its skill', () => {
    const track = new Track(straight);
    expect(race(null).seconds).toBeGreaterThan(timeFor(track.speeds(CAR)));
    expect(race(null).seconds).toBeLessThan((timeFor(track.speeds(CAR)) / 0.8) * 1.15);
  });
  it('goes round a parked car', () => {
    expect(race(500).most).toBeLessThan(0.7);
  });
});

describe('results', () => {
  it('medals', () => {
    const times = medalTimes(100);
    expect([100, 110, 130, 150].map((t) => medalFor(t, times))).toEqual(['gold', 'silver', 'bronze', null]);
  });
  it('a worse run keeps the best time and the better medal', () => {
    const r = new Records();
    expect(r.offer('a', 100, true, 'silver')).toBe(true);
    expect(r.offer('a', 120, true, 'bronze')).toBe(false);
    expect(r.get('a')).toEqual({ best: 100, medal: 'silver' });
  });
  it('ghosts drive the way that was recorded', () => {
    const g = new GhostRecorder(), car = { position: { x: 0, y: 1, z: 0 }, yaw: 3.1 } as unknown as Vehicle;
    for (let t = 0; t < 5; t += 0.1) {
      (car.position as { x: number }).x = t * 10;
      g.tick(t, car);
    }
    expect(ghostAt(g.run, 2 + GHOST_STEP / 2)!.position[0]).toBeCloseTo(22.5, 0);
    expect(ghostAt(g.run, 60)).toBeNull();
  });
  it('comfort suffers from hard braking and hits, not from a calm ride', () => {
    const car = { speed: 10, yaw: 0 } as { speed: number; yaw: number }, calm = new Ride(car as Vehicle);
    for (let t = 0; t < 60; t += 0.1) calm.tick(0.1);
    expect(calm.comfort).toBe(1);
    for (let t = 0; t < 1.2; t += 0.1) {
      car.speed -= 0.9;
      calm.tick(0.1);
    }
    expect(calm.comfort).toBeLessThan(0.98);
    calm.hit(6);
    expect(calm.crashes).toBe(1);
    expect(calm.comfort).toBeLessThan(0.8);
  });
  it('words and clocks', () => {
    expect(lapTime(127.44)).toBe('2:07.4');
    expect(countdown(59.2)).toBe('1:00');
    expect(withKeys({ tr: '{move} {interact}', en: '' }, 'gamepad').tr).toBe('sol çubuk {interact}');
  });
});
