/**
 * Everything the district manifests change on the map, sorted by tile: terrain patches, cleared objects,
 * building corrections, facade styles. The result travels inside `TileSource`.
 */
import type { ClearZone, DistrictManifest, FarData, GroundId, GroundPatch, LatLon, LocalClear, LocalGround, LocalPatch, LocalTree, TerrainPatch, TileKey, TileSource, TreeRow } from '@contracts';
import type { GatewayFile } from '@contracts/ext/gateways.ts';
import { hash2, parseTileKey, type GeoFrame } from '@core';
import { circleOf, groundIndex, insideRing, osmKey, TILE_SIZE, TREE_KINDS } from '@kit/world/index.ts';
import type { DistrictMap } from './district-map.ts';
import type { FarGrid } from './far-grid.ts';

interface Box { x0: number; z0: number; x1: number; z1: number }
type Shape = Pick<LocalPatch, 'circle' | 'polygon'>;

interface Patch extends Box {
  shape: Shape;
  blend: number;
  y: number | 'average';
}

interface Clear {
  zone: LocalClear;
  /** Null when the zone only lists map ids. */
  box: Box | null;
  tiles: ReadonlySet<TileKey>;
}

interface Ground extends Box { zone: LocalGround }

export type TileEdits = Pick<TileSource, 'patches' | 'clears' | 'grounds' | 'planted' | 'districts' | 'overrides' | 'openings'>;
/** Mean terrain height inside the shapes, from the tiles they cover. */
export type AverageFn = (tiles: readonly TileKey[], shape: Shape) => Promise<number>;

export class Zones {
  /** Map ids in manifests that no tile contains; shown to content authors. */
  readonly unknown: string[] = [];
  /** Entries that could not be read and are left out. */
  readonly broken: string[] = [];
  readonly #patches: Patch[] = [];
  readonly #clears: Clear[] = [];
  readonly #grounds: Ground[] = [];
  readonly #planted: LocalTree[] = [];
  readonly #overrides = new Map<TileKey, Record<string, TileSource['overrides'][string]>>();
  readonly #averages = new Map<Patch, Promise<number>>();
  readonly #frame: GeoFrame;
  readonly #far: FarData;
  readonly #grid: FarGrid;
  readonly #districts: DistrictMap;
  readonly #average: AverageFn;
  readonly #boxes: ReadonlyMap<TileKey, number>;
  readonly #openings: GatewayFile['tiles'] | undefined;

