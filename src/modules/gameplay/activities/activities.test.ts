import type { GameContext, Unsubscribe, Vec3 } from '@contracts';
import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import { GameEventBus, SeededRng, Services } from '@core';
import { buildModel } from '@kit/model/index.ts';
import { material } from '@kit/materials/table.ts';
import { Group, PerspectiveCamera, Scene } from 'three/webgpu';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import type { Keys } from './keys.ts';
import { Pen } from './pen.ts';
import { Judge } from './rhythm.ts';
import { Runner } from './runner.ts';
import type { MakeScreen } from './screen.ts';
import { settle } from './settle.ts';

const defs = Object.values(import.meta.glob<ActivityDef>('/src/content/activities/*/index.ts', { eager: true, import: 'default' }));
const folders = Object.keys(import.meta.glob('/src/content/activities/*/index.ts')).map((p) => p.split('/').at(-2));
const quiet = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };

/** A canvas that swallows everything and answers with something to draw on. */
const canvas: CanvasRenderingContext2D = new Proxy({} as Record<string, unknown>, {
  get: (o, k) => (k in o ? o[k as string] : k === 'measureText' ? (t: string) => ({ width: t.length * 8 }) : () => ({ addColorStop: () => {} })),
}) as never;

class Town {
  readonly services = new Services();
  readonly events = new GameEventBus(quiet);
  readonly errors: unknown[] = [];
  readonly taken = new Map<string, number>();
  readonly player = {
    id: 1, kind: 'player', alive: true, mode: 'foot', position: { x: 0, y: 2, z: 0 }, yaw: 0, health: 60, stamina: 1, hunger: 0.4, heal: () => {}, held: null as string | null,
    character: { play: () => {}, hold: (p: string | null) => void (this.player.held = p) },
    beginActivity: () => {
      this.#body?.();
      this.#mode('activity');
      const off = this.take('body');
      const end = (): void => {
        if (this.#body !== end) return;
        this.#body = null;
        off();
        this.#mode('foot');
      };
      this.#body = end;
      return { end };
    },
  };
  #body: Unsubscribe | null = null;
  readonly camera = { mode: 'follow', yaw: 0 };
  readonly pressed = new Set<string>();
  readonly axes: Record<string, number> = {};
  money = 1e6;
  keys: Keys | null = null;
  frames = 0;
  time = 0;
  answer: (n: number) => number = () => 0;

  #mode(mode: string): void {
    const previous = this.player.mode;
    this.player.mode = mode;
    if (mode !== previous) this.events.emit('player:mode', { mode, previous } as never);
  }

  /** What a death does to the body. */
  kill(): void {
    this.#body = null;
    this.taken.set('body', 0);
    this.#mode('dead');
    this.#mode('foot');
  }

  take(what: string): Unsubscribe {
    let gone = false;
    this.taken.set(what, (this.taken.get(what) ?? 0) + 1);
    return () => {
      if (!gone) this.taken.set(what, this.taken.get(what)! - 1);
      gone = true;
    };
  }

  screen: MakeScreen = (_ctx, _def, keys) => {
    const off = this.take('screen'), pen = new Pen(canvas, (t) => t.tr);
    this.keys = keys;
    Object.assign(pen, { w: 900, h: 600 });
    Object.assign(pen.free, { x: 20, y: 90, w: 860, h: 420 });
    return { line: () => {}, button: () => {}, words: () => {}, toast: () => {}, dispose: off, paint: (dt: number, draw: ((f: ActivityFrame) => void) | null) => {
      pen.t += dt;
      pen.dt = dt;
      draw?.(pen);
    } };
  };

