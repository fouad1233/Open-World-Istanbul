/**
 * The sound of the game without its picture: the real modules `jobs`, `audio`, `ambience` and `radio` in a small pretended city, in real
 * time. `stand.mjs` opens this page, plays the three minutes of `SCENES` and stores what leaves the loudspeaker and how it came about.
 *   ?block=1   the main thread is busy for 60 of every 100 ms and now and then for 400 ms, as in a game
 *   ?backlog=n so many jobs of the map wait in the workers when the game starts
 *   ?stall=ms  the game hangs twice for so long during the drive; ?radio=0 leaves the radio off, ?radio=own as the car was left (it rises after the engine), ?record=60 = a recorded song is on the air 60 s after the start
 *   ?only=name plays one scene or several (`taksim,pier`); `market`, a market street on foot, is only played when it is named here
 *   ?line=n    all files come over one line of n Mbit/s while 22 MB of map load (see `stand-line.mjs`)
 *   ?buses=1   a meter on every bus; ?bare=1 no recorder and no meters at all, only what the browser counts
 *   ?phone=1   as on a phone: fingers only
 *   ?offline=s takes `s` seconds of the scene `only` apart, faster than real time (see `stems.ts`), ?foot=1 into bed, single sounds, vehicles and player; ?song=file&from=s plays that song in the car
 *   ?only=cruise&v=30,70&engine=i4&kind=bike: a car that goes from 30 to 70 km/h, its engine, or a motorbike; load=1 = with the pedal down, horn=1 = a neighbour honks at 5 s
 *   ?dial=n    one more scene, `dial`: another station every n seconds; ?profile=1 also stores what the main thread does and waits for
 */
import type { GameModule, SoundHandle, SoundOptions, Vehicle as GameVehicle } from '@contracts';
import '@contracts/ext/audio.ts';
import { GameEventBus } from '@core/kernel/event-bus.ts';
import { Services } from '@core/kernel/service-registry.ts';
import { SeededRng } from '@core/math/rng.ts';
import { loadSong, render, takeApart } from './stems.ts';
import { buses, drain, meterBuses, probe, recordedFrom, second, slow, watchLimiter, type Second } from './stand-probe.ts';

const q = new URLSearchParams(location.search), OFFLINE = Number(q.get('offline') ?? 0);
if (OFFLINE) takeApart(OFFLINE, q.has('foot'));
else probe(!q.has('bare'));
const FRAME = Number(q.get('frame') ?? 33);
const [jobs, audioModule, ambience, radio] = (await Promise.all([
  import('@modules/engine/jobs/index.ts'), import('@modules/engine/audio/index.ts'), import('@modules/gameplay/ambience/index.ts'), import('@modules/gameplay/radio/index.ts'),
])).map((m) => m.default as GameModule);

const log = { info() {}, debug() {}, warn: (...a: unknown[]) => console.warn(...a), error: (...a: unknown[]) => console.error(...a) };
const events = new GameEventBus(log as never), services = new Services();
const settings: Record<string, unknown> = { language: 'tr', quality: 'high', masterVolume: 0.8, musicVolume: 0.7, sfxVolume: 0.9, radioVoice: true };
const time = { elapsed: 0, frame: 0, dt: 0, alpha: 0, fixedDt: 1 / 60, scale: 1, paused: false };
const debug = { value: () => () => {}, action: () => () => {}, slider: () => () => {}, toggle: () => () => {}, items: [] };
const ctx = { events, services, time, settings: { get: (k: string) => settings[k], set() {}, all: () => settings, reset() {} }, debug, params: q, log: () => log, rng: (s: string) => new SeededRng(s) } as never;

