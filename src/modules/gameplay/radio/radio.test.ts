import { describe, expect, it, vi } from 'vitest';
import type { AudioService, GameContext, PoiRecord, RadioStation, Vehicle } from '@contracts';
import type { OnAir } from '@contracts/ext/radio.ts';
import { Broadcast, MOST_STATIONS } from './broadcast.ts';
import { defaultStation, hasRadio, playsLoud, shopPlays, step } from './choice.ts';
import { Presenter } from './presenter.ts';
import { Receiver } from './receiver.ts';
import { Speakers } from './speakers.ts';
import { Street, type Surroundings } from './street.ts';
import { Tuner } from './tuner.ts';

const IDS = ['a', 'b', 'c'];
const text = { tr: 'x', en: 'x' };

function stations(log: string[] = []): Map<string, RadioStation> {
  return new Map(IDS.map((id, i) => [id, {
    id, name: id.toUpperCase(), frequency: String(100 - i), genre: text, dj: text, color: '#fff',
    start: () => {
      log.push(`+${id}`);
      return { stop: () => log.push(`-${id}`), nowPlaying: () => ({ title: 't', artist: 'a' }) };
    },
  }]));
}

const node = { connect: () => node, disconnect: () => {} };
const context = { createGain: () => node } as unknown as AudioContext;

function game(): { ctx: GameContext; events: Array<[string, unknown]> } {
  const events: Array<[string, unknown]> = [];
  const values: Record<string, unknown> = { language: 'tr', masterVolume: 1, musicVolume: 1 };
  return { events, ctx: { events: { emit: (n: string, p: unknown) => events.push([n, p]) }, settings: { get: (k: string) => values[k] } } as unknown as GameContext };
}

const car = (id: number, x: number, cls = 'compact', kind = 'car'): Vehicle => ({ id, engineOn: true, position: { x, y: 0, z: 0 }, def: { kind, class: cls } }) as unknown as Vehicle;

describe('choice', () => {
  it('steps through all stations and "off" in both directions', () => {
    expect(step(IDS, 'c', 1)).toBeNull();
    expect(step(IDS, null, 1)).toBe('a');
    expect(step(IDS, null, -1)).toBe('c');
    expect(step([], null, 1)).toBeNull();
  });

  it('gives cars a stable, mixed taste and bicycles none', () => {
    const taste = Array.from({ length: 600 }, (_, i) => defaultStation(i + 1, IDS));
    expect(taste).toEqual(Array.from({ length: 600 }, (_, i) => defaultStation(i + 1, IDS)));
    for (const id of [...IDS, null]) expect(taste.filter((t) => t === id).length).toBeGreaterThan(40);
    expect(hasRadio(car(1, 0, 'bicycle', 'bicycle'))).toBe(false);
    expect(hasRadio(car(1, 0))).toBe(true);
  });

  it('closes the shops at night', () => {
    const open = Array.from({ length: 200 }, (_, i) => i).filter((i) => shopPlays(i, 14));
    expect(open.length).toBeGreaterThan(40);
    expect(open.some((i) => shopPlays(i, 3))).toBe(false);
  });
});

describe('Broadcast', () => {
  it('runs each station once and stops it a few seconds after the last listener', () => {
    const log: string[] = [];
    const b = new Broadcast(stations(log), 1);
    b.open(context, 'a');
    b.open(context, 'a');
    b.close('a', 10);
    b.update(60);
    b.close('a', 60);
    b.update(80);
    expect(log).toEqual(['+a']);
    b.update(90);
    expect(log).toEqual(['+a', '-a']);
    expect(b.running).toEqual([]);
  });
});

describe('Broadcast, turning the dial', () => {
  it('keeps the last station warm and lets the older ones go', () => {
    const log: string[] = [];
    const b = new Broadcast(stations(log), 1);
    for (const [i, id] of IDS.entries()) {
      b.open(context, id);
      b.close(id, i);
    }
    expect(b.running).toEqual(['b', 'c']);
    b.open(context, 'b');
    expect(log).toEqual(['+a', '+b', '-a', '+c']);
  });
});

