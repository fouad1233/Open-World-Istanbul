import type { JobService, Logger, TileKey, TileLayer, TileLevel, Unsubscribe } from '@contracts';
import { tileKey } from '@core';
import { Fades } from '@kit/render/fade.ts';
import { reach, ringOf, tileDistance, type Focus, type Rings } from './rings.ts';
import type { LoadedTile, LoadTile } from './tile-loader.ts';
import { TileStage, type StageDeps } from './tile-stage.ts';
import { TILE_SIZE } from '@kit/world/index.ts';

/** Tiles in work at the same time. More would let far tiles steal the workers from near ones. */
const LOADS = 6;
const STAGES = 5;
/** After so many failures in a row the tile counts as open sea for a while, so nobody waits forever. */
const GIVE_UP = 4;
const LOST_SECONDS = 45;
/** A prepared place stays loaded this long after it is ready; the traveller has to arrive first. */
const PIN_SECONDS = 10;
/** So many stages out of sight may wait for a quiet frame; the next ones are freed before anything is built. */
const RETIRED = 8;
/** What lies behind the camera waits as if it were so much farther away, metres. */
const BEHIND = { near: 120, mid: 700 };

interface Tile {
  readonly key: TileKey;
  readonly tx: number;
  readonly tz: number;
  want: TileLevel;
  /** Number of the last plan that wanted this tile. */
  plan: number;
  /** What the player sees. */
  level: TileLevel;
  distance: number;
  priority: number;
  loaded: LoadedTile | null;
  loading: AbortController | null;
  shown: TileStage | null;
  next: TileStage | null;
  /** What is shown has all its parts. */
  whole: boolean;
  failures: number;
  retryAt: number;
}

interface Pin { x: number; z: number; radius: number; until: number; /** Milliseconds to wait for lamps and shop windows once the tiles stand, and when that ends. */ patience: number; latest: number; ready(): void }

export interface StreamerDeps extends StageDeps {
  jobs: JobService;
  log: Logger;
  load: LoadTile;
  exists(tx: number, tz: number): boolean;
  onData(tile: LoadedTile | null, tx: number, tz: number): void;
  onLevel(key: TileKey, level: TileLevel): void;
  /** Direction of the camera; what nobody sees comes later. */
  look?(): { readonly x: number; readonly z: number } | null;
}

/** Keeps the tiles around the focus loaded and built: decides, downloads, builds, swaps, unloads. */
export class TileStreamer {
  rings: Rings;
  /** False while modules still register their layers: tiles are only downloaded and decoded. */
  building = true;
  readonly fades = new Fades();
  readonly #deps: StreamerDeps;
  readonly #focus: Focus;
  readonly #layers: TileLayer[] = [];
  readonly #tiles = new Map<TileKey, Tile>();
  readonly #pins: Pin[] = [];
  readonly #out = { distance: 0 };
  #order: Tile[] = [];
  #loads = 0;
  #stages = 0;
  /** Out of sight, but their memory is not free yet. */
  #retired = 0;
  #plan = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #closed = false;

  constructor(deps: StreamerDeps, focus: Focus, rings: Rings) {
    this.#deps = { ...deps, late: (group) => this.fades.run(group, null) };
    this.#focus = focus;
    this.rings = rings;
  }