  constructor() {
    const provide = this.services.provide.bind(this.services) as (n: string, s: unknown) => void, scale = pack.metresPerDegree;
    provide('player', this.player);
    provide('camera', this.camera);
    provide('input', { device: 'keyboard', down: (k: string) => this.pressed.has(k), pressed: (k: string) => this.pressed.has(k), axis: (k: string) => this.axes[k] ?? 0, look: { x: 0, y: 0 } });
    provide('dialog', { ask: async (d: { options: ReadonlyArray<{ disabled?: boolean }> }) => {
      const n = this.answer(d.options.length);
      return d.options[n]?.disabled ? -1 : n;
    } });
    provide('economy', { spend: (n: number) => (this.money -= n) > 0, earn: (n: number) => {
      expect(Number.isFinite(n) && n >= 0, `earned ${n}`).toBe(true);
      this.money += n;
    } });
    provide('render', { scene: new Scene(), camera: new PerspectiveCamera(50, 1.5, 0.1, 1000) });
    provide('models', { instantiate: () => ({ root: new Group(), node: () => undefined, dispose: this.take('model') }) });
    provide('world', { toLocal: ([lat, lon]: readonly [number, number]) => ({ x: (lon - pack.origin[1]!) * scale.lon, z: (pack.origin[0]! - lat) * scale.lat }), toLatLon: () => [41.02, 28.97], surfaceHeight: () => 2 });
    provide('environment', { timeOfDay: 21, day: 3, night: 0.8, moonPhase: 0.4, date: { year: 2025, month: 10, day: 4 }, visibility: 40000 });
    provide('audio', { context: null, play: () => {
      const off = this.take('sound');
      const h = { playing: true, setVolume: () => {}, setParam: () => {}, stop: off };
      return h;
    } });
    provide('npcs', { spawn: () => ({ off: this.take('person'), command: () => {} }), despawn: (n: { off(): void }) => n.off() });
    provide('characters', { randomLook: () => ({}), create: () => ({ position: { x: 0, y: 0, z: 0 }, yaw: 0, play: () => {}, dispose: this.take('character') }) });
    provide('animals', { feed: () => {}, spawn: (_: string, [x, y, z]: Vec3) => ({ position: { x, y, z }, off: this.take('animal') }), despawn: (a: { off(): void }) => a.off() });
    provide('map', { setWaypoint: (at: unknown) => void this.taken.set('waypoint', at ? 1 : 0) });
    const food = { id: 'fried-fish', kind: 'food', name: { tr: 'Tava', en: 'Fry' }, price: 280 };
    provide('inventory', { items: new Map<string, object>([['fish-raw', { id: 'fish-raw', cooksInto: { item: 'fried-fish' } }], ['fried-fish', food]]), list: () => [{ item: food, count: 1 }], add: () => {}, remove: () => true });
    provide('vehicles', { catalogue: new Map([['city-bike', {}]]), spawn: async (_: string, at: { position: Vec3 }) => ({ alive: true, position: { x: at.position[0], y: 0, z: at.position[2] } }), despawn: (v: { alive: boolean }) => (v.alive = false) });
  }

  context(): GameContext {
    const town = this;
    return { services: this.services, events: this.events, params: new URLSearchParams(), log: () => ({ ...quiet, error: (...a: unknown[]) => this.errors.push(a) }), rng: (s: string | number) => new SeededRng(s), time: { get elapsed() {
      return town.time;
    } } } as unknown as GameContext;
  }

  /** Everything a visit must give back. Short sounds end by themselves. */
  left(): string[] {
    return [...[...this.taken].filter(([k, n]) => n > 0 && k !== 'sound').map(([k, n]) => `${n} ${k}`), ...(this.player.mode === 'foot' ? [] : [this.player.mode]), ...(this.camera.mode === 'follow' ? [] : ['camera']), ...(this.player.held ? [this.player.held] : [])];
  }
}

type Ending = 'key' | 'death' | 'stop';

