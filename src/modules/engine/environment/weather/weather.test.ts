import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core';
import { nextWeather } from './cycle.ts';
import { LOOKS, mixLooks } from './looks.ts';
import { Weather } from './weather.ts';

const create = (): Weather => new Weather('few-clouds', new SeededRng('test'));

describe('weather', () => {
  it('changes smoothly and arrives exactly', () => {
    const w = create();
    w.set('rain', 10);
    let last = w.look.rain;
    for (let i = 0; i < 110; i++) {
      w.update(0.1, 0, 0, 5, 12);
      expect(Math.abs(w.look.rain - last)).toBeLessThan(0.02);
      last = w.look.rain;
    }
    expect(w.look).toEqual(LOOKS.rain);
  });

  it('soaks the street in rain and dries it slowly afterwards', () => {
    const w = create();
    w.set('storm', 1);
    for (let i = 0; i < 60; i++) w.update(1, 0, 0.5, 5, 12);
    expect(w.wetness).toBe(1);
    w.set('clear', 1);
    for (let i = 0; i < 20; i++) w.update(1, 0, 0.5, 5, 12);
    expect(w.wetness).toBeGreaterThan(0.8);
    for (let i = 0; i < 400; i++) w.update(1, 0, 0.5, 5, 12);
    expect(w.wetness).toBe(0);
  });

  it('jumps with zero seconds', () => {
    const w = create();
    w.set('snow', 0);
    expect(w.look).toEqual(LOOKS.snow);
    expect(w.snow).toBeGreaterThan(0.8);
  });

  it('holds a chosen weather for half a day, then goes on by itself', () => {
    const w = create();
    w.set('fog');
    w.plan(5, 12);
    for (let i = 0; i < 11; i++) w.update(1, 1, 0, 5, 12);
    expect(w.id).toBe('fog');
    for (let i = 0; i < 40; i++) w.update(1, 1, 0, 5, 12);
    expect(w.id).not.toBe('fog');
  });

  it('turns the wind the short way round', () => {
    const a = { ...LOOKS.clear, windTo: 350 }, b = { ...LOOKS.clear, windTo: 20 };
    expect(mixLooks(a, b, 0.5, { ...a }).windTo).toBeCloseTo(365);
  });

  it('snows only in winter and rains less in summer', () => {
    const count = (month: number, id: string): number => {
      const rng = new SeededRng(`m${month}`);
      let now = 'clear' as ReturnType<typeof nextWeather>['weather'], hours = 0;
      for (let i = 0; i < 3000; i++) {
        const step = nextWeather(now, month, i % 24, rng);
        now = step.weather;
        if (now === id) hours += step.hours;
      }
      return hours;
    };
    expect(count(7, 'snow')).toBe(0);
    expect(count(1, 'snow')).toBeGreaterThan(0);
    expect(count(1, 'rain')).toBeGreaterThan(count(7, 'rain') * 1.5);
  });
});
