import { Matrix4 } from 'three/webgpu';
import type { DistrictManifest, GameContext, ShopType, TileKey, TileLayer, TilePoi, TileView, Unsubscribe, WorldService } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { hash2 } from '@core/math/rng.ts';
import type { Names } from '../naming.ts';
import { stallPlace, standsAt, terrace, type Ground, type Standing } from './placement.ts';
import { PropBox } from './props.ts';
import { Stall } from './stall.ts';

/** Tables of one tile share few looks, so they stay within a dozen draw calls. */
const LOOKS = 2, SETS_PER_TILE = 28, STALLS_PER_TILE = 12;
const STALL_RADIUS = 0.95, TABLE_RADIUS = 0.8;
/** Special shops are worth a trip and always on the map; of the others only some. */
const RARE = new Set(['dealer', 'garage', 'weapon', 'marina', 'clothes']);
const BLIPS_PER_TILE = 14;

export interface StreetHost {
  names: Names;
  types: ReadonlyMap<string, ShopType>;
  /** The way in for the player. */
  offer(site: ShopSite, type: ShopType, stall: Stall | null): Unsubscribe;
}

/** All shops of the loaded tiles: doors, stalls on the pavement, tables outside. */
export class Street {
  readonly sites = new Map<TileKey, ShopSite[]>();
  readonly stalls = new Set<Stall>();
  readonly #ctx: GameContext;
  readonly #host: StreetHost;
  readonly #props: PropBox;
  tables = 0;

