import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFrames } from './mp3.ts';
import { SliceDeck } from './slice-deck.ts';

/** Frames of 128 kbit/s at 44.1 kHz, every one with its number in it; `info` puts the encoder's note in front. */
function mp3(frames: number, { info = false, id3 = 0 } = {}): Uint8Array<ArrayBuffer> {
  const parts: number[] = id3 ? [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, id3 >> 7, id3 & 127, ...new Array<number>(id3).fill(0xff)] : [];
  for (let i = info ? -1 : 0; i < frames; i++) {
    const f = new Uint8Array(417);
    f.set([0xff, 0xfb, 0x90, 0x00]);
    if (i < 0) f.set([0x49, 0x6e, 0x66, 0x6f], 36);
    else new DataView(f.buffer).setUint32(100, i);
    parts.push(...f);
  }
  return Uint8Array.from(parts);
}

describe('frames of an MP3', () => {
  it('finds them behind ID3 and the note of the encoder', () => {
    const { starts, frame } = readFrames(mp3(5, { info: true, id3: 300 }))!;
    expect(starts.length).toBe(6);
    expect(starts[0]).toBe(310 + 417);
    expect(starts[5]! - starts[4]!).toBe(417);
    expect(frame).toBeCloseTo(1152 / 44100, 9);
  });

  it('leaves out a last frame that is cut off, and refuses other files', () => {
    expect(readFrames(mp3(5).subarray(0, 417 * 4 + 100))!.starts.length).toBe(5);
    expect(readFrames(new TextEncoder().encode('<!doctype html><title>404</title>'))).toBeNull();
    expect(readFrames(new Uint8Array(0))).toBeNull();
  });

  it('counts a record of ours to its last second', () => {
    const file = readFileSync('public/music/aases-death.mp3'), { starts, frame } = readFrames(file)!;
    // What is behind the last frame is at most a tag.
    expect(file.length - starts.at(-1)!).toBeLessThan(129);
    expect((starts.length - 1) * frame).toBeGreaterThan(60);
  });
});

describe('SliceDeck', () => {
  interface Source { buffer: { duration: number; first: number } | null; when: number; offset: number; seconds: number; onended: (() => void) | null; stopped: boolean }
  let sources: Source[], ctx: { currentTime: number; state: string }, heard: string[], decoded: Array<[number, number]>;
  const FRAME = 1152 / 44100, piece = mp3(1000);

  /** Lets the clock run; sources end when they should. */
  async function run(seconds: number): Promise<void> {
    for (const end = ctx.currentTime + seconds; ctx.currentTime < end;) {
      const before = ctx.currentTime;
      ctx.currentTime += 0.25;
      for (const s of sources) if (!s.stopped && s.when + s.seconds > before && s.when + s.seconds <= ctx.currentTime) s.onended?.();
      await vi.waitFor(() => Promise.resolve());
      await new Promise((done) => setImmediate(done));
    }
  }

  beforeEach(() => {
    sources = [];
    heard = [];
    decoded = [];
    ctx = {
      currentTime: 5, state: 'running',
      createGain: () => ({ gain: { cancelScheduledValues() {}, setValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} }),
      createBufferSource: () => {
        const s = { buffer: null, when: 0, offset: 0, seconds: 0, onended: null, stopped: false, connect() {}, disconnect() {}, stop: () => (s.stopped = true), start: (when: number, offset: number, seconds: number) => Object.assign(s, { when, offset, seconds }) } as unknown as Source & { stopped: boolean };
        sources.push(s);
        return s;
      },
      // This decoder loses the two frames whose data lies before the slice.
      decodeAudioData: (data: ArrayBuffer) => {
        const view = new DataView(data), n = data.byteLength / 417, first = view.getUint32(100);
        decoded.push([first, n]);
        return Promise.resolve({ duration: (n - (first ? 2 : 0)) * FRAME, first });
      },
    } as unknown as typeof ctx;
    vi.stubGlobal('fetch', (url: string) => Promise.resolve(url === 'gone' ? { ok: false, status: 404 } : { ok: true, arrayBuffer: () => Promise.resolve((url === 'text' ? new Uint8Array(900) : piece).slice().buffer) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const deck = (): SliceDeck => new SliceDeck(ctx as unknown as AudioContext, {} as AudioNode, { begin: () => heard.push('begin'), end: () => heard.push('end'), fail: () => heard.push('fail') });

  it('joins the slices to the sample and ends once', async () => {
    const d = deck();
    d.load('piece', 0);
    await run(1);
    expect(d.heard).toBe(true);
    expect(d.time).toBeCloseTo(ctx.currentTime - sources[0]!.when, 6);
    await run(30);
    expect(decoded).toEqual([[0, 383], [373, 393], [756, 244]]);
    for (let i = 1; i < sources.length; i++) expect(sources[i]!.when).toBeCloseTo(sources[i - 1]!.when + sources[i - 1]!.seconds, 9);
    // Eight of the ten frames before the slice came through the decoder; they are skipped.
    expect(sources[1]!.offset).toBeCloseTo(8 * FRAME, 9);
    expect(sources.reduce((sum, s) => sum + s.seconds, 0)).toBeCloseTo(1000 * FRAME, 9);
    expect(heard).toEqual(['begin', 'end']);
    expect(d.heard).toBe(false);
    expect(d.time).toBeCloseTo(1000 * FRAME, 6);
  });

  it('begins in the middle, and a new piece ends the old one', async () => {
    const d = deck();
    d.load('piece', 20);
    await run(1);
    // The file is there after one step of the clock.
    expect(d.time).toBeGreaterThan(20.6);
    expect(d.time).toBeLessThan(21.1);
    expect(d.arrived).toBeCloseTo(1000 * FRAME, 6);
    const old = [...sources];
    d.load('piece', 0);
    expect(old.every((s) => s.stopped)).toBe(true);
    expect(d.heard).toBe(false);
    await run(1);
    expect(d.time).toBeLessThan(1.1);
    d.dispose();
    expect(sources.every((s) => s.stopped)).toBe(true);
  });

  it('says when there is nothing to play', async () => {
    for (const url of ['gone', 'text']) deck().load(url, 0);
    await run(0.5);
    expect(heard).toEqual(['fail', 'fail']);
  });
});
