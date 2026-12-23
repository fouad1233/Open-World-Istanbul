import { describe, expect, it } from 'vitest';
import { diveDamage, fallDamage, Vitals } from './vitals.ts';

const run = (v: Vitals, seconds: number, effort: 'rest' | 'walk' | 'sprint' = 'rest', under = false): number => {
  let lost = 0;
  for (let t = 0; t < seconds; t += 0.1) lost += v.tick(0.1, effort, under);
  return lost;
};
const speedAfter = (metres: number): number => Math.sqrt(2 * 14 * metres);

describe('vitals', () => {
  it('sprinting tires, resting helps; out of breath needs a pause', () => {
    const v = new Vitals();
    run(v, 25, 'sprint');
    expect([v.stamina, v.exhausted]).toEqual([0, true]);
    run(v, 1.5);
    expect(v.exhausted).toBe(true);
    run(v, 10);
    expect([v.stamina, v.exhausted]).toEqual([1, false]);
  });

  it('hunger takes more than an hour and never kills', () => {
    const v = new Vitals();
    run(v, 3600);
    expect(v.hunger).toBeLessThan(0.95);
    run(v, 7200);
    expect(v.hunger).toBe(1);
    expect(v.health).toBe(100);
    expect(v.weak).toBe(true);
  });

  it('heals slowly up to a limit after a calm while', () => {
    const v = new Vitals();
    v.hurt(80, 'fall');
    run(v, 6);
    expect(v.health).toBe(20);
    run(v, 60);
    expect(v.health).toBe(60);
    v.heal(1000);
    expect(v.health).toBe(100);
  });

  it('armour catches most of a bullet and nothing of a fall', () => {
    const v = new Vitals();
    v.armor = 50;
    expect(v.hurt(40, 'bullet')).toBeCloseTo(10);
    expect(v.armor).toBeCloseTo(20);
    expect(v.hurt(40, 'fall')).toBeCloseTo(40);
  });

  it('drowns after half a minute, and slowly', () => {
    const v = new Vitals();
    expect(run(v, 25, 'walk', true)).toBe(0);
    const lost = run(v, 8, 'walk', true);
    expect(lost).toBeGreaterThan(15);
    expect(lost).toBeLessThan(50);
  });

  it('a storey is free, twenty-five metres are the end', () => {
    expect(fallDamage(speedAfter(4))).toBe(0);
    expect(fallDamage(speedAfter(10))).toBeGreaterThan(10);
    expect(fallDamage(speedAfter(10))).toBeLessThan(50);
    expect(fallDamage(speedAfter(25))).toBeGreaterThan(100);
    expect(diveDamage(speedAfter(20))).toBe(0);
    expect(diveDamage(speedAfter(64))).toBeGreaterThan(80);
  });
});
