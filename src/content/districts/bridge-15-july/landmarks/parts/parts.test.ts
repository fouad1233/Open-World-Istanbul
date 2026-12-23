import { describe, expect, it } from 'vitest';
import { deckLine, MARTYRS_BRIDGE } from '@kit/bridges/index.ts';
import { BRIDGE_LINE, VIADUCT_LINE } from './axis.ts';
import { nextProgram, PROGRAMS, programAt } from './light-hours.ts';
import { ARCH, archEdge, geodesicBars } from './star-dome.ts';

describe('axis', () => {
  it('leaves room for both side spans and is highest in the middle', () => {
    const deck = deckLine(BRIDGE_LINE, 33);
    expect(deck.length).toBeGreaterThan(220.5 + MARTYRS_BRIDGE.span + 252);
    expect(deck.at(deck.length / 2)[1]).toBeCloseTo(66.9, 0);
  });
  it('joins the viaduct at the same height', () => {
    expect(VIADUCT_LINE.at(-1)![1]).toBeCloseTo(BRIDGE_LINE[0]![1], 1);
  });
});

describe('light hours', () => {
  it('changes through the night and has a program for every hour', () => {
    expect([19, 21.5, 23, 1, 5].map(programAt)).toEqual(['calm', 'flag', 'rainbow', 'pulse', 'plain']);
  });
  it('walks through all programs with the switch', () => {
    let now = PROGRAMS[0] as (typeof PROGRAMS)[number];
    const seen = PROGRAMS.map(() => (now = nextProgram(now)));
    expect(new Set(seen).size).toBe(PROGRAMS.length);
    expect(now).toBe(PROGRAMS[0]);
  });
});

describe('star dome', () => {
  it('opens five equal arches between the legs', () => {
    for (let i = 0; i < 5; i++) {
      expect(archEdge(i * ARCH.step)).toBeCloseTo(ARCH.peak);
      expect(archEdge((i + 0.5) * ARCH.step)).toBe(0);
    }
  });
  it('keeps every bar out of the openings, each only once', () => {
    const bars = geodesicBars(4);
    expect(bars.length).toBeGreaterThan(150);
    for (const bar of bars) for (const [az, el] of bar) expect(el).toBeGreaterThanOrEqual(archEdge(az) - 1e-6);
    expect(new Set(bars.map((x) => x.map((p) => p.map((v) => v.toFixed(3)).join()).sort().join('|'))).size).toBe(bars.length);
  });
});
