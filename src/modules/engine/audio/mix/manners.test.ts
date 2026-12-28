import { describe, expect, it } from 'vitest';
import { Doubles, Manners, PATIENCE, tooLate } from './manners.ts';

const quiet = { speech: false, alarm: false, blast: false, radio: false };
const db = (gain: number): number => 20 * Math.log10(gain);

describe('Manners', () => {
  it('puts speech before everything, an alarm before the radio, the radio before the city', () => {
    const m = new Manners();
    expect(m.update(0, quiet)).toMatchObject({ voice: 1, sfx: 1, engine: 1, music: 1, ambience: 1 });
    expect(m.update(1, { ...quiet, radio: true })).toMatchObject({ music: 1, engine: 1, ambience: 0.6 });
    const alarm = { ...m.update(2, { ...quiet, radio: true, alarm: true }) };
    expect(alarm).toMatchObject({ sfx: 1, engine: 1 });
    expect(alarm.music).toBeLessThan(1);
    const speech = { ...m.update(3, { ...quiet, speech: true }) };
    expect(speech.voice).toBe(1);
    // The owner's table: radio and city go down by 6 to 9 dB while somebody speaks.
    for (const bus of ['music', 'ambience'] as const) expect(db(speech[bus])).toBeGreaterThan(-9), expect(db(speech[bus])).toBeLessThan(-6);
    for (const bus of ['sfx', 'engine'] as const) expect(db(speech[bus])).toBeLessThan(-3);
  });
  it('lets an explosion take the breath away for a second', () => {
    const m = new Manners();
    expect(m.update(0, { ...quiet, blast: true }).engine).toBeLessThan(0.5);
    expect(m.update(0.9, quiet).ambience).toBeLessThan(0.3);
    expect(m.update(1.1, quiet)).toMatchObject({ engine: 1, ambience: 1 });
  });
  it('does not pump between two shots, and gives the place back afterwards', () => {
    const m = new Manners();
    m.update(0, { ...quiet, alarm: true });
    expect(m.update(0.8, quiet).ambience).toBeLessThan(1);
    expect(m.update(2, quiet).ambience).toBe(1);
  });
});

describe('one-shots', () => {
  it('never sound twice within 80 ms, unless the second is far louder', () => {
    const d = new Doubles();
    expect(d.again('ui.click', 1, 1, 0.08)).toBe(false);
    expect(d.again('ui.click', 1.05, 1, 0.08)).toBe(true);
    expect(d.again('ui.back', 1.05, 1, 0.08)).toBe(false);
    expect(d.again('ui.click', 1.09, 1, 0.08)).toBe(false);
    expect(d.again('ui.click', 1.1, 3, 0.08)).toBe(false);
  });
  it('are given up when they are late', () => {
    expect(tooLate(5.2, 5)).toBe(false);
    expect(tooLate(5.01 + PATIENCE, 5)).toBe(true);
  });
});
