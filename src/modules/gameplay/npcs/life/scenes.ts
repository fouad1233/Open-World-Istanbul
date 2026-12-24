import type { GameContext, Point3, Vec3 } from '@contracts';
import '@contracts/ext/animals.ts';
import { hash2, SeededRng, TAU } from '@core';
import type { Person } from '../body/person.ts';
import { start } from '../mind/task.ts';
import { Station } from '../mind/tasks/act.ts';
import { Wait } from '../mind/tasks/walk.ts';
import { CELL, CLUTTER, roomOf } from '../nav/cells.ts';
import { Ball, Play } from './ball.ts';
import type { Cast } from './cast.ts';
import type { City } from './city.ts';
import type { Crowd } from './crowd.ts';
import type { Moment } from './density.ts';
import type { Block, Population } from './population.ts';

interface Stage { city: City; block: Block; rng: SeededRng; put(who: string, x: number, z: number, yaw: number, activity: string, hold?: string | null): Person | null; own(free: () => void): void }

/** A small story that somebody stages in a square: who, where, and how likely it is there at this hour. */
interface Scene {
  id: string;
  /** 0..1, share of the suitable squares that have it. */
  chance(b: Block, m: Moment): number;
  /** Metres of free ground around the middle. */
  room: number;
  /** Places of its own instead of a free spot in the square. */
  build(s: Stage, x: number, z: number): void;
}

const between = (h: number, a: number, b: number): boolean => (a < b ? h >= a && h < b : h >= a || h < b);
const facing = (x: number, z: number, tx: number, tz: number): number => Math.atan2(x - tx, z - tz);
const dry = (m: Moment): number => (m.rain > 0.2 ? 0 : 1);
const free = (m: Moment): boolean => m.weekday === 0 || m.weekday === 6;

/** Stands in half a ring and looks at the middle. */
function audience(s: Stage, x: number, z: number, yaw: number, count: number, radius: number, activities: readonly string[]): void {
  for (let i = 0; i < count; i++) {
    const a = yaw + (count > 1 ? (i / (count - 1) - 0.5) * 2.5 : 0) + s.rng.range(-0.1, 0.1), r = radius + (i % 3 === 2 ? 1 : 0) + s.rng.range(-0.2, 0.3), px = x - Math.sin(a) * r, pz = z - Math.cos(a) * r;
    s.put(s.rng.weighted({ 'local-man': 3, 'local-woman': 3, student: 2, tourist: s.block.district > 1.4 ? 3 : 0.4, child: 0.6 }), px, pz, facing(px, pz, x, z), s.rng.pick(activities));
  }
}

const seller = (id: string, who: string, hold: string, chance: (b: Block, m: Moment) => number): Scene => ({
  id, room: 1, chance,
  build: (s, x, z) => void s.put(who, x, z, s.rng.range(-Math.PI, Math.PI), 'sell', hold),
});