  constructor(frame: GeoFrame, far: FarData, grid: FarGrid, districts: DistrictMap, average: AverageFn, openings?: GatewayFile['tiles']) {
    this.#openings = openings;
    this.#frame = frame;
    this.#far = far;
    this.#grid = grid;
    this.#districts = districts;
    this.#average = average;
    this.#boxes = new Map(far.buildings.tiles.map((key, i) => [key, i]));
    const manifests = [...districts.all.values()];
    const where = this.#locate(manifests);
    // A mistake in one entry costs this entry, never the city.
    const careful = (owner: string, add: () => void): void => {
      try {
        add();
      } catch (error) {
        this.broken.push(`${owner}: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    for (const d of manifests) {
      for (const p of d.terrain ?? []) careful(`${d.id}: terrain`, () => this.#patches.push(this.#patch(p)));
      for (const g of d.ground ?? []) careful(`${d.id}: ground`, () => this.#grounds.push(this.#ground(g)));
      for (const t of d.trees ?? []) careful(`${d.id}: trees`, () => this.#planted.push(...this.#row(t)));
      for (const c of d.clear ?? []) careful(`${d.id}: clear`, () => this.#clears.push(this.#clear(d.id, c, d.center, where)));
      for (const l of d.landmarks) {
        for (const p of l.terrain ?? []) careful(`${d.id}/${l.id}: terrain`, () => this.#patches.push(this.#patch(p)));
        if (l.clear) careful(`${d.id}/${l.id}: clear`, () => this.#clears.push(this.#clear(`${d.id}/${l.id}`, l.clear!, l.at, where)));
      }
      for (const [id, change] of Object.entries(d.buildings ?? {})) {
        const tiles = where.get(id);
        if (!tiles) this.unknown.push(`${d.id}: building ${id}`);
        for (const key of tiles ?? []) this.#overrides.set(key, { ...this.#overrides.get(key), [id]: change });
      }
    }
  }

  /** The coarse picture of the city gets the same ground, otherwise a lawn would turn grey with distance. */
  repaint(): void {
    const { cell, width, height, x, z, data } = this.#far.ground;
    for (const { zone, ...box } of this.#grounds) {
      const to = new Map(zone.change), at = (v: number, corner: number, n: number): number => Math.min(n, Math.max(0, Math.round((v - corner) / cell)));
      for (let j = at(box.z0, z, height); j < at(box.z1, z, height); j++) for (let i = at(box.x0, x, width); i < at(box.x1, x, width); i++) {
        const c = j * width + i, next = to.get(data[c]!);
        if (next !== undefined && insideRing(zone.polygon, x + (i + 0.5) * cell, z + (j + 0.5) * cell)) data[c] = next;
      }
    }
  }

  async edits(key: TileKey): Promise<TileEdits> {
    const { tx, tz } = parseTileKey(key);
    // One node beyond the border belongs to the tile as well.
    const box: Box = { x0: tx * TILE_SIZE - 4, z0: tz * TILE_SIZE - 4, x1: (tx + 1) * TILE_SIZE + 4, z1: (tz + 1) * TILE_SIZE + 4 };
    const patches = await Promise.all(this.#patches.filter((p) => overlap(p, box, p.blend)).map(async (p): Promise<LocalPatch> => ({ ...p.shape, blend: p.blend, y: p.y === 'average' ? await this.#mean(p) : p.y })));
    const grounds = this.#grounds.filter((g) => overlap(g, box, 0)).map((g) => g.zone), planted = this.#planted.filter(([x, z]) => x >= box.x0 && x < box.x1 && z >= box.z0 && z < box.z1);
    const openings = this.#openings?.[key], clears = this.#clears.filter((c) => c.tiles.has(key) || (c.box && overlap(c.box, box, 0))).map((c) => c.zone);
    return {
      patches,
      clears: openings?.out.length ? [...clears, { osm: openings.out.map(osmKey), what: ['buildings'] }] : clears,
      ...(openings && { openings }),
      ...(grounds.length && { grounds }),
      ...(planted.length && { planted }),
      overrides: this.#overrides.get(key) ?? {},
      districts: this.#styles(key, tx, tz),
    };
  }

  /** Taken from the uncorrected terrain of every tile the shape covers, so all of them agree on the result. */
  #mean(patch: Patch): Promise<number> {
    let mean = this.#averages.get(patch);
    if (!mean) {
      const keys: TileKey[] = [];
      for (let tz = Math.floor(patch.z0 / TILE_SIZE); tz <= Math.floor(patch.z1 / TILE_SIZE); tz++) for (let tx = Math.floor(patch.x0 / TILE_SIZE); tx <= Math.floor(patch.x1 / TILE_SIZE); tx++) keys.push(`${tx}_${tz}`);
      mean = this.#average(keys, patch.shape).catch((error) => {
        this.#averages.delete(patch);
        throw error;
      });
      this.#averages.set(patch, mean);
    }
    return mean;
  }

  #styles(key: TileKey, tx: number, tz: number): TileSource['districts'] {
    const out: Record<number, TileSource['districts'][number]> = {};
    const add = (n: number): void => {
      const d = out[n] ? null : this.#districts.byNumber(n);
      if (d) out[n] = { id: d.id, style: d.style };
    };
    const { cell } = this.#far.neighbourhood;
    for (let z = cell / 2; z < TILE_SIZE; z += cell) for (let x = cell / 2; x < TILE_SIZE; x += cell) add(this.#grid.neighbourhood(tx * TILE_SIZE + x, tz * TILE_SIZE + z));
    const { start, neighbourhood } = this.#far.buildings, t = this.#boxes.get(key);
    if (t !== undefined) for (let i = start[t]; i < start[t + 1]; i++) add(neighbourhood[i]);
    return out;
  }

  /** Map id -> tiles, only for ids that a manifest mentions. */
  #locate(manifests: readonly DistrictManifest[]): Map<string, Set<TileKey>> {
    const wanted = new Set<number>();
    const want = (id: string): void => void wanted.add(id.startsWith('r') ? -Number(id.slice(1)) : Number(id.slice(1)));
    for (const d of manifests) {
      for (const c of [...(d.clear ?? []), ...d.landmarks.flatMap((l) => l.clear ?? [])]) c.osm?.forEach(want);
      Object.keys(d.buildings ?? {}).forEach(want);
    }
    const out = new Map<string, Set<TileKey>>();
    if (!wanted.size) return out;
    const { tiles, start, osm } = this.#far.buildings;
    tiles.forEach((key, t) => {
      for (let i = start[t]; i < start[t + 1]; i++) if (wanted.has(osm[i])) {
        const id = osmKey(osm[i]);
        out.set(id, (out.get(id) ?? new Set()).add(key));
      }
    });
    return out;
  }

  #shape(shape: { circle: LatLon; radius: number } | { polygon: readonly LatLon[] }): { shape: Shape; box: Box } {
    if ('polygon' in shape) {
      const polygon = shape.polygon.map((p) => this.#frame.toLocal(p)).map((p) => [p.x, p.z] as const);
      const xs = polygon.map((p) => p[0]), zs = polygon.map((p) => p[1]);
      return { shape: { polygon }, box: { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) } };
    }
    const { x, z } = this.#frame.toLocal(shape.circle), r = shape.radius;
    return { shape: { circle: [x, z, r] }, box: { x0: x - r, z0: z - r, x1: x + r, z1: z + r } };
  }

  #patch(p: TerrainPatch): Patch {
    const { shape, box } = this.#shape(p.shape);
    return { shape, ...box, blend: p.blend, y: p.y };
  }

  #ground(g: GroundPatch): Ground {
    const { shape, box } = this.#shape({ polygon: g.polygon }), index = (id: string): number => {
      const i = groundIndex(id as GroundId);
      if (i === undefined) throw new Error(`no kind of ground "${id}"`);
      return i;
    };
    return { ...box, zone: { polygon: shape.polygon!, change: Object.entries(g.change ?? {}).map(([from, to]) => [index(from), index(to)] as const), pavers: g.pavers ?? false, kerbs: g.kerbs !== undefined } };
  }

  /** Trees at even distances along the line, each a little beside its place as gardeners plant them; those of `at` stand exactly there. */
  #row({ kind, line = [], spacing = 0, at = [], height }: TreeRow): LocalTree[] {
    const number = TREE_KINDS.indexOf(kind), points = line.map((p) => this.#frame.toLocal(p));
    if (number < 0 || !(at.length || spacing > 1)) throw new Error(`a row of trees needs a known kind and a spacing, not "${kind}", ${spacing}`);
    const out: LocalTree[] = at.map((p) => {
      const { x, z } = this.#frame.toLocal(p);
      return [x, z, number, height * (0.95 + 0.1 * hash2(Math.round(x), Math.round(z), 93))];
    });
    let wait = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!, l = Math.hypot(b.x - a.x, b.z - a.z);
      let s = wait;
      for (; s <= l; s += spacing) {
        const x = a.x + ((b.x - a.x) * s) / l, z = a.z + ((b.z - a.z) * s) / l, dice = (salt: number): number => hash2(Math.round(x), Math.round(z), salt) - 0.5;
        out.push([x + dice(91) * 0.7, z + dice(92) * 0.7, number, height * (1 + dice(93) * 0.2)]);
      }
      wait = s - l;
    }
    return out;
  }

  #clear(owner: string, c: ClearZone, anchor: LatLon, where: ReadonlyMap<string, ReadonlySet<TileKey>>): Clear {
    const area = c.polygon ? this.#shape({ polygon: c.polygon }) : c.circle ? this.#shape(circleOf(c)) : null;
    const tiles = new Set<TileKey>();
    for (const id of c.osm ?? []) {
      const found = where.get(id);
      if (found) found.forEach((k) => tiles.add(k));
      else {
        this.unknown.push(`${owner}: clear ${id}`);
        // Things that are not buildings have no box in the far picture; try the surroundings.
        const { x, z } = this.#frame.toLocal(anchor);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) tiles.add(this.#frame.keyOf(x + dx * TILE_SIZE, z + dz * TILE_SIZE));
      }
    }
    return { zone: { osm: c.osm, ...area?.shape, what: c.what ?? ['buildings'] }, box: area?.box ?? null, tiles };
  }
}

const overlap = (a: Box, b: Box, margin: number): boolean => a.x0 - margin < b.x1 && a.x1 + margin > b.x0 && a.z0 - margin < b.z1 && a.z1 + margin > b.z0;
