import type { BuildingKind, FarData, TileBuildings } from '@contracts';
import type { RailLineData } from '../../../../kit/world/decode-rails.ts';
import { RAIL_FLAGS } from '../../../../kit/world/decode-rails.ts';
import { ROAD_FLAGS } from '../../../../kit/world/decode-roads.ts';
import { BUILDING_KINDS, ROAD_CLASSES } from '../../../../kit/world/tables.ts';
import type { Rect } from '../projection.ts';
import { PALETTES, ROAD_STYLES, type Theme } from './palette.ts';
import type { RoadIndex } from './road-index.ts';

type Ctx = OffscreenCanvasRenderingContext2D;

/** One tile being drawn: world metres -> pixels. */
export interface Sheet { c: Ctx; box: Rect; /** Metres per pixel. */ mpp: number; level: number; theme: Theme; density: number }

const CIVIC: ReadonlySet<BuildingKind> = new Set(['mosque', 'church', 'synagogue', 'train_station', 'transportation', 'terminal', 'hospital', 'university', 'stadium', 'public', 'historic', 'tower', 'military']);
const CIVIC_KIND = Uint8Array.from(BUILDING_KINDS, (k) => Number(CIVIC.has(k)));
const step = (height: number): number => (height < 10 ? 0 : height < 20 ? 1 : height < 42 ? 2 : 3);
/** Shadows fall to the south-east, a third as long as the house is high. */
const SHADE = 0.34;

/** Boxes of the coarse city: right for everything above one metre per pixel. */
export function drawBoxes(s: Sheet, b: FarData['buildings'], tileRow: ReadonlyMap<string, number>): void {
  const { c, box, mpp } = s, p = PALETTES[s.theme], paths = [0, 1, 2, 3, 4].map(() => new Path2D()), shade = new Path2D();
  const least = mpp * 1.1, shadows = mpp <= 4;
  for (let tz = Math.floor(box.z0 / 512) - 1; tz <= Math.floor(box.z1 / 512) + 1; tz++) for (let tx = Math.floor(box.x0 / 512) - 1; tx <= Math.floor(box.x1 / 512) + 1; tx++) {
    const t = tileRow.get(`${tx}_${tz}`);
    if (t === undefined) continue;
    for (let i = b.start[t]; i < b.start[t + 1]; i++) {
      const w = Math.max(b.width[i], least) / 2 / mpp, d = Math.max(b.depth[i], least) / 2 / mpp, cos = Math.cos(b.yaw[i]), sin = Math.sin(b.yaw[i]);
      const x = (b.xz[i * 2] - box.x0) / mpp, z = (b.xz[i * 2 + 1] - box.z0) / mpp, r = w + d;
      if (x < -r || z < -r || x > 512 + r || z > 512 + r) continue;
      const ux = cos * w, uz = -sin * w, vx = sin * d, vz = cos * d;
      const quad = (path: Path2D, ox: number): void => {
        path.moveTo(x + ox - ux - vx, z + ox - uz - vz);
        path.lineTo(x + ox + ux - vx, z + ox + uz - vz);
        path.lineTo(x + ox + ux + vx, z + ox + uz + vz);
        path.lineTo(x + ox - ux + vx, z + ox - uz + vz);
        path.closePath();
      };
      if (shadows) quad(shade, Math.min(6, (b.height[i] * SHADE) / mpp));
      quad(paths[CIVIC_KIND[b.kind[i]] ? 4 : step(b.height[i])], 0);
    }
  }
  c.fillStyle = p.shadow;
  c.fill(shade);
  c.globalAlpha = mpp > 4 ? 0.8 : 1;
  [...p.buildings, p.civic].forEach((color, i) => {
    c.fillStyle = color;
    c.fill(paths[i]);
  });
  c.globalAlpha = 1;
}

