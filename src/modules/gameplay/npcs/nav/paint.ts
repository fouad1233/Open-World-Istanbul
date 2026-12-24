import type { GroundId, TileData } from '@contracts';
import type { FootGrid, FootWay } from '@contracts/ext/npcs.ts';
import { BARRIER_KINDS, GROUND, MARK_KINDS, TILE_SIZE as N } from '@kit/world/index.ts';
import { CELL, CLUTTER, COUNT, COUNTS, DECK, isRoad, SQUARE, SQUARES } from './cells.ts';

const KIND: Partial<Record<GroundId, number>> = {
  sidewalk: CELL.pave, path: CELL.pave, steps: CELL.pave, pier: CELL.pave, quay: CELL.pave, plaza: CELL.plaza, sand: CELL.pave, track: CELL.pave,
  road: CELL.road, 'road-cobble': CELL.road, parking: CELL.road, tram: CELL.road, yard: CELL.yard,
  building: CELL.blocked, water: CELL.blocked, sea: CELL.blocked, rail: CELL.blocked, runway: CELL.blocked, apron: CELL.blocked,
};
const TABLE = Uint8Array.from(GROUND, (g) => KIND[g.id] ?? CELL.green);
const WET = Uint8Array.from(GROUND, (g) => (g.id === 'water' || g.id === 'sea' ? 1 : 0));
const ZEBRA = MARK_KINDS.indexOf('zebra'), RAILING = BARRIER_KINDS.indexOf('railing'), GUARD = BARRIER_KINDS.indexOf('guard-rail');
/** A lane without a pavement within this many metres is walked along its side. */
const PAVEMENT_NEAR = 5;
const FAR = 250;

/** Pure: the tile as people see it. About 15 ms, so it runs in a worker. */
export function paintFootGrid(tile: TileData, ways: readonly FootWay[]): FootGrid {
  const cells = new Uint8Array(N * N), wet = new Uint8Array(N * N);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = TABLE[tile.ground[i]!]!;
    wet[i] = WET[tile.ground[i]!]!;
  }
  paintDecks(tile, ways, cells, wet);
  paintZebras(tile.marks, cells);
  const { barriers: b, trees } = tile;
  for (let l = 0; l < b.count; l++) {
    if (b.kind[l] === RAILING || b.kind[l] === GUARD) continue;
    for (let v = b.start[l]! + 1; v < b.start[l + 1]!; v++) stroke(b.xz[v * 2 - 2]!, b.xz[v * 2 - 1]!, b.xz[v * 2]!, b.xz[v * 2 + 1]!, (i) => {
      if (!isRoad(cells[i]!)) cells[i] = CELL.blocked;
    });
  }
  markEdges(cells);
  const room = distance(cells, (c) => (c & 7) === CELL.blocked, 7);
  for (let i = 0; i < cells.length; i++) if (cells[i]! & 7) cells[i]! |= Math.min(7, room[i]!) << 3;
  for (let t = 0; t < trees.count; t++) {
    const x = Math.floor(trees.xz[t * 2]!), z = Math.floor(trees.xz[t * 2 + 1]!);
    if (x >= 0 && z >= 0 && x < N && z < N) cells[z * N + x]! |= CLUTTER;
  }
  return { cells, ...survey(cells, wet) };
}

/** Bridges over water, and piers: the raster below them is sea. */
function paintDecks(tile: TileData, ways: readonly FootWay[], cells: Uint8Array, wet: Uint8Array): void {
  for (const deck of tile.decks) {
    if (deck.kind === 'lid') continue;
    const { positions: p, indices } = deck;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]! * 3, indices[t + 1]! * 3, indices[t + 2]! * 3];
      const ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, cx = p[c]!, cz = p[c + 2]!;
      const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (Math.abs(area) < 1e-3) continue;
      const x1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx))), z1 = Math.min(N - 1, Math.floor(Math.max(az, bz, cz)));
      for (let z = Math.max(0, Math.floor(Math.min(az, bz, cz))); z <= z1; z++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= x1; x++) {
        const i = z * N + x;
        if (!wet[i] || cells[i]) continue;
        const px = x + 0.5, pz = z + 0.5, u = ((bx - px) * (cz - pz) - (bz - pz) * (cx - px)) / area, v = ((cx - px) * (az - pz) - (cz - pz) * (ax - px)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const kind = deck.kind === 'bridge' ? onBridge(ways, tile.x + px, tile.z + pz) : CELL.pave;
        if (kind) cells[i] = kind | DECK;
      }
    }
  }
}

function onBridge(ways: readonly FootWay[], x: number, z: number): number {
  let best = Infinity, use: FootWay['use'] = 'none', left = false, right = false, fx = 0, fz = 0;
  for (const w of ways) {
    let near = Infinity, nx = 0, nz = 0;
    for (let k = 2; k < w.xz.length; k += 2) {
      const ax = w.xz[k - 2]!, az = w.xz[k - 1]!, dx = w.xz[k]! - ax, dz = w.xz[k + 1]! - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const ox = x - ax - dx * t, oz = z - az - dz * t, d = Math.hypot(ox, oz) - w.width / 2;
      if (d < near) [near, nx, nz] = [d, ox, oz];
    }
    if (near < best) [best, use] = [near, w.use];
    if (w.use !== 'road' || near > 16) continue;
    if (!left && !right) [fx, fz, left] = [nx, nz, true];
    else if (nx * fx + nz * fz < 0) right = true;
  }
  // Between the two carriageways runs the tram, not a pavement.
  if (left && right && use === 'road') return CELL.road;
  return use === 'none' || best > 8 ? CELL.blocked : use === 'foot' || best > 0.2 ? CELL.pave : CELL.road;
}

