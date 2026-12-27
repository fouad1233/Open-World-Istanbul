import type { EntityRef, GameContext, LocalText, Rng, RoadGraphService, Vec3 } from '@contracts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/npcs.ts';
import '@contracts/ext/player.ts';
import '@contracts/ext/roads.ts';
import type { SpotService } from '@contracts/ext/spots.ts';
import type { CrowdHash } from '../body/crowd-hash.ts';
import type { Person } from '../body/person.ts';
import type { Mover, Stranger, Street } from '../mind/street.ts';
import { FootMap } from '../nav/foot-map.ts';
import { PathFinder } from '../nav/path.ts';
import { Routes } from '../nav/routes.ts';
import type { LineBook } from '../talk/line-book.ts';
import { remarksOn } from '../talk/looks.ts';

const REACH = 90, REFRESH = 0.12;
/** Milliseconds a frame may spend on finding ways. */
const SEARCH = 0.7;
const SHOPS = /^(shop\.|amenity\.(cafe|restaurant|fast_food|bar|pharmacy|bank))/;

/** The real city behind the interface that minds see. */
export class City implements Street {
  readonly map = new FootMap();
  readonly finder = new PathFinder(this.map);
  readonly routes: Routes;
  readonly rng: Rng;
  readonly spots: SpotService | undefined;
  readonly roads: RoadGraphService | undefined;
  readonly movers: Mover[] = [];
  now = 0;
  hour = 12;
  weekday = 1;
  month = 6;
  rain = 0;
  snow = 0;
  night = 0;
  player: Stranger | null = null;
  suspect: EntityRef | null = null;
  remarked = -1e9;
  vanish: (p: Person) => void = () => {};
  giveUp: (p: Person) => void = () => {};
  searched = 0;
  readonly #ctx: GameContext;
  readonly #hash: CrowdHash;
  readonly #book: LineBook;
  readonly #pool: Mover[] = [];
  readonly #me: { -readonly [K in keyof Stranger]: Stranger[K] };
  readonly #sights: Array<{ x: number; z: number; r: number }>;
  #wait = 0;

  constructor(ctx: GameContext, hash: CrowdHash, book: LineBook) {
    const { services } = ctx, world = services.get('world');
    this.#ctx = ctx;
    this.#hash = hash;
    this.#book = book;
    this.rng = ctx.rng('npcs');
    this.roads = services.tryGet('roads');
    this.spots = services.tryGet('spots');
    this.routes = new Routes(this.map, this.roads);
    const zero = { x: 0, y: 0, z: 0 };
    this.#me = { position: zero, velocity: zero, yaw: 0, speed: 0, onFoot: true, armed: false, aims: false };
    this.#sights = [...world.districts.values()].flatMap((d) => d.landmarks.map((l) => ({ ...world.toLocal(l.at), r: Math.min(260, 60 + (l.height ?? 10) * 2.4) })));
  }

  get busy(): boolean {
    return this.searched > SEARCH;
  }

