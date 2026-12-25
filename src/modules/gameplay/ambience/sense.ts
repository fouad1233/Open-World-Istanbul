/** Looks around the listener twice a second: fills a `Place` and remembers where each kind of sound comes from. */
import type { GameContext, PoiRecord, Point3, WorldService } from '@contracts';
import '@contracts/ext/environment.ts';
import { hash2 } from '@core/math/rng.ts';
import { emptyPlace, seasonOf, type Place } from './place.ts';
import type { Source } from './rules.ts';

/** Beşiktaş, Fenerbahçe and Galatasaray. */
const STADIUMS: ReadonlyArray<readonly [number, number]> = [[41.0392, 28.9946], [40.9877, 29.0369], [41.1033, 28.9911]];
const DIRECTIONS = 8;
const CHURCH = /kilise|church|aya |ayia|agia|surp|saint|santa|san |sinagog/i;
const MAJOR: Readonly<Record<string, number>> = { motorway: 1, trunk: 1, primary: 0.95, secondary: 0.75, tertiary: 0.55, residential: 0.25, living: 0.1, service: 0.1, busway: 0.6 };
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export class Sense {
  readonly place: Place = emptyPlace();
  readonly #ctx: GameContext;
  readonly #ears: Point3 = { x: 0, y: 0, z: 0 };
  /** Offsets from the ears towards the thing that sounds. */
  readonly #at = new Map<Source, Point3[]>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get ears(): Point3 {
    const { services } = this.#ctx, p = services.tryGet('render')?.camera.position ?? services.tryGet('player')?.position;
    if (p) {
      this.#ears.x = p.x;
      this.#ears.y = p.y;
      this.#ears.z = p.z;
    }
    return this.#ears;
  }

  /** Offset from the ears for one voice; undefined = no direction. */
  where(source: Source, random: () => number): Point3 | undefined {
    if (source === 'head') return undefined;
    const list = this.#at.get(source);
    if (list?.length) return { ...list[Math.floor(random() * list.length)]! };
    const a = random() * Math.PI * 2, d = source === 'sky' || source === 'far' ? 30 : 12;
    return { x: Math.sin(a) * d, y: source === 'sky' ? 18 : 0, z: Math.cos(a) * d };
  }

  look(): void {
    const { services } = this.#ctx, world = services.get('world'), env = services.tryGet('environment'), p = this.place, { x, y, z } = this.ears;
    this.#at.clear();
    p.hour = env?.timeOfDay ?? 12;
    p.day = env?.day ?? 0;
    p.snow = env?.snow ?? 0;
    p.season = seasonOf(p.day, p.snow);
    const weather = env?.weather ?? 'clear';
    p.rain = env?.rain ?? (weather === 'rain' ? 0.65 : weather === 'storm' ? 1 : 0);
    p.fog = weather === 'fog';
    p.wind = env ? Math.hypot(env.wind.x, env.wind.z) : 3;
    p.indoors = (services.tryGet('interiors')?.current ?? null) !== null;
    p.altitude = world.groundHeight(x, z);
    p.height = y - p.altitude;
    const district = world.districtAt(x, z);
    const busy = district?.life.pedestrians ?? 0.8, motor = district?.life.traffic ?? 0.8;

    this.#shops(world, p, x, z, busy);
    this.#road(p, x, z, motor, busy);
    this.#around(world, p, x, z);

    let people = 0;
    for (const n of services.tryGet('npcs')?.all ?? []) people += (n.position.x - x) ** 2 + (n.position.z - z) ** 2 < 900 ? 1 : 0;
    p.people = clamp01(Math.max(people / 14, p.shops * busy * 0.8));
    // A building site in one block of 250 m out of fourteen.
    p.construction = hash2(Math.floor(x / 250), Math.floor(z / 250), 41) < 0.07 ? 0.8 : 0;
    this.#rail(p, x, z);

    p.stadium = Infinity;
    for (const at of STADIUMS) {
      const s = world.toLocal(at), d = Math.hypot(s.x - x, s.z - z);
      if (d >= p.stadium) continue;
      p.stadium = d;
      this.#at.set('stadium', [{ x: ((s.x - x) / (d || 1)) * 60, y: 10, z: ((s.z - z) / (d || 1)) * 60 }]);
    }
  }

  #offsets(source: Source, pois: ReadonlyArray<PoiRecord>, x: number, z: number): void {
    if (pois.length) this.#at.set(source, pois.slice(0, 6).map((q) => ({ x: q.x - x, y: 0, z: q.z - z })));
  }

  #shops(world: WorldService, p: Place, x: number, z: number, busy: number): void {
    const near = world.poisNear(x, z, 55);
    const shops = near.filter((q) => q.type.startsWith('shop.'));
    const cafes = near.filter((q) => q.type === 'amenity.cafe' || q.type === 'amenity.restaurant');
    const markets = near.filter((q) => q.type === 'amenity.marketplace' || q.type === 'shop.seafood' || q.type === 'shop.greengrocer');
    p.shops = clamp01((shops.length / 14) * (0.5 + busy * 0.5));
    p.cafes = clamp01(cafes.length / 5);
    p.market = clamp01(near.some((q) => q.type === 'amenity.marketplace') ? 1 : (markets.length - 1) / 3);
    this.#offsets('shops', markets.length ? markets : cafes.length ? cafes : shops, x, z);
    const worship = world.poisNear(x, z, 300, ['amenity.place_of_worship']);
    const distance = (q: PoiRecord): number => Math.hypot(q.x - x, q.z - z);
    const church = worship.filter((q) => CHURCH.test(q.name ?? '')), mosque = worship.filter((q) => !CHURCH.test(q.name ?? ''));
    p.church = Math.min(Infinity, ...church.map(distance));
    p.mosque = Math.min(Infinity, ...mosque.map(distance));
    this.#offsets('church', church.slice(0, 1), x, z);
    this.#offsets('mosque', mosque.slice(0, 1), x, z);
  }

  #road(p: Place, x: number, z: number, motor: number, busy: number): void {
    const roads = this.#ctx.services.tryGet('roads');
    let best = 0, quiet = false, towards: Point3 | null = null;
    for (const id of roads?.edgesNear(x, z, 90) ?? []) {
      const e = roads!.edge(id);
      if (e.tunnel) continue;
      let d = Infinity, q = e.points[0]!;
      for (const point of e.points) {
        const here = Math.hypot(point[0] - x, point[2] - z);
        if (here < d) [d, q] = [here, point];
      }
      const loud = (MAJOR[e.class] ?? 0) * clamp01(1.15 - d / 100);
      if (d < 30 && (e.class === 'residential' || e.class === 'living')) quiet = true;
      if (loud <= best) continue;
      best = loud;
      towards = { x: q[0] - x, y: 0, z: q[2] - z };
    }
    p.traffic = clamp01(best * motor * 1.1 + (best > 0 ? 0.08 : 0));
    p.back = quiet ? clamp01((1 - p.traffic * 1.6) * (1 - p.shops) * (0.6 + 0.4 * busy)) : 0;
    if (towards) this.#at.set('street', [towards]);
  }

  /** Water and green: rings of samples; the direction with most of it is where it sounds from. */
  #around(world: WorldService, p: Place, x: number, z: number): void {
    const water: Point3[] = [], green: Point3[] = [];
    let wet = 0, park = 0;
    for (const [ring, weight] of [[18, 3], [55, 2], [130, 1]] as const) {
      for (let i = 0; i < DIRECTIONS; i++) {
        const a = (i / DIRECTIONS) * Math.PI * 2, dx = Math.sin(a) * ring, dz = Math.cos(a) * ring;
        if (world.isWater(x + dx, z + dz)) {
          wet += weight;
          water.push({ x: dx, y: -1, z: dz });
        } else if (ring < 100 && world.surfaceType(x + dx, z + dz) === 'grass') {
          park += weight;
          green.push({ x: dx, y: 3, z: dz });
        }
      }
    }
    p.water = clamp01(wet / (DIRECTIONS * 1.8));
    p.green = clamp01(park / (DIRECTIONS * 2.5));
    if (water.length) this.#at.set('water', water);
    if (green.length) this.#at.set('green', green);
  }

  #rail(p: Place, x: number, z: number): void {
    const rails = this.#ctx.services.tryGet('rails'), stop = rails?.nearestStation(x, z);
    const kind = stop ? rails!.lines.get(stop.line)?.kind : undefined;
    p.tram = stop && (kind === 'tram' || kind === 'nostalgic-tram') ? stop.distance : Infinity;
  }
}
