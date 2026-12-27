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
    for (let i = 0; i < 6000; i++) expect(g.frame(22.2, 0)).not.toBe('level');
    expect(g.scale).toBe(1);
  });

  it('ignores a hidden tab', () => {
    const g = new Governor('high', 'high');
    for (let i = 0; i < 200; i++) expect(g.frame(1000, 0)).toBe('none');
  });
});
