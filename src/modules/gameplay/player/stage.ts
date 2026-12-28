/** The player in an empty test world with real Rapier: fake keys, a flat map with an optional sea, simple vehicles. For tests only. */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { EntityRef, GameContext, GameEventMap, InputService, PhysicsService, Vec3, Vehicle, WorldService } from '@contracts';
import { GameEventBus, LogHub, SeededRng, Services } from '@core';
import { DT, TestWorld } from './body/testing.ts';
import { FIRST_LOOK, Ghost } from './look/figure.ts';
import { Player } from './player.ts';

export class Stage {
  readonly test: TestWorld;
  readonly player: Player;
  readonly services: Services;
  readonly events: GameEventBus;
  /** Names of everything the player reported, in order. */
  readonly heard: (keyof GameEventMap)[] = [];
  readonly keys = new Set<string>();
  readonly #pressed = new Set<string>();
  readonly #released = new Set<string>();
  readonly #owners = new Map<RAPIER.Collider, EntityRef>();
  /** East of this line is sea, metres. */
  shore = Infinity;
  /** Depth of the sea bed below 0. */
  bed = 8;
  camera = { yaw: 0, pitch: 0, mode: 'follow', lookTo: () => {} };
  prepared = 0;
  /** False: the streets below are not there yet. */
  streets = true;
  /** What happened to the doors of the vehicle. */
  readonly doors: string[] = [];
  readonly #time = { elapsed: 0, frame: 0, dt: DT, alpha: 1, fixedDt: DT, scale: 1, paused: false };

  static async create(): Promise<Stage> {
    return new Stage(await TestWorld.create());
  }

