import { describe, expect, it } from 'vitest';
import { changeKey, KEY_GROUPS, keysOf, type KeyRow } from './keys.ts';
import { demanded, parseLicences, parseRecordings } from './licences.ts';
import licences from '/docs/LICENSES.md?raw';
import { formatSetting, SETTING_GROUPS } from './settings-spec.ts';

const row = (id: string, sign?: '+' | '-'): KeyRow => KEY_GROUPS.flatMap((g) => g.rows).find((r) => r.id === id && r.sign === sign)!;
const bindings = {
  interact: ['KeyE', 'PadX'], reload: ['KeyR', 'PadX'], 'radio-next': ['KeyR', 'PadLeft'], jump: ['Space', 'PadA'], sprint: ['ShiftLeft', 'ShiftRight', 'PadL3'],
  'move-x': ['+KeyD', '-KeyA', '+ArrowRight', '-ArrowLeft', '+PadLX'], handbrake: ['Space', 'PadA'],
};

describe('key settings', () => {
  it('splits keyboard and gamepad, and the two directions of an axis', () => {
    expect(keysOf(row('interact'), bindings)).toEqual({ board: ['KeyE'], pad: ['PadX'] });
    expect(keysOf(row('move-x', '-'), bindings)).toEqual({ board: ['KeyA', 'ArrowLeft'], pad: ['PadLX'] });
    expect(keysOf(row('emote'), bindings)).toEqual({ board: [], pad: [] });
  });
  it('replaces the first key of the same device only', () => {
    expect(changeKey(row('sprint'), 'KeyX', bindings)).toEqual({ changes: { sprint: ['KeyX', 'ShiftRight', 'PadL3'] }, swapped: null });
    expect(changeKey(row('jump'), 'PadB', bindings).changes).toEqual({ jump: ['Space', 'PadB'] });
  });
  it('keeps the direction of an axis and never touches the stick', () => {
    expect(changeKey(row('move-x', '-'), 'KeyQ', bindings).changes).toEqual({ 'move-x': ['+KeyD', '-KeyQ', '+ArrowRight', '-ArrowLeft', '+PadLX'] });
    expect(changeKey(row('move-x', '+'), 'PadRight', bindings).changes['move-x']).toContain('+PadLX');
  });
  it('swaps with a rival in the same situation, not with one elsewhere', () => {
    const swap = changeKey(row('reload'), 'Space', bindings);
    expect(swap.swapped!.id).toBe('jump');
    expect(swap.changes).toEqual({ reload: ['Space', 'PadX'], jump: ['KeyR', 'PadA'] });
    // R also changes the station, but only in a car.
    expect(changeKey(row('jump'), 'KeyR', bindings).swapped!.id).toBe('reload');
  });
  it('swaps the two directions of one axis', () => {
    expect(changeKey(row('move-x', '+'), 'KeyA', bindings).changes).toEqual({ 'move-x': ['+KeyA', '-KeyD', '+ArrowRight', '-ArrowLeft', '+PadLX'] });
  });
  it('ignores a key the row already has, and fills an empty row', () => {
    expect(changeKey(row('interact'), 'KeyE', bindings).changes).toEqual({});
    expect(changeKey(row('emote'), 'KeyB', bindings).changes).toEqual({ emote: ['KeyB'] });
  });
});

describe('settings', () => {
  it('writes values in both languages', () => {
    expect(formatSetting(0.8, 'percent', 'tr')).toBe('%80');
    expect(formatSetting(0.8, 'percent', 'en')).toBe('80%');
    expect(formatSetting(1.5, 'times', 'tr')).toBe('1,5×');
    expect(formatSetting(62, 'degrees', 'en')).toBe('62°');
  });
  it('has every text in both languages', () => {
    const texts = [...SETTING_GROUPS.flatMap((g) => [g.title, ...g.rows.flatMap((r) => [r.name, ...('options' in r ? r.options.map((o) => o.name) : [])])]), ...KEY_GROUPS.flatMap((g) => [g.title, ...g.rows.map((r) => r.name)])];
    expect(texts.filter((t) => !t.tr || !t.en)).toEqual([]);
  });
});

describe('credits', () => {
  it('shows only the wording a licence demands', () => {
    expect(demanded('"© OpenStreetMap contributors" shown in the game; the rest is our business')).toBe('© OpenStreetMap contributors');
    expect(demanded('licence texts in the release build')).toBe('');
  });
  it('reads the table of the licence document', () => {
    const rows = parseLicences('# Title\n\n| What | Source | Licence | Obligation |\n| --- | --- | --- | --- |\n| Roads | [OSM](https://x.y) | ODbL | "©" in `docs` |\n| three.js | npm | MIT |  |\n\nText');
    expect(rows).toEqual([{ what: 'Roads', source: 'OSM', licence: 'ODbL', obligation: '"©" in docs' }, { what: 'three.js', source: 'npm', licence: 'MIT', obligation: '' }]);
  });
  it('names the artist, the licence and the address of every piece of music, and keeps them out of the first table', () => {
    const music = parseRecordings(licences, 'Music');
    expect(music.length).toBeGreaterThan(60);
    for (const r of music) {
      expect(r.title && r.author, r.address).toBeTruthy();
      expect(r.licence, r.title).toMatch(/^(CC BY [34]\.0|CC0 1\.0|Public Domain Mark 1\.0)$/);
      expect(r.address, r.title).toMatch(/^(freemusicarchive|archive)\.org\/|^incompetech\.com\//);
    }
    expect(parseLicences(licences).some((row) => row.what === music[0]!.title)).toBe(false);
  });
});
