import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { programmeOffset, type Recording, type StationProgram } from './programme.ts';
import { StationPlayer } from './station-player.ts';

/** An audio element whose line can be cut: it plays while `line` is true or the file lies in memory. */
class FakeAudio {
  static line = true;
  static refuse = false;
  /** Without a line every file fails at once, as in a browser that is offline. */
  static offline = false;
  static last: FakeAudio;
  preload = ''; paused = true; seeking = false; duration = 60; currentTime = 0;
  loads: string[] = [];
  readonly #on = new Map<string, Array<() => void>>();
  #src = '';

  constructor() {
    FakeAudio.last = this;
  }
  set src(url: string) {
    this.#src = url;
    this.loads.push(url);
    this.currentTime = 0;
    this.paused = true;
  }
  get src(): string { return this.#src; }
  get here(): boolean { return FakeAudio.line || this.#src.startsWith('blob:'); }
  get readyState(): number { return this.#src && this.here ? 4 : 0; }
  get buffered(): { length: number; end(): number } { return { length: this.here ? 1 : 0, end: () => this.duration }; }
  addEventListener(type: string, f: () => void): void { this.#on.set(type, [...(this.#on.get(type) ?? []), f]); }
  removeAttribute(): void { this.#src = ''; }
  load(): void {}
  pause(): void { this.paused = true; }
  play(): Promise<void> {
    if (FakeAudio.refuse) return Promise.reject(new DOMException('', 'NotAllowedError'));
    this.paused = false;
    return Promise.resolve();
  }
  fire(type: string): void { for (const f of this.#on.get(type) ?? []) f(); }
  tick(dt: number): void {
    if (FakeAudio.offline && this.#src && !this.here && !this.started.has(`x${this.loads.length}`)) {
      this.started.add(`x${this.loads.length}`);
      this.fire('error');
    }
    if (this.paused || !this.#src || !this.here) return;
    if (this.currentTime === 0 || !this.started.has(this.#src + this.loads.length)) {
      this.started.add(this.#src + this.loads.length);
      this.fire('playing');
    }
    this.currentTime += dt;
    if (this.currentTime >= this.duration) {
      this.paused = true;
      this.fire('ended');
    }
  }
  readonly started = new Set<string>();
}

const rec = (file: string, seconds = 60): Recording => ({ file, title: file.toUpperCase(), artist: 'Somebody', seconds });
const program: StationProgram = {
  id: 'test', records: [rec('a'), rec('b'), rec('c')], sign: rec('sign', 12), links: [{ tr: 'Merhaba, ben spikerim.', en: 'Hello' }], slogans: [{ tr: 'Radyo.', en: 'Radio.' }],
};

describe('StationPlayer', () => {
  let gains: Array<[number, number]>, ctx: { currentTime: number; state: string }, follow: () => void, keys: Set<() => void>, fetched: string[];

  function start(p = program): { player: StationPlayer; run(seconds: number, each?: () => void): Promise<void> } {
    const player = new StationPlayer(ctx as unknown as AudioContext, {} as AudioNode, p, 1);
    return {
      player,
      run: async (seconds, each) => {
        for (let t = 0; t < seconds; t += 0.05) {
          if (ctx.state === 'running') ctx.currentTime += 0.05;
          FakeAudio.last.tick(0.05);
          await vi.advanceTimersByTimeAsync(50);
          each?.();
        }
      },
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    FakeAudio.line = true;
    FakeAudio.refuse = false;
    FakeAudio.offline = false;
    gains = [];
    keys = new Set();
    fetched = [];
    const gain = { cancelScheduledValues() {}, setValueAtTime: (v: number, t: number) => gains.push([t, v]), setTargetAtTime: (v: number, t: number) => gains.push([t, v]) };
    const node = { gain, connect: (to: object) => to, disconnect() {} };
    ctx = { currentTime: 0, state: 'running', createMediaElementSource: () => node, createGain: () => node, addEventListener: (_: string, f: () => void) => (follow = f), removeEventListener() {} } as never;
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('document', { baseURI: 'http://game/' });
    vi.stubGlobal('window', { addEventListener: (_: string, f: () => void) => keys.add(f), removeEventListener: (_: string, f: () => void) => keys.delete(f) });
    vi.stubGlobal('fetch', (url: string) => (fetched.push(url), FakeAudio.line ? Promise.resolve({ ok: true, blob: () => Promise.resolve(url) }) : Promise.reject(new Error('no line'))));
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: (b: string) => `blob:${b}`, revokeObjectURL() {} }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('joins a song in the middle, at the place where the station would be', async () => {
    const { player, run } = start({ ...program, sign: undefined });
    expect(player.onAir()).toBeNull();
    const at = programmeOffset('test', 1) % 61;
    await run(0.1);
    const now = player.onAir()!;
    expect(now.kind).toBe('song');
    if (at < 40) expect(now.elapsed).toBeCloseTo(at + 0.1, 0);
    else expect(now.elapsed).toBeLessThan(0.2);
    player.stop();
    expect(FakeAudio.last.src).toBe('');
  });

  it('never plays two things at once: silence, presenter, silence, song', async () => {
    const { player, run } = start(), heard: string[] = [];
    let quiet = 0;
    await run(400, () => {
      const now = player.onAir()!, state = now.elapsed >= now.seconds ? 'rest' : now.kind;
      if (heard.at(-1) !== state) heard.push(state);
      if (!player.ready()) quiet++;
    });
    expect(heard.length).toBeGreaterThan(8);
    for (let i = 1; i < heard.length; i++) expect(heard[i - 1] === 'rest').toBe(heard[i] !== 'rest');
    // The next piece lies ready: hardly a moment without sound that was not meant.
    expect(quiet).toBeLessThan(heard.length);
    expect(FakeAudio.last.loads.slice(1).every((u) => u.startsWith('blob:'))).toBe(true);
    player.stop();
  });

  it('lowers the music while the presenter speaks', async () => {
    const { player, run } = start();
    let link = 0;
    await run(400, () => {
      if (player.onAir()!.kind === 'link' && !link) link = ctx.currentTime;
    });
    const { lines } = player.onAir()!, after = gains.filter(([t]) => t > link - 0.1 && t < link + 12).map(([, v]) => v);
    expect(lines).toBeDefined();
    expect(after[0]).toBe(0);
    expect(after.slice(1, 5)).toEqual([0.8, 0.4, 0.8, 0]);
    player.stop();
  });

  it('goes on out of memory when the line is dead, and comes back', async () => {
    const { player, run } = start(), silent: number[] = [];
    await run(100);
    FakeAudio.line = false;
    await run(300, () => {
      if (!player.ready()) silent.push(ctx.currentTime);
    });
    // Longer than a piece without a line: only waiting for a file may be silent, never for long.
    expect(silent.length * 0.05).toBeLessThan(80);
    expect(player.onAir()!.title).toMatch(/^[ABC]$/);
    FakeAudio.line = true;
    await run(30);
    expect(player.ready()).toBe(true);
    player.stop();
  });

  it('does not run through its programme when every file fails at once', async () => {
    FakeAudio.line = false;
    FakeAudio.offline = true;
    const { player, run } = start();
    await run(30);
    expect(player.onAir()).toBeNull();
    expect(FakeAudio.last.loads.length).toBeGreaterThan(5);
    expect(FakeAudio.last.loads.length).toBeLessThan(25);
    FakeAudio.line = true;
    await run(3);
    expect(player.ready()).toBe(true);
    player.stop();
  });

  it('stands still in the pause menu and waits for a key where the browser wants one', async () => {
    const { player, run } = start();
    await run(1);
    ctx.state = 'suspended';
    follow();
    const { elapsed } = player.onAir()!;
    await run(30);
    expect(player.onAir()!.elapsed).toBeCloseTo(elapsed, 1);
    FakeAudio.refuse = true;
    ctx.state = 'running';
    follow();
    await run(0.2);
    expect(FakeAudio.last.paused).toBe(true);
    FakeAudio.refuse = false;
    for (const f of keys) f();
    expect(FakeAudio.last.paused).toBe(false);
    expect(keys.size).toBe(0);
    player.stop();
  });

  it('fetches nothing ahead for a car that passes by, and later every file only once', async () => {
    // Long songs: only the free line asks for the next one.
    const { player, run } = start({ ...program, records: program.records.map((r) => ({ ...r, seconds: 2000 })) });
    FakeAudio.last.duration = 2000;
    await run(20);
    expect(fetched).toEqual([]);
    await run(20);
    expect(fetched.length).toBeGreaterThan(0);
    expect(new Set(fetched).size).toBe(fetched.length);
    player.stop();
  });
});
