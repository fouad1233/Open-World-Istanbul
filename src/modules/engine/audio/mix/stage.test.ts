import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioService, Logger } from '@contracts';
import { HANG } from './desk.ts';
import { COMPUTER, PHONE } from './hearing.ts';
import { Stage } from './stage.ts';

/** Enough of Web Audio to count with; the clock is moved by hand. */
class Param {
  static all: Param[] = [];
  value = 0;
  automationRate = 'a-rate';
  events: Array<{ to: number; at: number; tau: number }> = [];
  constructor() {
    Param.all.push(this);
  }
  setTargetAtTime(to: number, at: number, tau: number): void {
    this.events.push({ to, at, tau });
  }
  setValueAtTime(): void {}
  cancelScheduledValues(at: number): void {
    this.events = this.events.filter((e) => e.at < at);
  }
  /** What the audio thread makes of the events, from 1 on. */
  at(time: number): number {
    let v = 1;
    this.events.forEach((e, i) => (v = time < e.at ? v : e.to + (v - e.to) * Math.exp(-(Math.min(time, this.events[i + 1]?.at ?? Infinity) - e.at) / e.tau)));
    return v;
  }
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
  Param.all = [];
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
  for (let i = 0; i < 80; i++) await Promise.resolve();
};

describe('Stage', () => {
  it.each([[false, COMPUTER], [true, PHONE]] as const)('keeps the number of voices, phone = %s', (phone, limits) => {
    const { stage, run } = setup(phone);
    const sounding = Array.from({ length: 80 }, (_, i) => stage.register(`x.${i}`, () => ({ stop() {} })) ?? stage.play(`x.${i}`, { position: { x: 1 + i, y: 0, z: 0 } }));
    run(33, 5);
    expect(stage.stats.voices).toBe(limits.loops);
    expect(sounding.map((h) => (h as unknown as { sounding: boolean }).sounding).indexOf(false)).toBe(limits.loops);
    // A burst of shots takes the places that are kept free; no loop loses its voice.
    for (let i = 0; i < 20; i++) stage.register(`s.${i}`, () => ({ stop() {}, duration: 0.3 })), stage.play(`s.${i}`, { loop: false, position: { x: 1, y: 0, z: 0 } }), run(200);
    expect(sounding.filter((h) => (h as unknown as { sounding: boolean }).sounding)).toHaveLength(limits.loops);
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

  // The echo used to go past the sliders: with the effects at zero the street still answered.
  it('turns a bus down together with its echo, and the city by a slider of its own', () => {
    const { stage } = setup(), silent = (): number => Param.all.filter((p) => p.events.at(-1)?.to === 0).length;
    expect(silent()).toBe(0);
    stage.setting('city', 0);
    expect(silent()).toBe(2);
    stage.setting('sfx', 0);
    // Effects, engines, voices and interface, each with its echo.
    expect(silent()).toBe(2 + 8);
    stage.setting('city', 0.7);
    expect(silent()).toBe(8);
  });

  it('lets no single sound of the city jump out of its murmur, but every warning', async () => {
    const { stage, run } = setup(), at = { x: 0.5, y: 0, z: 0 }, gain = (h: object): number => (h as { gain: number }).gain;
    await loaded();
    const lone = stage.play('animal.gull', { position: at });
    run(33, 2);
    const alone = gain(lone);
    expect(alone).toBeLessThan(0.3);
    stage.register('ambience.murmur', () => ({ stop() {} }));
    stage.play('ambience.murmur', { bus: 'ambience', loop: true, volume: 1 });
    run(33, 20);
    const gull = stage.play('animal.gull', { position: at }), horn = stage.play('horn.car', { position: at });
    run(33, 2);
    expect(gain(gull)).toBeGreaterThan(alone * 3);
    expect(gain(horn)).toBeGreaterThan(0.9);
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
      // Now and then a picture is late by 400 ms. The game never moves by more than 100 at once.
      const late = i % 60 === 59 ? 0.4 : [0.012, 0.045, 0.017, 0.033][i % 4]!, dt = Math.min(0.1, late);
      real += late;
      ctx.currentTime = Math.floor(real / 0.0427) * 0.0427;
      at.z -= speed * dt;
      stage.ear.z -= speed * dt;
      stage.ear.vz = -speed;
      h.setPosition(at);
      stage.update(dt);
    }
    // The first second is the start: the car seems to jump from standing to full speed.
    for (const r of rates.filter((_, i) => i > rates.length / 2)) expect(Math.abs(r - 1)).toBeLessThan(0.003);
  });

  // A game that hangs used to leave the engine on one tone and short loops running round and round.
  it('lets the world sink when no picture comes, and brings it back with the next one', () => {
    const { ctx, run } = setup();
    for (const ms of [12, 45, 33, 100, 250]) run(ms, 20);
    const hand = Param.all.find((p) => p.events.some((e) => e.to === HANG.left))!, now = ctx.currentTime;
    expect(hand.at(now + 0.4)).toBeGreaterThan(0.98);
    expect(hand.at(now + 1.5)).toBeLessThan(0.15);
    run(1500);
    expect(hand.at(ctx.currentTime + 0.15)).toBeGreaterThan(0.9);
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
