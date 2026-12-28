import { describe, expect, it } from 'vitest';
import type { Vehicle } from '@contracts';
import { recipes } from '../recipes/index.ts';
import { PACK } from '../samples/pack.ts';
import { drive, geared } from './drivetrain.ts';
import { stepSound } from './game-events.ts';
import { classify, Surroundings } from './surroundings.ts';

const car = (o: { rpm?: number; speed?: number; throttle?: number; engine?: string; redline?: number }): Vehicle =>
  ({
    rpm: o.rpm ?? 0, speed: o.speed ?? 0, controls: { throttle: o.throttle ?? 0, boost: 0, collective: 0 },
    def: { sound: { engine: o.engine ?? 'i4' }, physics: { type: 'car', topSpeedKmh: 180, gears: [3.5, 2, 1.4, 1, 0.8], redlineRpm: o.redline ?? 6500 } },
  }) as unknown as Vehicle;
const run = (v: Vehicle, a = 0) => drive(v, a, { rpm: 0, load: 0 });

describe('drive', () => {
  it('passes real revs through and stretches them to the range of the sound', () => {
    expect(run(car({ rpm: 6500, speed: 40, throttle: 1 })).rpm).toBeGreaterThan(6300);
    expect(run(car({ rpm: 8000, redline: 8000 })).rpm).toBeLessThan(6900);
    expect(run(car({ rpm: 800 })).rpm).toBeLessThan(950);
  });
  it('gives traffic without physics believable revs', () => {
    expect(run(car({})).rpm).toBe(800);
    const city = run(car({ speed: 13 }), 1);
    expect(city.rpm).toBeGreaterThan(1200);
    expect(city.rpm).toBeLessThan(4500);
    expect(city.load).toBeGreaterThan(0.3);
  });
  it('drops the revs at a gear change', () => {
    let drops = 0;
    for (let s = 0.02; s < 1; s += 0.005) if (geared(s + 0.005, 5) < geared(s, 5) - 0.03) drops++;
    expect(drops).toBe(4);
  });
});

describe('classify', () => {
  const far = (n = 16) => new Array<number>(n).fill(Infinity), none = new Array<number>(16).fill(0);
  it('knows an open square, a street and a shore', () => {
    expect(classify(far(), none)).toBe('open');
    const street = far();
    for (const i of [0, 1, 2, 8, 9, 10]) street[i] = 11;
    expect(classify(street, none)).toBe('street');
    expect(classify(far(), none.map((_, i) => (i < 8 ? 1 : 0)))).toBe('water');
  });
});

describe('shore', () => {
  const look = (isWater: (x: number, z: number) => boolean, y = 2) => {
    const s = new Surroundings(), world = { isWater, groundHeight: () => 0, isInsideBuilding: () => false };
    for (let i = 0; i < 16; i++) s.update({ x: 0, y, z: 0 } as never, { world: world as never });
    return s.shore;
  };
  it('puts the waves on the side of the water', () => {
    const shore = look((x) => x > 10)!;
    expect(shore.x).toBeGreaterThan(7);
    expect(Math.abs(shore.z)).toBeLessThan(1);
    expect(shore.y).toBe(0);
  });
  it('is all around in the open sea and gone inland or high above', () => {
    expect(Math.hypot(look(() => true)!.x, look(() => true)!.z)).toBeLessThan(0.1);
    expect(look(() => false)).toBeNull();
    expect(look((x) => x > 10, 60)).toBeNull();
  });
});

describe('steps', () => {
  const has = (id: string): boolean => id in recipes;
  it('takes a run where one was recorded, else the walk, and asphalt where nobody knows', () => {
    expect(stepSound('grass', false, has)).toBe('step.grass');
    expect(stepSound('grass', true, has)).toBe('step.grass.run');
    expect(stepSound('sand', true, has)).toBe('step.sand');
    expect(stepSound('lava', true, has)).toBe('step.asphalt.run');
  });
  it('has at least five takes of every ground', () => {
    for (const id of Object.keys(recipes).filter((x) => x.startsWith('step.'))) expect(PACK[id]?.takes.length, id).toBeGreaterThanOrEqual(5);
  });
});
