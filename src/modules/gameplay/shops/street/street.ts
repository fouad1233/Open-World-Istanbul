import type { DistrictManifest, GameContext, ShopType, TileKey, TileLayer, TilePoi, TileView, Unsubscribe, WorldService } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import '@contracts/ext/spots.ts';
import { hash2 } from '@core/math/rng.ts';
import type { Names } from '../naming.ts';
import { CUSTOMER, stallPlace, type Ground } from './placement.ts';
import { PropBox } from './props.ts';
import { Stall } from './stall.ts';

const STALLS_PER_TILE = 12, STALL_RADIUS = 0.95;
/** Carts of others are looked for this far, and forgotten beyond the second number. */
const ADOPT = 90, FORGET = 130;
/** Special shops are worth a trip and always on the map; of the others only some. */
const RARE = new Set(['dealer', 'garage', 'weapon', 'marina', 'clothes']);
const BLIPS_PER_TILE = 14;

export interface StreetHost {
  names: Names;
  types: ReadonlyMap<string, ShopType>;
  /** The way in for the player. */
  offer(site: ShopSite, type: ShopType, stall: Stall | null): Unsubscribe;
}

/** All shops of the loaded tiles: doors, and the sellers on the pavement. */
export class Street {
  readonly sites = new Map<TileKey, ShopSite[]>();
  readonly stalls = new Set<Stall>();
  readonly #ctx: GameContext;
  readonly #host: StreetHost;
  readonly #props: PropBox;
  /** Carts that `street-props` or a district file has put on the pavement. */
  readonly #adopted = new Map<string, { stall: Stall; x: number; z: number; off: Unsubscribe }>();
  readonly #byProp: ReadonlyMap<string, ShopType>;

  constructor(ctx: GameContext, host: StreetHost) {
    this.#ctx = ctx;
    this.#host = host;
    this.#props = new PropBox(ctx);
    this.#byProp = new Map([...host.types.values()].flatMap((t) => (t.stall?.props ?? []).map((p) => [p, t] as const)));
  }

