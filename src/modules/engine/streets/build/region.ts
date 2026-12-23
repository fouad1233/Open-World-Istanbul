/** Cutting polygons with holes along straight lines, exactly and without slivers. The base of everything in this folder. */
import earcut from 'earcut';

/** Open ring of x, z pairs; the interior is on its left on a map with north up. */
export type Ring = number[];
/** Any number of outlines and holes in any order. */
export type Region = Ring[];

/** Twice the area in the x-z plane; negative for outlines. */
export function area2(ring: ArrayLike<number>): number {
  let a = 0;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return a;
}

/** Square metres covered; holes count negative. */
export const regionArea = (region: Region): number => region.reduce((sum, r) => sum - area2(r) / 2, 0);

export function bounds(region: Region): [x0: number, z0: number, x1: number, z1: number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of region) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < x0) x0 = r[i];
    if (r[i] > x1) x1 = r[i];
    if (r[i + 1] < z0) z0 = r[i + 1];
    if (r[i + 1] > z1) z1 = r[i + 1];
  }
  return [x0, z0, x1, z1];
}

/** Piece of a ring on one side of the line; `from` and `to` are where it starts and ends along the line. */
interface Chain { points: Ring; from: number; to: number }

/**
 * Cuts along the line a·x + b·z = c and returns the parts below and above. A corner exactly on the line counts as
 * above, so every crossing is a clean one and both parts share their new corners exactly.
 */
export function split(region: Region, a: number, b: number, c: number): [below: Region, above: Region] {
  const below: Region = [], above: Region = [], low: Chain[] = [], high: Chain[] = [];
  for (const ring of region) {
    const n = ring.length;
    let under = 0;
    for (let i = 0; i < n; i += 2) if (a * ring[i] + b * ring[i + 1] < c) under++;
    if (under === 0) above.push(ring);
    else if (under * 2 === n) below.push(ring);
    else cutRing(ring, a, b, c, low, high);
  }
  if (low.length) join(low, below);
  if (high.length) join(high, above);
  return [below, above];
}

function cutRing(ring: Ring, a: number, b: number, c: number, low: Chain[], high: Chain[]): void {
  const n = ring.length, side = (i: number): number => a * ring[i] + b * ring[i + 1] - c;
  let start = 0;
  while (side(start) < 0 === side((start + n - 2) % n) < 0) start += 2;
  let x = 0, z = 0;
  const cross = (i: number): number => {
    const j = (i + n - 2) % n, di = side(i), dj = side(j), t = dj / (dj - di);
    x = b === 0 ? c / a : ring[j] + (ring[i] - ring[j]) * t;
    z = b === 0 ? ring[j + 1] + (ring[i + 1] - ring[j + 1]) * t : (c - a * x) / b;
    return a * z - b * x;
  };
  const first = cross(start), fx = x, fz = z;
  let chain: Chain = { points: [x, z], from: first, to: 0 };
  for (let k = 0; k < n; k += 2) {
    const i = (start + k) % n;
    if (k > 0 && side(i) < 0 !== side((i + n - 2) % n) < 0) {
      chain.to = cross(i);
      chain.points.push(x, z);
      (side((i + n - 2) % n) < 0 ? low : high).push(chain);
      chain = { points: [x, z], from: chain.to, to: 0 };
    }
    chain.points.push(ring[i], ring[i + 1]);
  }
  chain.to = first;
  chain.points.push(fx, fz);
  (side((start + n - 2) % n) < 0 ? low : high).push(chain);
}

/** Closes the chains of one side: along the line the inside lies between the 1st and 2nd crossing, the 3rd and 4th... */
function join(chains: Chain[], out: Region): void {
  if (chains.length === 1) {
    close(chains[0].points, out);
    return;
  }
  const ends: Array<{ t: number; chain: number; start: boolean }> = [];
  chains.forEach((c, i) => ends.push({ t: c.from, chain: i, start: true }, { t: c.to, chain: i, start: false }));
  ends.sort((p, q) => p.t - q.t);
  const next = new Int32Array(chains.length).fill(-1);
  for (let i = 0; i + 1 < ends.length; i += 2) {
    // Where corners touch, several crossings share a place and may be in the wrong order.
    for (let j = i + 1; ends[i].start === ends[i + 1].start && j < ends.length; j++) if (ends[j].start !== ends[i].start) [ends[i + 1], ends[j]] = [ends[j], ends[i + 1]];
    const [p, q] = [ends[i], ends[i + 1]];
    if (p.start !== q.start) next[p.start ? q.chain : p.chain] = p.start ? p.chain : q.chain;
  }
  const done = new Uint8Array(chains.length);
  for (let i = 0; i < chains.length; i++) {
    if (done[i]) continue;
    const ring: Ring = [];
    for (let k = i; k >= 0 && !done[k]; k = next[k]) {
      done[k] = 1;
      const p = chains[k].points, same = p[0] === ring[ring.length - 2] && p[1] === ring[ring.length - 1];
      for (let v = same ? 2 : 0; v < p.length; v++) ring.push(p[v]);
    }
    close(ring, out);
  }
}

