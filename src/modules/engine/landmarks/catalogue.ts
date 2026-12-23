import type { DistrictManifest, LandmarkEntry, LatLon, TileKey } from '@contracts';
import { headingToYaw, tileKey } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';
import { reachOf, type Reach } from './levels.ts';

/** One landmark at its place on the map. */
export interface Site extends Reach {
  /** `district/landmark`, for messages. */
  name: string;
  id: string;
  entry: LandmarkEntry;
  /** Path below `src/content/districts/` without extension. */
  file: string;
  x: number;
  z: number;
  yaw: number;
  /** Tile of the middle; its colliders live as long as this tile is near. */
  tile: TileKey;
  /** All tiles the model may stand on. */
  tiles: ReadonlySet<TileKey>;
  floodlight: string | null;
}

const WARM = '#ffcb8a';
/** Lit by floodlights every night in the real city. */
const HISTORIC = new Set<LandmarkEntry['kind']>(['mosque', 'church', 'synagogue', 'palace', 'tower', 'fortress', 'wall', 'monument', 'museum', 'bazaar', 'fountain', 'ruin', 'station']);

/** All landmarks of all districts. Of two entries with the same id the first one stays, `report` hears about the other. */
export function collectSites(manifests: Iterable<DistrictManifest>, toLocal: (at: LatLon) => { x: number; z: number }, report: (problem: string) => void): Site[] {
  const out = new Map<string, Site>();
  for (const d of manifests) for (const entry of d.landmarks) {
    const name = `${d.id}/${entry.id}`, { x, z } = toLocal(entry.at), numbers = [x, z, entry.headingDeg, entry.height, entry.radius];
    if (out.has(entry.id)) report(`${name}: the id is taken by ${out.get(entry.id)!.name}`);
    else if (!numbers.every(Number.isFinite) || entry.height <= 0 || entry.radius <= 0) report(`${name}: at, headingDeg, height and radius must be numbers, the last two above 0`);
    else out.set(entry.id, {
      name, id: entry.id, entry, file: `${d.id}/${entry.file}`, x, z, yaw: headingToYaw(entry.headingDeg), ...reachOf(entry.radius, entry.height),
      tile: tileKey(Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE)), tiles: tilesAround(x, z, entry.radius),
      floodlight: entry.floodlight === false ? null : (entry.floodlight ?? (HISTORIC.has(entry.kind) ? WARM : null)),
    });
  }
  return [...out.values()];
}

function tilesAround(x: number, z: number, r: number): Set<TileKey> {
  const out = new Set<TileKey>(), at = (v: number): number => Math.floor(v / TILE_SIZE);
  for (let tz = at(z - r); tz <= at(z + r); tz++) for (let tx = at(x - r); tx <= at(x + r); tx++) out.add(tileKey(tx, tz));
  return out;
}
