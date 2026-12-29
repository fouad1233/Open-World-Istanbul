import { describe, expect, it } from 'vitest';
import type { QualityLevel } from '@contracts';
import { Governor } from './governor.ts';

/** A graphics card in one number: milliseconds per full-size picture at each level, plus a fixed processor time. */
interface Machine { gpu: Record<QualityLevel, number>; cpu: number; display?: number; timestamps?: boolean }

function play(g: Governor, m: Machine, seconds: number): { fps: number; changes: number; history: string[] } {
  let t = 0, frames = 0, changes = 0;
  const history: string[] = [], display = m.display ?? 1000 / 60;
  let noise = 1;
  while (t < seconds * 1000) {
    noise = (noise * 16807) % 2147483647;
    const gpu = m.gpu[g.level] * g.scale ** 2 * (0.96 + (noise / 2147483647) * 0.08);
    const interval = Math.ceil(Math.max(gpu, m.cpu) / display) * display;
    t += interval;
    frames++;
    const change = g.frame(interval, m.timestamps ? gpu : 0);
    if (change !== 'none') {
      changes++;
      history.push(`${(t / 1000).toFixed(0)}s ${g.level} ${g.scale}`);
    }
  }
  return { fps: frames / seconds, changes, history };
}

/** A device that can throttle: milliseconds of the card per million pixels, share of its speed that is left after so many minutes. */
interface Device { perMillion: number; pixels: number; hertz: number; goal: number; clock: boolean; least?: number; speed?: (minute: number) => number; scenery?: (minute: number) => number }

function live(g: Governor, d: Device, minutes: number): { rows: Array<{ minute: number; scale: number; late: number }>; firstStep: number; firstLate: number } {
  const refresh = 1000 / d.hertz, rows: Array<{ minute: number; scale: number; late: number }> = [];
  let t = 0, noise = 7, late = 0, pictures = 0, firstStep = -1, firstLate = -1;
  while (t < minutes * 60000) {
    const minute = t / 60000, goalMs = 1000 / d.goal;
    noise = (noise * 16807) % 2147483647;
    const work = Math.max(d.least ?? 0, d.pixels * g.scale ** 2), card = (d.perMillion * work * (d.scenery?.(minute) ?? 1) * (0.93 + (noise / 2147483647) * 0.14)) / (d.speed?.(minute) ?? 1);
    const interval = Math.max(goalMs, Math.ceil(card / refresh - 1e-6) * refresh);
    t += interval;
    pictures++;
    if (interval > goalMs * 1.1) late++;
    if (g.frame(interval, d.clock ? card : 0, { goalMs, cardMs: d.clock ? card : 0, work }) !== 'none' && firstStep < 0) firstStep = minute;
    if (Math.floor(t / 60000) > rows.length) {
      if (late / pictures > 0.5 && firstLate < 0) firstLate = minute;
      rows.push({ minute: rows.length + 1, scale: g.scale, late: late / pictures });
      late = pictures = 0;
    }
  }
  return { rows, firstStep, firstLate };
}

describe('Governor with a wanted pace', () => {
  it('a strong Mac at 40 draws at full size for half an hour and is left alone', () => {
    const g = new Governor('high', 'high'), { rows, firstStep } = live(g, { perMillion: 2.5, pixels: 3.7, hertz: 120, goal: 40, clock: true }, 30);
    expect([firstStep, g.scale, Math.max(...rows.map((r) => r.late))]).toEqual([-1, 1, 0]);
  });

  it('a weak Mac gets fewer pixels as soon as 40 are missed, not only below 27', () => {
    // 29 ms for a full picture: 30 pictures a second, which the old governor took for good.
    for (const clock of [true, false]) {
      const g = new Governor('medium', 'medium'), { rows } = live(g, { perMillion: 17.3, pixels: 1.68, hertz: 120, goal: 40, clock }, 10);
      expect(g.scale).toBeLessThan(0.96);
      expect(g.scale).toBeGreaterThan(0.75);
      expect(g.level).toBe('medium');
      for (const r of rows.slice(2)) expect(r.late).toBeLessThan(0.15);
    }
  });

  it('does not use the rest a limit gives: a card busy for 14 of 25 ms is not asked for more pixels', () => {
    const g = new Governor('medium', 'medium'), slow = { perMillion: 16, pixels: 1.68, hertz: 120, goal: 60, clock: true };
    live(g, slow, 3);
    const { scale } = g;
    expect(scale).toBeLessThan(0.85);
    live(g, { ...slow, goal: 40 }, 10);
    expect(16 * 1.68 * g.scale ** 2).toBeLessThan(16.7);
    expect(g.scale - scale).toBeLessThan(0.06);
  });

  it('asks nobody to hold more than 60 pictures', () => {
    const g = new Governor('high', 'high');
    for (let i = 0; i < 4000; i++) expect(g.frame(16.6, 0, { goalMs: 1000 / 144 })).toBe('none');
  });
});

