/** Real steps where the map says steps: level treads and risers instead of a ramp. */
import { lookIndex } from '../looks.ts';
import type { MeshWriter } from './buffers.ts';
import { drape } from './drape.ts';
import { layAngle, LIFT, type Plan } from './plan.ts';
import { bounds, contains, fill, type Region, regionArea, split } from './region.ts';

const RISER = 0.165, SAMPLE = 0.5;
/** Shade of the back and the front of a tread and of a riser: the light that the step above takes away. */
const BACK = 190, FRONT = 255, FACE_LOW = 120, FACE_HIGH = 215;

/** One level tread with everything that hangs down from its edges. */
interface Tread {
  region: Region;
  y: number;
  /** Uphill direction, and the place of the front edge along it. */
  ux: number;
  uz: number;
  front: number;
  back: number;
  /** How far the front goes down. */
  drop: number;
}

/** False when the ground is too flat for steps; it is then paved like a path. */
export function buildStairs(plan: Plan, region: Region, seed: number, out: MeshWriter): boolean {
  const { relief } = plan, [x0, z0, x1, z1] = bounds(region), theta = layAngle(region);
  // Which way is up? The mean slope decides between the two directions of the polygon's edges.
  let gx = 0, gz = 0, n = 0;
  for (let x = x0 + 0.4; x < x1; x += 0.8) for (let z = z0 + 0.4; z < z1; z += 0.8) if (contains(region, x, z)) {
    gx += relief.height(x + 0.5, z) - relief.height(x - 0.5, z);
    gz += relief.height(x, z + 0.5) - relief.height(x, z - 0.5);
    n++;
  }
  if (n < 3 || Math.hypot(gx, gz) / n < 0.04) return false;
  let ux = Math.cos(theta), uz = Math.sin(theta);
  if (Math.abs(ux * gx + uz * gz) < Math.abs(-uz * gx + ux * gz)) [ux, uz] = [-uz, ux];
  if (ux * gx + uz * gz < 0) ux = -ux, uz = -uz;

  let s0 = Infinity, s1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (const r of region) for (let i = 0; i < r.length; i += 2) {
    const s = r[i] * ux + r[i + 1] * uz, w = r[i + 1] * ux - r[i] * uz;
    s0 = Math.min(s0, s), s1 = Math.max(s1, s), w0 = Math.min(w0, w), w1 = Math.max(w1, w);
  }
  if (regionArea(region) < 0.55 * (s1 - s0) * (w1 - w0) && s1 - s0 > 5) {
    contourSteps(plan, region, seed, out);
    return true;
  }

  // Height along the stairs: the highest ground in every cross-section, never going down again.
  const bins = Math.max(2, Math.round((s1 - s0) / SAMPLE)), step = (s1 - s0) / bins, h = new Float64Array(bins + 1).fill(-Infinity);
  for (let k = 0; k <= bins; k++) for (let w = w0 + 0.1; w <= w1; w += SAMPLE) {
    const s = s0 + Math.min(Math.max(k * step, 0.05), s1 - s0 - 0.05), x = s * ux - w * uz, z = s * uz + w * ux;
    if (contains(region, x, z)) h[k] = Math.max(h[k], relief.height(x, z));
  }
  for (let k = 1; k <= bins; k++) h[k] = Math.max(h[k], h[k - 1]);
  for (let k = bins - 1; k >= 0; k--) if (h[k] === -Infinity) h[k] = h[k + 1];
  const rise = h[bins] - h[0], count = Math.max(1, Math.round(rise / RISER)), riser = rise / count;
  if (rise < 0.12) return false;

  let rest = region, front = s0, k = 0;
  for (let i = 1; i <= count && rest.length; i++) {
    const level = h[0] + i * riser;
    while (k < bins - 1 && h[k + 1] < level) k++;
    const back = i === count ? s1 + 1 : Math.max(front + 0.02, s0 + (k + (h[k + 1] > h[k] ? Math.min(1, Math.max(0, (level - h[k]) / (h[k + 1] - h[k]))) : 1)) * step);
    const [piece, above] = i === count ? [rest, []] : split(rest, ux, uz, back);
    tread(plan, { region: piece, y: level, ux, uz, front, back: Math.min(back, s1), drop: i === 1 ? riser + 0.3 : riser + 0.02 }, theta, seed, out, true);
    rest = above;
    front = back;
  }
  return true;
}

