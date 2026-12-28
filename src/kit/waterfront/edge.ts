/** The exact edge between ground and sea of one map tile, as `tools/geo/owi_geo/shore.py` writes it. */
import type { TileSource } from '@contracts';
import { gunzip, readColumns } from '@core/columns/columns.ts';
import { HEIGHT_ROW, inZone, patchHeight, patchWeight, TILE_SIZE } from '@kit/world/index.ts';

export interface ShoreEdge {
  /** Nodes of the 131 x 131 terrain grid that stand at a wall, how far they move (x z pairs, metres) and their height there. */
  node: Uint16Array;
  move: Float32Array;
  y: Float32Array;
  /** Nodes of the 8 m grid that have another height when seen from afar. */
  farNode: Uint16Array;
  farY: Float32Array;
  /** Quay walls: x z pairs in metres from the corner of the tile, water on the right. */
  walls: Float32Array[];
}

const CELL = TILE_SIZE / (HEIGHT_ROW - 3);
const cache = new Map<string, { bytes: number; edge: Promise<ShoreEdge | null> }>();

/** Null for a tile without a quay. Ask only for tiles with sea: the file is unpacked once more. */
export function openShore(source: TileSource): Promise<ShoreEdge | null> {
  const known = cache.get(source.key);
  if (known?.bytes === source.bytes.byteLength) return known.edge;
  const edge = gunzip(source.bytes).then((raw) => decode(raw, source));
  cache.set(source.key, { bytes: source.bytes.byteLength, edge });
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return edge;
}

function decode(raw: ArrayBuffer, source: TileSource): ShoreEdge | null {
  const c = readColumns(raw);
  if (!c.has('e.node')) return null;
  const xz = c.floats('q.xz'), walls: Float32Array[] = [];
  let at = 0;
  for (const n of c.get('q.size')) walls.push(xz.slice(at * 2, (at += n) * 2).map((v) => v + TILE_SIZE / 2));
  return yieldTo(source, {
    node: Uint16Array.from(c.get('e.node')), move: c.floats('e.move'), y: c.floats('e.y'),
    farNode: Uint16Array.from(c.get('v.node')), farY: c.floats('v.y'), walls,
  });
}

/** Places that shape their own ground or paving keep their own quay: no wall there, and the nodes stay where they are. */
export function yieldTo(source: Pick<TileSource, 'tx' | 'tz' | 'patches' | 'clears'>, edge: ShoreEdge): ShoreEdge {
  const own = source.clears.filter((z) => z.what.includes('surfaces') && (z.circle || z.polygon)), { patches } = source;
  if (!own.length && !patches.length) return edge;
  const x0 = source.tx * TILE_SIZE, z0 = source.tz * TILE_SIZE;
  const taken = (x: number, z: number): boolean => patches.some((p) => patchWeight(p, x, z) > 0) || own.some((a) => inZone(a, x, z));
  const place = (n: number): [number, number] => [x0 + ((n % HEIGHT_ROW) - 1) * CELL, z0 + (Math.floor(n / HEIGHT_ROW) - 1) * CELL];
  const move = edge.move.slice(), y = edge.y.slice();
  edge.node.forEach((n, i) => {
    const [x, z] = place(n);
    if (!taken(x, z)) return;
    move[i * 2] = move[i * 2 + 1] = 0;
    y[i] = patchHeight(patches, x, z, y[i]!);
  });
  const far = Array.from(edge.farNode, (_, i) => i).filter((i) => !taken(...place(edge.farNode[i]!)));
  return {
    node: edge.node, move, y, farNode: Uint16Array.from(far, (i) => edge.farNode[i]!), farY: Float32Array.from(far, (i) => edge.farY[i]!),
    walls: edge.walls.flatMap((w) => outside(w, (x, z) => taken(x0 + x, z0 + z))),
  };
}

/** The stretches of a line outside of the places that `hit` names, looked at once a metre. */
function outside(line: Float32Array, hit: (x: number, z: number) => boolean): Float32Array[] {
  const out: Float32Array[] = [];
  let run: number[] = [];
  const end = (): void => {
    if (run.length > 2) out.push(Float32Array.from(run));
    run = [];
  };
  for (let v = 0; v + 1 < line.length; v += 2) {
    const last = v + 3 >= line.length, dx = last ? 0 : line[v + 2]! - line[v]!, dz = last ? 0 : line[v + 3]! - line[v + 1]!, n = last ? 1 : Math.max(1, Math.ceil(Math.hypot(dx, dz)));
    for (let k = 0; k < n; k++) {
      const x = line[v]! + (dx * k) / n, z = line[v + 1]! + (dz * k) / n;
      if (hit(x, z)) end();
      else run.push(x, z);
    }
  }
  end();
  return out;
}
