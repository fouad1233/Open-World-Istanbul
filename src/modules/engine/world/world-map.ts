import type {
  DistrictManifest, FarData, GameContext, GroundDef, LatLon, PoiRecord, Point3, SurfaceType, TileData, TileKey, TileLayer, TileLevel, Unsubscribe, WorldIndex, WorldPack, WorldService, Logger,
} from '@contracts';
import type { FloorSource } from '@contracts/ext/world.ts';
import { GeoFrame, parseTileKey } from '@core';
import { averageOf } from './average-source.ts';
import { DistrictMap } from './district-map.ts';
import { FarGrid } from './far-grid.ts';
import { FocusTracker } from './focus.ts';
import { GroundQueries } from './ground-queries.ts';
import { NeighbourhoodWatch } from './neighbourhood-watch.ts';
import type { Rings } from './rings.ts';
import { tileLoader } from './tile-loader.ts';
import { TileStreamer } from './tile-streamer.ts';
import type { GatewayFile } from '@contracts/ext/gateways.ts';
import type { WorldFiles } from './world-files.ts';
import { Zones } from './zones.ts';

export interface WorldMapInit {
  ctx: GameContext;
  pack: WorldPack;
  files: WorldFiles;
  gateways?: GatewayFile | null;
  index: WorldIndex;
  far: FarData;
  manifests: readonly DistrictManifest[];
  rings: Rings;
  /** Where the rings start before anybody calls `setFocus`. */
  focus: () => Readonly<Point3>;
}

/** Seconds between two plans when nothing special happens, and the walk that asks for one earlier. */
const PLAN_SECONDS = 0.25;
const PLAN_METRES = 24;
/** Seconds for which a loading screen waits for what is promised by `onArrival`, once the tiles stand. */
const ARRIVAL_SECONDS = 5;

/** The world service: a thin front of the classes that do the work. */
export class WorldMap implements WorldService {
  readonly pack: WorldPack;
  readonly index: WorldIndex;
  readonly far: FarData;
  readonly districts: ReadonlyMap<string, DistrictManifest>;
  readonly streamer: TileStreamer;
  readonly focus: FocusTracker;
  readonly #frame: GeoFrame;
  readonly #log: Logger;
  readonly #ground: GroundQueries;
  readonly #districts: DistrictMap;
  readonly #watch: NeighbourhoodWatch;
  readonly #floors: FloorSource[] = [];
  readonly #arrivals = new Set<(x: number, z: number) => Promise<void>>();
  #clock = 0;
  #plannedX = Infinity;
  #plannedZ = Infinity;