function tread(plan: Plan, t: Tread, theta: number, seed: number, out: MeshWriter, sides: boolean): void {
  const look = lookIndex('steps'), { relief } = plan, y = t.y + LIFT, c = Math.cos(theta), k = Math.sin(theta), run = Math.max(0.05, t.back - t.front);
  const shade = (x: number, z: number): number => FRONT - (FRONT - BACK) * Math.min(1, Math.max(0, (x * t.ux + z * t.uz - t.front) / run)) ** 2;
  fill(t.region, (x, z) => out.vertex(x, y, z, 0, 1, 0, x * c + z * k, z * c - x * k, look, seed, 0, shade(x, z)), (a, b, d) => out.triangle(a, b, d));
  for (const r of t.region) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j], az = r[j + 1], bx = r[i], bz = r[i + 1], sa = ax * t.ux + az * t.uz, sb = bx * t.ux + bz * t.uz;
    if (Math.abs(sb - t.back) < 0.004 && Math.abs(sa - t.back) < 0.004) continue;
    const isFront = Math.abs(sa - t.front) < 0.004 && Math.abs(sb - t.front) < 0.004;
    if (!isFront && !sides) continue;
    const la = isFront ? y - t.drop : relief.height(ax, az) - 0.1, lb = isFront ? la : relief.height(bx, bz) - 0.1;
    face(ax, az, bx, bz, la, lb, y, look, seed, out);
  }
}

/** Upright face below the edge a-b of something that lies on the left of it. */
function face(ax: number, az: number, bx: number, bz: number, la: number, lb: number, y: number, look: number, seed: number, out: MeshWriter): void {
  const l = Math.hypot(bx - ax, bz - az);
  if (l < 0.01 || (y - la < 0.01 && y - lb < 0.01)) return;
  const nx = -(bz - az) / l, nz = (bx - ax) / l, u = ax * nz - az * nx;
  const p = out.vertex(ax, la, az, nx, 0, nz, u, la, look, seed, 0, FACE_LOW), q = out.vertex(bx, lb, bz, nx, 0, nz, u + l, lb, look, seed, 0, FACE_LOW);
  const r = out.vertex(bx, y, bz, nx, 0, nz, u + l, y, look, seed, 0, FACE_HIGH), s = out.vertex(ax, y, az, nx, 0, nz, u, y, look, seed, 0, FACE_HIGH);
  out.triangle(p, q, r);
  out.triangle(p, r, s);
}

/** Stairs that turn or branch: the edges of the steps follow the contour lines of the ground. */
function contourSteps(plan: Plan, region: Region, seed: number, out: MeshWriter): void {
  const { relief } = plan, points: number[] = [], triangles: number[] = [];
  const seen = new Map<number, number>();
  drape(region, relief, {
    vertex(x, z) {
      const key = Math.round(x * 1024) * 0x200000 + Math.round(z * 1024);
      let id = seen.get(key);
      if (id === undefined) {
        seen.set(key, (id = points.length / 3));
        points.push(x, relief.height(x, z), z);
      }
      return id;
    },
    triangle: (a, b, c) => void triangles.push(a, b, c),
  });
  stepTriangles(plan, points, triangles, seed, out, true);
}

/**
 * Turns sloping triangles into steps. Edges that belong to one triangle only are the sides of the stairs and get
 * a face down to the ground when `sides` is set.
 */
export function stepTriangles(plan: Plan, points: ArrayLike<number>, triangles: ArrayLike<number>, seed: number, out: MeshWriter, sides: boolean): void {
  const n = points.length / 3, edges = new Set<number>();
  for (let i = 0; i < triangles.length; i += 3) for (let e = 0; e < 3; e++) edges.add(triangles[i + e] * n + triangles[i + ((e + 1) % 3)]);
  for (let i = 0; i < triangles.length; i += 3) {
    const t = [triangles[i], triangles[i + 1], triangles[i + 2]].map((v) => [points[v * 3], points[v * 3 + 1], points[v * 3 + 2]] as const);
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = t, det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(det) < 1e-9) continue;
    const gx = ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / det, gz = ((cy - ay) * (bx - ax) - (by - ay) * (cx - ax)) / det, slope = Math.hypot(gx, gz), base = ay - gx * ax - gz * az;
    const ux = slope > 1e-4 ? gx / slope : 1, uz = slope > 1e-4 ? gz / slope : 0, low = Math.min(ay, by, cy), high = Math.max(ay, by, cy);
    let rest: Region = [[ax, az, bx, bz, cx, cz]];
    for (let k = Math.floor((low + 0.003) / RISER); rest.length; k++) {
      const top = (k + 1) * RISER, last = top >= high - 0.003 || slope < 1e-3;
      const [piece, above] = last ? [rest, []] : split(rest, ux, uz, (top - base) / slope);
      const front = slope < 1e-3 ? -Infinity : (k * RISER - base) / slope;
      tread(plan, { region: piece, y: top, ux, uz, front, back: slope < 1e-3 ? Infinity : front + RISER / slope, drop: RISER + 0.02 }, Math.atan2(uz, ux), seed, out, false);
      rest = above;
    }
    if (!sides) continue;
    for (let e = 0; e < 3; e++) {
      const a = triangles[i + e], b = triangles[i + ((e + 1) % 3)];
      if (edges.has(b * n + a)) continue;
      const [px, py, pz] = t[e], [qx, qy, qz] = t[(e + 1) % 3];
      const y = Math.ceil((Math.max(py, qy) - 0.003) / RISER) * RISER;
      face(px, pz, qx, qz, py - 0.1, qy - 0.1, Math.min(y, Math.max(py, qy) + RISER * 0.5) + LIFT, lookIndex('steps'), seed, out);
    }
  }
}
