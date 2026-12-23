/**
 * Roof planes over any footprint: every edge of the outline walks inwards at its own speed and leaves a sloping plane
 * behind (a straight skeleton). Edges with speed 0 stay where they are and leave an upright gable.
 */
export interface Front { x: number[]; z: number[]; /** Metres per unit of time. */ speed: number[]; /** Number of the outline edge, kept when edges are cut. */ edge: number[] }

/** Part of the plane of `edge`, between times t0 and t1: a0 to b0 below, a1 to b1 above (one point at a peak). */
export type Slab = (edge: number, speed: number, t0: number, ax0: number, az0: number, bx0: number, bz0: number, t1: number, ax1: number, az1: number, bx1: number, bz1: number) => void;

interface Loop { x: number[]; z: number[]; s: number[]; e: number[]; dx: number[]; dz: number[]; vx: number[]; vz: number[] }

const EPS = 1e-4;

function makeLoop(x: number[], z: number[], s: number[], e: number[], dx: number[], dz: number[]): Loop {
  return { x, z, s, e, dx, dz, vx: [], vz: [] };
}

/** Speed of every corner from the two edges that meet there. */
function velocities(l: Loop): void {
  const n = l.x.length;
  l.vx.length = l.vz.length = n;
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n, ax = l.dx[h], az = l.dz[h], bx = l.dx[i], bz = l.dz[i], det = ax * bz - az * bx, A = l.s[h], B = l.s[i];
    if (Math.abs(det) < 0.02) {
      const same = ax * bx + az * bz > 0, k = Math.max(A, B);
      l.vx[i] = same ? bz * k : 0;
      l.vz[i] = same ? -bx * k : 0;
    } else {
      l.vx[i] = (B * ax - A * bx) / det;
      l.vz[i] = (B * az - A * bz) / det;
    }
  }
}

function area(l: Loop): number {
  let a = 0;
  for (let i = 0, n = l.x.length; i < n; i++) a += l.x[i] * l.z[(i + 1) % n] - l.x[(i + 1) % n] * l.z[i];
  return a / 2;
}

const drop = (l: Loop, i: number): void => {
  for (const list of [l.x, l.z, l.s, l.e, l.dx, l.dz]) list.splice(i, 1);
};

/** Removes edges that have shrunk to nothing. */
function clean(l: Loop): void {
  for (let i = 0; i < l.x.length && l.x.length > 2;) {
    const j = (i + 1) % l.x.length;
    if (Math.hypot(l.x[j] - l.x[i], l.z[j] - l.z[i]) < 2e-3) {
      // Edge i is gone: its end point carries on with the next edge.
      drop(l, i);
      i = 0;
    } else i++;
  }
}

/**
 * Runs the front from time `from` to `until` at most. Returns the loops that are left then: flat tops, empty when
 * all planes have met in ridges.
 */