/** Drops doubled corners, which come from corners exactly on the cutting line, and pieces without area. */
function close(ring: Ring, out: Region): void {
  const n = ring.length;
  let k = 2;
  for (let i = 2; i < n; i += 2) {
    if (ring[i] === ring[k - 2] && ring[i + 1] === ring[k - 1]) continue;
    if (k !== i) ring[k] = ring[i], ring[k + 1] = ring[i + 1];
    k += 2;
  }
  while (k > 2 && ring[0] === ring[k - 2] && ring[1] === ring[k - 1]) k -= 2;
  if (k !== n) ring.length = k;
  if (k >= 6 && Math.abs(area2(ring)) > 1e-5) out.push(ring);
}

function inside(ring: Ring, x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) hit = !hit;
  }
  return hit;
}

export const contains = (region: Region, x: number, z: number): boolean => region.reduce((hit, r) => (inside(r, x, z) ? !hit : hit), false);

function convex(ring: Ring): boolean {
  const n = ring.length;
  let ax = ring[n - 4], az = ring[n - 3], bx = ring[n - 2], bz = ring[n - 1];
  for (let i = 0; i < n; i += 2) {
    const cx = ring[i], cz = ring[i + 1];
    if ((bx - ax) * (cz - bz) - (bz - az) * (cx - bx) > 1e-7) return false;
    ax = bx, az = bz, bx = cx, bz = cz;
  }
  return true;
}

/** Triangles that face up. `vertex` is asked once per corner of every ring. */
export function fill(region: Region, vertex: (x: number, z: number) => number, triangle: (a: number, b: number, c: number) => void): void {
  const holes = region.filter((r) => area2(r) > 0);
  for (const outer of region) {
    if (area2(outer) >= 0) continue;
    const mine = holes.length ? holes.filter((h) => region.length === holes.length + 1 || inside(outer, h[0], h[1])) : holes;
    const ids: number[] = [], n = outer.length;
    for (let i = 0; i < n; i += 2) ids.push(vertex(outer[i], outer[i + 1]));
    if (!mine.length && convex(outer)) {
      for (let i = 2; i < ids.length; i++) {
        const k = i * 2, area = (outer[k - 2] - outer[0]) * (outer[k + 1] - outer[1]) - (outer[k - 1] - outer[1]) * (outer[k] - outer[0]);
        if (area < -1e-7) triangle(ids[0], ids[i - 1], ids[i]);
      }
      continue;
    }
    const flat = outer.slice(), starts: number[] = [];
    for (const h of mine) {
      starts.push(flat.length / 2);
      for (let i = 0; i < h.length; i += 2) {
        flat.push(h[i], h[i + 1]);
        ids.push(vertex(h[i], h[i + 1]));
      }
    }
    const t = earcut(flat, starts.length ? starts : undefined, 2);
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i], t[i + 1], t[i + 2]];
      const area = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2]);
      if (area < -1e-9) triangle(ids[a], ids[b], ids[c]);
      else if (area > 1e-9) triangle(ids[a], ids[c], ids[b]);
    }
  }
}

/** Polygon `p` of a set as a region with its own arrays. */
export function polygonOf(set: { polyStart: Uint32Array; ringStart: Uint32Array; xz: Float32Array }, p: number): Region {
  const out: Region = [];
  for (let r = set.polyStart[p]; r < set.polyStart[p + 1]; r++) out.push(Array.from(set.xz.subarray(set.ringStart[r] * 2, set.ringStart[r + 1] * 2)));
  return out;
}

/** Convex quad between two cross-sections of a strip, turned so that it faces up. */
export function quad(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): Region {
  const r = [ax, az, bx, bz, cx, cz, dx, dz];
  return [area2(r) < 0 ? r : [dx, dz, cx, cz, bx, bz, ax, az]];
}