const SCENES: readonly Scene[] = [
  {
    id: 'musicians', room: 4,
    chance: (b, m) => (b.rank === 2 && b.shops > 4 && between(m.hour, 11, 0) ? 0.3 : b.water > 60 && between(m.hour, 15, 23) ? 0.12 : 0) * dry(m),
    build(s, x, z) {
      const yaw = s.rng.range(-Math.PI, Math.PI);
      s.put('musician', x, z, yaw, 'play-saz', 'saz');
      if (s.rng.chance(0.6)) s.put('musician', x + Math.cos(yaw) * 1.1, z - Math.sin(yaw) * 1.1, yaw, 'clap', null);
      audience(s, x, z, yaw, s.rng.int(4, 9), 3.2, ['listen', 'clap', 'listen', 'photo']);
    },
  },
  {
    id: 'halay', room: 5,
    chance: (b, m) => (b.plaza + b.pave > 700 && b.rank < 2 && free(m) && between(m.hour, 14, 23) ? 0.05 * dry(m) : 0),
    build(s, x, z) {
      const n = s.rng.int(7, 11), radius = Math.max(2.6, (n * 0.62) / 3.6), yaw = s.rng.range(-Math.PI, Math.PI);
      for (let i = 0; i < n; i++) {
        const a = yaw + (i * 0.62) / radius, px = x + Math.cos(a) * radius, pz = z - Math.sin(a) * radius;
        s.put(i === 0 ? 'local-man' : s.rng.pick(['local-man', 'local-woman', 'student']), px, pz, facing(px, pz, x, z), 'halay');
      }
      s.put('musician', x, z, yaw, 'play-saz', 'darbuka');
      audience(s, x, z, yaw - 1.4, 5, radius + 2, ['clap', 'clap', 'photo']);
    },
  },
  {
    id: 'football', room: 5,
    chance: (b, m) => (b.rank < 2 && b.shops < 8 && b.pave + b.plaza + b.green + b.edge > 700 && between(m.hour, free(m) ? 10 : 15.5, 20.5) ? 0.13 * dry(m) * (m.snow > 0.3 ? 0.3 : 1) : 0),
    build(s, x, z) {
      const ball = new Ball(s.city.map, x, z), n = s.rng.int(3, 6), kids: Person[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, px = x + Math.cos(a) * 3.6, pz = z + Math.sin(a) * 3.6, p = s.put('child', px, pz, facing(px, pz, x, z), '');
        if (p) kids.push(p);
      }
      for (const p of kids) start(p, s.city, new Play(ball, kids, { x, z }));
      s.own(() => ball.dispose());
    },
  },
  {
    id: 'gossip', room: 1.5,
    chance: (b, m) => (between(m.hour, 8.5, 21.5) ? Math.min(0.4, 0.12 + b.shops * 0.02) * (1 - m.rain * 0.7) : 0),
    build(s, x, z) {
      const old = s.block.rank === 0, n = s.rng.weighted({ two: 5, three: 3, four: 1 }), count = { two: 2, three: 3, four: 4 }[n]!, a0 = s.rng.range(0, TAU);
      const who = s.rng.pick(old ? ['elder-man', 'elder-woman', 'local-woman'] : ['local-man', 'student', 'local-woman', 'shopkeeper']);
      for (let i = 0; i < count; i++) {
        const a = a0 + (i / count) * TAU, r = 0.42 + count * 0.09, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        s.put(who, px, pz, facing(px, pz, x, z), i ? 'talk' : 'talk');
      }
    },
  },
  {
    // On the great squares people wait for each other: "Taksim'de, anıtın önünde."
    id: 'meeting', room: 2,
    chance: (b, m) => (b.plaza > 1300 && b.district > 1.4 && between(m.hour, 9, 0) ? (between(m.hour, 12, 23) ? 1 : 0.5) * dry(m) : 0),
    build(s, x, z) {
      for (let n = s.rng.int(5, 8); n > 0; n--) {
        const cx = x + s.rng.range(-26, 26), cz = z + s.rng.range(-26, 26), count = Number(s.rng.weighted({ 1: 4, 2: 4, 3: 3, 4: 2 })), a0 = s.rng.range(0, TAU);
        if (roomOf(s.city.map.cell(cx, cz)) < 2 || (s.city.map.cell(cx, cz) & 7) !== CELL.plaza) continue;
        for (let i = 0; i < count; i++) {
          const a = a0 + (i / count) * TAU, r = count > 1 ? 0.4 + count * 0.1 : 0, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
          s.put(s.rng.weighted({ student: 3, 'local-woman': 3, 'local-man': 3, tourist: s.block.district - 0.9 }), px, pz, count > 1 ? facing(px, pz, cx, cz) : a, s.rng.pick(count > 1 ? ['talk', 'talk', 'stand', 'text'] : ['text', 'phone', 'stand', 'photo']));
        }
      }
    },
  },
  {
    id: 'argument', room: 2.5, chance: (b, m) => (b.road > 300 && between(m.hour, 9, 22) ? 0.035 : 0),
    build(s, x, z) {
      s.put('local-man', x - 0.5, z, facing(x - 0.5, z, x, z), 'argue');
      s.put(s.rng.pick(['local-man', 'shopkeeper']), x + 0.5, z, facing(x + 0.5, z, x, z), 'argue');
      audience(s, x, z, s.rng.range(0, TAU), 3, 2.6, ['stand', 'stand', 'photo']);
    },
  },
  {
    id: 'cats', room: 1, chance: (b, m) => (b.rank < 2 && (between(m.hour, 7, 10) || between(m.hour, 17, 21)) ? 0.16 : 0),
    build(s, x, z) {
      const p = s.put(s.rng.pick(['elder-woman', 'local-woman', 'elder-man']), x, z, s.rng.range(-Math.PI, Math.PI), 'pet', null);
      if (p) s.own(feedCats(s.city, p));
    },
  },
  {
    id: 'sweeper', room: 1, chance: (b, m) => (b.pave + b.plaza > 300 && between(m.hour, 5.5, 9) ? 0.3 : 0),
    build: (s, x, z) => void s.put('street-sweeper', x, z, s.rng.range(-Math.PI, Math.PI), 'sweep', 'broom'),
  },
  {
    id: 'selfies', room: 1.5, chance: (b, m) => (b.district > 1.4 && between(m.hour, 9, 22) ? 0.55 * dry(m) : 0),
    build(s, x, z) {
      const sight = s.city.sight(x, z);
      if (!sight) return;
      // Back to the monument, arm out; the friend beside.
      const yaw = facing(sight.x, sight.z, x, z);
      s.put('tourist', x, z, yaw + s.rng.range(-0.25, 0.25), 'selfie', 'phone');
      if (s.rng.chance(0.6)) s.put('tourist', x + Math.cos(yaw) * 0.55, z - Math.sin(yaw) * 0.55, yaw, 'stand', null);
    },
  },
  seller('simit', 'simit-seller', 'simit', (b, m) => (between(m.hour, 6.5, 19) && b.shops + b.rank * 4 > 5 ? 0.14 : 0)),
  seller('mussels', 'cook', 'food-tray', (b, m) => (between(m.hour, 18, 2) && b.rank === 2 ? 0.2 : 0)),
  seller('roses', 'elder-woman', 'bouquet', (b, m) => (between(m.hour, 18, 1) && (b.rank === 2 || b.water > 40) ? 0.2 : 0)),
  seller('tissues', 'child', 'wafer', (b, m) => (between(m.hour, 11, 21) && b.shops > 8 ? 0.07 : 0)),
  seller('balloons', 'local-man', 'balloon', (b, m) => (between(m.hour, 12, 22) && b.plaza > 900 ? 0.14 * dry(m) : 0)),
  seller('umbrellas', 'local-man', 'umbrella', (b, m) => (m.rain > 0.3 && b.shops > 6 ? 0.45 : 0)),
];