  addLayer(layer: TileLayer): Unsubscribe {
    if (this.#layers.some((l) => l.id === layer.id)) throw new Error(`Tile layer "${layer.id}" exists already`);
    this.#layers.push(layer);
    this.#layers.sort((a, b) => a.order - b.order);
    for (const t of this.#tiles.values()) {
      t.shown?.add(layer);
      t.next?.add(layer);
    }
    return () => {
      const i = this.#layers.indexOf(layer);
      if (i >= 0) this.#layers.splice(i, 1);
      for (const t of this.#tiles.values()) {
        t.shown?.remove(layer);
        t.next?.remove(layer);
      }
    };
  }

  tile(key: TileKey): LoadedTile | null {
    return this.#tiles.get(key)?.loaded ?? null;
  }

  level(key: TileKey): TileLevel {
    return this.#tiles.get(key)?.level ?? 'far';
  }

  get counts(): { near: number; mid: number; loading: number; building: number } {
    let near = 0, mid = 0;
    for (const t of this.#tiles.values()) {
      if (t.level === 'near') near++;
      else if (t.level === 'mid') mid++;
    }
    return { near, mid, loading: this.#loads, building: this.#stages };
  }

  /** Share of the tiles around a point that are ready, 0..1. */
  readiness(x: number, z: number, radius: number): number {
    let all = 0, ready = 0;
    this.#around(x, z, radius, (tx, tz) => {
      all++;
      const t = this.#tiles.get(tileKey(tx, tz));
      if (!this.#deps.exists(tx, tz) || t?.level === 'near' || (t && t.failures >= GIVE_UP)) ready++;
    });
    return all ? ready / all : 1;
  }

  /** Resolves when the near tiles stand and, `patience` milliseconds later at the latest, everything that belongs to them. */
  prepare(x: number, z: number, radius: number, patience = 2500): Promise<void> {
    return new Promise((ready) => {
      this.#pins.push({ x, z, radius, until: Infinity, patience, latest: Infinity, ready });
      this.plan();
    });
  }

  #around(x: number, z: number, radius: number, visit: (tx: number, tz: number) => void): void {
    const tx1 = Math.floor((x + radius) / TILE_SIZE), tz1 = Math.floor((z + radius) / TILE_SIZE);
    for (let tz = Math.floor((z - radius) / TILE_SIZE); tz <= tz1; tz++) for (let tx = Math.floor((x - radius) / TILE_SIZE); tx <= tx1; tx++) {
      if (tileDistance(tx, tz, x, z) <= radius) visit(tx, tz);
    }
  }