describe('Receiver', () => {
  /** Every target of every gain: `[second, gain number in the order of creation, target]`. */
  function setup(): { gains: Array<[number, number, number]>; heard: number[]; receiver: Receiver; broadcast: Broadcast; run(seconds: number): void } {
    const gains: Array<[number, number, number]> = [];
    let n = 0;
    const param = (id: number): object => ({ value: 0, setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime: (to: number) => gains.push([ctx.currentTime, id, to]) });
    const part = (id = -1): object => { const p = { gain: param(id), frequency: param(-1), Q: param(-1), connect: (to: object) => to, disconnect() {}, start() {}, stop() {} }; return p; };
    const ctx = { currentTime: 0, sampleRate: 100, createGain: () => part(n++), createBiquadFilter: () => part(), createOscillator: () => part(), createBufferSource: () => part(), createBuffer: () => ({ getChannelData: () => new Float32Array(170) }) };
    const heard: number[] = [], audio = { context: ctx, register() {}, play: () => (heard.push(ctx.currentTime), { stop() {} }) } as unknown as AudioService, broadcast = new Broadcast(stations(), 1), receiver = new Receiver(audio, broadcast);
    return { gains, heard, receiver, broadcast, run: (seconds) => { for (let t = 0; t < seconds; t += 0.033) (ctx.currentTime += 0.033), receiver.update(); } };
  }
  const MUSIC = 1, HISS = 2;

  it('waits for door, belt and engine when somebody gets in, without the noise of the dial', () => {
    const { gains, heard, receiver, run } = setup();
    receiver.tune('a', true, true);
    run(2.5);
    expect(heard).toEqual([]);
    expect(receiver.onAir).toBeNull();
    expect(gains.filter(([, id, to]) => id === MUSIC && to > 0)).toEqual([]);
    run(0.3);
    expect(receiver.onAir).not.toBeNull();
    expect(gains.filter(([, id, to]) => id === MUSIC && to === 1)).toHaveLength(1);
    expect(heard).toHaveLength(1);
    expect(gains.filter(([, id, to]) => id === HISS && to > 0)).toEqual([]);
  });
  it('lets its station go when somebody gets out again before the radio has played', () => {
    const { heard, receiver, broadcast, run } = setup();
    receiver.tune('a', true, true);
    run(1);
    expect(broadcast.running).toEqual(['a']);
    receiver.tune(null);
    run(0.5);
    broadcast.update(60);
    expect(broadcast.running).toEqual([]);
    expect(heard).toEqual([]);
  });
  it('turns the dial at once when the player does', () => {
    const { gains, receiver, run } = setup();
    receiver.tune('a', true, true);
    run(4);
    receiver.tune('b');
    run(0.5);
    expect(gains.some(([, id, to]) => id === HISS && to > 0.4)).toBe(true);
    expect(receiver.onAir).not.toBeNull();
  });
});

describe('Tuner', () => {
  const make = (): { tuner: Tuner; events: Array<[string, unknown]> } => {
    const { ctx, events } = game();
    return { events, tuner: new Tuner(ctx, stations().values(), { tune: () => {}, onAir: null } as unknown as Receiver, {} as Speakers) };
  };

  it('sorts by frequency and remembers the station of every vehicle', () => {
    const { tuner, events } = make();
    expect(tuner.ids).toEqual(['c', 'b', 'a']);
    tuner.enter(1);
    tuner.tune('b');
    tuner.leave();
    expect(tuner.current).toBeNull();
    tuner.enter(2);
    tuner.tune(null);
    tuner.leave();
    tuner.enter(1);
    expect(tuner.current).toBe('b');
    tuner.enter(2);
    expect(tuner.current).toBeNull();
    expect(events.at(-1)).toEqual(['radio:changed', { station: null }]);
    expect(() => tuner.tune('nope')).toThrow(/nope/);
  });

  it('shows nothing while the dial moves', () => {
    const { tuner } = make();
    tuner.tune('a');
    expect(tuner.nowPlaying()).toBeNull();
  });
});

