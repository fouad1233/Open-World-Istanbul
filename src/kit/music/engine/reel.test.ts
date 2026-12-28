import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemInfo } from './protocol.ts';
import { Reel } from './reel.ts';

class FakeAudio {
  src = ''; preload = ''; paused = true; ended = false; readyState = 4; currentTime = 0; seeking = false;
  refuse = false;
  on = new Map<string, () => void>();
  addEventListener(t: string, f: () => void): void { this.on.set(t, f); }
  getAttribute(): string { return this.src; }
  removeAttribute(): void { this.src = ''; }
  load(): void {}
  pause(): void { this.paused = true; }
  play(): Promise<void> {
    if (this.refuse) return Promise.reject(new DOMException('', 'NotAllowedError'));
    this.paused = false;
    return Promise.resolve();
  }
}

function setup(): { audio: FakeAudio; reel: Reel; lost: ItemInfo[]; press(): void } {
  const audio = new FakeAudio();
  const keys = new Set<() => void>();
  vi.stubGlobal('Audio', function () { return audio; });
  vi.stubGlobal('window', { addEventListener: (_: string, f: () => void) => keys.add(f), removeEventListener: (_: string, f: () => void) => keys.delete(f) });
  const node = { connect: () => {}, disconnect: () => {} };
  const ctx = { state: 'running', addEventListener: () => {}, removeEventListener: () => {}, createMediaElementSource: () => node };
  const lost: ItemInfo[] = [];
  return { audio, lost, press: () => [...keys].forEach((f) => f()), reel: new Reel(ctx as unknown as AudioContext, node as unknown as AudioNode, '/m/', (i) => lost.push(i)) };
}
const item: ItemInfo = { start: 100, seconds: 60, kind: 'song', title: 'T', artist: 'A', lines: [], file: 'x' };

describe('Reel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads early, starts on time, joins in the middle and gives the buffer back', async () => {
    const { audio, reel } = setup();
    reel.update([item], 80);
    expect(audio.src).toBe('');
    reel.update([item], 95);
    expect(audio.src).toBe('/m/x.mp3');
    expect(audio.paused).toBe(true);
    reel.update([item], 130);
    expect(audio.currentTime).toBeCloseTo(30.15);
    expect(audio.paused).toBe(false);
    reel.update([item], 161);
    expect(audio.src).toBe('');
    expect(audio.paused).toBe(true);
  });

  it('waits for a key when the browser forbids sound', async () => {
    const { audio, reel, press } = setup();
    audio.refuse = true;
    reel.update([item], 101);
    await Promise.resolve();
    await Promise.resolve();
    audio.refuse = false;
    reel.update([item], 102);
    expect(audio.paused).toBe(true);
    press();
    expect(audio.paused).toBe(false);
  });

  it('says that a song is still loading, and gives up a line that brings nothing', async () => {
    const { audio, reel, lost } = setup();
    audio.readyState = 0;
    reel.update([item], 110);
    expect(reel.ready).toBe(false);
    reel.update([item], 116);
    audio.readyState = 4;
    reel.update([item], 117);
    expect(reel.ready).toBe(true);
    audio.readyState = 1;
    for (let t = 118; t < 135 && !lost.length; t++) reel.update([item], t);
    expect(lost).toEqual([item]);
    expect(reel.ready).toBe(true);
  });

  it('reports a file that cannot be played', () => {
    const { audio, reel, lost } = setup();
    reel.update([item], 101);
    audio.on.get('error')!();
    expect(lost).toEqual([item]);
  });
});