/* ------------------------------------------------------------------ the pretended city */
type Vehicle = { -readonly [K in keyof GameVehicle]: GameVehicle[K] extends Readonly<Point> ? Point : GameVehicle[K] };
type Point = { x: number; y: number; z: number };
interface Town { people: number; traffic: number; shops: number; cafes: number; market: boolean; street: 'primary' | 'living' | 'residential'; walls: boolean; sea: boolean; cars: number; tram: number }
const TOWNS: Record<string, Town> = {
  taksim: { people: 1, traffic: 1, shops: 8, cafes: 4, market: false, street: 'primary', walls: false, sea: false, cars: 9, tram: 40 },
  istiklal: { people: 1, traffic: 0.3, shops: 16, cafes: 6, market: false, street: 'living', walls: true, sea: false, cars: 0, tram: 15 },
  pier: { people: 0.9, traffic: 0.8, shops: 3, cafes: 3, market: true, street: 'primary', walls: false, sea: true, cars: 5, tram: Infinity },
  road: { people: 0.4, traffic: 1, shops: 3, cafes: 0, market: false, street: 'primary', walls: true, sea: false, cars: 12, tram: Infinity },
  market: { people: 1, traffic: 0.2, shops: 14, cafes: 2, market: true, street: 'living', walls: true, sea: false, cars: 0, tram: Infinity },
  quiet: { people: 0.3, traffic: 0.3, shops: 0, cafes: 0, market: false, street: 'residential', walls: true, sea: false, cars: 1, tram: Infinity },
};
let town = TOWNS.taksim!;
const me = { position: { x: 0, y: 0, z: 0 } as Point, yaw: 0, vehicle: null as Vehicle | null, character: null };
const eye = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.7, 0, 1] }, position: { x: 0, y: 1.7, z: 0 } };
const env = { timeOfDay: 12, day: 0, snow: 0, rain: 0, wetness: 0, weather: 'clear', wind: { x: 3, z: 1 } };
const pois = (): object[] => {
  const x = Math.round(me.position.x / 40) * 40, z = Math.round(me.position.z / 40) * 40;
  const at = (i: number, type: string): object => ({ id: 1000 + i + Math.round(x + z), type, name: 'x', x: x + 9 * (i % 2 ? 1 : -1), z: z + i * 3 - 20 });
  return [...Array.from({ length: town.shops }, (_, i) => at(i, 'shop.clothes')), ...Array.from({ length: town.cafes }, (_, i) => at(i + 20, 'amenity.cafe')), ...(town.market ? [at(40, 'amenity.marketplace')] : [])];
};
const cars: Vehicle[] = [];
let ids = 1;
function car(o: { kind?: string; class?: string; engine?: string; siren?: string; horn?: string; gears?: number[] } = {}): Vehicle {
  return {
    id: ids++, mode: 'kinematic', engineOn: true, siren: false, speed: 0, rpm: 0, gear: 1, load: undefined, yaw: 0, skid: 0, position: { x: 0, y: 0.6, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
    controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, horn: false, boost: 0, collective: 0 },
    def: { class: o.class ?? 'sedan', kind: o.kind ?? 'car', tags: [], sound: { engine: o.engine ?? 'i4', horn: o.horn ?? 'car', siren: o.siren }, physics: { type: o.kind === 'rail' ? 'rail' : 'car', gears: o.gears ?? [3.6, 2.1, 1.4, 1.05, 0.82], redlineRpm: 6500, topSpeedKmh: 180 } },
  } as unknown as Vehicle;
}
const world = {
  isWater: (x: number) => town.sea && x > me.position.x + 14 - (me.position.x % 7), groundHeight: () => 0, surfaceType: (_x: number, z: number) => (z > 40 ? 'grass' : 'asphalt'),
  isInsideBuilding: (x: number) => town.walls && Math.abs(x) > 12 && !(town.sea && x > 0), poisNear: (_x: number, _z: number, _r: number, types?: string[]) => pois().filter((p) => !types || types.includes((p as { type: string }).type)),
  districtAt: () => ({ life: { pedestrians: town.people, traffic: town.traffic } }), toLocal: () => ({ x: 9000, z: 9000 }),
};
const provide = (name: string, value: unknown): void => services.provide(name as never, value as never);
provide('world', world);
provide('render', { camera: eye });
provide('player', me);
provide('environment', env);
provide('vehicles', { get all() { return cars; } });
provide('npcs', { all: Array.from({ length: 16 }, (_, i) => ({ position: { get x() { return me.position.x + (i % 4) * 5; }, get z() { return me.position.z + i; } } })) });
provide('roads', { edgesNear: () => [1], edge: () => ({ class: town.street, tunnel: false, points: [[me.position.x + 6, 0, me.position.z]] }), nearest: () => ({ edge: { tunnel: false } }) });
provide('rails', { nearestStation: () => ({ line: 't', distance: town.tram }), lines: new Map([['t', { kind: 'nostalgic-tram' }]]) });
const interiors = { current: null as string | null }, camera = { mode: 'third-person' };
provide('interiors', interiors);
provide('camera', camera);
const input = new Set<string>();
provide('input', { pressed: (a: string) => input.delete(a) });

