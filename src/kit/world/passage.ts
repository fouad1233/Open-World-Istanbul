/** Plane geometry of streets that run through houses: the strip of ground a street takes, and which part of a line lies in it. */

/** Closed outline, tile-local or world metres. */
export interface Outline { x: readonly number[]; z: readonly number[] }

/** Even-odd over all rings. */
export function within(rings: readonly Outline[], x: number, z: number): boolean {
  let inside = false;
  for (const { x: X, z: Z } of rings) for (let i = 0, j = X.length - 1; i < X.length; j = i++) if (Z[i]! > z !== Z[j]! > z && x < ((X[j]! - X[i]!) * (z - Z[i]!)) / (Z[j]! - Z[i]!) + X[i]!) inside = !inside;
  return inside;
}

/** Pieces of the way from a to b that lie inside the rings, as metres from a. */
export function spansIn(rings: readonly Outline[], ax: number, az: number, bx: number, bz: number): Array<[number, number]> {
  const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz), cuts = [0, 1], out: Array<[number, number]> = [];
  if (length < 1e-6) return out;
  for (const { x: X, z: Z } of rings) for (let i = 0, j = X.length - 1; i < X.length; j = i++) {
    const ex = X[i]! - X[j]!, ez = Z[i]! - Z[j]!, det = dx * ez - dz * ex;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((X[j]! - ax) * ez - (Z[j]! - az) * ex) / det, u = ((X[j]! - ax) * dz - (Z[j]! - az) * dx) / det;
    if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) cuts.push(t);
  }
  cuts.sort((p, q) => p - q);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const p = cuts[k]!, q = cuts[k + 1]!, m = (p + q) / 2;
    if ((q - p) * length < 1e-4 || !within(rings, ax + dx * m, az + dz * m)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - p * length) < 1e-3) last[1] = q * length;
    else out.push([p * length, q * length]);
  }
  return out;
}

/** What is left of some spans without others. */
export function without(spans: ReadonlyArray<readonly [number, number]>, taken: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  let out = spans.map(([a, b]): [number, number] => [a, b]);
  for (const [a, b] of taken) out = out.flatMap(([p, q]): Array<[number, number]> => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]] as Array<[number, number]>)).filter(([p, q]) => q - p > 1e-3);
  return out;
}

/** The line moved `by` metres to its left (as a walker sees it with north up: against the clock), corners mitred. */
function beside(line: readonly number[], by: number): Array<[number, number]> {
  const n = line.length / 2, dir = (i: number): [number, number] => {
    const k = Math.min(Math.max(i, 0), n - 2), dx = line[k * 2 + 2]! - line[k * 2]!, dz = line[k * 2 + 3]! - line[k * 2 + 1]!, l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  return Array.from({ length: n }, (_, i): [number, number] => {
    const [ax, az] = dir(i - 1), [bx, bz] = dir(i), mx = ax + bx, mz = az + bz, l = Math.hypot(mx, mz) || 1, cos = Math.max(0.5, (mx * bx + mz * bz) / l), k = by / cos / l;
    return [line[i * 2]! + mz * k, line[i * 2 + 1]! - mx * k];
  });
}

/** Ground between the side walls of a passage: `line` is x, z pairs, `left` and `right` metres from it. Runs up on the left and back on the right. */
export function stripOf(line: readonly number[], left: number, right: number): Outline & { /** Corners of the left side. */ half: number } {
  const up = beside(line, left), back = beside(line, -right).reverse(), all = [...up, ...back];
  return { x: all.map((p) => p[0]), z: all.map((p) => p[1]), half: up.length };
}

/** A footprint ring with the `EDGE` flags of its sides. Solid ground lies on the left of the way on a map. */
export interface FlaggedRing extends Outline { readonly flags: readonly number[] }

export const areaOf = ({ x, z }: Outline): number => x.reduce((a, _, i) => a + z[i]! * x[(i + 1) % x.length]! - x[i]! * z[(i + 1) % x.length]!, 0) / 2;

interface Piece { ax: number; az: number; bx: number; bz: number; flags: number }
/** Ends of pieces that belong together lie this close, metres. */
const MEET = 0.03;

/**
 * A footprint cut by a strip (`stripOf`): the ground inside of it, or what is left of the house. New sides get `flags`.
 * Rings of the answer are ordered as in the map: outlines have a positive area, courtyards a negative one.
 */
export function carve(rings: readonly FlaggedRing[], strip: Outline, what: 'inside' | 'outside', flags: number): FlaggedRing[] {
  const pieces: Piece[] = [], add = (ax: number, az: number, bx: number, bz: number, spans: ReadonlyArray<readonly [number, number]>, f: number, back = false): void => {
    const l = Math.hypot(bx - ax, bz - az), at = (s: number): [number, number] => [ax + ((bx - ax) * s) / l, az + ((bz - az) * s) / l];
    for (const [p, q] of spans) {
      const [a, b] = back ? [at(q), at(p)] : [at(p), at(q)];
      pieces.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], flags: f });
    }
  };
  for (const r of rings) r.x.forEach((ax, i) => {
    const j = (i + 1) % r.x.length, az = r.z[i]!, bx = r.x[j]!, bz = r.z[j]!, spans = spansIn([strip], ax, az, bx, bz);
    add(ax, az, bx, bz, what === 'inside' ? spans : without([[0, Math.hypot(bx - ax, bz - az)]], spans), r.flags[i]!);
  });
  strip.x.forEach((ax, i) => {
    const j = (i + 1) % strip.x.length, az = strip.z[i]!, bx = strip.x[j]!, bz = strip.z[j]!;
    add(ax, az, bx, bz, spansIn(rings, ax, az, bx, bz), flags, what === 'inside');
  });
  return loopsOf(pieces);
}

