import type { JobMap, Lod, QualityLevel, TileKey, TileLevel, TileView, Unsubscribe, WorldService } from '@contracts';
import type { Silhouette } from '@contracts/ext/landmarks.ts';
import type { Site } from './catalogue.ts';
import { apparentSize, chooseSkyline, DETAIL, HORIZON, levelFor, SKYLINE_BUDGET, VISIBLE } from './levels.ts';
import type { Floors } from './floor/floors.ts';
import { groundUnder } from './floor/ground-under.ts';
import { Skyline, type SkylineShape } from './scene/skyline.ts';
import { Threads } from './scene/threads.ts';
import { stepsOf } from './scene/spots.ts';
import { Stand, type Rest, type StandDeps } from './scene/stand.ts';

/** Metres from the edge at which collision starts even when the tile of the middle is not near yet, and where it ends. */
const SOLID = 130;
const SOLID_HOLD = 60;
const PLAN_SECONDS = 0.2;
/** Metres around a place of arrival within which everything stands in full detail, and how long the place counts. */
const ARRIVAL_REACH = 150, ARRIVAL_SECONDS = 12;
/** New vertices of the skyline per picture; a millisecond or two. */
const SKYLINE_WRITE = 12_000;
/** While nobody changes places with a model the skyline is only checked this often. */
const SKYLINE_SECONDS = 1;
const BATCH = 6;
/** Jobs at the same time; the queue belongs to everybody. */
const MODEL_JOBS = 2;
const FAR_JOBS = 2;
/** A step in the ground smaller than this is not worth moving a building for. */
const SETTLED = 0.05;

interface Landmark {
  readonly site: Site;
  far: { source: Silhouette; full: SkylineShape; coarse: SkylineShape; triangles: { full: number; coarse: number } } | null;
  stand: Stand | null;
  loading: { lod: 0 | 1; stop: AbortController; done: Promise<void> } | null;
  /** What the floor was made from; `null` while there is none. */
  floor: { from: string; stop: AbortController; done: Promise<void> } | null;
  /** Takes the seats on the stairs back. */
  seats: Unsubscribe | null;
  /** Levels that threw; they are not tried again. */
  readonly broken: Set<Lod>;
  /** Metres from the viewer to the edge. */
  distance: number;
}

/** Decides what every landmark looks like right now, orders the models and swaps them. */
export class LandmarkSystem {
  readonly #deps: StandDeps;
  readonly #world: WorldService;
  readonly #floors: Floors;
  readonly #all: Landmark[];
  readonly #byTile = new Map<TileKey, Landmark[]>();
  readonly #byHome = new Map<TileKey, Landmark[]>();
  readonly #skyline = new Skyline();
  readonly #threads = new Threads();
  /** What the lines were made from. */
  #strung = '';
  /** Silhouettes on their way. */
  readonly #waiting = new Map<Landmark, Promise<void>>();
  #drawn: ReadonlySet<SkylineShape> = new Set();
  #farJobs = 0;
  #clock = Infinity;
  /** Where somebody is about to arrive, `performance.now()` until which that counts. */
  #arrival: { x: number; z: number; until: number } | null = null;
  #skylineAge = Infinity;
  level: QualityLevel;