/* ------------------------------------------------------------------ what is asked for */
interface Request { id: string; t: number; loop: boolean; refused: boolean; late: number | null; over: boolean }
const requests: Request[] = [];
type Known = SoundHandle & { sounding?: boolean; due?: number; loop?: boolean };
const open = new Map<Known, Request>();
const began = performance.now(), clock = (): number => (performance.now() - began) / 1000;
let scene = 'start', from = 0;
function watch(): void {
  const audio = services.get('audio' as never) as { context: AudioContext | null };
  for (const [h, r] of open) {
    if (h.sounding) r.late = Math.max(0, clock() - from - r.t - Math.max(0, (h.due ?? 0) - dues.get(h)!));
    else if (h.playing) continue;
    else r.over = true;
    open.delete(h);
  }
  void audio;
}
const dues = new WeakMap<object, number>();
function spy(): void {
  const audio = services.get('audio' as never) as unknown as { context: AudioContext | null; play(id: string, o?: SoundOptions): Known };
  const play = audio.play.bind(audio);
  audio.play = (id, o) => {
    const h = play(id, o), refused = h.sounding === undefined, r: Request = { id, t: clock() - from, loop: !!h.loop, refused, late: h.sounding ? 0 : null, over: false };
    requests.push(r);
    dues.set(h, audio.context?.currentTime ?? 0);
    if (!refused && !h.sounding) open.set(h, r);
    return h;
  };
}
const play = (id: string, o?: SoundOptions): Known => (services.get('audio' as never) as unknown as { play(id: string, o?: SoundOptions): Known }).play(id, o);

