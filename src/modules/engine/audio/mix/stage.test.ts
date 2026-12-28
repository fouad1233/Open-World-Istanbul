import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioService, Logger } from '@contracts';
import { COMPUTER, PHONE } from './hearing.ts';
import { Stage } from './stage.ts';

/** Enough of Web Audio to count with; the clock is moved by hand. */
class Param {
  value = 0;
  automationRate = 'a-rate';
  setTargetAtTime(): void {}
  setValueAtTime(): void {}
  cancelScheduledValues(): void {}
}
class Node {
  static sources = 0;
  readonly params = new Map<string, unknown>();
  onended: (() => void) | null = null;
}
const node = (): Node => new Proxy(new Node(), {
  get(t, key: string) {
    if (key === 'connect') return (to: unknown) => to;
    if (key === 'start') return () => void Node.sources++;
    if (key === 'disconnect' || key === 'stop') return () => {};
    if (/^(gain|frequency|Q|detune|pan|playbackRate|threshold|knee|ratio|attack|release)$/.test(key) && !t.params.has(key)) t.params.set(key, new Param());
    return t.params.get(key) ?? (t as unknown as Record<string, unknown>)[key];
  },
  set(t, key: string, v) {
    t.params.set(key, v);
    return true;
  },
});
class Context {
  static last: Context;
  currentTime = 1;
  sampleRate = 48000;
  state = 'suspended';
  resumed = 0;
  destination = node();
  constructor() {
    Context.last = this;
    return new Proxy(this, { get: (t, k: string) => (k === 'createBuffer' ? t.buffer : k.startsWith('create') ? node : Reflect.get(t, k)) });
  }
  buffer = (_c: number, length: number): object => ({ length, duration: 10, numberOfChannels: 1, getChannelData: () => new Float32Array(length), copyToChannel() {} });
  resume(): Promise<void> {
    this.resumed++;
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}
const log = { info() {}, warn() {}, error() {}, debug() {} } as Logger;
let arrive: () => void;
let wall = 0;

function setup(phone = false): { stage: Stage; ctx: Context; run(ms: number, frames?: number, move?: (dt: number) => void): void } {
  const stage = new Stage(log, undefined, phone);
  stage.unlock();
  const ctx = Context.last;
  return { stage, ctx, run(ms, frames = 1, move) {
    for (let i = 0; i < frames; i++) {
      ctx.currentTime += ms / 1000;
      wall += ms;
      move?.(ms / 1000);
      stage.update(ms / 1000);
    }
  } };
}

beforeEach(() => {
  Node.sources = 0;
  const file = new Promise<void>((r) => (arrive = r));
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('AudioParam', Param);
  vi.stubGlobal('document', { hidden: false, baseURI: 'http://x/' });
  vi.stubGlobal('performance', { now: () => wall });
  vi.stubGlobal('fetch', async () => (await file, { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => new Context().buffer(1, 1000); });
});
afterEach(() => vi.unstubAllGlobals());
const loaded = async (): Promise<void> => {
  arrive();
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

describe('Stage', () => {
  it.each([[false, COMPUTER], [true, PHONE]] as const)('keeps the number of voices, phone = %s', (phone, limits) => {
    const { stage, run } = setup(phone);
    const sounding = Array.from({ length: 80 }, (_, i) => stage.register(`x.${i}`, () => ({ stop() {} })) ?? stage.play(`x.${i}`, { position: { x: 1 + i, y: 0, z: 0 } }));
    run(33, 5);
    expect(stage.stats.voices).toBe(limits.voices);
    expect(sounding.map((h) => (h as unknown as { sounding: boolean }).sounding).indexOf(false)).toBe(limits.voices);
  });

  it('starts at once what is ready, and drops a one-shot whose file comes too late', async () => {
    const { stage, run } = setup();
    const late = stage.play('step.asphalt'), loop = stage.play('weather.rain');
    run(33, 12);
    expect(late.playing).toBe(false);
    expect(Node.sources).toBe(0);
    await loaded();
    run(120, 1);
    expect(loop.playing && Node.sources).toBe(1);
    stage.play('step.asphalt');
    expect(Node.sources).toBe(2);
    stage.play('step.asphalt');
    expect(Node.sources, 'the same noise twice in one frame').toBe(2);
  });

  it('makes no more than four of one kind, however large the flock', async () => {
    const { stage, run } = setup();
    await loaded();
    for (let i = 0; i < 12; i++) stage.play('animal.pigeon-wings', { position: { x: 2, y: 0, z: 0 } }), run(100);
    expect(stage.stats.voices).toBe(4);
  });

  it('lets one voice speak at a time', async () => {
    const { stage } = setup();
    await loaded();
    expect(stage.play('people.crowd', { bus: 'voice', loop: false }).playing).toBe(true);
    expect(stage.play('animal.dog', { bus: 'voice' }).playing).toBe(false);
  });

  // The clock of a loudspeaker moves in leaps of 21 ms and more; pictures come when they like.
  it('gives a car that keeps up with the listener a steady pitch at any frame rate', () => {
    const { stage, ctx } = setup(), rates: number[] = [], at = { x: 4, y: 0, z: -8 };
    (stage as AudioService).register('x.car', () => ({ stop() {}, setRate: (r) => rates.push(r) }));
    const h = stage.play('x.car', { position: at }), speed = 33;
    let real = 1;
    for (let i = 0; i < 400; i++) {
      const dt = [0.012, 0.045, 0.017, 0.033][i % 4]!;
      real += dt;
      ctx.currentTime = Math.floor(real / 0.0427) * 0.0427;
      at.z -= speed * dt;
      stage.ear.z -= speed * dt;
      stage.ear.vz = -speed;
      h.setPosition(at);
      stage.update(dt);
    }
    // The first second is the start: the car seems to jump from standing to full speed.
    for (const r of rates.slice(-20)) expect(Math.abs(r - 1)).toBeLessThan(0.003);
  });

  it('wakes a loudspeaker that somebody else has stopped, but not in the background', () => {
    const { ctx, run, stage } = setup();
    run(33, 3);
    ctx.state = 'interrupted';
    run(33, 40);
    expect(ctx.state).toBe('running');
    stage.sleep(true);
    ctx.state = 'suspended';
    const before = ctx.resumed;
    run(33, 60);
    expect(ctx.resumed).toBe(before);
    stage.sleep(false);
    expect(ctx.state).toBe('running');
  });

  it('starts a clock again that stands still although it says "running"', () => {
    const { ctx, run, stage } = setup();
    run(33, 3);
    const before = ctx.resumed;
    for (let i = 0; i < 120; i++) {
      wall += 33;
      stage.update(0.033);
    }
    expect(ctx.resumed).toBeGreaterThan(before);
  });
});