  constructor(deps: StandDeps, world: WorldService, sites: readonly Site[], floors: Floors) {
    this.#deps = deps;
    this.#world = world;
    this.#floors = floors;
    this.level = deps.render.quality.level;
    this.#all = sites.map((site) => ({ site, far: null, stand: null, loading: null, floor: null, seats: null, broken: new Set<Lod>(), distance: Infinity }));
    const put = (map: Map<TileKey, Landmark[]>, key: TileKey, l: Landmark): void => void (map.get(key)?.push(l) ?? map.set(key, [l]));
    for (const l of this.#all) {
      put(this.#byHome, l.site.tile, l);
      for (const key of l.site.tiles) put(this.#byTile, key, l);
    }
    deps.render.scene.add(this.#skyline.root, this.#threads.mesh);
  }

  get stats(): { models: [number, number]; silhouettes: number; triangles: number; drawCalls: number; threads: number; broken: string[] } {
    const models: [number, number] = [0, 0];
    for (const l of this.#all) if (l.stand) models[l.stand.lod]++;
    return {
      models, silhouettes: this.#all.filter((l) => l.far).length, triangles: this.#skyline.triangles, drawCalls: this.#skyline.drawCalls, threads: this.#threads.count,
      broken: this.#all.filter((l) => l.broken.size).map((l) => `${l.site.name} (LOD ${[...l.broken].join(', ')})`),
    };
  }

  /** Somebody will stand here in a moment: what is close to the place is built as if he were there already. */
  async arrive(x: number, z: number): Promise<void> {
    const arrival = (this.#arrival = { x, z, until: performance.now() + ARRIVAL_SECONDS * 1000 }), scale = DETAIL[this.level];
    this.#clock = Infinity;
    await Promise.all(this.#all.map(async (l) => {
      const { site } = l, distance = Math.max(0, Math.hypot(site.x - x, site.z - z) - site.entry.radius);
      if (distance > ARRIVAL_REACH || this.#available(l, levelFor(distance, site, l.stand?.lod ?? 2, scale)) !== 0) return;
      l.distance = distance;
      // The coarse model may be on its way already.
      for (let i = 0; i < 3 && l.stand?.lod !== 0 && !l.broken.has(0) && this.#arrival === arrival; i++) await this.#raise(l, 0);
      await Promise.all([l.stand?.solid(true), this.#walk(l)]);
    }));
  }

  /** Loading screens and teleports wait until the landmarks of a near tile stand and can be walked on. */
  async buildTile(view: TileView): Promise<void> {
    await Promise.all((this.#byHome.get(view.key) ?? []).map(async (l) => {
      if (!l.stand) await this.#raise(l, 1);
      await Promise.all([l.stand?.solid(true), this.#walk(l)]);
    }));
  }

  /** The exact ground replaced the coarse one: put everything on it. */
  tileChanged(key: TileKey, level: TileLevel): void {
    if (level !== 'far') for (const l of this.#byTile.get(key) ?? []) {
      this.#settle(l);
      if (l.floor) void this.#walk(l);
    }
  }

  update(dt: number): void {
    for (const l of this.#all) l.stand?.update(dt);
    this.#clock += dt;
    if (this.#clock >= PLAN_SECONDS) {
      this.#clock = 0;
      this.#plan();
    }
    this.#skylineAge += dt;
    if (this.#skylineAge >= SKYLINE_SECONDS) this.#drawSkyline();
  }

  dispose(): void {
    for (const l of this.#all) {
      l.loading?.stop.abort();
      l.floor?.stop.abort();
      l.floor = null;
      l.seats?.();
      l.stand?.dispose();
      l.stand = null;
    }
    this.#skyline.dispose();
    this.#threads.dispose();
  }

  #plan(): void {
    const eye = this.#deps.render.camera.position, scale = DETAIL[this.level];
    if (this.#arrival && performance.now() > this.#arrival.until) this.#arrival = null;
    const wanted: Array<{ l: Landmark; lod: 0 | 1 }> = [];
    let running = 0;
    for (const l of this.#all) {
      const { site } = l, { radius, height } = site.entry, above = eye.y - (l.stand?.y ?? l.far?.full.y ?? 0) - height;
      l.distance = Math.hypot(Math.max(0, Math.hypot(site.x - eye.x, site.z - eye.z) - radius), Math.max(0, above));
      if (this.#arrival) l.distance = Math.min(l.distance, Math.max(0, Math.hypot(site.x - this.#arrival.x, site.z - this.#arrival.z) - radius));
      const lod = this.#available(l, levelFor(l.distance, site, l.stand?.lod ?? 2, scale));
      // A LOD 1 on its way is welcome even when LOD 0 is wanted: something stands there sooner.
      if (l.loading && (lod === 2 || l.loading.lod < lod)) l.loading.stop.abort();
      if (l.loading) running++;
      if (lod === 2) {
        // The silhouette takes over in the same frame; while it is still on its way the model stays.
        if (l.stand && (l.far || l.broken.has(2))) this.#swap(l, null);
      } else if (l.stand?.lod !== lod && !l.loading) wanted.push({ l, lod });
      if (l.stand) {
        const home = this.#world.tileLevel(site.tile) === 'near';
        if (home || l.distance < SOLID) {
          void l.stand.solid(true);
          void this.#walk(l);
        } else if (l.distance > SOLID + SOLID_HOLD) {
          void l.stand.solid(false);
          this.#forgetFloor(l);
        }
      }
    }
    wanted.sort((a, b) => a.l.distance - b.l.distance);
    for (const { l, lod } of wanted.slice(0, Math.max(0, MODEL_JOBS - running))) void this.#raise(l, lod);
    this.#orderSilhouettes();
  }

  /** Falls back to the next level when one is broken. */
  #available(l: Landmark, lod: Lod): Lod {
    if (lod === 0 && l.broken.has(0)) lod = 1;
    return lod === 1 && l.broken.has(1) ? (l.broken.has(0) ? 2 : 0) : lod;
  }

  /** Builds a model and puts it in the place of what stands there now. */
  #raise(l: Landmark, lod: 0 | 1): Promise<void> {
    if (l.loading && !l.loading.stop.signal.aborted) return l.loading.done;
    if (l.broken.has(lod)) return Promise.resolve();
    const { jobs } = this.#deps, stop = new AbortController(), { signal } = stop, { file, id } = l.site;
    const priority = 95 - Math.min(l.distance, 2000) / 50;
    const work = async (): Promise<void> => {
      // First the silhouette: it knows where the building touches the ground, and stands in when this model leaves again.
      if (!l.far && !l.broken.has(2)) await this.#silhouettes([l], priority);
      const { model, live } = await jobs.run('landmarks/build', { file, id, lod }, { priority, signal });
      const rest: Rest = { colliders: model.colliders, anchors: model.anchors, bounds: model.bounds, live: live && lod === 0, moving: model.nodes.length > 1, thin: !!l.far?.source.threads.length };
      const prepared = await this.#deps.models.prepare?.(Stand.key(l.site, lod), model, { moving: rest.moving, priority });
      const stand = await jobs.main(() => new Stand(this.#deps, l.site, lod, this.#ground(l), rest, model), { priority, signal }).finally(prepared);
      if (l.stand && this.#isSolid(l)) await stand.solid(true);
      if (signal.aborted) stand.dispose();
      else this.#swap(l, stand);
    };
    const loading = { lod, stop, done: work().catch((error: unknown) => void (signal.aborted || this.#fail(l, lod, error))).finally(() => {
      if (l.loading === loading) l.loading = null;
    }) };
    l.loading = loading;
    return loading.done;
  }

  #isSolid(l: Landmark): boolean {
    return l.distance < SOLID || this.#world.tileLevel(l.site.tile) === 'near';
  }

  /** Stairs, courts and walls for everybody who asks the map instead of the physics. Made again when the model or its ground changes. */
  #walk(l: Landmark): Promise<void> {
    const { stand, site } = l;
    if (!stand) return Promise.resolve();
    let exact = 0;
    for (const key of site.tiles) if (this.#world.tileLevel(key) !== 'far') exact++;
    const { colliders, bounds } = stand.rest, from = `${stand.lod} ${stand.y.toFixed(2)} ${exact}`;
    if (l.floor?.from === from) return l.floor.done;
    l.floor?.stop.abort();
    const stop = new AbortController(), position: [number, number, number] = [site.x, stand.y, site.z];
    const work = async (): Promise<void> => {
      const { jobs } = this.#deps, ground = await groundUnder(bounds, position, site.yaw, (x, z) => this.#world.groundHeight(x, z), () => jobs.main(() => {}, { priority: 80 }));
      if (stop.signal.aborted) return l.floor?.done;
      const raster = await jobs.run('landmarks/floor', { colliders, position, yaw: site.yaw, ground }, { priority: 90, signal: stop.signal });
      // Overtaken by a newer one: who waits for a floor waits for that.
      if (stop.signal.aborted) return l.floor?.done;
      this.#floors.set(site.id, raster);
      l.seats?.();
      // Where the builder has thought of seats they are enough.
      const steps = raster && !stand.rest.anchors.some((a) => a.name.startsWith('sit')) ? stepsOf(raster.seats, site.id) : [];
      l.seats = steps.length ? (this.#deps.spots()?.add(steps) ?? null) : null;
    };
    l.floor = { from, stop, done: work().catch((error: unknown) => {
      if (stop.signal.aborted) return l.floor?.done;
      this.#deps.ctx.log('landmarks').error(`${site.name}: no floor for people:`, error);
    }) };
    return l.floor.done;
  }

  #forgetFloor(l: Landmark): void {
    if (!l.floor) return;
    l.floor.stop.abort();
    l.floor = null;
    l.seats?.();
    l.seats = null;
    this.#floors.set(l.site.id, null);
  }

  #swap(l: Landmark, next: Stand | null): void {
    const last = l.stand;
    l.stand = next;
    if (!next) this.#forgetFloor(l);
    next?.show();
    last?.dispose();
    this.#drawSkyline();
  }

  #fail(l: Landmark, lod: Lod, error: unknown): void {
    l.broken.add(lod);
    this.#deps.ctx.log('landmarks').error(`${l.site.name}: LOD ${lod} failed and is left out: ${error instanceof Error ? error.message : String(error)}`);
  }

  /** What looks largest comes first. */
  #orderSilhouettes(): void {
    const list = this.#all.filter((l) => !l.far && !l.broken.has(2) && !this.#waiting.has(l) && l.distance < HORIZON && this.#size(l) >= VISIBLE).sort((a, b) => this.#size(b) - this.#size(a));
    while (list.length && this.#farJobs < FAR_JOBS) {
      this.#farJobs++;
      void this.#silhouettes(list.splice(0, BATCH), 40).finally(() => this.#farJobs--);
    }
  }

  async #silhouettes(list: readonly Landmark[], priority: number): Promise<void> {
    const known = list.length === 1 ? this.#waiting.get(list[0]!) : undefined;
    if (known) return known;
    const done = this.#deps.jobs.run('landmarks/silhouettes', list.map(({ site: { file, id } }) => ({ file, id })), { priority })
      .then((out: JobMap['landmarks/silhouettes']['out']) => out.forEach((s, i) => ('error' in s ? this.#fail(list[i]!, 2, s.error) : this.#place(list[i]!, s))))
      .catch((error: unknown) => list.forEach((l) => this.#fail(l, 2, error)))
      .finally(() => list.forEach((l) => this.#waiting.delete(l)));
    for (const l of list) this.#waiting.set(l, done);
    return done;
  }

  #place(l: Landmark, source: Silhouette): void {
    const { site: { x, z, yaw, entry, floodlight } } = l;
    const count = (m: Silhouette['full']): number => Object.values(m).reduce((n, { indices }) => n + indices.length / 3, 0);
    const shape = (level: 'full' | 'coarse', y: number): SkylineShape => ({ meshes: source[level], thin: source.thin[level], x, y, z, yaw, height: entry.height, floodlight });
    l.far = { source, full: shape('full', 0), coarse: shape('coarse', 0), triangles: { full: count(source.full), coarse: count(source.coarse) } };
    const y = this.#ground(l);
    l.far.full.y = l.far.coarse.y = y;
    this.#skylineAge = Infinity;
  }

  /** Base height: as written in the entry, or the lowest ground (never below the sea) under the model. */
  #ground({ site: { entry, x, z, yaw }, far }: Landmark): number {
    if (entry.y !== undefined) return entry.y;
    const feet = far?.source.feet ?? new Float32Array(2), c = Math.cos(yaw), s = Math.sin(yaw);
    let low = Infinity;
    for (let i = 0; i < feet.length; i += 2) {
      const [fx, fz] = [feet[i]!, feet[i + 1]!];
      low = Math.min(low, this.#world.groundHeight(x + fx * c + fz * s, z + fz * c - fx * s));
    }
    return Math.max(0, low);
  }

  #settle(l: Landmark): void {
    const y = this.#ground(l), { far, stand } = l;
    if (far && Math.abs(far.full.y - y) > SETTLED) {
      far.full = { ...far.full, y };
      far.coarse = { ...far.coarse, y };
      this.#skylineAge = Infinity;
    }
    if (!stand || Math.abs(stand.y - y) <= SETTLED) return;
    // The geometry is still in use by the old one, so nothing is built again.
    const next = new Stand(this.#deps, l.site, stand.lod, y, stand.rest, () => {
      throw new Error('the model is gone');
    });
    if (this.#isSolid(l)) void next.solid(true);
    this.#swap(l, next);
  }

  #size(l: Landmark): number {
    return apparentSize(l.distance, l.site.entry.radius, l.site.entry.height);
  }

  /** Lines of everything slender in sight, whatever its level: they fade where the model itself is thick enough. */
  #string(reach: number): void {
    const list = this.#all.filter((l) => l.far?.source.threads.length && l.distance < reach && this.#size(l) >= VISIBLE);
    const dark = (l: Landmark): boolean => l.stand?.lod === 0 && l.stand.rest.live;
    const key = list.map((l) => `${l.site.id} ${l.far!.full.y} ${dark(l)}`).join();
    if (key === this.#strung) return;
    this.#strung = key;
    this.#threads.show(list.map((l) => {
      const { x, y, z, yaw, floodlight } = l.far!.full;
      return { threads: l.far!.source.threads, x, y, z, yaw, floodlight, dark: dark(l) };
    }));
  }

  #drawSkyline(): void {
    this.#skylineAge = 0;
    const reach = Math.min(HORIZON, this.#deps.render.quality.farRadius);
    this.#string(reach);
    const list = this.#all.filter((l) => l.far && !l.stand && l.distance < reach);
    const choice = chooseSkyline(list.map((l) => ({ size: this.#size(l), isFull: this.#drawn.has(l.far!.full), ...l.far!.triangles })), SKYLINE_BUDGET[this.level]);
    const wanted = list.flatMap((l, i) => (choice[i] ? [{ shape: l.far![choice[i]], size: this.#size(l) }] : []));
    // Writing a silhouette costs time: the largest of the new ones now, the others in the next pictures.
    let room = SKYLINE_WRITE;
    const late = new Set<SkylineShape>();
    for (const { shape } of wanted.filter((w) => !this.#drawn.has(w.shape)).sort((a, b) => b.size - a.size)) {
      if (room <= 0) late.add(shape);
      for (const m of Object.values(shape.meshes)) room -= m.materials.length;
    }
    if (late.size) this.#skylineAge = SKYLINE_SECONDS;
    const shapes = wanted.flatMap(({ shape }) => (late.has(shape) ? [] : [shape]));
    // Most plans change nothing.
    if (shapes.length === this.#drawn.size && shapes.every((s) => this.#drawn.has(s))) return;
    this.#drawn = new Set(shapes);
    this.#skyline.show(shapes);
  }
}