/**
 * A card as in every laptop and phone: with little to do it lowers its clock, and follows the load with a delay. `waits` = milliseconds its clock runs on while it
 * waits for the processor, `bad` = so many more in a bad moment.
 */
interface Sliding { work: number; hertz: number; goal: number; wish: number; least?: number; waits?: number; bad?: (minute: number) => number; speed?: (minute: number) => number; scenery?: (minute: number) => number }

function slide(g: Governor, d: Sliding, minutes: number): { rows: Array<{ scale: number; least: number; late: number; read: number }>; changes: number[] } {
  const refresh = 1000 / d.hertz, goalMs = 1000 / d.goal, rows: Array<{ scale: number; least: number; late: number; read: number }> = [], changes: number[] = [];
  let t = 0, noise = 5, late = 0, pictures = 0, clock = 1, sum = 0, least = 9;
  while (t < minutes * 60000) {
    const minute = t / 60000, top = d.speed?.(minute) ?? 1;
    noise = (noise * 16807) % 2147483647;
    // A third of the work does not depend on the pixels.
    const work = d.work * (0.35 + 0.65 * g.scale ** 2) * (d.scenery?.(minute) ?? 1) * (0.95 + (noise / 2147483647) * 0.1);
    const read = work / clock + (d.waits ?? 0) + (d.bad?.(minute) ?? 0), interval = Math.max(goalMs, Math.ceil(read / refresh - 1e-6) * refresh);
    clock += (Math.max(d.least ?? 0.3, (clock * read) / interval / d.wish) - clock) * (1 - Math.exp(-interval / 200));
    clock = Math.min(clock, top);
    t += interval;
    pictures++;
    sum += read;
    if (interval > goalMs * 1.1) late++;
    if (g.frame(interval, read, { goalMs, cardMs: read, work: 1.4 * g.scale ** 2 }) !== 'none') changes.push(minute);
    least = Math.min(least, g.scale);
    if (Math.floor(t / 60000) > rows.length) {
      rows.push({ scale: g.scale, least, late: late / pictures, read: sum / pictures });
      late = pictures = sum = 0;
      least = 9;
    }
  }
  return { rows, changes };
}

describe('Governor and a card that lowers its clock', () => {
  // Twelve seconds in which a new quarter is built: the owner's Mac read 45 ms then instead of 18.
  const bad = (m: number): number => (m > 2 && m < 2.2 ? 26 : 0);

  it('gives the pixels back after a bad moment, at 30 pictures a second and at 60', () => {
    for (const [goal, work, waits] of [[30, 16, 5], [60, 9, 4]] as const) {
      const g = new Governor('medium', 'medium', 0.9), { rows, changes } = slide(g, { work: work / 0.88, waits, hertz: 60, goal, wish: 0.6, bad }, 20);
      // The clock is down: what costs 16 ms at full speed is read as more than 20.
      expect(rows[1]!.read, `${goal}`).toBeGreaterThan(work * 1.25);
      expect(rows[2]!.least, `${goal}`).toBeLessThan(0.75);
      expect(rows[3]!.scale, `${goal}`).toBe(0.9);
      expect(changes.filter((m) => m > 4), `${goal}`).toEqual([]);
      expect(g.level).toBe('medium');
    }
  });

  it('does so again after the tenth bad moment of a ride', () => {
    const g = new Governor('medium', 'medium', 0.9), { rows } = slide(g, { work: 18, waits: 5, hertz: 60, goal: 30, wish: 0.6, bad: (m) => (m % 2 < 0.12 ? 26 : 0) }, 22);
    expect(rows.filter((_, i) => i % 2).map((r) => r.scale)).toEqual(Array(11).fill(0.9));
    expect(g.level).toBe('medium');
  });

  it('never goes beyond what the calibration has found, and says what that was', () => {
    const g = new Governor('low', 'ultra', 1.3), { rows } = slide(g, { work: 5, hertz: 60, goal: 30, wish: 0.6 }, 10);
    expect([g.most, g.scale, Math.max(...rows.map((r) => r.scale))]).toEqual([1.3, 1.3, 1.3]);
    expect(new Governor('low', 'ultra').scale).toBe(1);
    expect(new Governor('low', 'low', 0.72).scale).toBe(0.7);
  });

  it('does not take a low clock for heat, however busy the card likes to be', () => {
    const scenery = (m: number): number => 1 + 0.3 * Math.sin(m * 1.7);
    for (const wish of [0.5, 0.6, 0.7, 0.75]) {
      const g = new Governor('medium', 'medium', 0.9);
      slide(g, { work: 15, hertz: 60, goal: 30, wish, scenery, bad }, 40);
      expect([g.heat, g.scale], `${wish}`).toEqual(['cool', 0.9]);
    }
  });

  it('still helps such a card when it throttles, before most pictures are late, and takes the help back', () => {
    const g = new Governor('medium', 'medium', 0.9), speed = (m: number): number => (m < 30 ? 1 - 0.55 * Math.min(1, Math.max(0, (m - 8) / 8)) : 1), { rows } = slide(g, { work: 18, hertz: 60, goal: 30, wish: 0.6, speed }, 70);
    expect(Math.min(...rows.slice(10, 30).map((r) => r.scale))).toBeLessThan(0.9);
    expect(Math.max(...rows.map((r) => r.late))).toBeLessThan(0.5);
    expect(rows[28]!.late).toBeLessThan(0.1);
    expect([g.heat, g.scale]).toEqual(['cool', 0.9]);
  });

  it('settles in a quarter that is too heavy instead of trying again and again', () => {
    const g = new Governor('medium', 'medium', 1), { rows, changes } = slide(g, { work: 26, hertz: 60, goal: 60, wish: 0.8, least: 1 }, 30);
    expect(rows.at(-1)!.late).toBeLessThan(0.1);
    expect(changes.filter((m) => m > 5).length).toBeLessThan(8);
  });
});