/** True outlines with courtyards, and the shadow every wall throws. */
export function drawFootprints(s: Sheet, b: TileBuildings, tileX: number, tileZ: number): void {
  const { c, box, mpp } = s, p = PALETTES[s.theme], paths = [0, 1, 2, 3, 4].map(() => new Path2D()), shade = new Path2D(), xz = b.xz;
  const ox = tileX - box.x0, oz = tileZ - box.z0;
  for (let i = 0; i < b.count; i++) {
    const height = b.height[i] || b.estimate[i], path = paths[CIVIC_KIND[b.kind[i]] ? 4 : step(height)], far = Math.min(height, 60) * SHADE;
    let seen = false;
    for (let v = b.ringStart[b.polyStart[i]]; v < b.ringStart[b.polyStart[i] + 1] && !seen; v++) {
      const x = (xz[v * 2] + ox) / mpp, z = (xz[v * 2 + 1] + oz) / mpp;
      seen = x > -60 && z > -60 && x < 572 && z < 572;
    }
    if (!seen) continue;
    for (let r = b.polyStart[i]; r < b.polyStart[i + 1]; r++) {
      const a = b.ringStart[r], e = b.ringStart[r + 1];
      for (let v = a; v < e; v++) {
        const w = v + 1 < e ? v + 1 : a, x = (xz[v * 2] + ox) / mpp, z = (xz[v * 2 + 1] + oz) / mpp, x2 = (xz[w * 2] + ox) / mpp, z2 = (xz[w * 2 + 1] + oz) / mpp, f = far / mpp;
        if (v === a) path.moveTo(x, z);
        else path.lineTo(x, z);
        // All quads turn the same way, so overlapping ones never cancel out.
        const turn = (x2 - x) * f - (z2 - z) * f > 0;
        shade.moveTo(x, z);
        if (turn) {
          shade.lineTo(x2, z2);
          shade.lineTo(x2 + f, z2 + f);
          shade.lineTo(x + f, z + f);
        } else {
          shade.lineTo(x + f, z + f);
          shade.lineTo(x2 + f, z2 + f);
          shade.lineTo(x2, z2);
        }
        shade.closePath();
      }
      path.closePath();
    }
  }
  c.fillStyle = p.shadow;
  c.fill(shade);
  c.strokeStyle = p.buildingEdge;
  c.lineWidth = Math.min(1.4, 0.55 / mpp + 0.2);
  [...p.buildings, p.civic].forEach((color, i) => {
    c.fillStyle = color;
    c.fill(paths[i], 'evenodd');
    if (mpp < 1) c.stroke(paths[i]);
  });
}

/** Small roads first, bridges over everything. */
const ORDER = ROAD_CLASSES.map((_, i) => i).sort((a, b) => ROAD_STYLES[ROAD_CLASSES[b]].from - ROAD_STYLES[ROAD_CLASSES[a]].from || b - a);

