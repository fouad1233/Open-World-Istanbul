import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { CHAPTERS, lineOf, tell } from './lines.ts';

it('has a hundred different lines in both languages', () => {
  const all = CHAPTERS.flatMap((c) => c.lines);
  expect(all.length).toBe(100);
  expect(new Set(all.map((l) => l.tr)).size).toBe(100);
  expect(new Set(all.map((l) => l.en)).size).toBe(100);
});
it('does not repeat what was heard lately', () => {
  const rng = new SeededRng(1), heard: number[] = [];
  for (let i = 0; i < 9; i++) {
    const told = tell(rng, heard.slice(-40));
    expect(told.length).toBe(5);
    for (const id of told) {
      expect(heard.slice(-40)).not.toContain(id);
      expect(lineOf(id).tr.length).toBeGreaterThan(5);
    }
    heard.push(...told);
  }
});
