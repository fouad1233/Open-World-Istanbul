/** Positions, compass headings and small plane geometry. x east, z south, metres; headings 0 = north, clockwise. */
import { readJson } from './paths.mjs';

export const PLACE = readJson('worlds/istanbul/world.json');
export const TILE = PLACE.tileSize;
const DEG = 180 / Math.PI;

export const toXZ = (lat, lon) => [(lon - PLACE.origin[1]) * PLACE.metresPerDegree.lon, (PLACE.origin[0] - lat) * PLACE.metresPerDegree.lat];
export const toLatLon = (x, z) => [PLACE.origin[0] - z / PLACE.metresPerDegree.lat, PLACE.origin[1] + x / PLACE.metresPerDegree.lon];

/** Compass direction of a plan vector. */
export const bearing = (dx, dz) => (Math.atan2(dx, -dz) * DEG + 360) % 360;
/** `rotation.y` of three.js -> compass heading. */
export const yawToHeading = (yaw) => (((-yaw * DEG) % 360) + 360) % 360;
export const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];

/** World offset -> the frame of a model whose front (-Z) looks to `heading`. */
export function toLocal(dx, dz, heading) {
  const c = Math.cos(heading / DEG), s = Math.sin(heading / DEG);
  return [dx * c + dz * s, -dx * s + dz * c];
}

/** Outward direction of the edge a -> b of an outline that runs counter-clockwise on a north-up map. */
export const outward = (ax, az, bx, bz) => bearing(az - bz, bx - ax);

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1) {
        const a = out[out.length - 2], b = out[out.length - 1];
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

/** Smallest rectangle around the points: long side, short side, heading of the long side (0..180), middle. */
export function orientedBox(points) {
  const h = points.length > 3 ? hull(points) : points;
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of h) {
      const u = x * ux + z * uz, v = z * ux - x * uz;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const du = u1 - u0, dv = v1 - v0;
    if (best && du * dv >= best.size - 1e-9) continue;
    const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    best = { size: du * dv, length: Math.max(du, dv), width: Math.min(du, dv), axis: (du >= dv ? bearing(ux, uz) : bearing(-uz, ux)) % 180, x: mu * ux - mv * uz, z: mu * uz + mv * ux };
  }
  return best ?? { size: 0, length: 0, width: 0, axis: 0, x: points[0]?.[0] ?? 0, z: points[0]?.[1] ?? 0 };
}

export function ringArea(points) {
  let a = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) a += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  return Math.abs(a) / 2;
}

/** Distance from a point to a polyline of [x, z]. */
export function lineDistance(points, x, z) {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** `Şişhane` -> `sishane`: lower case, no accents, no dotless i, punctuation becomes a space. */
export const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export const osmRef = (id) => (id < 0 ? `r${-id}` : `w${id}`);
export const parseOsm = (ref) => {
  const m = /^([wr])(\d+)$/.exec(ref);
  return m ? Number(m[2]) * (m[1] === 'r' ? -1 : 1) : null;
};