  /** With `world` the player walks on a real map instead of the flat one. */
  constructor(test: TestWorld, world?: WorldService) {
    this.test = test;
    const hub = new LogHub('error'), log = (scope: string) => hub.scope(scope);
    this.services = new Services();
    this.events = new GameEventBus(log('events'));
    for (const name of ['player:mode', 'player:died', 'player:respawned', 'player:jumped', 'player:landed', 'player:water', 'player:parachute', 'player:boarding', 'player:footstep', 'player:damaged', 'ui:toast', 'ui:help'] as const) {
      this.events.on(name, () => this.heard.push(name));
    }
    const owners = this.#owners;
    Object.assign(test.physics, {
      createBody(desc: RAPIER.RigidBodyDesc, shapes: { radius: number; halfHeight: number; center: Vec3 }[], o: { owner?: EntityRef }) {
        const body = test.world.createRigidBody(desc);
        for (const s of shapes) {
          const c = test.world.createCollider(test.physics.rapier.ColliderDesc.cylinder(s.halfHeight, s.radius).setTranslation(...s.center), body);
          if (o.owner) owners.set(c, o.owner);
        }
        return body;
      },
      removeBody: (b: RAPIER.RigidBody) => test.world.removeRigidBody(b),
      ownerOf: (c: RAPIER.Collider) => owners.get(c) ?? null,
      setUnderground() {},
    });
    const input = {
      device: 'keyboard', look: { x: 0, y: 0 },
      down: (a: string) => this.keys.has(a), pressed: (a: string) => this.#pressed.has(a), released: (a: string) => this.#released.has(a),
      axis: (a: string) => (this.keys.has(`${a}+`) ? 1 : 0) - (this.keys.has(`${a}-`) ? 1 : 0),
      push: () => () => {},
    } as unknown as InputService;
    const sea = (x: number): boolean => x > this.shore;
    const provide = this.services.provide.bind(this.services) as (name: string, s: unknown) => void;
    provide('world', world ?? {
      isReady: () => this.streets, prepare: async () => void this.prepared++, isWater: sea, waterDepth: (x: number) => (sea(x) ? this.bed : 0),
      groundHeight: (x: number) => (sea(x) ? -this.bed : 0), surfaceHeight: (x: number) => (sea(x) ? -this.bed : 0), surfaceType: () => 'asphalt', groundAt: (x: number) => ({ id: sea(x) ? 'sea' : 'road' }),
      isInsideBuilding: () => false, toLocal: ([lat, lon]: [number, number]) => ({ x: (lon - 28.97) * 84000, z: (41 - lat) * 111000 }), poisNear: () => [],
    });
    provide('water', { heightAt: () => 0 });
    provide('camera', this.camera);
    provide('input', input);
    const ctx = { events: this.events, services: this.services, time: this.#time, log, rng: (seed: string) => new SeededRng(seed) } as unknown as GameContext;
    this.player = new Player(ctx, test.physics as PhysicsService, input, new Ghost(FIRST_LOOK));
  }

  async at(x: number, y: number, z: number, yaw = 0): Promise<this> {
    await this.player.teleport([x, y, z], yaw);
    this.run(0.2);
    return this;
  }

  press(...actions: string[]): void {
    for (const a of actions) {
      if (!this.keys.has(a)) this.#pressed.add(a);
      this.keys.add(a);
    }
  }

  release(...actions: string[]): void {
    for (const a of actions.length ? actions : [...this.keys]) if (this.keys.delete(a)) this.#released.add(a);
  }

  tap(action: string): void {
    this.press(action);
    this.run(DT);
    this.release(action);
  }

  run(seconds: number, each?: () => boolean | void): void {
    for (let i = Math.round(seconds / DT); i > 0; i--) {
      this.#time.frame++;
      this.#time.elapsed += DT;
      this.test.drive?.((this.test.time += DT));
      this.player.fixedUpdate(DT);
      this.test.world.step();
      this.player.postFixedUpdate(DT);
      this.player.update(DT);
      this.#pressed.clear();
      this.#released.clear();
      if (each?.() === true) return;
    }
  }

  /** A car-sized box with four seats that knows enough to be boarded. */
  vehicle(at: Vec3, extra: { driver?: EntityRef; kind?: string } = {}): Vehicle {
    const body = this.test.world.createRigidBody(this.test.physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(...at));
    const collider = this.test.box([0, 0.75, 0], [1.8, 1.5, 4.4], undefined, body), occupants = new Map<string, EntityRef>();
    if (extra.driver) occupants.set('driver', extra.driver);
    const v = {
      id: 77, kind: 'vehicle', alive: true, radius: 2.3, tags: new Set<string>(), body, yaw: 0, speed: 0, position: { x: at[0], y: at[1], z: at[2] }, velocity: { x: 0, y: 0, z: 0 },
      occupants, controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0 },
      def: {
        kind: extra.kind ?? 'car', dimensions: { width: 1.8, height: 1.5, length: 4.4 },
        seats: [{ id: 'driver', role: 'driver', position: [-0.4, 0.2, 0], entry: [-1.35, 0, 0], pose: 'sit-drive', door: 'door.fl' }, { id: 'front', role: 'passenger', position: [0.4, 0.2, 0], entry: [1.35, 0, 0], pose: 'sit-ride', door: 'door.fr' }],
      },
      model: { root: { position: { x: at[0], y: at[1], z: at[2] }, quaternion: { x: 0, y: 0, z: 0, w: 1 } } },
      setDoor: (node: string, open: number) => this.doors.push(`${node} ${open}`),
    } as unknown as Vehicle;
    this.#owners.set(collider, v);
    const all = [v];
    (this.services.provide as (name: string, s: unknown) => void)('vehicles', {
      all, controlled: null, vehicleOf: () => null, freeSeat: () => 'front',
      enter: (who: EntityRef, target: Vehicle, seat: string) => {
        (target.occupants as Map<string, EntityRef>).set(seat, who);
        return true;
      },
      leave: (who: EntityRef) => {
        for (const [seat, o] of occupants) if (o === who) occupants.delete(seat);
        return [v.position.x - 1.6, v.position.y, v.position.z];
      },
    });
    return v;
  }
}
