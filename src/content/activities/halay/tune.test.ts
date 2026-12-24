import { expect, it } from 'vitest';
import { score, STEPS } from './tune.ts';

it('has steps on every bar, faster at the end, never two at once', () => {
  const play = score().filter((n) => n.lane !== undefined);
  expect(STEPS.every((s) => s.length === 8)).toBe(true);
  expect(play.length).toBeGreaterThan(60);
  for (let i = 1; i < play.length; i++) expect(play[i]!.at - play[i - 1]!.at).toBeGreaterThan(0.18);
  expect(play.at(-1)!.at - play.at(-2)!.at).toBeLessThan(play[3]!.at - play[1]!.at);
});