describe('Presenter', () => {
  const link = (elapsed: number): OnAir => ({ kind: 'link', title: '', artist: '', seconds: 12, elapsed, lines: [{ at: 1, text: { tr: 'Merhaba', en: 'Hello' } }, { at: 6, text: { tr: 'Trafik', en: 'Traffic' } }] });

  it('turns the rest down only while a voice is really heard', () => {
    const { ctx } = game(), ducks: boolean[] = [], said: Array<{ onstart(): void; onend(): void }> = [];
    vi.stubGlobal('SpeechSynthesisUtterance', class {});
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'tr-TR', localService: true }], speak: (u: never) => said.push(u), cancel() {}, pending: false });
    const p = new Presenter(ctx, (on) => ducks.push(on));
    p.update('a', text, link(0), 0.1);
    p.update('a', text, link(1.1), 0.1);
    expect(ducks).toEqual([]);
    said[0]!.onstart();
    expect(ducks).toEqual([true]);
    said[0]!.onend();
    expect(ducks).toEqual([true, false]);
    vi.unstubAllGlobals();
  });

  it('says every line once, and skips what was said before tuning in', () => {
    const { ctx, events } = game();
    const ducks: boolean[] = [];
    const p = new Presenter(ctx, (on) => ducks.push(on));
    for (let t = 0; t < 12; t += 0.5) p.update('a', text, link(t), 0.5);
    expect(events.map(([, e]) => (e as { text: { tr: string } }).text.tr)).toEqual(['Merhaba', 'Trafik']);
    expect(ducks, 'a subtitle without a voice').toEqual([]);
    const late = game();
    new Presenter(late.ctx, () => {}).update('a', text, link(4), 0.5);
    expect(late.events).toEqual([]);
  });
});

describe('Street', () => {
  function setup(): { street: Street; playing: Set<string>; around: Surroundings } {
    const playing = new Set<string>();
    const audio = {
      register: () => {},
      play: (id: string) => {
        playing.add(id);
        return { setPosition: () => {}, setVolume: () => {}, stop: () => playing.delete(id) };
      },
    } as unknown as AudioService;
    const around: Surroundings = { ear: { x: 0, y: 0, z: 0 }, own: null, vehicles: [], pois: () => [], ground: () => 0, hour: 12, indoors: false, stations: IDS, memory: () => undefined };
    return { street: new Street(new Speakers(audio, new Broadcast(stations(), 1))), playing, around };
  }
  const loud = Array.from({ length: 300 }, (_, i) => i + 1).filter((i) => playsLoud(i) && defaultStation(i, IDS));

  it('plays only the nearest loud car, none beside the own radio, and lets them go when they are far', () => {
    const { street, playing, around } = setup();
    const cars = loud.slice(0, 6).map((id, i) => car(id, 5 + i * 5));
    street.update(1, () => ({ ...around, vehicles: cars }));
    expect(street.count).toBe(1);
    street.update(1, () => ({ ...around, vehicles: cars, own: cars[0]! }));
    expect(street.count).toBe(0);
    street.update(1, () => ({ ...around, vehicles: [car(loud[1]!, 90)] }));
    expect(street.count).toBe(0);
    expect(playing.size).toBe(0);
  });

  it('keeps the song while somebody walks along a row of shops', () => {
    const { street, playing, around } = setup();
    const ids = Array.from({ length: 200 }, (_, i) => i).filter((i) => shopPlays(i, 12)).slice(0, 6), changes: string[] = [];
    const row = ids.map((id, i) => ({ id, x: i * 6, z: 4 }) as PoiRecord);
    for (let x = 0; x < 26; x += 0.5) {
      street.update(1, () => ({ ...around, ear: { x, y: 0, z: 0 }, pois: () => row }));
      const now = [...playing].join();
      if (now !== changes.at(-1)) changes.push(now);
    }
    expect(changes).toHaveLength(1);
  });

  it('hears a shop from the pavement, not from inside a building', () => {
    const { street, around } = setup();
    const shop = { id: Array.from({ length: 50 }, (_, i) => i).find((i) => shopPlays(i, 12))!, x: 6, z: 0 } as PoiRecord;
    street.update(1, () => ({ ...around, pois: () => [shop] }));
    expect(street.count).toBe(1);
    street.update(1, () => ({ ...around, pois: () => [shop], indoors: true }));
    expect(street.count).toBe(0);
  });

  it('does not start more stations than the machine can afford', () => {
    const b = new Broadcast(new Map([...stations(), ['d', stations().get('a')!]]), 1);
    for (const id of IDS.slice(0, MOST_STATIONS)) b.open(context, id);
    expect(b.running.length).toBe(MOST_STATIONS);
    expect(IDS).toContain(new Speakers({} as AudioService, b).affordable('d'));
  });
});
