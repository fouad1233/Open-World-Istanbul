import { describe, expect, it } from 'vitest';
import { breath, Programme, within, type Recording, type StationProgram } from './programme.ts';

const record = (n: number, seconds = 180): Recording => ({ file: `f${n}`, title: `T${n}`, artist: `A${n}`, seconds: seconds + n });
const line = (tr: string): { tr: string; en: string } => ({ tr, en: tr });
const program: StationProgram = {
  id: 'x', records: [1, 2, 3, 4, 5].map((n) => record(n)), sign: record(9, 3),
  links: [line('{artist}: “{title}”'), line('next “{nextTitle}” by {nextArtist}'), line('nothing')], slogans: [line('one'), line('two')],
};
const items = (p: Programme, n = 60): ReturnType<Programme['item']>[] => Array.from({ length: n }, (_, i) => p.item(i));

describe('Programme', () => {
  it('sends one thing at a time, with a second of silence after every song', () => {
    const all = items(new Programme(program, 1));
    for (const [i, item] of all.entries()) {
      if (i) expect(item.start).toBeCloseTo(all[i - 1]!.start + all[i - 1]!.seconds + breath(all[i - 1]!));
      // Never two who talk after each other.
      if (item.kind !== 'song') expect(all[i + 1]?.kind ?? 'song').toBe('song');
    }
    expect(breath({ kind: 'song' })).toBe(1);
    expect(new Set(all.map((x) => x.kind))).toEqual(new Set(['song', 'link', 'jingle']));
  });
  it('plays every record once before one comes back, and none twice in a row', () => {
    for (let seed = 0; seed < 20; seed++) {
      const songs = items(new Programme(program, seed), 80).filter((x) => x.kind === 'song').map((x) => x.file);
      for (let i = 0; i + 5 <= songs.length; i += 5) expect(new Set(songs.slice(i, i + 5)).size).toBe(5);
      for (let i = 1; i < songs.length; i++) expect(songs[i]).not.toBe(songs[i - 1]);
    }
  });
  it('announces the song that comes and names the one that was', () => {
    const all = items(new Programme(program, 3), 200);
    let said = 0;
    for (const [i, item] of all.entries()) {
      const text = item.lines[0]?.text.tr ?? '';
      if (text.startsWith('next')) expect(text, String(said++)).toBe(`next “${all[i + 1]!.title}” by ${all[i + 1]!.artist}`);
      else if (text.includes(':')) expect(text, String(said++)).toBe(`${all[i - 1]!.artist}: “${all[i - 1]!.title}”`);
    }
    expect(said).toBeGreaterThan(20);
  });
  it('is the same for the same seed and finds any second of it', () => {
    const a = new Programme(program, 7), b = new Programme(program, 7);
    expect(b.at(5000)).toEqual(items(a).find((x) => x.start + x.seconds > 5000));
    expect(items(new Programme(program, 8)).map((x) => x.file)).not.toEqual(items(a).map((x) => x.file));
  });
  it('has other records at its special hours only', () => {
    let hour = 12;
    const night = [record(20), record(21)], p = new Programme({ ...program, special: { from: 23, to: 1, records: night, links: [line('old')] } }, 1, () => hour);
    expect(items(p, 30).some((x) => night.some((r) => r.file === x.file))).toBe(false);
    hour = 0.5;
    // One song has been chosen before the clock struck.
    const later = Array.from({ length: 30 }, (_, i) => p.item(33 + i));
    expect(later.filter((x) => x.kind === 'song').every((x) => night.some((r) => r.file === x.file))).toBe(true);
    expect(later.filter((x) => x.kind === 'link').every((x) => x.lines[0]!.text.tr === 'old')).toBe(true);
    expect([22.9, 23, 0.9, 1].map((h) => within(h, { from: 23, to: 1 }))).toEqual([false, true, true, false]);
  });
  it('without a sign the songs follow each other in silence', () => {
    expect(items(new Programme({ id: 'band', records: program.records }, 1)).every((x) => x.kind === 'song')).toBe(true);
    // One record alone comes again and again.
    expect(new Set(items(new Programme({ id: 'band', records: [record(1)] }, 1)).map((x) => x.file)).size).toBe(1);
  });
});
