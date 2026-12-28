import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LocalText, RadioStation } from '@contracts';
import type { Recording } from '@kit/music/index.ts';
import { PLACE_RECORDS } from '@kit/music/place-records.ts';

const stations = import.meta.glob<RadioStation>('./*/index.ts', { eager: true, import: 'default' });
const lists = import.meta.glob<{ records: readonly Recording[]; sign: Recording; night?: readonly Recording[] }>('./*/records.ts', { eager: true });
const words = import.meta.glob<{ slogans: readonly LocalText[]; links: readonly LocalText[]; nightLinks?: readonly LocalText[] }>('./*/words.ts', { eager: true });

interface Fact { file: string; title: string; artist: string; page: string; licence: string; accessed: string; seconds: number; loudness: number; peak: number; year?: string }
const MUSIC = new URL('../../../public/music/', import.meta.url), facts = new Map((JSON.parse(readFileSync(new URL('pieces.json', MUSIC), 'utf8')) as Fact[]).map((f) => [f.file, f]));
const FREE = ['CC0 1.0', 'Public Domain Mark 1.0', 'CC BY 3.0', 'CC BY 4.0'];
const ids = Object.keys(stations).map((path) => path.split('/')[1]!);

function recorded({ file, title, artist, seconds }: Recording): Fact {
  const fact = facts.get(file);
  expect(existsSync(new URL(`${file}.mp3`, MUSIC)), file).toBe(true);
  expect(fact, `${file} has no entry in public/music/pieces.json`).toBeDefined();
  expect(title && artist, file).toBeTruthy();
  expect(fact).toMatchObject({ title, artist, seconds });
  expect(FREE, file).toContain(fact!.licence);
  expect(fact!.page, file).toMatch(/^https:\/\//);
  expect(fact!.accessed, file).toMatch(/^20\d\d-\d\d-\d\d$/);
  return fact!;
}

describe('radio stations', () => {
  it('are twelve, each on its own place of the dial', () => {
    expect(ids).toHaveLength(12);
    expect(new Set(Object.values(stations).map((s) => s.frequency)).size).toBe(12);
    for (const [path, s] of Object.entries(stations)) expect(s.id).toBe(path.split('/')[1]);
  });

  it.each(ids)('%s plays recordings only, enough of them, all with artist, licence and source', (id) => {
    const { records, sign, night = [] } = lists[`./${id}/records.ts`]!, minutes = records.reduce((n, r) => n + r.seconds, 0) / 60;
    for (const r of [...records, sign, ...night]) recorded(r);
    expect(new Set(records.map((r) => r.file)).size).toBe(records.length);
    expect(records.length).toBeGreaterThanOrEqual(id === 'news-34' ? 4 : 6);
    if (id !== 'news-34') expect(minutes).toBeGreaterThan(17);
    for (const r of records) expect(r.seconds, r.file).toBeLessThanOrEqual(270);
    // The sign carries the longest line of the presenter.
    expect(sign.seconds).toBeGreaterThan(11);
    // Shellac is for the late hour only.
    for (const r of records) expect(facts.get(r.file)!.year, r.file).toBeUndefined();
    // Nothing that composes is left in the folder.
    expect(readdirSync(new URL(`./${id}/`, import.meta.url)).filter((f) => /worker|program\.ts|jingle|styles/.test(f))).toEqual([]);
  });

  it.each(ids)('%s speaks Turkish and English, and every line fits under the sign', (id) => {
    const { slogans, links, nightLinks = [] } = words[`./${id}/words.ts`]!;
    expect(slogans.length).toBeGreaterThanOrEqual(3);
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const { tr, en } of [...slogans, ...links, ...nightLinks]) {
      expect(tr.length && en.length).toBeGreaterThan(10);
      const named = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
      expect(named(tr)).toEqual(named(en));
      for (const n of named(tr)) expect(['title', 'artist', 'nextTitle', 'nextArtist']).toContain(n);
      // An ending would have to follow the vowels of a name nobody knows beforehand.
      expect(tr).not.toMatch(/\}[”"]?['’]/);
    }
  });

  it('and the bands of rooms and streets are recorded too', () => {
    for (const records of Object.values(PLACE_RECORDS)) {
      expect(records.length).toBeGreaterThan(0);
      records.forEach(recorded);
    }
  });

  it('are equally loud, do not clip, and stay within 150 MB', () => {
    for (const f of facts.values()) {
      expect(f.loudness, f.file).toBeGreaterThan(-17);
      expect(f.loudness, f.file).toBeLessThan(-15);
      expect(f.peak, f.file).toBeLessThanOrEqual(f.year ? -1 : -1.5);
    }
    const files = readdirSync(MUSIC).filter((f) => f.endsWith('.mp3'));
    expect(files.map((f) => f.slice(0, -4)).sort()).toEqual([...facts.keys()].sort());
    expect(files.reduce((n, f) => n + statSync(new URL(f, MUSIC)).size, 0) / 1e6).toBeLessThan(150);
  });
});
