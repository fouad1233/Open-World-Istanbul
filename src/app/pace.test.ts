import { describe, expect, it } from 'vitest';
import type { Pace } from '@contracts/ext/pace.ts';
import { Pacemaker, refreshesPerPicture, type Moment } from './pace.ts';

const fresh = (p: Partial<Pace> = {}): Pace => ({ hertz: 60, target: 60, automatic: true, battery: undefined, pressure: undefined, slower: false, measuring: false, ...p });

interface Scene { moment?: Partial<Moment>; handheld?: boolean; pace?: Pace; round?: boolean; work?: number }

/** Spans between the pictures of the last second, on a screen that refreshes so many times; `work` = milliseconds a picture keeps the page busy. */
function play(hertz: number, { moment, handheld = false, pace = fresh(), round = false, work = 0 }: Scene = {}): { pace: Pace; spans: number[]; fps: number } {
  const maker = new Pacemaker(pace, handheld), each = 1000 / hertz, spans: number[] = [];
  let last = 0, free = 0;
  for (let k = 1; k < hertz * 4; k++) {
    const exact = k * each, now = round ? Math.round(exact) : exact;
    if (exact < free) continue;
    if (now - last < maker.next({ limit: undefined, menu: false, focused: true, ...moment }, now)) continue;
    if (k > hertz * 3) spans.push(now - last);
    last = now;
    free = exact + work;
  }
  return { pace, spans, fps: Math.round((1000 * spans.length) / spans.reduce((a, b) => a + b, 0)) };
}

describe('automatic', () => {
  it('draws 60 at the socket and 40 on phones and on a battery, fitted to the screen', () => {
    expect([60, 75, 90, 120, 144, 165].map((hz) => play(hz).fps)).toEqual([60, 75, 45, 60, 72, 55]);
    expect([60, 75, 90, 120, 144, 165].map((hz) => play(hz, { handheld: true }).fps)).toEqual([30, 38, 45, 40, 36, 41]);
    const battery = { charging: false, level: 0.8 };
    expect(play(120, { pace: fresh({ battery }) }).fps).toBe(40);
    expect(play(120, { pace: fresh({ battery: { ...battery, charging: true } }) }).fps).toBe(60);
  });
  it('gives way to what the player has chosen', () => {
    expect((['20', '30', '40', '60', 'screen'] as const).map((limit) => play(120, { handheld: true, moment: { limit } }).fps)).toEqual([20, 30, 40, 60, 120]);
  });
  it('takes one small step when the device throttles, and only then and only here', () => {
    const slower = (hz: number, scene: Scene = {}): number => play(hz, { ...scene, pace: fresh({ slower: true }) }).fps;
    expect([slower(120, { handheld: true }), slower(120), slower(90)]).toEqual([30, 40, 30]);
    // From 60 to 30 or from 30 to 20 would not be small.
    expect([slower(60), slower(60, { handheld: true })]).toEqual([60, 30]);
    expect(slower(120, { moment: { limit: '40' } })).toBe(40);
  });
  it('is measured with 60 on every device', () => {
    expect(play(120, { handheld: true, pace: fresh({ measuring: true }) }).fps).toBe(60);
  });
});

it('every picture stands equally long', () => {
  for (const hz of [60, 75, 90, 120, 144, 165]) {
    for (const limit of ['auto', '30', '40', '60', 'screen'] as const) {
      const { spans } = play(hz, { moment: { limit } });
      expect(Math.max(...spans) - Math.min(...spans)).toBeLessThan(0.01);
    }
  }
  expect(refreshesPerPicture(40, 60)).toBe(2);
});

describe('the screen', () => {
  it('is measured, also with rounded time stamps and busy pictures', () => {
    for (const hz of [60, 75, 90, 120, 144, 165]) {
      expect(play(hz).pace.hertz).toBe(hz);
      expect(play(hz, { round: true, handheld: true }).pace.hertz).toBe(hz);
      expect(play(hz, { work: 9, handheld: true }).pace.hertz).toBe(hz);
    }
  });
  it('is not mistaken for a slow one when the machine is slow', () => {
    expect(play(60, { work: 30 }).pace.hertz).toBe(60);
  });
  it('may slow down while the game runs', () => {
    const { pace } = play(120, { handheld: true });
    expect(play(60, { pace, handheld: true }).pace).toMatchObject({ hertz: 60, target: 30 });
  });
});

it('rests behind the start menu and beside another window', () => {
  expect(play(120, { moment: { menu: true } })).toMatchObject({ fps: 30, pace: { target: 60 } });
  expect(play(120, { moment: { focused: false, limit: 'screen' } }).fps).toBeLessThan(12);
});