  /** Decides again what every tile should be. Cheap: a few hundred distances. */
  plan(): void {
    if (this.#closed) return;
    const now = performance.now(), { x, z } = this.#focus, n = reach(this.rings), plan = ++this.#plan;
    const cx = Math.floor(x / TILE_SIZE), cz = Math.floor(z / TILE_SIZE);
    for (let tz = cz - n; tz <= cz + n; tz++) for (let tx = cx - n; tx <= cx + n; tx++) {
      if (!this.#deps.exists(tx, tz)) continue;
      const key = tileKey(tx, tz), known = this.#tiles.get(key);
      const want = ringOf(tx, tz, this.#focus, this.rings, known?.want ?? 'far', this.#out);
      if (want === 'far') continue;
      const t = known ?? this.#create(key, tx, tz);
      t.want = want;
      t.plan = plan;
      t.distance = this.#out.distance;
    }
    for (let i = this.#pins.length - 1; i >= 0; i--) {
      const pin = this.#pins[i];
      if (pin.until < now) this.#pins.splice(i, 1);
      else this.#around(pin.x, pin.z, pin.radius, (tx, tz) => {
        if (!this.#deps.exists(tx, tz)) return;
        const key = tileKey(tx, tz), t = this.#tiles.get(key) ?? this.#create(key, tx, tz);
        const distance = tileDistance(tx, tz, pin.x, pin.z);
        t.distance = t.plan === plan && t.want === 'near' ? Math.min(t.distance, distance) : distance;
        t.want = 'near';
        t.plan = plan;
      });
    }
    this.#order = [];
    const look = this.#deps.look?.() ?? null;
    for (const t of this.#tiles.values()) {
      if (t.plan !== plan) {
        this.#drop(t);
        continue;
      }
      // Near tiles first, then by distance; stays above 0, the default priority of other jobs.
      const half = TILE_SIZE / 2, behind = look && (t.tx * TILE_SIZE + half - x) * look.x + (t.tz * TILE_SIZE + half - z) * look.z < -half;
      if (t.want === 'near') t.priority = 100 - (t.distance + (behind ? BEHIND.near : 0)) / 100;
      else t.priority = 60 - (t.distance + (behind ? BEHIND.mid : 0)) / 100;
      this.#order.push(t);
    }
    this.#order.sort((a, b) => b.priority - a.priority);
    this.#pump();
  }

  #create(key: TileKey, tx: number, tz: number): Tile {
    const t: Tile = { key, tx, tz, want: 'far', plan: 0, level: 'far', distance: 0, priority: 0, loaded: null, loading: null, shown: null, next: null, whole: false, failures: 0, retryAt: 0 };
    this.#tiles.set(key, t);
    return t;
  }

  /** Starts what fits; called again whenever something finishes. */
  #pump(): void {
    if (this.#closed) return;
    const now = performance.now();
    let wake = Infinity;
    for (const t of this.#order) {
      if (t.next && t.next.level !== t.want) this.#abandon(t);
      if (!t.loaded) {
        if (t.loading) continue;
        if (t.retryAt > now) wake = Math.min(wake, t.retryAt);
        else if (this.#loads < LOADS) void this.#load(t);
      } else if (this.building && !t.next && (t.shown?.level ?? 'far') !== t.want && this.#stages < STAGES) void this.#stage(t, t.loaded);
    }
    clearTimeout(this.#timer);
    if (wake < Infinity) this.#timer = setTimeout(() => this.#pump(), wake - now + 5);
    this.#checkPins(now);
  }

  #checkPins(now: number): void {
    for (const pin of this.#pins) if (pin.until === Infinity && this.readiness(pin.x, pin.z, pin.radius) >= 1) {
      let whole = true;
      this.#around(pin.x, pin.z, pin.radius, (tx, tz) => (whole &&= this.#tiles.get(tileKey(tx, tz))?.whole ?? true));
      if (!whole && now < pin.latest) {
        if (pin.latest < Infinity) continue;
        pin.latest = now + pin.patience;
        if (pin.patience > 0) {
          setTimeout(() => this.#pump(), pin.patience + 5);
          continue;
        }
      }
      pin.until = now + PIN_SECONDS * 1000;
      pin.ready();
    }
  }

  async #load(t: Tile): Promise<void> {
    const controller = (t.loading = new AbortController());
    this.#loads++;
    try {
      const loaded = await this.#deps.load(t.key, { priority: t.priority, signal: controller.signal });
      if (controller.signal.aborted) return;
      t.loaded = loaded;
      t.failures = 0;
      this.#deps.onData(loaded, t.tx, t.tz);
    } catch (error) {
      if (controller.signal.aborted) return;
      t.failures++;
      const wait = t.failures >= GIVE_UP ? LOST_SECONDS : 0.4 * 2 ** t.failures;
      t.retryAt = performance.now() + wait * 1000;
      this.#deps.log.warn(`tile ${t.key} failed ${t.failures}x, next attempt in ${wait} s:`, error instanceof Error ? error.message : error);
    } finally {
      this.#loads--;
      if (t.loading === controller) t.loading = null;
      this.#pump();
    }
  }

  async #stage(t: Tile, loaded: LoadedTile): Promise<void> {
    const stage = (t.next = new TileStage(this.#deps, loaded, t.want as 'near' | 'mid', this.#layers, t.priority));
    this.#stages++;
    if (await stage.ready) {
      const old = t.shown;
      t.shown = stage;
      t.whole = false;
      t.next = null;
      stage.show();
      // The far city stands until the first version of a tile is complete; between two versions of a tile everybody else changes with the first pixel.
      const over = !old && stage.level === 'mid';
      if (!over) this.#setLevel(t, stage.level);
      this.fades.run(stage.root, old?.root ?? null, () => {
        if (old) this.#retire(old);
        if (over && t.shown === stage) this.#setLevel(t, stage.level);
      });
    }
    // The slot stays taken until the optional layers are done too: nearer tiles go first.
    void stage.complete.finally(() => {
      this.#stages--;
      if (t.shown === stage) t.whole = true;
      this.#pump();
    });
    this.#checkPins(performance.now());
  }

  #setLevel(t: Tile, level: TileLevel): void {
    if (t.level === level) return;
    t.level = level;
    this.#deps.onLevel(t.key, level);
  }

  #abandon(t: Tile): void {
    if (t.next) this.#retire(t.next);
    t.next = null;
  }

  /** Out of sight now, freed when the frame has time. On a fast flight it never has: then what was left behind would fill the memory. */
  #retire(stage: TileStage): void {
    stage.hide();
    stage.abort();
    const priority = this.#retired++ < RETIRED ? -10 : 500;
    void this.#deps.jobs.main(() => {
      this.#retired--;
      stage.dispose();
    }, { priority });
  }

  #drop(t: Tile): void {
    t.loading?.abort();
    this.#abandon(t);
    const { shown } = t;
    if (shown) this.fades.run(null, shown.root, () => this.#retire(shown));
    t.shown = null;
    if (t.loaded) this.#deps.onData(null, t.tx, t.tz);
    t.loaded = null;
    this.#tiles.delete(t.key);
    this.#setLevel(t, 'far');
  }

  dispose(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
    this.fades.finish();
    for (const t of this.#tiles.values()) {
      t.loading?.abort();
      t.next?.dispose();
      t.shown?.dispose();
    }
    this.#tiles.clear();
  }
}
