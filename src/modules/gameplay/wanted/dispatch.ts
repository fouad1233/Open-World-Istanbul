import type { GameContext, Npc, Rng, Vec3, Vehicle } from '@contracts';
import '@contracts/ext/drivers.ts';
import '@contracts/ext/npcs.ts';
import { FLEET, FORCE, PACE, REFUEL, RESPONSE, type UnitKind } from './law/rules.ts';
import { blockAhead, bridgeGate, laneTowards, openPlace } from './places.ts';
import type { Scene, Unit } from './scene.ts';
import { PoliceBoat } from './units/boat.ts';
import { Helicopter } from './units/helicopter.ts';
import { Officer, type Badge } from './units/officer.ts';
import { PatrolCar } from './units/patrol-car.ts';
import { RoadBlock } from './units/road-block.ts';

const VEHICLE: Partial<Record<UnitKind, string>> = { car: 'police-sedan', bike: 'police-bike', armoured: 'police-suv', cannon: 'water-cannon' };
/** Officers on foot at the same time, whoever let them out. */
const FEET = 9;
/** `off` = on the way home, no longer counts. */
interface Post { kind: UnitKind; unit: Unit | null; off?: boolean }

/** The control room: compares who is there with who should be there and sends the next one from a street nobody looks into. */
export class Dispatch {
  readonly posts: Post[] = [];
  readonly #ctx: GameContext;
  readonly #rng: Rng;
  readonly #gone: () => void;
  #next = 0;
  #fuel = 0;
  #bridge = 0;
  #round = 0;
  /** Wrecks and stolen patrol cars: nobody else clears them away. */
  readonly #left: Vehicle[] = [];

  /** `changed`: somebody came or went. */
  constructor(ctx: GameContext, changed: () => void) {
    this.#ctx = ctx;
    this.#rng = ctx.rng('wanted/dispatch');
    this.#gone = changed;
  }

  count(kind?: UnitKind): number {
    return this.posts.filter((p) => !p.off && (!kind || p.kind === kind)).length;
  }

  *units(): Generator<Unit> {
    for (const { unit } of this.posts) if (unit) yield unit;
  }