/** Somebody who presses this and that, for some seconds of game time. */
async function visit(def: ActivityDef, seconds: number, ending: Ending, seed: number): Promise<{ town: Town; finished: boolean }> {
  const town = new Town(), rng = new SeededRng(seed), runner = new Runner(town.context(), town.screen), dt = 1 / 15;
  town.events.on('player:mode', ({ mode }) => runner.modeChanged(mode));
  town.answer = (n) => (rng.chance(0.85) ? 0 : rng.int(0, n - 1));
  runner.all.set(def.id, def);
  let over = false;
  const run = runner.start(def.id).then(() => (over = true));
  const settleDown = async (): Promise<void> => {
    for (let i = 0; i < 4; i++) await Promise.resolve();
  };
  await settleDown();
  for (; town.time < seconds && !over; town.time += dt) {
    town.pressed.clear();
    if (rng.chance(0.3)) town.pressed.add('confirm');
    for (const k of ['move-x', 'move-y']) if (rng.chance(0.1)) town.axes[k] = rng.int(-1, 1);
    if (rng.chance(0.2)) town.keys?.pointerDown(rng.range(0, 900), rng.range(0, 600));
    else if (rng.chance(0.5)) town.keys?.pointerUp();
    runner.tick(dt);
    await settleDown();
    runner.lateUpdate(dt);
  }
  const finished = over;
  if (!over) {
    if (ending === 'key') {
      town.pressed.add('cancel');
      runner.tick(dt);
    } else if (ending === 'death') {
      if (def.mode === 'free') runner.stop();
      else town.kill();
    } else runner.stop();
    await run;
  }
  expect(runner.active, `${def.id} still runs`).toBe(null);
  return { town, finished };
}

beforeAll(() => {
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {}, innerWidth: 900, innerHeight: 600 });
});

describe('packs', () => {
  it('are complete', () => {
    expect(defs.length).toBeGreaterThanOrEqual(23);
    for (const [i, d] of defs.entries()) {
      expect(d.id).toBe(folders[i]);
      for (const t of [d.title, d.prompt, d.hint]) expect(t.tr.length * t.en.length, d.id).toBeGreaterThan(0);
      expect(d.places?.length ?? 0, d.id).toBeGreaterThan(0);
      for (const { at: [lat, lon] } of d.places ?? []) expect(lat > pack.bounds.south && lat < pack.bounds.north && lon > pack.bounds.west && lon < pack.bounds.east, d.id).toBe(true);
    }
  });
  it.each(defs.filter((d) => d.setup).map((d) => [d.id, d] as const))('%s: what stands there is a light model', (_, d) => {
    const data = buildModel(d.setup!, { seed: d.id });
    let triangles = 0;
    for (const n of data.nodes) for (const m of Object.values(n.meshes)) triangles += m.indices.length / 3;
    expect(triangles).toBeGreaterThan(20);
    expect(triangles).toBeLessThan(16000);
  });
});

describe('leaving', () => {
  for (const def of defs) {
    it(`${def.id}: the player is free at any moment`, async () => {
      for (const [i, seconds] of [0, 0.3, 2.5, 9, 31].entries()) {
        const { town } = await visit(def, seconds, (['key', 'death', 'stop'] as const)[i % 3]!, i + 1);
        expect(town.errors, def.id).toEqual([]);
        expect(town.left(), `${def.id} after ${seconds} s`).toEqual([]);
      }
    });
    it(`${def.id}: goes on for minutes without an error`, async () => {
      const { town } = await visit(def, 150, 'stop', 77);
      expect(town.errors, def.id).toEqual([]);
      expect(town.left(), def.id).toEqual([]);
    }, 40000);
  }
});

describe('parts', () => {
  it('judges a rhythm', () => {
    const j = new Judge([{ at: 1, lane: 0 }, { at: 1.5, lane: 1 }, { at: 2, lane: 2 }].map((n) => ({ ...n, pitch: 1, length: 0.1, voice: 'drum' as const })));
    expect(j.press(0, 1.03)).toBe(2);
    expect(j.press(1, 1.38)).toBe(1);
    expect(j.press(1, 1.5)).toBe(0);
    expect(j.pass(2.5)).toBe(true);
    expect([j.hits, j.best]).toEqual([2, 2]);
  });
  it('moves a place out of the sea and out of houses', () => {
    const world = { isWater: (x: number) => x < 6, isInsideBuilding: (x: number) => x > 14, surfaceHeight: () => 1, surfaceType: () => 'cobble' } as never;
    const g = settle(world, 0, 0);
    expect(g.x).toBeGreaterThan(7);
    expect(g.x).toBeLessThan(13);
    expect(settle(world, 0, 0, true).x).toBe(0);
  });
  it('knows all materials it uses', () => expect(material('lamp').id).toBe('lamp'));
});