describe('Governor and heat', () => {
  // From the eighth minute on the phone loses 40 % of its speed within four minutes.
  const throttling = (minute: number): number => 1 - 0.4 * Math.min(1, Math.max(0, (minute - 8) / 4));

  it('takes a small step before the pictures of a phone begin to stutter', () => {
    const phone = { perMillion: 22, pixels: 0.75, hertz: 120, goal: 40, clock: true }, g = new Governor('medium', 'medium');
    const { rows, firstStep, firstLate } = live(g, { ...phone, speed: throttling }, 20);
    expect(firstStep).toBeGreaterThan(8);
    expect(firstStep).toBeLessThan(12);
    expect(firstLate).toBe(-1);
    expect(Math.max(...rows.slice(0, 7).map((r) => r.late))).toBe(0);
    expect(rows.at(-1)!.late).toBeLessThan(0.05);
  });

  it('notices it without a clock of the card, while most pictures are still in time', () => {
    const g = new Governor('medium', 'medium'), { firstStep, firstLate, rows } = live(g, { perMillion: 22, pixels: 0.75, hertz: 120, goal: 40, clock: false, speed: (m) => 1 - 0.36 * Math.min(1, Math.max(0, (m - 8) / 12)) }, 24);
    expect(firstStep).toBeGreaterThan(8);
    expect(firstLate).toBe(-1);
    expect(rows.at(-1)!.late).toBeLessThan(0.1);
  });

  it('stops where fewer pixels would not help, and takes everything back slowly when the device is cool again', () => {
    const g = new Governor('medium', 'medium'), hot = (m: number): number => (m < 6 ? 1 : m < 22 ? 0.65 : 1), d = { perMillion: 21, pixels: 0.75, least: 0.65, hertz: 120, goal: 40, clock: true };
    const steps: number[] = [];
    let minute = 0, last = g.scale, least = 1;
    // In small portions, to see what happens on the way.
    for (; minute < 60; minute++) {
      live(g, { ...d, speed: () => hot(minute) }, 1);
      least = Math.min(least, g.scale);
      if (minute > 22 && g.scale !== last) steps.push(minute);
      last = g.scale;
    }
    expect(least).toBeGreaterThan(0.8);
    expect(g.heat).toBe('cool');
    expect(steps[0]).toBeGreaterThan(23);
  });

  it('does not mistake heavier streets for heat', () => {
    // Streets that differ by a fifth, and after eight minutes three of the dearest without a break.
    const scenery = (m: number): number => (m > 8 && m < 11 ? 1.22 : 1 + 0.2 * Math.sin(m * 5)), g = new Governor('medium', 'medium');
    expect(live(g, { perMillion: 20, pixels: 0.75, hertz: 120, goal: 40, clock: true, scenery }, 20).firstStep).toBe(-1);
  });

  it('knows that night costs more than noon', () => {
    const g = new Governor('high', 'high');
    for (let t = 0; t < 900; t += 0.025) {
      const night = t > 400, ms = (night ? 21 : 15) + (Math.round(t * 40) % 3) * 0.3;
      expect(g.frame(25, ms, { goalMs: 25, cardMs: ms, work: 2, scene: night ? 4 : 0 })).toBe('none');
    }
  });
});