  update(dt: number, s: Scene): void {
    for (let i = this.posts.length - 1; i >= 0; i--) {
      const { unit, kind } = this.posts[i]!;
      unit?.update(dt, s);
      if (!unit?.done) continue;
      this.posts.splice(i, 1);
      const { vehicle } = unit as { vehicle?: Vehicle };
      if (vehicle && this.#ctx.services.tryGet('vehicles')?.all.has(vehicle)) this.#left.push(vehicle);
      if (kind === 'helicopter') this.#fuel = REFUEL;
      this.#gone();
    }
    this.#tidy(s.player.position, 190);
    this.#fuel -= dt;
    const { level } = s.file;
    if (!level) return;
    this.#next -= dt;
    this.#bridge -= dt;
    if (this.#next > 0) return;
    const kind = this.#missing(s);
    this.#next = kind ? RESPONSE[level]! : 0.8;
    if (kind) this.send(kind, s);
  }

  #tidy({ x, z }: { x: number; z: number }, away: number): void {
    for (let i = this.#left.length - 1; i >= 0; i--) {
      const v = this.#left[i]!, vehicles = this.#ctx.services.tryGet('vehicles');
      if (vehicles?.all.has(v) && (Math.hypot(v.position.x - x, v.position.z - z) < away || this.#ctx.services.get('player').vehicle === v)) continue;
      vehicles?.despawn(v);
      this.#left.splice(i, 1);
    }
  }

  #missing(s: Scene): UnitKind | null {
    const { level } = s.file;
    if (s.afloat) {
      if (this.count('boat') < FLEET[level]!) return 'boat';
      return level >= 4 && this.#fuel <= 0 && !this.count('helicopter') ? 'helicopter' : null;
    }
    const force = Object.entries(FORCE[level]!) as Array<[UnitKind, number]>;
    const open = force.filter(([kind, n]) => this.count(kind) < n && (kind !== 'helicopter' || this.#fuel <= 0) && (kind !== 'block' || (s.speed > 9 && s.file.unseen < 14)) && (kind !== 'officer' || (!s.vehicle && this.count('officer') < FEET)));
    return open.length ? open[this.#round++ % open.length]![0] : null;
  }

  send(kind: UnitKind, s: Scene): void {
    const post: Post = { kind, unit: null };
    this.posts.push(post);
    void this.#raise(kind, s).then((unit) => {
      if (this.posts.includes(post) && unit && s.file.level) post.unit = unit;
      else {
        unit?.dispose();
        if (this.posts.includes(post)) this.posts.splice(this.posts.indexOf(post), 1);
      }
      this.#gone();
    }, (error: unknown) => {
      if (this.posts.includes(post)) this.posts.splice(this.posts.indexOf(post), 1);
      this.#ctx.log('wanted').warn(`no ${kind}:`, error);
    });
  }

  readonly #hello = (unit: Officer): void => {
    this.posts.push({ kind: 'officer', unit });
    this.#gone();
  };

  async #raise(kind: UnitKind, s: Scene): Promise<Unit | null> {
    const { services } = this.#ctx, vehicles = services.tryGet('vehicles'), roads = services.tryGet('roads'), world = services.tryGet('world'), me = s.player.position, { level, last, phase } = s.file, rng = this.#rng;
    // They come to where the player was seen, not to where he really is.
    // A fast car is met further on.
    const lead = s.vehicle ? 5 : 0, u = s.player.velocity, at = { x: (phase === 'chase' ? me.x : last.x) + u.x * lead, y: me.y, z: (phase === 'chase' ? me.z : last.z) + u.z * lead }, tags = ['police', 'mission', 'pursuit'], badge: Badge = kind === 'armoured' ? 'special' : 'street';
    if (kind === 'officer') {
      const known = this.#recruit(s);
      if (known) return known;
      const lane = roads && laneTowards(roads, at, 38, 85, rng, this.#seen);
      if (!lane) return null;
      return Officer.spawn(this.#ctx, world ? openPlace(world, lane.position[0], lane.position[2], 6) : lane.position, lane.yaw, level >= 4 ? 'special' : 'street', rng);
    }
    if (!vehicles) return null;
    if (kind === 'helicopter') {
      const a = rng.range(0, Math.PI * 2), v = await vehicles.spawn('police-helicopter', { position: [at.x + Math.cos(a) * 260, me.y + 90, at.z + Math.sin(a) * 260], yaw: a, mode: 'kinematic', tags });
      return new Helicopter(this.#ctx, v, rng);
    }
    const drivers = services.tryGet('drivers');
    if (kind === 'boat') {
      const spot = world && this.#water(at, (x, z) => world.isWater(x, z) && world.waterDepth(x, z) > 4);
      if (!spot || !drivers) return null;
      const v = await vehicles.spawn('coast-guard', { position: [spot[0], 0, spot[1]], yaw: Math.atan2(spot[0] - at.x, spot[1] - at.z), mode: 'dynamic', tags });
      return new PoliceBoat(this.#ctx, v, drivers.drive(v, {}, { archetype: 'police' }), rng);
    }
    if (!roads) return null;
    if (kind === 'block') {
      const gate = level >= 5 && world && this.#bridge <= 0 ? bridgeGate(roads, world, me, 900) : null;
      if (gate) {
        this.#bridge = 60;
        this.#ctx.events.emit('ui:subtitle', { speaker: 'Telsiz', text: { tr: 'Köprü trafiğe kapatıldı. Zaten yürümüyordu.', en: 'The bridge is closed to traffic. It was not moving anyway.' }, seconds: 4 });
      }
      const spot = gate ?? blockAhead(roads, me, Math.atan2(-u.x, -u.z), Math.max(130, s.speed * 7));
      return spot && RoadBlock.raise(this.#ctx, spot, level >= 4, rng, this.#hello);
    }
    const lane = laneTowards(roads, at, 110, 230, rng, this.#seen);
    if (!lane || !drivers) return null;
    const v = await vehicles.spawn(VEHICLE[kind]!, { position: [lane.position[0], lane.position[1] + 0.05, lane.position[2]], yaw: lane.yaw, mode: 'dynamic', tags });
    return new PatrolCar(this.#ctx, v, drivers.drive(v, { to: [at.x, at.y, at.z], style: 'chase', topSpeed: s.vehicle ? PACE[level]! : 20 }, { archetype: 'police' }), badge, rng, this.#hello);
  }

  /** An officer of the city who happens to stand near. */
  #recruit(s: Scene): Officer | null {
    const { services } = this.#ctx, busy = new Set([...this.units()].map((u) => (u as Officer).npc));
    const near = services.get('entities').nearest(s.player.position, 70, (e) => e.kind === 'npc' && e.alive && e.tags.has('police') && !e.tags.has('driver') && !busy.has(e as Npc));
    return near ? new Officer(this.#ctx, near as Npc, 'street', this.#rng, true) : null;
  }

  /** In front of the camera and nothing in between. */
  readonly #seen = (x: number, y: number, z: number): boolean => {
    const { services } = this.#ctx, camera = services.tryGet('camera');
    if (!camera) return false;
    const { origin: o, direction: d } = camera.aimRay(), dx = x - o.x, dy = y + 1.4 - o.y, dz = z - o.z, l = Math.hypot(dx, dy, dz);
    if (l > 200 || (dx * d.x + dz * d.z) / l < 0.45) return false;
    return !services.get('physics').raycast(o, { x: dx / l, y: dy / l, z: dz / l }, l - 1, { layers: ['terrain', 'static'] });
  };

  #water(at: { x: number; z: number }, wet: (x: number, z: number) => boolean): [number, number] | null {
    for (let i = 0; i < 40; i++) {
      const a = this.#rng.range(0, Math.PI * 2), r = this.#rng.range(150, 320), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (wet(x, z) && wet(x + 14, z) && wet(x - 14, z) && wet(x, z + 14) && wet(x, z - 14)) return [x, z];
    }
    return null;
  }

  leave(): void {
    for (const p of this.posts) {
      p.unit?.leave();
      p.off = true;
    }
  }

  dispose(): void {
    for (const u of [...this.units()]) u.dispose();
    this.#tidy(this.#ctx.services.get('player').position, 0);
    this.posts.length = 0;
  }

  /** For the everyday patrols, which become units when something happens. */
  place(at: { x: number; z: number }, near: number, far: number): { position: Vec3; yaw: number } | null {
    const roads = this.#ctx.services.tryGet('roads');
    return roads ? laneTowards(roads, at, near, far, this.#rng, this.#seen) : null;
  }
}