export function drawRoads(s: Sheet, index: RoadIndex): void {
  const { c, box, mpp, level } = s, p = PALETTES[s.theme], { edges, points } = index.roads, slim = [0.42, 0.52, 0.66, 0.85, 1, 1, 1, 1, 1][level] * s.density;
  const margin = 40 * mpp, wide = { x0: box.x0 - margin, z0: box.z0 - margin, x1: box.x1 + margin, z1: box.z1 + margin };
  /** Class, bridge or tunnel, width in half pixels -> path. */
  const groups = new Map<string, { cls: number; way: 0 | 1 | 2; width: number; path: Path2D }>();
  for (const e of index.in(wide, (k) => ROAD_STYLES[ROAD_CLASSES[edges.class[k]]].from <= level && !(edges.flags[k] & ROAD_FLAGS.inside))) {
    const cls = edges.class[e], style = ROAD_STYLES[ROAD_CLASSES[cls]], way = edges.flags[e] & ROAD_FLAGS.tunnel ? 0 : edges.flags[e] & ROAD_FLAGS.bridge ? 2 : 1;
    const width = Math.max(style.least * slim * (edges.flags[e] & ROAD_FLAGS.link ? 0.75 : 1), Math.round((edges.width[e] / mpp) * 1.5) / 1.5), key = `${cls}/${way}/${width}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { cls, way, width, path: new Path2D() }));
    const a = edges.start[e], b = edges.start[e + 1] - 1;
    let lx = NaN, lz = NaN;
    for (let i = a; i <= b; i++) {
      const x = (points.xz[i * 2] - box.x0) / mpp, z = (points.xz[i * 2 + 1] - box.z0) / mpp;
      if (i === a) group.path.moveTo(x, z);
      else if (i === b || Math.abs(x - lx) + Math.abs(z - lz) > 0.8) group.path.lineTo(x, z);
      else continue;
      lx = x;
      lz = z;
    }
  }
  const sorted = [...groups.values()].sort((a, b) => ORDER.indexOf(a.cls) - ORDER.indexOf(b.cls));
  const edge = level < 2 ? 0 : level < 4 ? 0.8 : 1.1;
  c.lineJoin = 'round';
  for (const way of [0, 1, 2] as const) for (const pass of ['edge', 'fill'] as const) for (const g of sorted) {
    if (g.way !== way) continue;
    const { paint } = ROAD_STYLES[ROAD_CLASSES[g.cls]];
    c.globalAlpha = way === 0 ? 0.42 : 1;
    if (paint === 'path') {
      if (pass === 'edge') continue;
      const steps = ROAD_CLASSES[g.cls] === 'steps';
      c.lineCap = 'butt';
      c.setLineDash(steps ? [1.4, 1.4] : [3.5 * s.density, 2.6 * s.density]);
      c.strokeStyle = p.path;
      c.lineWidth = steps ? Math.max(2, 2 / mpp) : Math.min(2.4, g.width * 0.55 + 0.35);
    } else {
      if (pass === 'edge' && !edge) continue;
      // A bridge shows its two parapets, a tunnel is a dashed shadow of itself.
      c.lineCap = way === 1 ? 'round' : 'butt';
      c.setLineDash(way === 0 && pass === 'edge' ? [5, 4] : []);
      c.strokeStyle = pass === 'edge' && way === 2 ? p.text : p.roads[paint][pass];
      if (pass === 'edge' && way === 2) c.globalAlpha = 0.45;
      c.lineWidth = g.width + (pass === 'edge' ? edge * 2 * Math.min(1.3, s.density) : 0);
    }
    c.stroke(g.path);
  }
  c.globalAlpha = 1;
  c.setLineDash([]);
}

export function drawRails(s: Sheet, lines: readonly RailLineData[]): void {
  const { c, box, mpp, level } = s, p = PALETTES[s.theme], width = [1.5, 1.8, 2.2, 2.6, 2.8, 3, 3.2, 3.6, 4][level] * s.density;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const line of lines) {
    const small = line.kind === 'nostalgic-tram' || line.kind === 'funicular' || line.kind === 'cable-car';
    if (small && level < 3) continue;
    const open = new Path2D(), deep = new Path2D(), { points, flags } = line.out;
    let last = -1;
    for (let i = 0; i < flags.length; i++) {
      const x = (points[i * 3] - box.x0) / mpp, z = (points[i * 3 + 2] - box.z0) / mpp;
      if (last >= 0 && i < flags.length - 1 && Math.hypot(x - (points[last * 3] - box.x0) / mpp, z - (points[last * 3 + 2] - box.z0) / mpp) < 1.2) continue;
      if (last >= 0) {
        const path = flags[last] & RAIL_FLAGS.tunnel ? deep : open;
        path.moveTo((points[last * 3] - box.x0) / mpp, (points[last * 3 + 2] - box.z0) / mpp);
        path.lineTo(x, z);
      }
      last = i;
    }
    c.setLineDash(line.kind === 'cable-car' ? [1, 5 * s.density] : []);
    for (const [path, alpha] of [[deep, 0.6], [open, 1]] as const) {
      c.globalAlpha = alpha;
      c.strokeStyle = p.railEdge;
      c.lineWidth = width + 1.8;
      if (line.kind !== 'cable-car' && level > 1) c.stroke(path);
      c.strokeStyle = s.theme === 'night' ? lift(line.color) : line.color;
      c.lineWidth = width;
      c.stroke(path);
    }
  }
  c.globalAlpha = 1;
  c.setLineDash([]);
}

/** Line colours are made for white paper; on the night map dark ones would vanish. */
function lift(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), light = Math.max(...c), k = light < 190 ? 190 / Math.max(light, 60) : 1;
  return `rgb(${c.map((v) => Math.min(255, v * k + 18)).join(' ')})`;
}

export interface FerryLine { name: string; points: ReadonlyArray<readonly [number, number]> }

export function drawFerries(s: Sheet, lines: readonly FerryLine[]): void {
  const { c, box, mpp, level } = s, path = new Path2D();
  if (level < 1) return;
  for (const { points } of lines) points.forEach(([x, z], i) => (i ? path.lineTo((x - box.x0) / mpp, (z - box.z0) / mpp) : path.moveTo((x - box.x0) / mpp, (z - box.z0) / mpp)));
  c.strokeStyle = PALETTES[s.theme].ferry;
  c.lineWidth = Math.min(1.8, 0.9 + level * 0.15) * s.density;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([4 * s.density, 5 * s.density]);
  c.stroke(path);
  c.setLineDash([]);
}
