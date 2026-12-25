import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInstrument, measureSound, openBank } from './index.ts';
import { decodeAdpcm, hasNotes, nearestNote, noteKey, sustain } from './instruments/bank.ts';

const FOLDER = 'public/music/';
interface Piece { file: string; station: string; seconds: number; loudness: number; peak: number; licence: string; page: string }
const pieces = JSON.parse(readFileSync(`${FOLDER}pieces.json`, 'utf8')) as Piece[];

describe('public/music', () => {
  it('has a free licence and a source for every file', () => {
    expect(readdirSync(FOLDER).filter((f) => f.endsWith('.mp3')).sort()).toEqual(pieces.map((p) => `${p.file}.mp3`).sort());
    for (const p of pieces) {
      expect(['CC0 1.0', 'Public Domain Mark 1.0'], p.file).toContain(p.licence);
      expect(p.page, p.file).toMatch(/^https:/);
    }
  });

  it('is MP3 at 44.1 kHz, 1 to 4 minutes, level and within the budget', () => {
    let total = 0;
    for (const p of pieces) {
      const data = readFileSync(`${FOLDER}${p.file}.mp3`);
      total += data.length;
      const tag = data.toString('latin1', 0, 3) === 'ID3' ? 10 + data[6]! * 2 ** 21 + data[7]! * 2 ** 14 + data[8]! * 128 + data[9]! : 0;
      expect(data[tag]! === 0xff && (data[tag + 1]! & 0xfe) === 0xfa, `${p.file}: MPEG-1 layer 3`).toBe(true);
      expect((data[tag + 2]! >> 2) & 3, `${p.file}: 44.1 kHz`).toBe(0);
      expect(p.seconds, p.file).toBeGreaterThan(60);
      expect(p.seconds, p.file).toBeLessThan(241);
      expect(Math.abs(p.loudness + 16), p.file).toBeLessThan(0.7);
      expect(p.peak, p.file).toBeLessThanOrEqual(-1);
      const kbit = (data.length * 8) / p.seconds / 1000;
      expect(kbit, p.file).toBeGreaterThan(60);
      expect(kbit, p.file).toBeLessThan(100);
    }
    expect(total).toBeLessThan(60e6);
  });
});

describe('recorded notes', () => {
  it('fit into 8 MB, know their pitch and are as loud as the computed instruments', () => {
    const file = readFileSync(`${FOLDER}bank.bin`);
    expect(file.length).toBeLessThan(8e6);
    openBank(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
    for (const [id, p] of [['piano', 60], ['nylonGuitar', 55], ['uprightBass', 36], ['clarinet', 62], ['violin', 67], ['vibraphone', 60]] as const) {
      expect(hasNotes(id)).toBe(true);
      expect(Math.abs(noteKey(id, nearestNote(id, p)) - p), id).toBeLessThan(3.5);
      const voice = createInstrument(id, 48000);
      const x = new Float32Array(128 * 375);
      voice.noteOn({ t: 0, d: 0.9, p, v: 0.8 }, 0);
      for (let b = 0; b < x.length; b += 128) voice.process(x.subarray(b, b + 128), x.subarray(b, b + 128), 128);
      // The pitch that sounds is the pitch that was asked for, whatever note was recorded.
      const period = 48000 / (440 * 2 ** ((p - 69) / 12));
      const score = (lag: number): number => {
        let sum = 0;
        for (let i = 9600; i < 24000; i++) sum += x[i]! * x[i + Math.round(lag)]!;
        return sum;
      };
      const true8 = score(period * 8);
      expect(true8, `${id} in tune`).toBeGreaterThan(score(period * 8 * 1.03));
      expect(true8, `${id} in tune`).toBeGreaterThan(score(period * 8 * 0.97));
      expect(Math.abs(measureSound(x, x, 48000).loudness + 19), id).toBeLessThan(6);
    }
  });

  it('decodes silence as silence and makes a short tone last without a gap', () => {
    expect(Math.max(...decodeAdpcm(new Uint8Array(1024)).map(Math.abs))).toBeLessThan(0.01);
    const sr = 48000;
    const tone = Float32Array.from({ length: sr }, (_, i) => Math.sin((i * 2 * Math.PI * 220) / sr));
    const long = sustain(tone, sr, 5);
    expect(long.length).toBe(5 * sr);
    for (let i = sr / 2; i < long.length - 600; i += 480) {
      let e = 0;
      for (let k = 0; k < 480; k++) e += long[i + k]! ** 2 / 480;
      expect(e).toBeGreaterThan(0.3);
      expect(e).toBeLessThan(0.7);
    }
  });
});