/** A handful of food every minute; the cats of the `animals` module come by themselves. */
function feedCats(city: City, p: Person): () => void {
  const timer = { at: city.now + 4 };
  feeders.set(p, timer);
  return () => feeders.delete(p);
}
const feeders = new Map<Person, { at: number }>();

interface Running { people: Set<Person>; block: number; period: number; offs: Array<() => void> }

/** Chooses, builds and clears scenes; also the queues at stops, the anglers and the shopkeepers with their brooms. */
export class Scenes {
  readonly running = new Map<string, Running>();
  readonly #ctx: GameContext;
  readonly #city: City;
  readonly #crowd: Crowd;
  readonly #cast: Cast;
  readonly #population: Population;
  #wait = 0;

  constructor(ctx: GameContext, city: City, crowd: Crowd, cast: Cast, population: Population) {
    this.#ctx = ctx;
    this.#city = city;
    this.#crowd = crowd;
    this.#cast = cast;
    this.#population = population;
  }

  update(dt: number, focus: Readonly<Point3>): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 0.4;
    const city = this.#city;
    for (const [p, t] of feeders) if (city.now > t.at) {
      t.at = city.now + 50;
      this.#ctx.services.tryGet('animals')?.feed([p.position.x - Math.sin(p.yaw) * 0.8, p.position.y, p.position.z - Math.cos(p.yaw) * 0.8], 'cat-food');
    }
    const m = this.#population.moment, period = Math.floor(city.hour / 3) + city.weekday * 8;
    this.#clear(focus, period);
    let built = 0;
    for (const b of this.#population.list) {
      if (b.distance > 125 || built > 1 || this.#crowd.list.length > this.#population.limit * 1.35) continue;
      let used = 0;
      for (let i = 0; i < SCENES.length && used < 2; i++) {
        const scene = SCENES[i]!, id = `${scene.id}:${b.key}`;
        if (hash2(b.key, i, 911 + period) > scene.chance(b, m) * Math.min(1, this.#population.density)) continue;
        used++;
        if (this.running.has(id)) continue;
        const rng = new SeededRng(`${id}:${period}`), at = this.#place(b, rng, scene.room);
        const r: Running = { people: new Set(), block: b.key, period, offs: [] };
        this.running.set(id, r);
        if (!at) continue;
        built++;
        scene.build(this.#stage(b, rng, r), at.x, at.z);
      }
      if (this.#fixtures(b, m, period)) built++;
    }
  }

  #stage(block: Block, rng: SeededRng, r: Running): Stage {
    const city = this.#city, world = this.#ctx.services.get('world');
    return {
      city, block, rng,
      own: (f) => void r.offs.push(f),
      put: (who, x, z, yaw, activity, hold) => {
        if (!city.map.free(x, z)) return null;
        const y = world.surfaceHeight(x, z, world.isWater(x, z) ? Infinity : world.groundHeight(x, z) + 1.5), position: Vec3 = [x, y, z], p = this.#crowd.add(this.#cast.kin(who), position, yaw, Math.floor(rng.next() * 2 ** 31), { tags: ['scene', ...(who === 'child' && activity === '' ? ['kid'] : [])] });
        p.persistent = true;
        if (activity) start(p, city, new Station(activity, { position, yaw }, rng.next()));
        if (hold !== undefined) {
          p.carries = hold;
          p.umbrella = false;
          p.hold(hold);
        }
        r.people.add(p);
        return p;
      },
    };
  }

  /** A free place that is not on the way of everybody. */
  #place(b: Block, rng: SeededRng, room: number): { x: number; z: number } | null {
    for (let k = 0; k < 26; k++) {
      const x = b.x + rng.range(-28, 28), z = b.z + rng.range(-28, 28), c = this.#city.map.cell(x, z), kind = c & 7;
      if (c & CLUTTER || roomOf(c) < Math.min(7, room) || (kind !== CELL.plaza && kind !== CELL.pave && !(kind === CELL.green && room > 3))) continue;
      let level = true;
      for (let a = 0; a < 6 && level; a++) {
        const q = this.#city.map.cell(x + Math.cos(a) * room, z + Math.sin(a) * room) & 7;
        level = q !== CELL.blocked && q !== CELL.road;
      }
      if (level) return { x, z };
    }
    return null;
  }

  /** People who belong to things of the map: anglers at railings, queues at stops, shopkeepers before their doors. */
  #fixtures(b: Block, m: Moment, period: number): boolean {
    const id = `fixtures:${b.key}`, old = this.running.get(id);
    if (old) return false;
    const rng = new SeededRng(`${id}:${period}`), r: Running = { people: new Set(), block: b.key, period, offs: [] }, s = this.#stage(b, rng, r), world = this.#ctx.services.get('world'), city = this.#city;
    this.running.set(id, r);
    if (b.water > 8 && m.rain < 0.6) this.#anglers(s, b, m);
    for (const poi of world.poisNear(b.x, b.z, 45)) {
      if (Math.abs(poi.x - b.x) > 32 || Math.abs(poi.z - b.z) > 32) continue;
      const stop = poi.type === 'highway.bus_stop' || poi.type === 'railway.tram_stop' || poi.type === 'amenity.taxi';
      if (stop && between(m.hour, 6, 24)) {
        const n = Math.round(rng.range(0.5, 5) * (between(m.hour, 7, 10) || between(m.hour, 17, 20) ? 1.6 : 0.8) * Math.min(1.5, b.district));
        for (let i = 0; i < n; i++) {
          const at = city.map.snap(poi.x + rng.range(-3.2, 3.2), poi.z + rng.range(-2, 2), 4);
          if (!at) continue;
          const yaw = poi.yaw + rng.range(-0.5, 0.5), p = s.put(rng.weighted({ 'local-man': 4, 'local-woman': 4, student: 3, 'elder-woman': 1, 'office-worker': 2 }), at.x, at.z, yaw, '');
          if (p) start(p, city, new Wait({ ...at, yaw }, rng.weighted({ stand: 5, text: 4, phone: 1.5 }), rng.next()));
        }
      } else if (/^shop\.|amenity\.(cafe|restaurant)/.test(poi.type) && rng.chance(between(m.hour, 7, 9.5) ? 0.22 : between(m.hour, 9.5, 21) ? 0.05 : 0)) {
        const at = city.map.snap(poi.x - Math.sin(poi.yaw) * 1.5, poi.z - Math.cos(poi.yaw) * 1.5, 2);
        const morning = m.hour < 10;
        if (at) s.put('shopkeeper', at.x, at.z, poi.yaw + rng.range(-0.4, 0.4), morning ? 'sweep' : rng.pick(['tea', 'stand', 'text']), morning ? 'broom' : undefined);
      }
    }
    return r.people.size > 0;
  }

  /** Shoulder to shoulder on the bridge, here and there along the quays. */
  #anglers(s: Stage, b: Block, m: Moment): void {
    const sheet = this.#city.map.sheet(b.x, b.z);
    if (!sheet) return;
    const { waterside: w } = sheet.grid, ox = sheet.tx * 512, oz = sheet.tz * 512, last: Array<[number, number]> = [], hours = between(m.hour, 5, 23) ? 1 : 0.35;
    for (let i = 0; i < w.length; i += 4) {
      const x = ox + w[i]!, z = oz + w[i + 1]!;
      if (Math.abs(x - b.x) > 32 || Math.abs(z - b.z) > 32 || !s.rng.chance((w[i + 3] ? 0.3 : 0.03) * hours)) continue;
      if (last.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.5) || last.length > 9) continue;
      last.push([x, z]);
      const yaw = this.#outwards(x, z, w[i + 2]!), p = s.put('fisherman', x, z, yaw, 'fish', 'fishing-rod');
      if (p && s.rng.chance(0.12)) s.put('elder-man', x + Math.sin(yaw) * 0.9 + Math.cos(yaw) * 0.5, z + Math.cos(yaw) * 0.9 - Math.sin(yaw) * 0.5, yaw + 0.5, 'talk');
    }
  }

  /** The raster knows four directions, a railing has any: straight away from the pavement around. */
  #outwards(x: number, z: number, yaw: number): number {
    let sx = 0, sz = 0;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (!(this.#city.map.cell(x + i, z + j) & 7)) {
      sx += i;
      sz += j;
    }
    return sx || sz ? Math.atan2(-sx, -sz) : yaw;
  }

  #clear(focus: Readonly<Point3>, period: number): void {
    for (const [id, r] of this.running) {
      const b = this.#population.blocks.get(r.block), d = b ? Math.hypot(b.x - focus.x, b.z - focus.z) : Infinity;
      if (d < 190 && r.period === period) continue;
      if (d < 190 && [...r.people].some((p) => !this.#population.hidden(p.position.x, p.position.y, p.position.z))) continue;
      this.#end(id, r);
    }
  }

  #end(id: string, r: Running): void {
    this.running.delete(id);
    for (const f of r.offs) f();
    for (const p of r.people) this.#crowd.vanish(p);
  }

  forget(p: Person): void {
    for (const r of this.running.values()) r.people.delete(p);
  }

  dispose(): void {
    for (const [id, r] of this.running) this.#end(id, r);
  }
}