  constructor({ ctx, pack, files, gateways, index, far, manifests, rings, focus }: WorldMapInit) {
    this.pack = pack;
    this.index = index;
    this.far = far;
    this.#frame = new GeoFrame(pack);
    const grid = new FarGrid(far), log = ctx.log('world'), jobs = ctx.services.get('jobs');
    this.#log = log;
    const keys = Object.keys(index.tiles) as TileKey[];
    this.#ground = new GroundQueries(grid, keys.map(parseTileKey));
    this.#districts = new DistrictMap(manifests, index.neighbourhoods, grid);
    this.districts = this.#districts.all;
    this.#watch = new NeighbourhoodWatch(ctx.events, this.#districts, this.#frame);
    const zones = new Zones(this.#frame, far, grid, this.#districts, averageOf(files, jobs, index), gateways?.tiles);
    zones.repaint();
    const strangers = [...this.#districts.unknown, ...zones.unknown];
    for (const b of zones.broken) log.error(`district manifest, left out: ${b}`);
    if (strangers.length) log.warn(`${strangers.length} names in district manifests are not on the map: ${strangers.slice(0, 12).join('; ')}`);
    this.focus = new FocusTracker(focus, (x, z) => this.#ground.groundHeight(x, z));
    this.streamer = new TileStreamer({
      jobs, log, scene: ctx.services.tryGet('render')?.scene ?? null,
      load: tileLoader(files, zones, jobs, index.poiTypes),
      exists: (tx, tz) => this.#ground.has(tx, tz),
      onData: (tile, tx, tz) => (tile ? this.#ground.add(tile) : this.#ground.remove(tx, tz)),
      onLevel: (key, level) => ctx.events.emit('world:tile', { key, level }),
      look: () => {
        const e = ctx.services.tryGet('render')?.camera.matrixWorld.elements;
        return e ? { x: -e[8], z: -e[10] } : null;
      },
    }, this.focus, rings);
  }

  update(dt: number): void {
    this.streamer.fades.update();
    this.focus.update(dt);
    this.#watch.update(dt, this.focus);
    this.#clock += dt;
    const { x, z } = this.focus;
    if (this.#clock < PLAN_SECONDS && Math.abs(x - this.#plannedX) + Math.abs(z - this.#plannedZ) < PLAN_METRES) return;
    this.#clock = 0;
    this.#plannedX = x;
    this.#plannedZ = z;
    this.streamer.plan();
  }

  setFocus(source: () => Point3): void {
    this.focus.source = source;
  }

  addLayer(layer: TileLayer): Unsubscribe {
    return this.streamer.addLayer(layer);
  }

  tile(key: TileKey): TileData | undefined {
    return this.streamer.tile(key)?.data;
  }

  tileLevel(key: TileKey): TileLevel {
    return this.streamer.level(key);
  }

  isReady(x: number, z: number, radius: number): boolean {
    return this.streamer.readiness(x, z, radius) >= 1;
  }

  prepare(x: number, z: number, radius = 250): Promise<void> {
    const calls = [...this.#arrivals].map((f) => f(x, z).catch((error: unknown) => this.#log.error('something at the place of arrival is missing:', error)));
    return this.streamer.prepare(x, z, radius).then(() => new Promise((done) => {
      setTimeout(done, ARRIVAL_SECONDS * 1000);
      void Promise.all(calls).then(() => done());
    }));
  }

  onArrival(prepare: (x: number, z: number) => Promise<void>): Unsubscribe {
    this.#arrivals.add(prepare);
    return () => void this.#arrivals.delete(prepare);
  }

  toLocal(latLon: LatLon): { x: number; z: number } {
    return this.#frame.toLocal(latLon);
  }

  toLatLon(x: number, z: number): LatLon {
    return this.#frame.toLatLon(x, z);
  }

  groundAt(x: number, z: number): GroundDef {
    return this.#ground.groundAt(x, z);
  }

  groundHeight(x: number, z: number): number {
    return this.#ground.groundHeight(x, z);
  }

  addFloor(source: FloorSource): Unsubscribe {
    this.#floors.push(source);
    return () => void this.#floors.splice(this.#floors.indexOf(source), 1);
  }

  surfaceHeight(x: number, z: number, yMax = Infinity): number {
    let y = this.#ground.surfaceHeight(x, z, yMax);
    for (let i = 0; i < this.#floors.length; i++) {
      const f = this.#floors[i]!.height(x, z);
      if (f > y && f <= yMax) y = f;
    }
    return y;
  }

  groundNormal(x: number, z: number, out: Point3 = { x: 0, y: 1, z: 0 }): Point3 {
    return this.#ground.groundNormal(x, z, out);
  }

  isWater(x: number, z: number): boolean {
    return this.#ground.isWater(x, z);
  }

  waterDepth(x: number, z: number): number {
    return this.#ground.waterDepth(x, z);
  }

  surfaceType(x: number, z: number): SurfaceType {
    return this.#ground.surfaceType(x, z);
  }

  isInsideBuilding(x: number, z: number): boolean {
    for (let i = 0; i < this.#floors.length; i++) if (this.#floors[i]!.blocked(x, z)) return true;
    return this.#ground.isInsideBuilding(x, z);
  }

  poisNear(x: number, z: number, radius: number, types?: readonly string[]): readonly PoiRecord[] {
    return this.#ground.poisNear(x, z, radius, types);
  }

  districtAt(x: number, z: number): DistrictManifest | null {
    return this.#districts.at(x, z);
  }

  dispose(): void {
    this.streamer.dispose();
  }
}
