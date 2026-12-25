/** The city as missions see it, without map, physics and picture. Everything that is taken is counted, so a test sees what was not given back. */
import type { DriverTask } from '@contracts/ext/drivers.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/transit.ts';
import type { GameContext, Interactable, LatLon, Npc, Point3, Unsubscribe, Vec3, Vehicle, VehicleManifest, VehiclePhysics } from '@contracts';
import { GameEventBus, SeededRng, Services } from '@core';
import pack from '../../../../../worlds/istanbul/world.json' with { type: 'json' };

const catalogue = new Map(Object.values(import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' })).map((v) => [v.id, v]));
const point = (x = 0, y = 0, z = 0): Point3 => ({ x, y, z });

const PHYSICS: Record<string, VehiclePhysics> = {
  boat: { type: 'boat', mass: 1500, power: 300, topSpeedKmh: 90, length: 7, beam: 2, draft: 0.5, turnRate: 1, planing: 0.5 },
  plane: { type: 'plane', mass: 1000, thrust: 2700, wingArea: 16, wingSpan: 11, stallSpeedKmh: 85, topSpeedKmh: 230, pitchRate: 1, rollRate: 2, yawRate: 1, floats: false },
  helicopter: { type: 'helicopter', mass: 1900, lift: 1.6, topSpeedKmh: 240, agility: 1 },
  rail: { type: 'rail', mass: 30000, topSpeedKmh: 60, acceleration: 1, cars: 1, carLength: 20 },
};
const CAR: VehiclePhysics = { type: 'car', mass: 1200, power: 150, topSpeedKmh: 200, gears: [3, 2, 1], redlineRpm: 7000, brakeForce: 12000, maxSteerDeg: 35, grip: 1, drift: 0.2, suspension: { hz: 2, damping: 0.5, travel: 0.2 }, downforce: 0, centreOfMass: [0, 0.5, 0] };

export type FakeVehicle = Omit<Vehicle, 'position' | 'velocity' | 'yaw' | 'speed' | 'alive' | 'wheels'> & { position: Point3; velocity: Point3; yaw: number; speed: number; alive: boolean; wheels: Array<{ grounded: boolean }> };

export class FakeGame {
  readonly events = new GameEventBus({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });
  readonly services = new Services();
  readonly vehicles = new Set<FakeVehicle>();
  readonly people = new Set<Npc>();
  readonly offers = new Set<Interactable>();
  readonly pressed = new Set<string>();
  /** Everything else that has to be given back, by name. */
  readonly taken = new Map<string, number>();
  readonly player = {
    id: 1, kind: 'player', position: point(), velocity: point(), yaw: 0, radius: 0.3, alive: true, grounded: true, mode: 'foot' as string, vehicle: null as FakeVehicle | null, tags: new Set<string>(),
    lock: () => this.take('lock'),
    teleport: async (to: Vec3 | { x: number; z: number }, yaw?: number) => {
      const [x, y, z] = 'x' in to ? [to.x, 0, to.z] : to;
      Object.assign(this.player.position, { x, y, z });
      this.player.yaw = yaw ?? this.player.yaw;
      this.player.grounded = y < 20;
    },
    enterVehicle: (v: FakeVehicle) => {
      this.player.vehicle = v;
      this.player.mode = 'vehicle';
      (v.occupants as Map<string, unknown>).set('driver', this.player);
      Object.assign(this.player.position, v.position);
      return true;
    },
    exitVehicle: () => this.leave(this.player),
    beginActivity: () => {
      const off = this.take('activity');
      this.player.mode = 'activity';
      return { end: () => {
        off();
        if (this.player.mode === 'activity') this.player.mode = 'foot';
      } };
    },
  };
  /** Which answer the player gives; default the first one. */
  answer: (options: readonly string[], text: string) => number = () => 0;
  readonly camera = { mode: 'follow', yaw: 0, pitch: 0, shot: async () => {}, release: () => {} };
  readonly drivers = new Set<{ task: DriverTask; vehicle: FakeVehicle; state: string }>();
  home: string | null = null;
  ferry: Vehicle | null = null;
  time = 0;
  listeners = 0;
  #ids = 10;

  take(what: string): Unsubscribe {
    let gone = false;
    this.taken.set(what, (this.taken.get(what) ?? 0) + 1);
    return () => {
      if (!gone) this.taken.set(what, this.taken.get(what)! - 1);
      gone = true;
    };
  }

  leave(who: unknown): null {
    for (const v of this.vehicles) for (const [seat, o] of v.occupants) if (o === who) (v.occupants as Map<string, unknown>).delete(seat);
    if (who === this.player) {
      this.player.vehicle = null;
      if (this.player.mode === 'vehicle') this.player.mode = 'foot';
    }
    return null;
  }

  #vehicle(id: string, at: { position: Vec3; yaw: number; tags?: readonly string[] }): FakeVehicle {
    const m = catalogue.get(id);
    if (!m) throw new Error(`no vehicle ${id}`);
    const seats = ['driver', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'].map((s, i) => ({ id: s, role: i ? 'passenger' : 'driver' }));
    const v = {
      id: this.#ids++, kind: 'vehicle', def: { ...m, seats, physics: PHYSICS[m.kind] ?? CAR, wheels: [] }, model: {}, controls: { horn: false, throttle: 0 }, mode: 'parked', speed: 0, health: 1000, alive: true, radius: 2.5, siren: false,
      position: point(...at.position), velocity: point(), yaw: at.yaw, tags: new Set(at.tags), occupants: new Map(), wheels: [{ grounded: true }], setDoor: () => {},
      place: ([x, y, z]: Vec3, yaw: number, velocity: Vec3 = [0, 0, 0]) => {
        Object.assign(v.position, { x, y, z });
        Object.assign(v.velocity, { x: velocity[0], y: velocity[1], z: velocity[2] });
        v.yaw = yaw;
        v.speed = Math.hypot(...velocity);
      },
    } as unknown as FakeVehicle;
    this.vehicles.add(v);
    return v;
  }

  constructor() {
    const { services, player } = this, provide = services.provide.bind(services) as (name: string, s: unknown) => void, scale = pack.metresPerDegree;
    const toLocal = ([lat, lon]: LatLon) => ({ x: (lon - pack.origin[1]!) * scale.lon, z: (pack.origin[0]! - lat) * scale.lat });
    provide('world', { toLocal, toLatLon: (x: number, z: number) => [pack.origin[0]! - z / scale.lat, pack.origin[1]! + x / scale.lon], surfaceHeight: () => 0, isWater: () => false });
    const edge = { id: 1, lanesForward: 1, lanesBackward: 1, length: 100, width: 7, tunnel: false };
    let last = point();
    provide('roads', {
      nearest: (x: number, z: number) => ((last = point(x, 0, z)), { edge, point: [x, 0, z], distance: 0, lane: { edge: 1, direction: 1, lane: 0, s: 50 } }),
      sample: ({ direction }: { direction: number }) => ({ ...last, yaw: direction === 1 ? 0 : Math.PI }),
      route: (a: readonly [number, number], b: readonly [number, number]) => ({ length: Math.hypot(a[0] - b[0], a[1] - b[1]), points: [[a[0], 0, a[1]], [b[0], 0, b[1]]], edges: [] }),
    });
    provide('player', player);
    provide('camera', this.camera);
    provide('input', { device: 'keyboard', pressed: (k: string) => this.pressed.has(k), down: (k: string) => this.pressed.has(k), axis: (k: string) => (this.pressed.has(k) ? 1 : 0) });
    provide('vehicles', {
      catalogue, all: this.vehicles, load: async (id: string) => ({ ...catalogue.get(id), physics: PHYSICS[catalogue.get(id)!.kind] ?? CAR }),
      spawn: async (id: string, at: never) => this.#vehicle(id, at),
      despawn: (v: FakeVehicle) => {
        if (this.player.vehicle === v) this.leave(this.player);
        v.alive = false;
        this.vehicles.delete(v);
      },
      enter: (who: unknown, v: FakeVehicle, seat: string) => {
        if (who === player) return player.enterVehicle(v);
        (v.occupants as Map<string, unknown>).set(seat, who);
        return true;
      },
      leave: (who: unknown) => this.leave(who),
    });
    provide('npcs', {
      all: this.people,
      spawn: (s: { archetype: string; position: Vec3 }) => {
        const npc = { id: this.#ids++, kind: 'npc', archetype: s.archetype, position: point(...s.position), alive: true, handle: { hold: () => {}, play: () => {} }, release: () => {}, say: () => {}, command: (c: { type: string; vehicle: FakeVehicle; seat: string }) => {
          if (c.type === 'enter') (c.vehicle.occupants as Map<string, unknown>).set(c.seat, npc);
        } } as unknown as Npc;
        this.people.add(npc);
        return npc;
      },
      despawn: (n: Npc) => {
        this.leave(n);
        this.people.delete(n);
      },
    });
    provide('interaction', { add: (i: Interactable) => (this.offers.add(i), () => this.offers.delete(i)) });
    provide('dialog', { ask: async (d: { text: { tr: string }; options: Array<{ text: { tr: string } }> }) => this.answer(d.options.map((o) => o.text.tr), d.text.tr) });
    const map = { waypoint: null as unknown, setWaypoint: (at: unknown) => void (map.waypoint = at), addBlip: () => this.take('blip'), route: null };
    provide('map', map);
    provide('economy', { money: 1000, earn: () => {}, spend: () => true, price: () => undefined });
    const bag = new Map<string, number>();
    provide('inventory', { count: (i: string) => bag.get(i) ?? 0, add: (i: string, n = 1) => void bag.set(i, (bag.get(i) ?? 0) + n), remove: (i: string, n = 1) => void bag.set(i, Math.max(0, (bag.get(i) ?? 0) - n)) });
    provide('environment', { timeOfDay: 9, day: 1, night: 0, setTime: () => {} });
    provide('animals', { spawn: () => ({ off: this.take('gull') }), despawn: (a: { off(): void }) => a.off(), feed: () => {} });
    provide('drivers', { drive: (vehicle: FakeVehicle, task: DriverTask) => {
      const d = { vehicle, task, state: 'driving' }, off = this.take('driver');
      this.drivers.add(d);
      return Object.assign(d, { remaining: 0, setTask: (n: DriverTask) => void (d.task = n), release: () => (off(), this.drivers.delete(d)) });
    } });
    const stop = (kind: string, id: string, [lat, lon]: LatLon) => ({ id, kind, line: 'X', name: { tr: id, en: id }, position: [toLocal([lat, lon]).x, 0, toLocal([lat, lon]).z] as Vec3 });
    provide('transit', { stops: [stop('tram', 'Karaköy', [41.0222, 28.9748]), stop('ferry', 'Karaköy İskelesi', [41.0218, 28.9785])], carrying: () => this.ferry });
    const home = this;
    // The autopilot leaves by the door.
    provide('interiors', { get current() {
      return home.home;
    }, enter: async (id: string) => void (this.home = id), leave: async () => void (this.home = null) });
  }

  /** Counts listeners on top of the real bus. */
  context(): GameContext {
    const { events } = this, clock = this, quiet = { debug: () => {}, info: () => {}, warn: () => {}, error: (...a: unknown[]) => void this.errors.push(a) };
    return {
      services: this.services, params: new URLSearchParams(), settings: {}, debug: {}, log: () => quiet, rng: (s: string | number) => new SeededRng(s),
      time: { get elapsed() {
        return clock.time;
      }, get frame() {
        return Math.round(clock.time * 10);
      }, dt: 0.1, scale: 1, paused: false },
      events: { emit: events.emit.bind(events), once: events.once.bind(events), on: (e: never, h: never) => {
        const off = events.on(e, h);
        let gone = false;
        this.listeners++;
        return () => {
          if (!gone) this.listeners--;
          gone = true;
          off();
        };
      } },
    } as unknown as GameContext;
  }
  readonly errors: unknown[][] = [];

  /** What a mission has not given back. Vehicles and people may stay until the player is far away. */
  left(): string[] {
    const map = this.services.tryGet('map')!;
    return [
      ...[...this.taken].filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`), ...(this.offers.size ? [`${this.offers.size} prompts`] : []), ...(map.waypoint ? ['waypoint'] : []),
      ...[...this.vehicles].filter((v) => v.tags.has('mission')).map((v) => `mission vehicle ${v.def.id}`), ...(this.home ? ['still at home'] : []),
    ];
  }
}