  constructor(ctx: GameContext, host: StreetHost) {
    this.#ctx = ctx;
    this.#host = host;
    this.#props = new PropBox(ctx);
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
    const districts = this.#districts(world, data.x, data.z);
    for (const place of districts.places) {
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
    for (const { site, type, at, seller } of districts.stalls) {
      taken.push([at.x, at.z, 1.2]);
      this.#addStall(tile, sites, new Stall(this.#ctx, type, site, at, null, seller), type);
    }
    await this.#stalls(tile, ground, sites, taken, free);
    await this.#terraces(tile, ground, doors, taken, free);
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
      taken.push([at.x, at.z, wide + 0.4]);
      const key = `s${poi.id}.${type.id}`, front = 0.55;
      const site: ShopSite = { ...this.#host.names.invent(type.id, key), id: key, position: [at.x - Math.sin(at.yaw) * front, at.y, at.z - Math.cos(at.yaw) * front], yaw: at.yaw };
      this.#addStall(tile, sites, new Stall(this.#ctx, type, site, at, { key: this.#props.key(prop, 0), data: model }, true), type);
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

  async #terraces(tile: TileView, ground: Ground, doors: ReadonlyArray<{ site: ShopSite; type: ShopType }>, taken: Array<readonly [number, number, number]>, free: (r: number) => (x: number, z: number) => boolean): Promise<void> {
    const { services } = this.#ctx, models = services.tryGet('models'), physics = services.tryGet('physics'), spots = services.tryGet('spots'), { data } = tile;
    if (!models) return;
    const sets = new Map<string, Array<Standing & { shop: string }>>();
    let left = SETS_PER_TILE;
    for (const { site, type } of doors) {
      if (!type.outdoorSeats || !type.table || left <= 0) continue;
      const r = hash2(Math.round(site.position[0] * 4), Math.round(site.position[2] * 4), 31), garden = type.id === 'tea-garden';
      if (!garden && r > 0.7) continue;
      const found = await this.#main(tile, () => terrace(ground, { x: site.position[0], z: site.position[2], yaw: site.yaw }, Math.min(left, garden ? 4 : 2 + Math.floor(r * 2)), TABLE_RADIUS, free(TABLE_RADIUS)));
      for (const at of found) {
        left--;
        taken.push([at.x, at.z, TABLE_RADIUS + 0.2]);
        // Nobody straightens the tables with a ruler.
        const turn = at.yaw + (hash2(Math.round(at.x * 10), Math.round(at.z * 10), 32) - 0.5) * 0.35, key = `${type.table}|${Math.floor(r * 97) % LOOKS}`;
        const list = sets.get(key) ?? [];
        list.push({ ...at, yaw: turn, shop: type.id });
        sets.set(key, list);
      }
    }
    if (!sets.size) return;
    const { prop } = await import('@kit/props/index.ts');
    for (const [key, list] of sets) {
      const [id, look] = key.split('|') as [string, string], seed = Number(look) + (data.tx & 1) * LOOKS, model = await this.#props.load(id, seed).catch(() => null);
      if (tile.signal.aborted) return;
      if (!model) continue;
      await this.#main(tile, () => {
        const matrices = new Float32Array(list.length * 16), m = new Matrix4(), seats: WorldSpot[] = [];
        for (const [i, at] of list.entries()) {
          m.makeRotationY(at.yaw).setPosition(at.x - data.x, at.y, at.z - data.z).toArray(matrices, i * 16);
          const s = Math.sin(at.yaw), c = Math.cos(at.yaw);
          for (const spot of prop(id).spots ?? []) {
            const [x, y, z] = spot.position;
            seats.push({ kind: spot.kind ?? 'seat', position: [at.x + x * c + z * s, at.y + y, at.z - x * s + z * c], yaw: at.yaw + spot.yaw, pose: spot.pose, tags: ['cafe', at.shop, 'outdoor', 'chair'] });
          }
          if (physics && model.colliders.length) tile.onDispose(physics.addStatic(model.colliders, { position: [at.x, at.y, at.z], yaw: at.yaw }));
        }
        const set = models.instanced(this.#props.key(id, seed), model, matrices);
        tile.group.add(set.root);
        this.tables += list.length;
        tile.onDispose(() => {
          this.tables -= list.length;
          set.dispose();
        });
        if (spots && seats.length) tile.onDispose(spots.add(seats));
      });
    }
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

  /** What the district files say about shops of this tile. */
  #districts(world: WorldService, tx: number, tz: number): { places: Array<{ site: ShopSite; type: ShopType }>; stalls: Array<{ site: ShopSite; type: ShopType; at: Standing; seller: boolean }> } {
    const { types, names } = this.#host, inside = (p: { x: number; z: number }): boolean => p.x >= tx && p.z >= tz && p.x < tx + 512 && p.z < tz + 512;
    const places: Array<{ site: ShopSite; type: ShopType }> = [], stalls: Array<{ site: ShopSite; type: ShopType; at: Standing; seller: boolean }> = [];
    const byProp = new Map([...types.values()].flatMap((t) => (t.stall?.props ?? []).map((p) => [p, t] as const)));
    const all: Iterable<DistrictManifest> = world.districts.values();
    for (const d of all) {
      for (const place of d.places ?? []) {
        const type = place.shop ? types.get(place.shop) : undefined, p = world.toLocal(place.at);
        // Behind a door with a room the `interiors` module sells.
        if (!type || place.interior || !inside(p)) continue;
        const id = `${d.id}/${place.id}`;
        places.push({ type, site: { ...names.invent(type.id, id), name: place.name.tr, id, position: [p.x, 0, p.z], yaw: (-(place.headingDeg ?? 0) * Math.PI) / 180 } });
      }
      for (const [i, spot] of (d.props ?? []).entries()) {
        const type = byProp.get(spot.prop), p = world.toLocal(spot.at);
        if (!type || spot.row || !inside(p)) continue;
        const yaw = (-(spot.headingDeg ?? 0) * Math.PI) / 180, y = spot.y ?? world.surfaceHeight(p.x, p.z), id = `${d.id}/prop${i}`;
        const seller = !(d.people ?? []).some((n) => Math.hypot(world.toLocal(n.at).x - p.x, world.toLocal(n.at).z - p.z) < 2.5);
        stalls.push({ type, seller, at: { x: p.x, y, z: p.z, yaw }, site: { ...names.invent(type.id, id), id, position: [p.x - Math.sin(yaw) * 0.55, y, p.z - Math.cos(yaw) * 0.55], yaw } });
      }
    }
    return { places, stalls };
  }

  nearest(at: { x: number; z: number }, radius: number, filter?: (site: ShopSite) => boolean): ShopSite | null {
    let best: ShopSite | null = null, reach = radius;
    for (const list of this.sites.values()) for (const site of list) {
      const d = Math.hypot(site.position[0] - at.x, site.position[2] - at.z);
      if (d < reach && (!filter || filter(site))) {
        best = site;
        reach = d;
      }
    }
    return best;
  }

  /** Dry flat ground near a point, for a car or somebody who steps out of a door. */
  standing(world: WorldService, x: number, z: number, radius: number): number | null {
    return standsAt(this.#ground(world), x, z, radius);
  }
}
