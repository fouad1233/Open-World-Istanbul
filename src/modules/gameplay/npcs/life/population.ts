import type { GameContext, Point3, WorldService } from '@contracts';
import '@contracts/ext/npcs.ts';
import { hash2, SeededRng } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';
import { Party } from '../body/party.ts';
import type { Person } from '../body/person.ts';
import { finish } from '../mind/task.ts';
import { CELL, COUNT, COUNTS, SQUARE, SQUARES } from '../nav/cells.ts';
import type { Cast } from './cast.ts';
import { draw } from './cast.ts';
import type { City } from './city.ts';
import type { Crowd } from './crowd.ts';
import { isMatchDay, peopleIn, share, thinning, type Moment, type PlaceInfo } from './density.ts';

export interface Block extends PlaceInfo { x: number; z: number; key: number; wish: number; have: number; distance: number }

/** People live up to here; nobody appears closer than `NEAR` when the player looks. */
const RADIUS = 175, NEAR = 26, FAR = 85;
const SHOP = /^(shop\.|amenity\.(cafe|restaurant|fast_food|bar|pub|pharmacy|bank))/;

/** Keeps the streets as full as they should be, and lets people come and go where nobody looks. */
export class Population {
  readonly blocks = new Map<number, Block>();
  limit = 170;
  /** Setting of the player. */
  density = 1;
  wanted = 0;
  readonly #ctx: GameContext;
  readonly #world: WorldService;
  readonly #city: City;
  readonly #crowd: Crowd;
  readonly #cast: Cast;
  readonly #rng: SeededRng;
  #wait = 0;
  #center = { x: Infinity, z: Infinity };
  /** Seconds in which people may appear in full view: after a start or a jump over the map. */
  #fresh = 3;
  #list: Block[] = [];

  constructor(ctx: GameContext, city: City, crowd: Crowd, cast: Cast) {
    this.#ctx = ctx;
    this.#world = ctx.services.get('world');
    this.#city = city;
    this.#crowd = crowd;
    this.#cast = cast;
    this.#rng = new SeededRng('npcs.population');
  }

  get moment(): Moment {
    const { hour, weekday, rain, snow, month } = this.#city;
    return { hour, weekday, rain, snow, month };
  }

  get list(): readonly Block[] {
    return this.#list;
  }

  /** Squares of a tile are asked for once; the answer holds as long as the tile is there. */
  forget(tx: number, tz: number): void {
    for (const [key, b] of this.blocks) if (Math.floor(b.x / TILE_SIZE) === tx && Math.floor(b.z / TILE_SIZE) === tz) this.blocks.delete(key);
  }

  block(x: number, z: number): Block | null {
    const i = Math.floor(x / SQUARE), k = Math.floor(z / SQUARE), key = (i + 32768) * 65536 + k + 32768, known = this.blocks.get(key);
    if (known) return known;
    const s = this.#city.map.sheet(x, z);
    if (!s) return null;
    const at = ((((k % SQUARES) + SQUARES) % SQUARES) * SQUARES + (((i % SQUARES) + SQUARES) % SQUARES)) * COUNTS, n = s.grid.squares, cx = (i + 0.5) * SQUARE, cz = (k + 0.5) * SQUARE;
    let rank = 0;
    for (const e of this.#city.roads?.edgesNear(cx, cz, 40) ?? []) {
      const { class: c, width } = this.#city.roads!.edge(e);
      rank = Math.max(rank, c === 'pedestrian' && width > 7.5 ? 2 : c === 'primary' || c === 'secondary' || c === 'tertiary' || c === 'pedestrian' ? 1 : 0);
    }
    const b: Block = {
      x: cx, z: cz, key, wish: 0, have: 0, distance: 0, rank, district: this.#world.districtAt(cx, cz)?.life.pedestrians ?? 1,
      pave: n[at + COUNT.pave]!, plaza: n[at + COUNT.plaza]!, green: n[at + COUNT.green]!, edge: n[at + COUNT.edge]!, water: n[at + COUNT.water]!, road: n[at + COUNT.road]!,
      shops: this.#world.poisNear(cx, cz, 42).filter((p) => SHOP.test(p.type)).length,
    };
    this.blocks.set(key, b);
    return b;
  }

