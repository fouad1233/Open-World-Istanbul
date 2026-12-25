import { NODE_FLAGS, ROAD_FLAGS, type RoadData } from '@kit/world/index.ts';
import type { RoadArrays } from '@contracts/ext/roads.ts';

/** A light belongs to a road that runs through it, and nearer than `END` to a junction to the junction itself. Metres. */
const HIT = 1, END = 3;

/** Cuts roads at traffic lights that stand between two junctions, so that every light is a node. Edges keep their number, new pieces follow at the end. */
export function splitAtLights(data: RoadData, grid: RoadArrays['grid'], lights: ArrayLike<number>): RoadData {
  const { nodes, edges: E, points: P } = data, cuts = new Map<number, Array<{ p: number; t: number; s: number; light: number }>>(), at = new Map<number, number>(), xz = [...nodes.xz], flags = [...nodes.flags];
  for (let l = 0; l < lights.length / 2; l++) {
    const x = lights[l * 2], z = lights[l * 2 + 1], c = Math.floor((x - grid.x) / grid.cell), r = Math.floor((z - grid.z) / grid.cell);
    if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows) continue;
    for (let k = grid.start[r * grid.columns + c]; k < grid.start[r * grid.columns + c + 1]; k++) {
      const e = grid.edges[k];
      if (!(E.flags[e] & ROAD_FLAGS.cars)) continue;
      let best = HIT, hit = null as { p: number; t: number; s: number } | null, s = 0;
      for (let p = E.start[e] + 1; p < E.start[e + 1]; p++) {
        const ax = P.xz[p * 2 - 2], az = P.xz[p * 2 - 1], dx = P.xz[p * 2] - ax, dz = P.xz[p * 2 + 1] - az, d2 = dx * dx + dz * dz, d = Math.sqrt(d2);
        const t = d2 > 0 ? Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / d2, 0), 1) : 0, off = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (off < best) best = off, hit = { p, t, s: s + d * t };
        s += d;
      }
      if (!hit) continue;
      if (hit.s < END) flags[E.from[e]] |= NODE_FLAGS.signals;
      else if (s - hit.s < END) flags[E.to[e]] |= NODE_FLAGS.signals;
      else cuts.set(e, [...(cuts.get(e) ?? []), { ...hit, light: l }]);
    }
  }
  if (!cuts.size) return { ...data, nodes: { ...nodes, flags: Uint8Array.from(flags) } };

  let more = 0;
  for (const [e, list] of cuts) {
    list.sort((a, b) => a.s - b.s);
    // Two lights in the same place: one is enough.
    cuts.set(e, list.filter((c, i) => !i || c.s - list[i - 1].s > END));
    more += cuts.get(e)!.length;
  }
  const count = E.count + more, points: number[] = [], y: number[] = [], size = new Uint32Array(count), edges = { ...E, count };
  for (const key of ['from', 'to', 'class', 'lanesForward', 'lanesBackward', 'speed', 'width', 'flags', 'name', 'osm'] as const) {
    const grown = new (E[key].constructor as new (n: number) => Float32Array)(count);
    grown.set(E[key]);
    (edges as Record<string, unknown>)[key] = grown;
  }
  const tails: Array<{ points: number[]; y: number[] }> = [];
  let next = E.count;
  for (let e = 0; e < E.count; e++) {
    const last = E.start[e + 1], pieces: Array<{ points: number[]; y: number[] }> = [{ points: [], y: [] }], list = cuts.get(e) ?? [];
    let c = 0, here = e;
    for (let p = E.start[e]; p < last; p++) {
      for (; c < list.length && list[c].p === p; c++) {
        const { t, light } = list[c], x = P.xz[p * 2 - 2] + (P.xz[p * 2] - P.xz[p * 2 - 2]) * t, z = P.xz[p * 2 - 1] + (P.xz[p * 2 + 1] - P.xz[p * 2 - 1]) * t, h = P.y[p - 1] + (P.y[p] - P.y[p - 1]) * t;
        let node = at.get(light);
        if (node === undefined) at.set(light, (node = flags.push(NODE_FLAGS.signals) - 1)), xz.push(x, z);
        const piece = pieces[pieces.length - 1], fresh = next++;
        piece.points.push(x, z), piece.y.push(h);
        pieces.push({ points: [x, z], y: [h] });
        for (const key of ['class', 'lanesForward', 'lanesBackward', 'speed', 'width', 'flags', 'name', 'osm'] as const) edges[key][fresh] = E[key][e];
        edges.to[fresh] = E.to[e], edges.to[here] = edges.from[fresh] = node;
        here = fresh;
      }
      const piece = pieces[pieces.length - 1];
      piece.points.push(P.xz[p * 2], P.xz[p * 2 + 1]), piece.y.push(P.y[p]);
    }
    size[e] = pieces[0].y.length;
    for (const v of pieces[0].points) points.push(v);
    for (const v of pieces[0].y) y.push(v);
    tails.push(...pieces.slice(1));
  }
  tails.forEach((t, i) => (size[E.count + i] = t.y.length, points.push(...t.points), y.push(...t.y)));
  const start = new Uint32Array(count + 1);
  for (let e = 0; e < count; e++) start[e + 1] = start[e] + size[e];
  return { ...data, nodes: { count: flags.length, xz: Float32Array.from(xz), flags: Uint8Array.from(flags) }, edges: { ...edges, start }, points: { count: y.length, xz: Float32Array.from(points), y: Float32Array.from(y) } };
}