export function sweepRoof(rings: readonly Front[], from: number, until: number, slab: Slab): Array<Pick<Loop, 'x' | 'z'>> {
  let loops: Loop[] = rings.map((r) => {
    const n = r.x.length, dx: number[] = [], dz: number[] = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, l = Math.hypot(r.x[j] - r.x[i], r.z[j] - r.z[i]) || 1;
      dx.push((r.x[j] - r.x[i]) / l);
      dz.push((r.z[j] - r.z[i]) / l);
    }
    return makeLoop(r.x.slice(), r.z.slice(), r.speed.slice(), r.edge.slice(), dx, dz);
  });
  let t = from, guard = rings.reduce((n, r) => n + r.x.length, 0) * 4 + 8;
  while (loops.length && t < until - EPS && guard-- > 0) {
    let next = until - t, splitLoop = -1, splitAt = -1, hitLoop = -1, hitEdge = -1;
    for (const l of loops) velocities(l);
    loops.forEach((l, li) => {
      const n = l.x.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, len = (l.x[j] - l.x[i]) * l.dx[i] + (l.z[j] - l.z[i]) * l.dz[i], rate = (l.vx[j] - l.vx[i]) * l.dx[i] + (l.vz[j] - l.vz[i]) * l.dz[i];
        if (rate < -1e-6) {
          const at = Math.max(0, len / -rate);
          if (at < next - 1e-7) {
            next = at;
            splitLoop = -1;
          }
        }
      }
      // Corners that point into the roof may cut another edge in two.
      for (let i = 0; i < n; i++) {
        const h = (i + n - 1) % n;
        if (l.dx[h] * l.dz[i] - l.dz[h] * l.dx[i] < 0.03) continue;
        loops.forEach((m, mi) => {
          const k = m.x.length;
          for (let e = 0; e < k; e++) {
            if (mi === li && (e === i || e === h)) continue;
            const nx = m.dz[e], nz = -m.dx[e], gap = (l.x[i] - m.x[e]) * nx + (l.z[i] - m.z[e]) * nz, close = m.s[e] - (l.vx[i] * nx + l.vz[i] * nz);
            if (gap < -1e-3 || close < 1e-6) continue;
            const at = Math.max(0, gap / close);
            if (at > next - 1e-7) continue;
            const f = (e + 1) % k, px = l.x[i] + l.vx[i] * at, pz = l.z[i] + l.vz[i] * at;
            const a = (px - m.x[e] - m.vx[e] * at) * m.dx[e] + (pz - m.z[e] - m.vz[e] * at) * m.dz[e], b = (m.x[f] + m.vx[f] * at - px) * m.dx[e] + (m.z[f] + m.vz[f] * at - pz) * m.dz[e];
            if (a < -1e-3 || b < -1e-3) continue;
            next = at;
            splitLoop = li;
            splitAt = i;
            hitLoop = mi;
            hitEdge = e;
          }
        });
      }
    });

    for (const l of loops) {
      const n = l.x.length, x1 = l.x.map((x, i) => x + l.vx[i] * next), z1 = l.z.map((z, i) => z + l.vz[i] * next);
      if (next > EPS) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        slab(l.e[i], l.s[i], t, l.x[i], l.z[i], l.x[j], l.z[j], t + next, x1[i], z1[i], x1[j], z1[j]);
      }
      l.x = x1;
      l.z = z1;
    }
    t += next;
    if (splitLoop >= 0) loops = split(loops, splitLoop, splitAt, hitLoop, hitEdge);
    for (const l of loops) clean(l);
    // Solid loops have negative area here because z points south; holes are kept until they meet something.
    loops = loops.filter((l) => l.x.length > 2 && Math.abs(area(l)) > 0.02);
  }
  return loops;
}

function split(loops: Loop[], li: number, i: number, mi: number, e: number): Loop[] {
  const l = loops[li], m = loops[mi], rest = loops.filter((_, k) => k !== li && k !== mi);
  const px = l.x[i], pz = l.z[i];
  const part = (src: Loop, a: number, b: number): Loop => {
    // Corners a to b (inclusive, round the ring) with the edges that start there.
    const n = src.x.length, out = makeLoop([], [], [], [], [], []);
    for (let k = a, c = 0; c <= n; k = (k + 1) % n, c++) {
      out.x.push(src.x[k]); out.z.push(src.z[k]); out.s.push(src.s[k]); out.e.push(src.e[k]); out.dx.push(src.dx[k]); out.dz.push(src.dz[k]);
      if (k === b) break;
    }
    return out;
  };
  const join = (a: Loop, b: Loop): Loop => makeLoop(a.x.concat(b.x), a.z.concat(b.z), a.s.concat(b.s), a.e.concat(b.e), a.dx.concat(b.dx), a.dz.concat(b.dz));
  const point = (src: Loop, edge: number): Loop => makeLoop([px], [pz], [src.s[edge]], [src.e[edge]], [src.dx[edge]], [src.dz[edge]]);
  const n = l.x.length, k = m.x.length;
  if (li === mi) {
    // One loop becomes two: i .. e plus the new corner, and e+1 .. i-1 plus the new corner.
    const first = part(l, i, e), second = join(point(l, e), part(l, (e + 1) % n, (i + n - 1) % n));
    return [...rest, first, second];
  }
  // A hole meets the outline: one ring that runs round both.
  return [...rest, join(join(part(m, (e + 1) % k, e), part(l, i, (i + n - 1) % n)), point(m, e))];
}