  update(dt: number, focus: Readonly<Point3>): void {
    // The first look only counts once there is ground to stand on.
    if (this.block(focus.x, focus.z)) this.#fresh -= dt;
    if (Math.hypot(focus.x - this.#center.x, focus.z - this.#center.z) > 90) this.#fresh = 3;
    this.#center = { x: focus.x, z: focus.z };
    if ((this.#wait -= dt) > 0) return;
    this.#wait = this.#fresh > 0 ? 0.03 : 0.25;
    this.#plan(focus);
    this.#leave(focus);
    const missing = this.#list.filter((b) => b.have < b.wish - 0.5 && b.wish > 0.3);
    if (!missing.length) return;
    for (let n = this.#fresh > 0 ? 7 : 2; n > 0 && this.#crowd.list.length < this.limit + 30; n--) {
      // The emptiest first, chance decides among them.
      const b = this.#rng.pick(missing);
      if (b.have < b.wish) this.#arrive(b, focus);
    }
  }

  #plan(focus: Readonly<Point3>): void {
    const list = this.#list, m = this.moment;
    list.length = 0;
    for (let z = focus.z - RADIUS; z <= focus.z + RADIUS; z += SQUARE) for (let x = focus.x - RADIUS; x <= focus.x + RADIUS; x += SQUARE) {
      const b = this.block(x, z);
      if (!b) continue;
      b.distance = Math.hypot(b.x - focus.x, b.z - focus.z);
      if (b.distance > RADIUS) continue;
      b.wish = peopleIn(b, m) * this.density;
      b.have = 0;
      list.push(b);
    }
    const k = thinning(list.map((b) => b.wish), list.map((b) => b.distance), this.limit);
    this.wanted = 0;
    for (const b of list) {
      b.wish *= share(b.distance, k);
      this.wanted += b.wish;
    }
    for (const p of this.#crowd.list) {
      if (p.persistent) continue;
      const b = this.block(p.position.x, p.position.z);
      if (b) b.have++;
    }
  }

  /** Out of sight, out of mind. */
  #leave(focus: Readonly<Point3>): void {
    let budget = 6;
    for (const p of this.#crowd.list) {
      if (budget <= 0) break;
      if (p.persistent || (p.party && p.party.leader !== p)) continue;
      const d = p.far(focus.x, focus.z), b = d > RADIUS + 45 ? null : this.block(p.position.x, p.position.z), much = b && b.have > b.wish * 1.35 + 1.5;
      if (d < RADIUS + 45 && !(much && d > NEAR && this.hidden(p.position.x, p.position.y, p.position.z))) continue;
      if (!p.alive && d < 90) continue;
      for (const q of p.party?.members ?? [p]) {
        this.#crowd.vanish(q);
        if (b) b.have--;
        budget--;
      }
    }
  }

  /** Behind the camera, far away, or behind a house. */
  hidden(x: number, y: number, z: number): boolean {
    const camera = this.#ctx.services.tryGet('render')?.camera, eye = camera?.position ?? this.#city.player?.position;
    if (!eye) return true;
    const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz);
    if (d > FAR + 40 || Math.abs(y - eye.y) > 60) return true;
    if (camera) {
      const e = camera.matrixWorld.elements, ahead = -(dx * e[8]! + dz * e[10]!) / (Math.hypot(e[8]!, e[10]!) * d || 1);
      if (ahead < 0.25 && d > 9) return true;
    }
    for (let s = 3; s < d - 1; s += 3) if (this.#world.isInsideBuilding(eye.x + (dx * s) / d, eye.z + (dz * s) / d)) return true;
    return false;
  }

  #arrive(b: Block, focus: Readonly<Point3>): void {
    const rng = this.#rng, city = this.#city, m = this.moment, fresh = this.#fresh > 0;
    let at: { x: number; z: number } | null = null, yaw = rng.range(-Math.PI, Math.PI), out = false;
    // Some step out of a shop, that may be seen.
    if (!fresh && rng.chance(0.4)) {
      const door = city.door(b.x, b.z, 40, rng);
      if (door && Math.hypot(door.x - focus.x, door.z - focus.z) > 12) {
        at = city.map.snap(door.x - Math.sin(door.yaw), door.z - Math.cos(door.yaw), 2.5);
        yaw = door.yaw;
        out = at !== null;
      }
    }
    for (let k = 0; k < 6 && !at; k++) {
      const x = b.x + rng.range(-32, 32), z = b.z + rng.range(-32, 32), c = city.map.cell(x, z) & 7;
      if (c === CELL.pave || c === CELL.plaza || c === CELL.edge || (c === CELL.green && b.pave + b.plaza < 60)) at = { x, z };
    }
    if (!at) return;
    const y = this.#world.surfaceHeight(at.x, at.z, this.#deck(at.x, at.z));
    if (!out && !(fresh ? Math.hypot(at.x - focus.x, at.z - focus.z) > 2.5 : Math.hypot(at.x - focus.x, at.z - focus.z) > NEAR && this.hidden(at.x, y, at.z))) return;
    const day = this.#ctx.services.tryGet('environment')?.day ?? 0, group = draw(rng, b, m, this.#world.districtAt(b.x, b.z)?.life.people ?? {}, isMatchDay(day, m.weekday, m.month));
    // One pair of officers in sight is enough.
    if (group.kind === 'patrol' && this.#crowd.list.some((p) => p.tags.has('police') && p.far(at.x, at.z) < 140)) return;
    this.group(group.who, group.kind, at.x, y, at.z, yaw, group.tags);
    b.have += group.who.length;
  }

  /** Over water people stand on the deck, elsewhere on the ground below a bridge. */
  #deck(x: number, z: number): number {
    return this.#world.isWater(x, z) ? Infinity : this.#world.groundHeight(x, z) + 1.5;
  }

  group(who: readonly string[], kind: string, x: number, y: number, z: number, yaw: number, tags: readonly string[] = []): Person[] {
    const salt = Math.floor(this.#rng.next() * 1e6), people = who.map((id, i) => {
      const at = i === 0 ? { x, z } : this.#city.map.snap(x + Math.cos(i * 2.4) * 0.9, z + Math.sin(i * 2.4) * 0.9, 2) ?? { x, z };
      return this.#crowd.add(this.#cast.kin(id), [at.x, i ? this.#world.surfaceHeight(at.x, at.z, y + 1.2) : y, at.z], yaw, Math.floor(hash2(salt, i, 77) * 2 ** 31), { tags });
    });
    if (people.length > 1 && kind !== 'alone') {
      new Party(kind as Party['kind'], people);
      for (const p of people) if (p.task) finish(p, this.#city);
      const [a, b] = people;
      // One roof for two.
      if (kind === 'couple' && a!.umbrella) {
        b!.umbrella = false;
        b!.empty();
      }
    }
    return people;
  }
}
