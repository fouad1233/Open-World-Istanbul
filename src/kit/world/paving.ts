/** What people have laid: the crisp polygons of the `streets` module as a raster of one metre, for everybody who plants or paints between them. */
import type { TileData } from '@contracts';
import { TILE_SIZE } from './constants.ts';
import { GROUND } from './tables.ts';

const N = TILE_SIZE;
/** Classes that the `streets` module draws as crisp polygons. */
const LAID = new Set(['road', 'road-cobble', 'plaza', 'path', 'parking', 'steps', 'tram', 'apron', 'quay', 'pier', 'pitch-hard', 'playground', 'runway', 'industrial', 'sidewalk', 'island']);
export const isLaid: readonly boolean[] = GROUND.map((g) => LAID.has(g.id));
const DRIVEN = GROUND.map((g) => ['road', 'road-cobble', 'tram', 'parking', 'runway'].includes(g.id));
/** Growing ground narrower than twice this many metres is no lawn. */
const SLIVER = 1.6;

/** Distance in metres from every 1 m cell to the nearest blocked one, up to 60; two sweeps, 4 % too long at most. */
export function distanceTo(blocked: (cell: number) => boolean): Float32Array {
  const d = new Float32Array(N * N), D = Math.SQRT2;
  for (let c = 0; c < d.length; c++) d[c] = blocked(c) ? 0 : 60;
  const relax = (c: number, from: number, step: number): void => {
    if (d[from]! + step < d[c]!) d[c] = d[from]! + step;
  };
  for (let j = 0, c = 0; j < N; j++) for (let i = 0; i < N; i++, c++) {
    if (i) relax(c, c - 1, 1);
    if (j) relax(c, c - N, 1);
    if (i && j) relax(c, c - N - 1, D);
    if (j && i < N - 1) relax(c, c - N + 1, D);
  }
  for (let j = N - 1, c = N * N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--, c--) {
    if (i < N - 1) relax(c, c + 1, 1);
    if (j < N - 1) relax(c, c + N, 1);
    if (i < N - 1 && j < N - 1) relax(c, c + N + 1, D);
    if (i && j < N - 1) relax(c, c + N - 1, D);
  }
  return d;
}

/**
 * 1 where a cell is paved or only touched by paving: the class raster says what covers most of a cell, so asphalt reaches up to a metre
 * into cells that it calls grass.
 */
export function pavedCells(tile: Pick<TileData, 'surfaces' | 'ground'>): Uint8Array {
  const { surfaces: s, ground } = tile, out = new Uint8Array(N * N), rows: number[][] = [];
  for (let c = 0; c < out.length; c++) if (isLaid[ground[c]!]) out[c] = 1;
  for (let p = 0; p < s.count; p++) {
    if (!isLaid[s.ground[p]!]) continue;
    let low = Infinity, high = -1;
    // Four lines per metre through the polygon; whole cells between the crossings.
    for (let r = s.polyStart[p]!; r < s.polyStart[p + 1]!; r++) for (let i = s.ringStart[r]!, j = s.ringStart[r + 1]! - 1; i < s.ringStart[r + 1]!; j = i++) {
      let ax = s.xz[j * 2]!, az = s.xz[j * 2 + 1]! * 4, bx = s.xz[i * 2]!, bz = s.xz[i * 2 + 1]! * 4;
      if (az > bz) [ax, az, bx, bz] = [bx, bz, ax, az];
      const from = Math.max(0, Math.ceil(az - 0.5)), to = Math.min(N * 4 - 1, Math.ceil(bz - 0.5) - 1), k = (bx - ax) / (bz - az);
      for (let z = from; z <= to; z++) (rows[z] ??= []).push(ax + (z + 0.5 - az) * k);
      if (to >= from) [low, high] = [Math.min(low, from), Math.max(high, to)];
    }
    for (let z = low; z <= high; z++) {
      const cut = rows[z];
      if (!cut?.length) continue;
      cut.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cut.length; k += 2) {
        const a = Math.max(0, Math.floor(cut[k]! + 0.05)), b = Math.min(N, Math.ceil(cut[k + 1]! - 0.05));
        if (b > a) out.fill(1, (z >> 2) * N + a, (z >> 2) * N + b);
      }
      cut.length = 0;
    }
  }
  return out;
}

/**
 * Strips a few feet wide that are left over between two carriageways, as numbers of cells. On the map they are grass, in the city somebody
 * has paved them.
 */
export function slivers(tile: Pick<TileData, 'surfaces' | 'ground'>, paved: Uint8Array = pavedCells(tile), room: Float32Array = distanceTo((c) => paved[c] === 1)): Uint32Array {
  const { ground } = tile, found: number[] = [], roomy = distanceTo((c) => room[c]! >= SLIVER), driven = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < N && j < N && DRIVEN[ground[j * N + i]!]!;
  const houses = GROUND.findIndex((g) => g.id === 'building');
  for (let j = 0, c = 0; j < N; j++) for (let i = 0; i < N; i++, c++) {
    if (isLaid[ground[c]!] || ground[c] === houses || room[c]! >= SLIVER || roomy[c]! <= SLIVER) continue;
    // Cars on both sides, whatever way the strip runs.
    for (const [x, z] of AXES) {
      let a = false, b = false;
      for (let k = 1; k <= 3; k++) {
        a ||= driven(i + x * k, j + z * k);
        b ||= driven(i - x * k, j - z * k);
      }
      if (!a || !b) continue;
      found.push(c);
      break;
    }
  }
  return Uint32Array.from(found);
}
const AXES = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;