  layer(world: WorldService): TileLayer {
    return { id: 'shops', levels: ['near'], order: 60, build: (tile) => this.#build(world, tile) };
  }

  async #build(world: WorldService, tile: TileView): Promise<void> {
    const { data } = tile, { names } = this.#host, sites: ShopSite[] = [], ground = this.#ground(world);
    this.sites.set(tile.key, sites);
    tile.onDispose(() => this.sites.delete(tile.key));
    const doors: Array<{ site: ShopSite; type: ShopType; poi: TilePoi }> = [];
    for (const poi of data.pois) {
      const card = names.identify(poi), type = card && this.#host.types.get(card.type);
      if (!card || !type) continue;
      const site: ShopSite = { ...card, id: `p${poi.id}`, position: [poi.x - Math.sin(poi.yaw) * 0.3, 0, poi.z - Math.cos(poi.yaw) * 0.3], yaw: poi.yaw };
      doors.push({ site, type, poi });
    }
    for (const place of this.#places(world, data.x, data.z)) {
      // A named shop of the district file takes over the place of the map next to it.
      const near = doors.find((d) => d.type.id === place.site.type && Math.hypot(d.site.position[0] - place.site.position[0], d.site.position[2] - place.site.position[2]) < 14);
      if (near) near.site.name = place.site.name;
      else doors.push({ site: place.site, type: place.type, poi: { building: -1 } as TilePoi });
    }
    for (let i = 0; i < doors.length; i += 40) await this.#main(tile, () => {
      for (const { site, type } of doors.slice(i, i + 40)) {
        (site.position as [number, number, number])[1] = world.surfaceHeight(site.position[0], site.position[2]);
        sites.push(site);
        tile.onDispose(this.#host.offer(site, type, null));
      }
      this.#blips(tile, doors.slice(i, i + 40), i);
    });
    // Whatever already stands on the pavement keeps its place.
    const taken: Array<readonly [number, number, number]> = doors.map(({ site: { position: [x, , z] } }) => [x, z, 1.5]);
    const free = (radius: number) => (x: number, z: number): boolean => taken.every(([tx, tz, r]) => Math.hypot(tx - x, tz - z) > r + radius);
    await this.#stalls(tile, ground, sites, taken, free);
  }

  #main<T>(tile: TileView, task: () => T): Promise<T> {
    const jobs = this.#ctx.services.tryGet('jobs');
    return jobs ? jobs.main(task, { priority: 2, signal: tile.signal }) : Promise.resolve(task());
  }

  #ground(world: WorldService): Ground {
    const roads = this.#ctx.services.tryGet('roads');
    return {
      isInsideBuilding: (x, z) => world.isInsideBuilding(x, z), isWater: (x, z) => world.isWater(x, z), surfaceType: (x, z) => world.surfaceType(x, z), surfaceHeight: (x, z) => world.surfaceHeight(x, z),
      roadside(x, z) {
        const hit = roads?.nearest(x, z, { mode: 'car', maxDistance: 20 });
        return hit ? hit.distance - hit.edge.width / 2 : 20;
      },
    };
  }

  async #stalls(tile: TileView, ground: Ground, sites: ShopSite[], taken: Array<readonly [number, number, number]>, free: (r: number) => (x: number, z: number) => boolean): Promise<void> {
    const types = [...this.#host.types.values()].filter((t) => t.stall), { data } = tile;
    let left = STALLS_PER_TILE;
    for (const poi of data.pois) for (const [k, type] of types.entries()) {
      const plan = type.stall!, chance = plan.near[poi.type];
      if (!chance || left <= 0 || hash2(poi.id, k, 21) > chance) continue;
      const r = hash2(poi.id, k, 22), prop = plan.props[Math.floor(hash2(poi.id, k, 23) * plan.props.length)]!, wide = /^stall-|juice|souvenir|lamp/.test(prop) ? 1.4 : STALL_RADIUS;
      const at = await this.#main(tile, () => stallPlace(ground, poi.x, poi.z, r, wide, free(wide)));
      if (!at || at.x < data.x || at.z < data.z || at.x >= data.x + 512 || at.z >= data.z + 512) continue;
      const model = await this.#props.load(prop, 0).catch(() => null);
      if (tile.signal.aborted) return;
      if (!model) continue;
      left--;
      // The cart, and the pavement in front of it: no other cart may bar the way to the counter.
      taken.push([at.x, at.z, wide + 0.4], [at.x - Math.sin(at.yaw) * CUSTOMER, at.z - Math.cos(at.yaw) * CUSTOMER, 0.6]);
      const key = `s${poi.id}.${type.id}`, front = 0.55;
      const site: ShopSite = { ...this.#host.names.invent(type.id, key), id: key, position: [at.x - Math.sin(at.yaw) * front, at.y, at.z - Math.cos(at.yaw) * front], yaw: at.yaw };
      this.#addStall(tile, sites, new Stall(this.#ctx, type, site, at, { key: this.#props.key(prop, 0), data: model }), type);
    }
  }

  #addStall(tile: TileView, sites: ShopSite[], stall: Stall, type: ShopType): void {
    sites.push(stall.site);
    this.stalls.add(stall);
    const off = this.#host.offer(stall.site, type, stall);
    tile.onDispose(() => {
      off();
      this.stalls.delete(stall);
      stall.dispose();
    });
  }

  #blips(tile: TileView, doors: ReadonlyArray<{ site: ShopSite; type: ShopType }>, from: number): void {
    const map = this.#ctx.services.tryGet('map');
    if (!map) return;
    for (const [i, { site, type }] of doors.entries()) {
      const icon = type.blip ?? 'shop', rare = RARE.has(icon);
      if (!rare && (from + i) % Math.max(1, Math.round(tile.data.pois.length / BLIPS_PER_TILE / 2))) continue;
      const [x, y, z] = site.position;
      tile.onDispose(map.addBlip({ position: { x, y, z }, icon, color: type.sign.background, label: { tr: `${site.name} (${type.name.tr})`, en: `${site.name} (${type.name.en})` }, show: rare ? 'both' : 'map' }));
    }
  }

  /** Shops of this tile that a district file names. */
  #places(world: WorldService, tx: number, tz: number): Array<{ site: ShopSite; type: ShopType }> {
    const { types, names } = this.#host, out: Array<{ site: ShopSite; type: ShopType }> = [], districts: Iterable<DistrictManifest> = world.districts.values();
    for (const d of districts) for (const place of d.places ?? []) {
      const type = place.shop ? types.get(place.shop) : undefined, p = world.toLocal(place.at);
      // Behind a door with a room the `interiors` module sells.
      if (!type || place.interior || p.x < tx || p.z < tz || p.x >= tx + 512 || p.z >= tz + 512) continue;
      const id = `${d.id}/${place.id}`;
      out.push({ type, site: { ...names.invent(type.id, id), name: place.name.tr, id, position: [p.x, 0, p.z], yaw: (-(place.headingDeg ?? 0) * Math.PI) / 180 } });
    }
    return out;
  }

  /** Gives every announced counter with a known cart its seller and its goods. Once in a while. */
  adopt(at: { x: number; z: number }): void {
    const spots = this.#ctx.services.tryGet('spots'), seen = new Set<string>();
    for (const spot of spots?.near(at.x, at.z, ADOPT, 'counter') ?? []) {
      const tag = spot.tags?.find((t) => this.#byProp.has(t)), type = tag && this.#byProp.get(tag);
      if (!type) continue;
      const [x, y, z] = spot.position, key = `a${Math.round(x)}_${Math.round(z)}`;
      seen.add(key);
      if (this.#adopted.has(key)) continue;
      // Wide stalls have two places at the counter.
      const twin = [...this.#adopted].find(([, a]) => Math.hypot(a.x - x, a.z - z) < 1.7);
      if (twin) {
        seen.add(twin[0]);
        continue;
      }
      const fx = -Math.sin(spot.yaw), fz = -Math.cos(spot.yaw), yaw = spot.yaw + Math.PI;
      const site: ShopSite = { ...this.#host.names.invent(type.id, key), id: key, position: [x + fx * 0.5, y, z + fz * 0.5], yaw };
      const stall = new Stall(this.#ctx, type, site, { x: x + fx * 1.05, y, z: z + fz * 1.05, yaw }, null);
      this.stalls.add(stall);
      this.#adopted.set(key, { stall, x, z, off: this.#host.offer(site, type, stall) });
    }
    for (const [key, a] of this.#adopted) {
      const d = Math.hypot(a.x - at.x, a.z - at.z);
      if (d > FORGET || (d < ADOPT - 5 && !seen.has(key))) this.#drop(key);
    }
  }

  #drop(key: string): void {
    const a = this.#adopted.get(key);
    if (!a) return;
    this.#adopted.delete(key);
    this.stalls.delete(a.stall);
    a.off();
    a.stall.dispose();
  }

  nearest(at: { x: number; z: number }, radius: number, filter?: (site: ShopSite) => boolean): ShopSite | null {
    let best: ShopSite | null = null, reach = radius;
    const adopted = [...this.#adopted.values()].map((a) => a.stall.site);
    for (const list of [...this.sites.values(), adopted]) for (const site of list) {
      const d = Math.hypot(site.position[0] - at.x, site.position[2] - at.z);
      if (d < reach && (!filter || filter(site))) {
        best = site;
        reach = d;
      }
    }
    return best;
  }

  dispose(): void {
    for (const key of [...this.#adopted.keys()]) this.#drop(key);
  }
}
