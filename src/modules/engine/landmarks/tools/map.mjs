/** Reads the compiled map: buildings with their outlines, the ground, and the terrain patches and clear zones of a district. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../../../../tools/lib/dev-server.mjs';

const DIR = join(ROOT, 'public/worlds/istanbul'), SIZE = 512;
const pack = JSON.parse(readFileSync(join(ROOT, 'worlds/istanbul/world.json'), 'utf8'));
const bytes = (file) => {
  const b = readFileSync(file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

export const toLocal = ([lat, lon]) => ({ x: (lon - pack.origin[1]) * pack.metresPerDegree.lon, z: (pack.origin[0] - lat) * pack.metresPerDegree.lat });
export const toLatLon = (x, z) => [Number((pack.origin[0] - z / pack.metresPerDegree.lat).toFixed(6)), Number((pack.origin[1] + x / pack.metresPerDegree.lon).toFixed(6))];

export class CityMap {
  #kit;
  #tiles = new Map();
  #index;

  /** `kit` = the module `@kit/world`. */
  constructor(kit) {
    if (!existsSync(join(DIR, 'index.json'))) throw new Error(`The compiled map is missing (${DIR}/index.json). See tools/geo/README.md`);
    this.#kit = kit;
    this.#index = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8'));
  }

  /** `Fatih/Sultan Ahmet Mahallesi` for all of the city. */
  get neighbourhoods() {
    return this.#index.neighbourhoods.map((n) => `${n.municipality}/${n.name}`);
  }

  /** Position of a map id anywhere in the city. */
  async find(id) {
    this.far ??= await this.#kit.openFar(bytes(join(DIR, 'far.owc')));
    const { osm, xz } = this.far.buildings, n = osm.indexOf(id.startsWith('r') ? -Number(id.slice(1)) : Number(id.slice(1)));
    return n < 0 ? null : { x: xz[n * 2], z: xz[n * 2 + 1] };
  }

  async tile(tx, tz) {
    const key = `${tx}_${tz}`, file = join(DIR, `tiles/${key}.owt`);
    if (!this.#tiles.has(key)) {
      this.#tiles.set(key, existsSync(file) ? await this.#kit.openTile({ key, tx, tz, bytes: bytes(file), poiTypes: this.#index.poiTypes, patches: [], clears: [], districts: {}, overrides: {} }) : null);
    }
    return this.#tiles.get(key);
  }

  /** Open tiles that a circle touches. */
  async around(x, z, r) {
    const out = [], at = (v) => Math.floor(v / SIZE);
    for (let tz = at(z - r); tz <= at(z + r); tz++) for (let tx = at(x - r); tx <= at(x + r); tx++) {
      const t = await this.tile(tx, tz);
      if (t) out.push(t);
    }
    return out;
  }

  /** All buildings whose outline comes within `r` metres. `points` are world metres. */
  async buildings(x, z, r) {
    const out = new Map();
    for (const t of await this.around(x, z, r + 60)) for (let p = 0; p < t.buildings.count; p++) {
      const b = t.buildings, points = [];
      for (let v = b.ringStart[b.polyStart[p]]; v < b.ringStart[b.polyStart[p] + 1]; v++) points.push([t.x + b.xz[v * 2], t.z + b.xz[v * 2 + 1]]);
      const inside = this.#kit.insideRing(points, x, z), near = Math.min(...points.map((q) => Math.hypot(q[0] - x, q[1] - z)));
      if (!inside && near > r) continue;
      const id = this.#kit.osmKey(b.osm[p]);
      out.set(id, {
        id, points, centre: this.#kit.centre(b, p).map((v, k) => v + (k ? t.z : t.x)), kind: this.#kit.BUILDING_KINDS[b.kind[p]], name: b.name[p] < 0 ? '' : t.names[b.name[p]],
        height: b.height[p] || b.estimate[p], known: b.height[p] > 0, above: b.minHeight[p], levels: b.levels[p],
      });
    }
    return [...out.values()];
  }

  /** Function (x, z) => height of the ground around a place, with the patches applied. */
  async ground(x, z, r, patches = []) {
    const tiles = await this.around(x, z, r + 8);
    return (px, pz) => {
      const t = tiles.find((q) => px >= q.x && px < q.x + SIZE && pz >= q.z && pz < q.z + SIZE);
      return this.#kit.patchHeight(patches, px, pz, t ? this.#kit.sampleHeight(t.heights, px - t.x, pz - t.z) : 0);
    };
  }

  /** Clear zones and patches of a manifest in world metres. Patches with 'average' take the mean of the unpatched ground. */
  async edits(manifest) {
    const shape = (s) => {
      if (s.polygon) return { polygon: s.polygon.map(toLocal).map((p) => [p.x, p.z]) };
      if (!s.circle) return {};
      const { x, z } = toLocal(Array.isArray(s.circle) ? s.circle : s.circle.at);
      return { circle: [x, z, s.circle.radius ?? s.radius] };
    };
    const clears = [...(manifest.clear ?? []), ...manifest.landmarks.flatMap((l) => l.clear ?? [])].map((c) => ({ ...shape(c), osm: c.osm ?? [], what: c.what ?? ['buildings'] }));
    const patches = [];
    for (const p of [...(manifest.terrain ?? []), ...manifest.landmarks.flatMap((l) => l.terrain ?? [])]) {
      const s = shape(p.shape);
      let y = p.y;
      if (y === 'average') {
        const xs = s.circle ? [s.circle[0] - s.circle[2], s.circle[0] + s.circle[2]] : s.polygon.map((q) => q[0]), zs = s.circle ? [s.circle[1] - s.circle[2], s.circle[1] + s.circle[2]] : s.polygon.map((q) => q[1]);
        const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], at = await this.ground((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2);
        let sum = 0, n = 0;
        for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 2) if (this.#kit.inZone(s, x, z)) (sum += at(x, z)), n++;
        y = sum / (n || 1);
      }
      patches.push({ ...s, y, blend: p.blend });
    }
    return { clears, patches };
  }

  cleared(clears, b) {
    return clears.some((c) => c.what.includes('buildings') && (c.osm.includes(b.id) || this.#kit.inZone(c, ...b.centre)));
  }
}

/** Smallest rectangle round some points: centre, long and short side, compass direction of the long side (0..180). */
export function smallestBox(points) {
  let best = null;
  for (let deg = 0; deg < 90; deg += 0.25) {
    const a = (deg * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)];
    const us = points.map((p) => p[0] * f[0] + p[1] * f[1]), vs = points.map((p) => p[0] * r[0] + p[1] * r[1]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], area = (u1 - u0) * (v1 - v0);
    if (best && area >= best.area) continue;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2, alongU = u1 - u0 >= v1 - v0;
    best = { area, x: u * f[0] + v * r[0], z: u * f[1] + v * r[1], long: Math.max(u1 - u0, v1 - v0), short: Math.min(u1 - u0, v1 - v0), heading: alongU ? deg : deg + 90 };
  }
  return best;
}