/* ------------------------------------------------------------------ the scenes */
const near = (x: number, z: number, y = 1.2): Point => ({ x: me.position.x + x, y, z: me.position.z + z });
function streetCars(n: number, engines = ['i4', 'i3', 'diesel', 'bus', 'electric', 'moto']): void {
  cars.length = 0;
  for (let i = 0; i < n; i++) {
    const e = engines[i % engines.length]!, v = car({ engine: e, class: e === 'bus' ? 'bus' : 'sedan' });
    v.position.x = me.position.x + (i % 2 ? 7 : 11);
    v.position.z = me.position.z - 70 + (i * 140) / n;
    v.speed = 9 + (i % 4) * 2;
    v.yaw = i % 2 ? 0 : Math.PI;
    cars.push(v);
  }
}
let steps = 0, driven = 0;
function walk(dt: number, speed = 1.5, surface = 'concrete'): void {
  me.position.z -= speed * dt;
  if ((steps += dt * speed) > 0.75) {
    steps = 0;
    events.emit('player:footstep', { surface, position: [me.position.x, 0, me.position.z], running: speed > 3 } as never);
  }
}
/** Accelerates the own car towards `target` m/s through its gears. */
function drive(dt: number, target: number): void {
  const v = me.vehicle as unknown as { speed: number; gear: number; rpm: number; load: number; engineOn: boolean; position: Point; velocity: Point; controls: { throttle: number; brake: number }; def: { physics: { gears: number[] } } };
  const up = v.speed < target - 0.3, down = v.speed > target + 0.3, gears = v.def.physics.gears, at = (g: number): number => (v.speed / 0.31) * gears[g - 1]! * 4.1 * (30 / Math.PI);
  v.speed = Math.max(0, v.speed + (up ? 4.4 - v.speed * 0.07 : down ? -8 : 0) * dt);
  v.load = v.controls.throttle = up ? 1 : target > 0 ? 0.3 : 0;
  v.controls.brake = down ? 1 : 0;
  if (at(v.gear) > (up ? 5700 : 2900) && v.gear < gears.length) v.gear++;
  if (v.gear > 1 && at(v.gear) < 1300) v.gear--;
  v.rpm = v.engineOn ? Math.max(800, at(v.gear)) : 0;
  v.velocity.z = -v.speed;
  v.position.z -= v.speed * dt;
  driven += v.speed * dt;
  Object.assign(me.position, { x: v.position.x, y: 0, z: v.position.z });
}
function board(v: Vehicle): void {
  Object.assign(v.position, { x: me.position.x, y: 0.6, z: me.position.z });
  (v as { mode: string }).mode = 'driven';
  events.emit('player:boarding', { phase: 'enter', vehicle: v } as never);
  me.vehicle = v;
  if (!cars.includes(v)) cars.push(v);
  events.emit('vehicle:entered', { vehicle: v, who: { kind: 'player' } } as never);
}
function alight(): void {
  const v = me.vehicle;
  if (!v) return;
  me.vehicle = null;
  camera.mode = 'third-person';
  events.emit('vehicle:left', { vehicle: v, who: { kind: 'player' } } as never);
  cars.splice(cars.indexOf(v), 1);
}
const place = (name: string, x: number, z: number): void => {
  town = TOWNS[name]!;
  Object.assign(me.position, { x, y: 0, z });
};
const mine = car({ engine: 'i4' }), tram = car({ kind: 'rail', class: 'tram', engine: 'tram', horn: 'none' });
Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
let hidden = false, hang = 0;
const pause = (on: boolean): void => {
  time.paused = on;
  events.emit('game:paused', { paused: on } as never);
};
type At = (from: number, f: () => void) => void;
interface Scene { name: string; seconds: number; begin(): void; step(dt: number, t: number, at: At, every: (s: number, f: () => void) => void): void }
const SCENES: Scene[] = [
  { name: 'taksim', seconds: 22, begin: () => { place('taksim', 0, 0); streetCars(9); }, step: (dt, _t, at, every) => {
    walk(dt);
    every(4, () => play('animal.pigeon-wings', { position: near(3, -4) }));
    at(6, () => (cars[2]!.controls.horn = true));
    at(6.8, () => (cars[2]!.controls.horn = false));
    at(14, () => play('rail.tram-bell', { position: near(-9, -20) }));
  } },
  { name: 'istiklal', seconds: 18, begin: () => { place('istiklal', 0, -900); streetCars(0); }, step: (dt, _t, at) => {
    walk(dt, 4.2);
    at(11, () => (services.get('audio' as never) as unknown as { speaking?(on: boolean): void }).speaking?.(true));
    at(14, () => (services.get('audio' as never) as unknown as { speaking?(on: boolean): void }).speaking?.(false));
    at(5, () => play('ambience.street-band', { position: near(6, -30), loop: true, bus: 'ambience', refDistance: 12 }));
  } },
  { name: 'pier', seconds: 14, begin: () => { place('pier', 2000, 0); streetCars(5); env.rain = 0; }, step: (dt, _t, at) => {
    walk(dt);
    at(3, () => play('horn.ferry', { position: near(120, -60) }).stop(2.5));
  } },
  { name: 'drive', seconds: 40, begin: () => {
    place('road', 0, -3000);
    streetCars(10);
    board(mine);
    if (q.get('radio') !== 'own') services.get('radio' as never as 'radio').tune(q.get('radio') === '0' ? null : 'bosphorus-pop');
  }, step: (dt, t, at) => {
    drive(dt, t < 3 ? 0 : t < 26 ? 33.4 : t < 33 ? 16 : 0);
    at(28, () => (mine.controls.horn = true));
    at(28.7, () => (mine.controls.horn = false));
    at(30, () => (mine.skid = 0.6));
    at(31, () => (mine.skid = 0));
    for (const when of [9, 19]) at(when, () => (hang = Number(q.get('stall') ?? 0)));
  } },
  { name: 'rain', seconds: 16, begin: () => { Object.assign(env, { rain: 0.8, wetness: 1, weather: 'rain' }); camera.mode = 'first-person'; if (!me.vehicle) board(mine); }, step: (dt, t, at) => {
    if (me.vehicle) drive(dt, 14);
    at(8, () => { alight(); streetCars(6); });
    if (t > 8) walk(dt);
  } },
  { name: 'chase', seconds: 20, begin: () => {
    Object.assign(env, { rain: 0, wetness: 0, weather: 'clear' });
    alight();
    place('road', 0, -6000);
    streetCars(8);
    for (let i = 0; i < 3; i++) {
      const v = car({ engine: 'i6', class: 'emergency', siren: 'police' });
      v.siren = true;
      Object.assign(v.position, { x: 4 + i * 2, z: me.position.z - 30 - i * 15 });
      v.speed = 12;
      cars.push(v);
    }
    events.emit('wanted:changed', { level: 2, previous: 0 } as never);
  }, step: (dt, t, at, every) => {
    walk(dt, 5);
    every(0.4, () => { if (t % 6 < 3) play('weapon.pistol', { position: near(8, -14) }), play('impact.stone', { position: near(2, -3) }); });
    every(3, () => play('weapon.whizz', { position: near(1, -1) }));
    at(9, () => events.emit('vehicle:crash', { vehicle: cars[0]!, impulse: 9000, point: [me.position.x + 6, 0, me.position.z - 10] } as never));
    at(15, () => play('weapon.explosion', { position: near(20, -40) }));
  } },
  { name: 'tram', seconds: 16, begin: () => { place('istiklal', 0, -8000); streetCars(0); camera.mode = 'first-person'; board(tram); }, step: (dt, t, at) => {
    tram.speed = Math.min(8, t * 1.1) * (t > 12 ? Math.max(0, (15 - t) / 3) : 1);
    tram.load = tram.speed < 7.5 ? 0.8 : 0.1;
    tram.position.z -= tram.speed * dt;
    me.position.z = tram.position.z;
    at(1, () => play('rail.door-chime', { position: near(1, 1) }));
    at(4, () => play('rail.tram-bell', { position: near(0, -5) }));
  } },
  { name: 'pause', seconds: 10, begin: () => { alight(); place('taksim', 0, 0); streetCars(9); }, step: (dt, t, at, every) => {
    if (!time.paused) walk(dt);
    at(2, () => pause(true));
    if (t > 2.5 && t < 6) every(0.6, () => play('ui.hover'));
    at(6.2, () => play('ui.click'));
    at(6.5, () => pause(false));
  } },
  { name: 'hidden', seconds: 10, begin: () => {}, step: (dt, _t, at) => {
    walk(dt);
    at(3, () => { hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
    at(6, () => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
  } },
  { name: 'quiet', seconds: 14, begin: () => { place('quiet', 5000, 5000); env.timeOfDay = 23; streetCars(1); }, step: (dt) => walk(dt) },
];

/** Not part of the three minutes: somebody turns the dial through all stations again and again. */
const DIAL: Scene = { name: 'dial', seconds: 80, begin: () => {
  place('road', 0, -3000);
  streetCars(4);
  board(mine);
}, step: (dt, _t, _at, every) => {
  drive(dt, 14);
  every(Number(q.get('dial')), () => services.get('radio' as never as 'radio').next(1));
} };
if (q.has('dial')) SCENES.push(DIAL);
/** Quiet driving in traffic: 3 s at the first speed, then up to the second one in 8 s with one gear change, then on at that speed. */
const [SLOW = 0, FAST = 0] = (q.get('v') ?? '50,50').split(',').map((v) => Number(v) / 3.6), BIKE = q.get('kind') === 'bike';
const cruiser = car({ engine: q.get('engine') ?? 'i4', kind: BIKE ? 'bike' : 'car', class: q.get('class') ?? (BIKE ? 'motorcycle' : 'sedan') });
const CRUISE: Scene = { name: 'cruise', seconds: 60, begin: () => {
  place('road', 0, -3000);
  streetCars(10);
  Object.assign(cruiser, { engineOn: true, speed: SLOW, gear: 2 });
  board(cruiser);
  if (q.has('song') || !OFFLINE) services.get('radio' as never as 'radio').tune('bosphorus-pop');
}, step: (dt, t) => {
  if (q.has('horn')) {
    const nearest = cars.filter((c) => c !== cruiser).sort((a, b) => Math.abs(a.position.z - me.position.z) - Math.abs(b.position.z - me.position.z))[0]!;
    for (const c of cars) c.controls.horn = c === nearest && t > 5 && t < 5.7;
  }
  const v = cruiser, up = t > 3 && v.speed < FAST;
  if (up) v.speed = Math.min(FAST, v.speed + ((FAST - SLOW) / 8) * dt);
  v.gear = v.speed > 13 ? 3 : 2;
  v.load = v.controls.throttle = up ? Number(q.get('load') ?? 0.55) : 0.3;
  v.rpm = Math.max(900, (v.speed / 0.31) * [3.6, 2.1, 1.4][v.gear - 1]! * 4.1 * (30 / Math.PI));
  v.velocity.z = -v.speed;
  v.position.z -= v.speed * dt;
  Object.assign(me.position, { x: v.position.x, y: 0, z: v.position.z });
} };
if (q.get('only') === 'cruise') SCENES.push(CRUISE);
if (q.get('only')?.split(',').includes('market')) SCENES.push({ name: 'market', seconds: 14, begin: () => { alight(); place('market', 8000, -2000); env.timeOfDay = 12; streetCars(0); }, step: (dt) => walk(dt, 1.4, 'cobble') });

/* ------------------------------------------------------------------ the frames */
const modules = OFFLINE ? [jobs!, audioModule!, ambience!] : [jobs!, audioModule!, ambience!, radio!], seconds: Array<Second & { scene: string; /** Longest time between two frames, ms. */ wait: number; state: string; wall: number }> = [], cost: number[] = [];
const starts: Record<string, number> = {}, stalls: Array<[at: number, seconds: number]> = [];
/** A seed with which the station is in the middle of a recorded song when the car starts. */
async function songSeed(): Promise<number> {
  const { program } = await import('@content/radio/bosphorus-pop/program.ts'), { Programme } = await import('@kit/music/engine/programme.ts'), { programmeOffset } = await import('@kit/music/engine/protocol.ts');
  for (let seed = 1; ; seed++) {
    const at = programmeOffset('bosphorus-pop', seed) + Number(q.get('record')), item = new Programme(program, seed).at(at);
    if (item.file && at - item.start > 20 && item.start + item.seconds - at > 60) return seed;
  }
}
if (q.has('phone')) window.matchMedia = ((query: string) => ({ matches: query.includes('coarse') })) as never;
const { now } = Date;
if (q.has('record')) {
  const seed = await songSeed();
  Date.now = () => seed;
}
for (const m of modules) await m.init?.(ctx);
Date.now = now;
const service = services.get('jobs' as never) as unknown as { run(name: string, input: object, o: object): Promise<unknown> };
/** Seconds between the start of the modules and the first click of the player, as behind a loading screen. */
const LOADING = 5;
/** What the game downloads in its first minute, kB: roads, the far city, then tiles six at a time, more of them while the player moves. */
async function loadMap(): Promise<void> {
  const get = async (kB: number): Promise<void> => void (await (await fetch(`/pretend/${kB}`)).arrayBuffer());
  await Promise.all([get(7600), get(7600), get(7300)]);
  for (;;) {
    await Promise.all(Array.from({ length: 6 }, () => get(40)));
    await new Promise((r) => setTimeout(r, 1000));
  }
}
async function begin(): Promise<void> {
  if (q.has('line')) void loadMap().catch(() => {});
  for (const m of modules) await m.start?.(ctx);
  await new Promise((r) => setTimeout(r, LOADING * 1000));
  for (let i = 0; i < Number(q.get('backlog') ?? 0); i++) void service.run('audio/echo', { space: 'hall', rate: 48000 }, { priority: 100 });
  dispatchEvent(new Event('pointerdown'));
}

const block = q.has('block'), busy = (ms: number): void => {
  const end = performance.now() + ms;
  while (performance.now() < end);
};
function frame(dt: number): void {
  Object.assign(time, { dt, frame: time.frame + 1 });
  if (!time.paused) time.elapsed += dt;
  for (const v of cars) {
    if (v === me.vehicle || time.paused) continue;
    v.position.z -= v.speed * Math.cos(v.yaw) * dt;
    v.velocity.z = -v.speed * Math.cos(v.yaw);
    const off = v.position.z - me.position.z;
    if (Math.abs(off) > 80) v.position.z = me.position.z - Math.sign(off) * 79;
  }
  const inside = camera.mode === 'first-person', m = eye.matrixWorld.elements;
  Object.assign(eye.position, { x: me.position.x, y: inside ? 1.3 : 2.4, z: me.position.z + (inside ? 0 : me.vehicle ? 6 : 3.5) });
  [m[12], m[13], m[14]] = [eye.position.x, eye.position.y, eye.position.z];
  const t0 = performance.now(), on = modules.filter((x) => !time.paused || x.runsWhilePaused);
  for (const x of on) x.update?.(dt);
  for (const x of on) x.lateUpdate?.(dt);
  cost.push(performance.now() - t0);
  watchLimiter();
}

export async function run(): Promise<void> {
  const list = SCENES.filter((s) => !q.has('only') || q.get('only')!.split(',').includes(s.name)), audio = services.get('audio' as never) as unknown as { context: AudioContext; stats: { voices: number; sounds: number } };
  await begin();
  while (audio.context?.state !== 'running') await new Promise((r) => setTimeout(r, 20));
  if (q.has('buses')) await meterBuses(audio as never);
  spy();
  from = clock();
  let last = clock(), next = 1, freeze = 5, wait = 0;
  for (const s of list) {
    const begin = clock(), done = new Set<number>(), beat = new Map<number, number>();
    scene = s.name;
    starts[scene] = audio.context.currentTime;
    s.begin();
    for (let t = 0; t < s.seconds; ) {
      const now = clock(), dt = Math.min(0.1, Math.max(0.001, now - last));
      wait = Math.max(wait, now - last);
      last = now;
      t = now - begin;
      s.step(dt, t, (when, f) => void (t >= when && !done.has(when) && (done.add(when), f())), (gap, f) => {
        if (t < (beat.get(gap) ?? 0)) return;
        beat.set(gap, t + gap);
        f();
      });
      frame(dt);
      watch();
      if (hang) {
        stalls.push([audio.context.currentTime, hang / 1000]);
        busy(hang);
        hang = 0;
      }
      if (now - from >= next) {
        seconds.push({ ...second(now - from, audio.stats), scene, wait: Math.round(wait * 1000), state: audio.context.state, wall: Date.now() });
        next++;
        wait = 0;
      }
      if (block) {
        busy(60);
        if (now - from > freeze) {
          busy(400);
          freeze += 7;
        }
        await new Promise((r) => setTimeout(r, 40));
      } else await new Promise((r) => setTimeout(r, Math.max(0, FRAME - (clock() - now) * 1000)));
    }
  }
}
const decibels = (power: number[]): number[] => power.map((p) => Math.round(100 * Math.log10(p + 1e-10) - 7));
/** Takes one scene apart. */
async function apart(): ReturnType<typeof render> {
  const audio = services.get('audio' as never) as unknown as { context: AudioContext; stats: { megabytes: number }; register(id: string, f: unknown): void; play(id: string, o: object): SoundHandle };
  const s = SCENES.find((x) => x.name === q.get('only'))!, done = new Set<number>(), beat = new Map<number, number>();
  let song: SoundHandle | null = null;
  const sing = q.has('song') ? await loadSong(q.get('song')!, Number(q.get('from') ?? 0)) : null;
  provide('radio', { tune: (id: string | null) => {
    song?.stop(0.1);
    song = id && sing ? audio.play('radio.receiver', { bus: 'music', loop: true }) : null;
  } });
  if (sing) audio.register('radio.receiver', sing);
  for (const m of modules) await m.start?.(ctx);
  dispatchEvent(new Event('pointerdown'));
  return render(30, async () => {
    // All files arrive while the clock stands still.
    for (let mb = -1; audio.stats.megabytes !== mb || mb < 60; await new Promise((r) => setTimeout(r, 1500))) mb = audio.stats.megabytes;
    s.begin();
  }, (dt, t) => {
    s.step(dt, t, (when, f) => void (t >= when && !done.has(when) && (done.add(when), f())), (gap, f) => {
      if (t < (beat.get(gap) ?? 0)) return;
      beat.set(gap, t + gap);
      f();
    });
    frame(dt);
  });
}
const report = (): object => ({ requests, seconds, starts, stalls, slow, played: (services.get('audio' as never) as unknown as { context: { playbackStats?: { toJSON(): object } } }).context.playbackStats?.toJSON() ?? null, first: recordedFrom(), buses: Object.fromEntries(Object.entries(buses).map(([bus, b]) => [bus, { from: b.from, level: decibels(b.power) }])), rate: (services.get('audio' as never) as unknown as { context: AudioContext }).context.sampleRate, cost: cost.reduce((a, b) => a + b, 0) / cost.length });
Object.assign(window, { stand: { run, drain, report, apart, done: false } });