describe('Governor', () => {
  it('leaves a fast machine alone', () => {
    const g = new Governor('high', 'high');
    expect(play(g, { gpu: { low: 2, medium: 4, high: 9, ultra: 15 }, cpu: 6 }, 60).changes).toBe(0);
    expect(g.scale).toBe(1);
  });

  it('lowers the render scale until 60 frames fit, then stays calm', () => {
    const g = new Governor('high', 'high');
    const m = { gpu: { low: 5, medium: 12, high: 22, ultra: 40 }, cpu: 6 };
    play(g, m, 20);
    expect(g.level).toBe('high');
    expect(play(g, m, 20).fps).toBeGreaterThan(55);
    const calm = play(g, m, 240);
    expect(calm.fps).toBeGreaterThan(57);
    expect(calm.changes).toBeLessThan(10);
  });

  it('goes down one preset when the smallest scale is still too slow', () => {
    const g = new Governor('high', 'ultra');
    play(g, { gpu: { low: 6, medium: 14, high: 80, ultra: 120 }, cpu: 6 }, 30);
    expect(g.level).toBe('medium');
  });

  it('begins a poorer preset with no more pixels than the richer one had last', () => {
    const g = new Governor('high', 'ultra');
    let scale = 1;
    for (let i = 0; i < 5000 && g.level === 'high'; i++) {
      ({ scale } = g);
      g.frame(100, 0);
    }
    expect(scale).toBeLessThan(1);
    expect([g.level, g.scale]).toEqual(['medium', scale]);
  });

  it('does not send a card back because the refreshes of the screen hide what a poorer preset has won', () => {
    // 51 and 42 ms are three refreshes both.
    for (const [most, level] of [[undefined, 'medium'], [1, 'high']] as const) {
      const g = new Governor('high', 'ultra', most);
      for (let i = 0; i < 2000 && g.level === 'high'; i++) g.frame(50, 51, { goalMs: 33.3 });
      for (let i = 0; i < 90; i++) g.frame(50, 42, { goalMs: 33.3 });
      // A card that was measured is not the limit: it waits for the processor.
      expect(g.level).toBe(level);
    }
  });

  it('recommends nothing to a card that was measured, or because of a clock that says next to nothing', () => {
    for (const [most, gpuMs, better] of [[undefined, 3, 'high'], [1, 3, undefined], [undefined, 0.1, undefined]] as const) {
      const g = new Governor('medium', 'high', most);
      for (let i = 0; i < 2000; i++) g.frame(16.7, gpuMs);
      expect(g.better).toBe(better);
    }
  });

  it('keeps the picture sharp when the processor is the limit', () => {
    const g = new Governor('low', 'low');
    play(g, { gpu: { low: 4, medium: 5, high: 6, ultra: 7 }, cpu: 25 }, 60);
    expect(g.scale).toBe(1);
  });

  it('is not fooled by a display that runs at 50 Hz or 30 Hz', () => {
    const g = new Governor('low', 'medium');
    const r = play(g, { gpu: { low: 4, medium: 8, high: 12, ultra: 20 }, cpu: 4, display: 1000 / 30 }, 120);
    expect(g.scale).toBe(1);
    expect(r.changes).toBeLessThan(16);
  });

  it('recommends a better preset for the next start, only with proof of room and never beyond the limit', () => {
    const fast = { gpu: { low: 1, medium: 2, high: 3.5, ultra: 9 }, cpu: 4 };
    const g = new Governor('medium', 'high'), r = play(g, { ...fast, timestamps: true }, 60);
    expect([g.level, g.better, r.changes]).toEqual(['medium', 'high', 1]);
    const blind = new Governor('medium', 'high');
    play(blind, fast, 60);
    expect(blind.better).toBeUndefined();
    const top = new Governor('high', 'high');
    play(top, { ...fast, timestamps: true }, 60);
    expect(top.better).toBeUndefined();
  });

  it('hardly touches the picture when frames of 16.7 and 22 ms take turns every few seconds', () => {
    const g = new Governor('medium', 'medium');
    let scales = 0, levels = 0, widest = 0;
    for (let t = 0; t < 180;) {
      const before = g.scale, ms = t % 8 < 4 ? 16.7 : 22, change = g.frame(ms, 0);
      t += ms / 1000;
      if (change === 'scale') scales++;
      if (change === 'level') levels++;
      widest = Math.max(widest, Math.abs(g.scale - before));
    }
    expect(levels).toBe(0);
    expect(scales).toBeLessThan(20);
    expect(widest).toBeLessThan(0.11);
  });

  it('a screen of 90 Hz that shows every second picture is no reason for a poorer preset', () => {
    const g = new Governor('medium', 'medium');
    for (let i = 0; i < 6000; i++) expect(g.frame(22.2, 0, { goalMs: 1000 / 45 })).toBe('none');
    expect(g.scale).toBe(1);
  });

  it('ignores a hidden tab', () => {
    const g = new Governor('high', 'high');
    for (let i = 0; i < 200; i++) expect(g.frame(1000, 0)).toBe('none');
  });
});