function loopsOf(pieces: Piece[]): FlaggedRing[] {
  const left = new Set(pieces), out: FlaggedRing[] = [];
  for (const first of pieces) {
    if (!left.delete(first)) continue;
    const loop = [first];
    for (let end = first; ;) {
      if (loop.length > 2 && Math.hypot(end.bx - first.ax, end.bz - first.az) < MEET) {
        const kept = loop.filter((p) => Math.hypot(p.bx - p.ax, p.bz - p.az) > 0.02);
        if (kept.length > 2) out.push({ x: kept.map((p) => p.ax), z: kept.map((p) => p.az), flags: kept.map((p) => p.flags) });
        break;
      }
      let next: Piece | undefined, least = MEET;
      for (const p of left) {
        const d = Math.hypot(p.ax - end.bx, p.az - end.bz);
        if (d < least) [next, least] = [p, d];
      }
      if (!next) break;
      left.delete(next);
      loop.push((end = next));
    }
  }
  return out;
}

/** The same rings with corners where they enter and leave the strips; the sides in between get `flag` and nothing else but what `keep` lets through. */
export function openSides(rings: readonly FlaggedRing[], strips: readonly Outline[], flag: number, keep: number): FlaggedRing[] {
  return rings.map((r) => {
    const x: number[] = [], z: number[] = [], flags: number[] = [];
    r.x.forEach((ax, i) => {
      const j = (i + 1) % r.x.length, az = r.z[i]!, dx = r.x[j]! - ax, dz = r.z[j]! - az, l = Math.hypot(dx, dz) || 1, all = strips.flatMap((s) => spansIn([s], ax, az, ax + dx, az + dz)).sort((p, q) => p[0] - q[0]), open: Array<[number, number]> = [];
      for (const [p, q] of all) {
        const last = open[open.length - 1];
        // A pillar thinner than this is none.
        if (last && p - last[1] < 0.35) last[1] = Math.max(last[1], q);
        else if (q - p > 0.15) open.push([p < 0.35 ? 0 : p, q > l - 0.35 ? l : q]);
      }
      const put = (s: number, f: number): void => void (x.push(ax + (dx * s) / l), z.push(az + (dz * s) / l), flags.push(f));
      let at = 0;
      for (const [p, q] of open) {
        if (p > at) put(at, r.flags[i]!);
        put(p, flag | (r.flags[i]! & keep));
        at = q;
      }
      if (at < l) put(at, r.flags[i]!);
    });
    return { x, z, flags };
  });
}
