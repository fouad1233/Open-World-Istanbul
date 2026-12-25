import { describe, expect, it } from 'vitest';
import { crop, FRAMES } from './frames.ts';
import { apertureSample, EXPOSURES } from './lens.ts';
import { develop, LOOKS, mixed, svgFilter } from './looks.ts';
import { GOOD, judge, type Scene, type Subject } from './score.ts';
import { step, type Room } from './tripod.ts';

const tower = (over: Partial<Subject> = {}): Subject => ({ id: 'galata-kulesi', name: { tr: 'Galata Kulesi', en: 'Galata Tower' }, box: { left: -0.15, right: 0.15, bottom: -0.55, top: 0.7 }, clear: 1, distance: 120, ...over });
const scene = (over: Partial<Scene> = {}): Scene => ({ subjects: [tower()], roll: 0, sunHeight: 35, sunSide: 140, weather: 'clear', focus: 120, blurred: false, portrait: false, ...over });
const score = (over?: Partial<Scene>): number => judge(scene(over)).score;

describe('score', () => {
  it('a whole tower in good light is a good picture', () => {
    const v = judge(scene());
    expect(v.main?.id).toBe('galata-kulesi');
    expect(v.score).toBeGreaterThan(GOOD + 15);
    expect(v.stars).toBeGreaterThanOrEqual(4);
  });
  it('a street without a landmark is not', () => {
    const v = judge(scene({ subjects: [] }));
    expect(v.main).toBeNull();
    expect(v.score).toBeLessThan(GOOD);
  });
  it('hidden, cut off, tiny or crooked costs points', () => {
    const good = score();
    expect(score({ subjects: [tower({ clear: 0.25 })] })).toBeLessThan(GOOD);
    expect(score({ subjects: [tower({ box: { left: -0.15, right: 0.15, bottom: 0.5, top: 2.5 } })] })).toBeLessThan(good - 15);
    expect(score({ subjects: [tower({ box: { left: -0.01, right: 0.01, bottom: 0, top: 0.09 } })] })).toBeLessThan(GOOD);
    expect(score({ roll: 0.4 })).toBeLessThan(good);
  });
  it('golden hour beats noon, the sun behind beats the sun in front', () => {
    expect(score({ sunHeight: 4 })).toBeGreaterThan(score());
    expect(score({ sunSide: 5 })).toBeLessThan(score());
  });
  it('a second landmark, a person and the right focus are worth something, the wrong focus is not', () => {
    const bridge = tower({ id: 'bridge', box: { left: 0.3, right: 0.9, bottom: -0.3, top: 0.1 }, distance: 700 });
    expect(judge(scene({ subjects: [bridge, tower()] })).seen).toHaveLength(2);
    expect(score({ subjects: [bridge, tower()] })).toBeGreaterThan(score());
    expect(score({ portrait: true })).toBeGreaterThan(score());
    expect(score({ portrait: true, subjects: [tower(), bridge], blurred: true, focus: 2 })).toBeGreaterThanOrEqual(score({ portrait: true }));
    expect(judge(scene({ blurred: true, focus: 3 })).remarks.length).toBeGreaterThan(0);
  });
  it('never leaves 0..100 and never says more than three things', () => {
    for (const roll of [0, 1]) for (const sunHeight of [-60, -4, 5, 70]) for (const clear of [0, 0.5, 1]) for (const weather of ['clear', 'snow', 'fog', 'storm'] as const) {
      const v = judge(scene({ roll, sunHeight, weather, subjects: [tower({ clear })], portrait: true }));
      expect(v.score).toBeGreaterThanOrEqual(0);
      expect(v.score).toBeLessThanOrEqual(100);
      expect(v.remarks.length).toBeLessThanOrEqual(3);
      for (const r of v.remarks) expect(r.tr && r.en).toBeTruthy();
    }
  });
});

describe('looks', () => {
  const strip = (): Uint8ClampedArray => Uint8ClampedArray.from({ length: 4 * 256 }, (_, i) => (i % 4 === 3 ? 255 : i >> 2));
  it('the natural look and strength 0 change nothing', () => {
    for (const look of [LOOKS[0]!, mixed(LOOKS[1]!, 0)]) {
      const data = strip();
      develop(data, 256, 1, look);
      strip().forEach((v, i) => expect(Math.abs(data[i]! - v)).toBeLessThanOrEqual(1));
    }
  });
  it('black and white has no colour, golden hour is warm, the night is blue', () => {
    const pixel = (id: string): number[] => {
      const data = Uint8ClampedArray.from([120, 120, 120, 255]);
      develop(data, 1, 1, { ...LOOKS.find((l) => l.id === id)!, vignette: 0, grain: 0 });
      return [...data];
    };
    const [r, , b] = pixel('golden'), night = pixel('night-blue'), grey = pixel('black-white');
    expect(r! - b!).toBeGreaterThan(20);
    expect(night[2]! - night[0]!).toBeGreaterThan(20);
    expect(Math.abs(grey[0]! - grey[2]!)).toBeLessThanOrEqual(2);
  });
  it('the filter of the live picture holds the same numbers', () => {
    const text = svgFilter(mixed(LOOKS[1]!, 1));
    expect(text).toContain(LOOKS[1]!.matrix[0]!.toFixed(4));
    expect(text.match(/feFunc/g)).toHaveLength(3);
    expect(text).not.toContain('NaN');
  });
});

it('frames are cut out of the middle and never larger than the screen', () => {
  for (const f of FRAMES) for (const [w, h] of [[1280, 720], [390, 844]] as const) {
    const b = crop(w, h, f.ratio);
    expect(b.w).toBeLessThanOrEqual(w);
    expect(b.h).toBeLessThanOrEqual(h);
    if (f.ratio) expect(b.w / b.h).toBeCloseTo(f.ratio, 1);
  }
});

it('the opening of the lens is filled evenly at any time', () => {
  let x = 0, y = 0;
  const all = Array.from({ length: EXPOSURES }, (_, i) => apertureSample(i, EXPOSURES));
  for (const [i, s] of all.entries()) {
    expect(Math.hypot(...s)).toBeLessThanOrEqual(1);
    x += s[0];
    y += s[1];
    if (i > 10) expect(Math.hypot(x, y) / (i + 1)).toBeLessThan(0.15);
  }
  expect(new Set(all.map((s) => s.join())).size).toBe(EXPOSURES);
});

describe('tripod', () => {
  const room: Room = { centre: { x: 0, y: 1, z: 0 }, reach: 20, floor: () => 0, blocked: (x) => x > 5 && x < 6 };
  it('stays near, over the ground and on this side of the wall', () => {
    const at = { x: 0, y: 1.6, z: 0 };
    step(at, 0, -9, 0, room);
    expect(at.y).toBeCloseTo(0.35);
    step(at, 0, 0, 90, { ...room });
    for (let i = 0; i < 20; i++) step(at, 0, 0, 5, room);
    expect(Math.hypot(at.x, at.y - 1, at.z)).toBeLessThanOrEqual(20.01);
    for (let i = 0; i < 10; i++) step(at, 2, 0, -0.5, room);
    expect(at.x).toBeLessThanOrEqual(5);
    expect(at.z).toBeLessThan(18);
  });
});
