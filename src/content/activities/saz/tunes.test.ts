import { expect, it } from 'vitest';
import { lengthOf, score, TUNES } from './tunes.ts';

it('has phrases that fill two bars each', () => {
  for (const t of TUNES) for (const [id, p] of Object.entries(t.phrases)) expect(lengthOf(p), `${t.id} ${id}`).toBe(t.bar * 2);
});
it('gives the player enough to do, never two lanes at once', () => {
  for (const notes of TUNES.map(score)) {
    const play = notes.filter((n) => n.lane !== undefined).sort((a, b) => a.at - b.at), end = Math.max(...notes.map((n) => n.at + n.length));
    expect(play.length / end).toBeGreaterThan(0.8);
    expect(play.length / end).toBeLessThan(5);
    for (let i = 1; i < play.length; i++) expect(play[i]!.at - play[i - 1]!.at).toBeGreaterThan(0.1);
    expect(end).toBeLessThan(110);
    expect(notes.every((n) => Number.isFinite(n.pitch) && n.length > 0)).toBe(true);
  }
});