  update(dt: number, at: { x: number; z: number }): void {
    this.now += dt;
    this.searched = 0;
    const { services } = this.#ctx, player = services.tryGet('player'), combat = services.tryGet('combat');
    if (player) {
      const m = this.#me, kind = combat?.current?.def.kind;
      m.position = player.position;
      m.velocity = player.velocity;
      m.yaw = player.yaw;
      m.speed = Math.hypot(player.velocity.x, player.velocity.z);
      m.onFoot = !player.vehicle && player.mode !== 'dead';
      m.armed = m.onFoot && kind !== undefined && kind !== 'thrown';
      m.aims = m.armed && (services.tryGet('camera')?.mode === 'aim' || services.tryGet('input')?.down('aim') === true);
      this.player = m;
      this.suspect = player;
    }
    if ((this.#wait -= dt) > 0) return;
    this.#wait = REFRESH;
    const env = services.tryGet('environment');
    if (env) {
      this.hour = env.timeOfDay;
      this.rain = env.rain ?? (env.weather === 'rain' || env.weather === 'storm' ? 0.8 : 0);
      this.snow = env.snow;
      this.night = env.night;
      const d = env.date;
      this.weekday = d ? new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay() : (env.day + 1) % 7;
      this.month = d?.month ?? 6;
    }
    this.movers.length = 0;
    for (const v of services.tryGet('vehicles')?.all ?? []) {
      const { x, y, z } = v.position;
      if (Math.abs(x - at.x) > REACH || Math.abs(z - at.z) > REACH || v.def.kind === 'boat') continue;
      const m = (this.#pool[this.movers.length] ??= {} as Mover), { velocity: u, def } = v, cls: string = def.class;
      m.x = x;
      m.y = y;
      m.z = z;
      m.vx = u.x;
      m.vz = u.z;
      m.speed = Math.hypot(u.x, u.z);
      m.yaw = v.yaw;
      m.long = def.dimensions.length / 2;
      m.wide = def.dimensions.width / 2;
      m.kind = cls.includes('bus') && cls !== 'minibus' ? 'bus' : cls === 'minibus' || cls === 'dolmus' ? 'minibus' : cls.includes('tram') ? 'tram' : 'car';
      m.player = player?.vehicle === v;
      this.movers.push(m);
    }
  }

  send(p: Person, x: number, z: number, pace = p.stride): boolean {
    if (this.busy) return false;
    const t = performance.now(), jaywalk = p.fear > 0.2 ? 1.5 : p.tags.has('elder') || p.tags.has('child') ? 14 : p.tags.has('visitor') ? 10 : 6;
    const path = this.finder.find(p.position.x, p.position.z, x, z, jaywalk);
    this.searched += performance.now() - t;
    if (!path) return false;
    p.path = path;
    p.next = 0;
    p.pace = pace;
    p.waited = p.stuck = 0;
    return true;
  }

  ground(x: number, z: number, from: number): number {
    // On a landmark there is one floor for people, however deep the terrain lies below it.
    return Math.max(this.#ctx.services.get('world').surfaceHeight(x, z, from), this.map.floors?.height(x, z) ?? -Infinity);
  }

  /** Where the feet of somebody are who comes into the world here: over water on the deck, elsewhere on the ground below a bridge. */
  stand(x: number, z: number): number {
    const world = this.#ctx.services.get('world');
    return this.ground(x, z, world.isWater(x, z) ? Infinity : world.groundHeight(x, z) + 1.5);
  }

  near(x: number, z: number, radius: number, visit: (p: Person) => void): void {
    this.#hash.near(x, z, radius, visit);
  }

  mayCross(p: Person, bx: number, bz: number): boolean {
    const { x, z } = p.position, scared = p.fear > 0.3;
    if (scared) return true;
    const d = Math.hypot(bx - x, bz - z), light = this.#ctx.services.tryGet('signals')?.crossing((x + bx) / 2, (z + bz) / 2) ?? 'none', gap = this.#gap(x, z, bx, bz, d / Math.max(1.2, p.stride * 1.2) + 0.6);
    if (light === 'walk') return gap || p.waited > 3;
    // Red: the patient wait, the rest look left and right. This is Istanbul.
    if (light !== 'none' && (p.tags.has('visitor') || p.tags.has('child') || p.tags.has('police') || p.waited < 4 + (p.id % 9) * 3)) return false;
    return gap || (light === 'none' && p.waited > 9 && this.#gap(x, z, bx, bz, 1.6));
  }

  /** No car reaches the line of the crossing within these seconds. */
  #gap(ax: number, az: number, bx: number, bz: number, seconds: number): boolean {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    for (const m of this.movers) {
      if (m.speed < 1.2) continue;
      for (let t = 0; t <= seconds; t += 0.4) {
        const x = m.x + m.vx * t, z = m.z + m.vz * t, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
        if ((x - ax - dx * k) ** 2 + (z - az - dz * k) ** 2 < (m.long + 0.8) ** 2) return false;
      }
    }
    return true;
  }

  line(p: Person, when: string): LocalText | null {
    if (when !== 'looks') return this.#book.pick(p, when, this);
    const look = this.#ctx.services.tryGet('player')?.character?.look, remarks = look ? remarksOn(look, this) : [];
    return remarks.length ? this.#book.fresh(remarks, this.now, () => p.rng.next()) : null;
  }

  sound(p: Person, id: string, volume = 1): void {
    if (p.distance > 60) return;
    this.#ctx.services.tryGet('audio')?.play(id, { position: p.position, volume, rate: p.tags.has('child') ? 1.3 : p.tags.has('female') ? 1.12 : 0.95 });
  }

  report(p: Person, about: 'weapon' | 'assault' | 'reckless' | 'panic', at: Vec3): void {
    const { services, events } = this.#ctx, suspect = services.tryGet('player') ?? null;
    events.emit('npc:called-police', { npc: p, about, at, suspect });
    if (about !== 'panic') services.tryGet('wanted')?.crime(about, { x: at[0], y: at[1], z: at[2] });
  }

  sight(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null, near = Infinity;
    for (const s of this.#sights) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < s.r && d < near) [best, near] = [s, d];
    }
    return best;
  }

  door(x: number, z: number, radius: number, rng: Rng): { x: number; z: number; yaw: number } | null {
    const doors = this.#ctx.services.get('world').poisNear(x, z, radius).filter((d) => SHOPS.test(d.type));
    return doors.length ? rng.pick(doors) : null;
  }
}