function paintZebras(marks: TileData['marks'], cells: Uint8Array): void {
  for (let m = 0; m < marks.count; m++) {
    if (marks.kind[m] !== ZEBRA) continue;
    const half = Math.max(1.2, marks.width[m]! / 2);
    for (let v = marks.start[m]! + 1; v < marks.start[m + 1]!; v++) {
      const ax = marks.xz[v * 2 - 2]!, az = marks.xz[v * 2 - 1]!, bx = marks.xz[v * 2]!, bz = marks.xz[v * 2 + 1]!, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (let o = -half; o <= half; o += 0.5) stroke(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, (i) => {
        if ((cells[i]! & 7) === CELL.road) cells[i] = (cells[i]! & DECK) | CELL.zebra;
      });
    }
  }
}

function stroke(ax: number, az: number, bx: number, bz: number, put: (i: number) => void): void {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(ax + ((bx - ax) * k) / (n || 1)), z = Math.floor(az + ((bz - az) * k) / (n || 1));
    if (x >= 0 && z >= 0 && x < N && z < N) put(z * N + x);
  }
}

/** Chessboard-and-diagonal distance in metres to the next cell that `is`, up to `max`. */
function distance(cells: Uint8Array, is: (cell: number) => boolean, max: number): Uint8Array {
  const d = new Uint8Array(N * N), D = 3, S = 2, top = Math.min(FAR, max * S + 2);
  for (let i = 0; i < d.length; i++) d[i] = is(cells[i]!) ? 0 : top;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x;
    let v = d[i]!;
    if (!v) continue;
    if (x) v = Math.min(v, d[i - 1]! + S);
    if (z) {
      v = Math.min(v, d[i - N]! + S);
      if (x) v = Math.min(v, d[i - N - 1]! + D);
      if (x < N - 1) v = Math.min(v, d[i - N + 1]! + D);
    }
    d[i] = v;
  }
  for (let z = N - 1; z >= 0; z--) for (let x = N - 1; x >= 0; x--) {
    const i = z * N + x;
    let v = d[i]!;
    if (!v) continue;
    if (x < N - 1) v = Math.min(v, d[i + 1]! + S);
    if (z < N - 1) {
      v = Math.min(v, d[i + N]! + S);
      if (x < N - 1) v = Math.min(v, d[i + N + 1]! + D);
      if (x) v = Math.min(v, d[i + N - 1]! + D);
    }
    d[i] = v;
  }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(max, d[i]! >> 1);
  return d;
}

/** The two metres beside the houses in lanes that have no pavement. */
function markEdges(cells: Uint8Array): void {
  const pave = distance(cells, (c) => (c & 7) === CELL.pave || (c & 7) === CELL.plaza, PAVEMENT_NEAR + 1), side = distance(cells, (c) => (c & 7) !== CELL.road && (c & 7) !== CELL.zebra, 3);
  for (let i = 0; i < cells.length; i++) if ((cells[i]! & 7) === CELL.road && pave[i]! > PAVEMENT_NEAR && side[i]! <= 2) cells[i] = (cells[i]! & ~7) | CELL.edge;
}

/** What each 64 m square offers, and the places where somebody can stand with a fishing rod. */
function survey(cells: Uint8Array, wet: Uint8Array): Pick<FootGrid, 'squares' | 'waterside'> {
  const squares = new Uint16Array(SQUARES * SQUARES * COUNTS), places: number[] = [], SLOT = [-1, COUNT.pave, COUNT.green, COUNT.road, COUNT.road, COUNT.edge, COUNT.plaza, -1];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x, kind = cells[i]! & 7, at = (Math.floor(z / SQUARE) * SQUARES + Math.floor(x / SQUARE)) * COUNTS;
    if (SLOT[kind]! >= 0) squares[at + SLOT[kind]!]!++;
    if (kind !== CELL.pave && kind !== CELL.plaza) continue;
    // Open water within three metres, straight ahead in one of four directions.
    for (let q = 0; q < 4; q++) {
      const dx = [0, -1, 0, 1][q]!, dz = [-1, 0, 1, 0][q]!, ex = x + dx * 4, ez = z + dz * 4, n = i + dx + dz * N;
      if (ex < 0 || ez < 0 || ex >= N || ez >= N || x + dx * 2 < 0 || !wet[ez * N + ex] || cells[ez * N + ex]! & 7 || !wet[n] || cells[n]! & 7) continue;
      squares[at + COUNT.water]!++;
      if ((x + z) % 2 === 0) places.push(x + 0.5, z + 0.5, (q * Math.PI) / 2, cells[i]! & DECK ? 1 : 0);
      break;
    }
  }
  return { squares, waterside: Float32Array.from(places) };
}
