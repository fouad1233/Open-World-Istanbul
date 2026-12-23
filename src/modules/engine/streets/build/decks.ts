/** Bridges, viaducts, footbridges, lids over underpasses and piers: everything that carries people above the ground or the water. */
import type { BridgeWay } from '@contracts/ext/streets.ts';
import type { TileDeck } from '@contracts';
import { hash2 } from '@core/math/index.ts';
import { GROUND, TILE_SIZE } from '@kit/world/index.ts';
import { lookIndex, lookOf } from '../looks.ts';
import type { Boxes } from './boxes.ts';
import { type MeshWriter, type Skin, skin, type SolidWriter, type V3 } from './buffers.ts';
import { MARK } from './mark-kinds.ts';
import type { DeckTop, MarkWriter } from './marks.ts';
import { layAngle, type Plan } from './plan.ts';
import { stepTriangles } from './stairs.ts';
import { type Path, pathOf, pointAt, type Profile, screen, sweep } from './sweep.ts';
import { SCREEN } from './screen-kinds.ts';

/** A deck starts on the road before the bridge: it lies a little higher so it covers the road there. */
const DECK_LIFT = 0.032;
const CONCRETE = skin('concrete', '#aba79d'), UNDER = skin('concrete-dark', '#8e8a82'), PAVING = skin('paving-slab', '#a69f95'), KERB = skin('kerb', '#a5a29b'), TIMBER = skin('wood-weathered');
/** Colours of footbridges: the city paints them grey, blue, green or brown. */
const PAINTS = ['#7d868b', '#4f6f86', '#4d6b5a', '#7a5a4a'];

export interface BuiltDeck { deck: TileDeck; top: DeckTop; bounds: [number, number, number, number] }

export function deckTops(plan: Plan): BuiltDeck[] {
  return plan.tile.decks.filter((d) => d.indices.length > 0).map((deck) => {
    const p = deck.positions, t = new Float32Array(deck.indices.length * 3), b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    deck.indices.forEach((v, i) => t.set(p.subarray(v * 3, v * 3 + 3), i * 3));
    for (let i = 0; i < p.length; i += 3) b[0] = Math.min(b[0], p[i]), b[1] = Math.min(b[1], p[i + 2]), b[2] = Math.max(b[2], p[i]), b[3] = Math.max(b[3], p[i + 2]);
    return { deck, top: { triangles: t, lift: DECK_LIFT }, bounds: b };
  });
}

/** Highest deck above a point, or the one nearest to height `y`. */
export function deckAt(decks: readonly BuiltDeck[], x: number, z: number, y?: number): { built: BuiltDeck; y: number } | null {
  let best: { built: BuiltDeck; y: number } | null = null;
  for (const built of decks) {
    const [x0, z0, x1, z1] = built.bounds, t = built.top.triangles;
    if (x < x0 || z < z0 || x > x1 || z > z1) continue;
    for (let k = 0; k < t.length; k += 9) {
      const ax = t[k], az = t[k + 2], ux = t[k + 3] - ax, uz = t[k + 5] - az, vx = t[k + 6] - ax, vz = t[k + 8] - az, det = ux * vz - vx * uz;
      const a = ((x - ax) * vz - (z - az) * vx) / det, b = ((z - az) * ux - (x - ax) * uz) / det;
      if (!(a >= -1e-6 && b >= -1e-6 && a + b <= 1 + 1e-6)) continue;
      const h = t[k + 1] + a * (t[k + 4] - t[k + 1]) + b * (t[k + 7] - t[k + 1]);
      if (!best || (y === undefined ? h > best.y : Math.abs(h - y) < Math.abs(best.y - y))) best = { built, y: h };
      break;
    }
  }
  return best;
}

export interface DeckOut { ground: MeshWriter; solid: SolidWriter; screens: MeshWriter; boxes: Boxes; marks: MarkWriter }

export function buildDecks(plan: Plan, decks: readonly BuiltDeck[], ways: readonly BridgeWay[], out: DeckOut): void {
  for (const b of decks) {
    const { deck } = b, seed = hash2(deck.osm | 0, 1, 96);
    surface(plan, deck, out.ground, seed);
    if (deck.thickness < 0.12) continue;
    underside(plan, deck, out.solid);
    const local = ways.filter((w) => overDeck(plan, w, b));
    for (const path of rims(deck)) edge(plan, deck, path, local, seed, out);
    supports(plan, deck, seed, out);
  }
}

function surface(plan: Plan, deck: TileDeck, out: MeshWriter, seed: number): void {
  const p = deck.positions, n = p.length / 3, id = GROUND[deck.ground].id;
  if (id === 'steps') {
    stepTriangles(plan, p, deck.indices, seed * 255, out, false);
    return;
  }
  const normals = new Float32Array(p.length), I = deck.indices;
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    for (const v of [a, b, c]) normals[v] += uy * vz - uz * vy, normals[v + 1] += uz * vx - ux * vz, normals[v + 2] += ux * vy - uy * vx;
  }
  const ring: number[] = [];
  for (let i = 0; i < deck.parapets.length; i += 2) ring.push(p[deck.parapets[i] * 3], p[deck.parapets[i] * 3 + 2], p[deck.parapets[i + 1] * 3], p[deck.parapets[i + 1] * 3 + 2]);
  const chosen = lookOf(id, 100, plan.tile.x + p[0], plan.tile.z + p[2]), look = chosen < 0 ? lookIndex('concrete') : chosen;
  const theta = ring.length && look !== lookIndex('asphalt') ? layAngle([ring]) : 0, c = Math.cos(theta), s = Math.sin(theta), base = out.vertices;
  for (let v = 0; v < n; v++) {
    const k = v * 3, l = Math.hypot(normals[k], normals[k + 1], normals[k + 2]) || 1, x = p[k], z = p[k + 2];
    out.vertex(x, p[k + 1] + DECK_LIFT, z, normals[k] / l, normals[k + 1] / l, normals[k + 2] / l, x * c + z * s, z * c - x * s, look, seed * 255, 0, 255);
  }
  for (let i = 0; i < I.length; i += 3) out.triangle(base + I[i], base + I[i + 1], base + I[i + 2]);
}

/** Lower face, and plain faces where the deck ends without a parapet in the air. */
function underside(plan: Plan, deck: TileDeck, out: SolidWriter): void {
  const p = deck.positions, I = deck.indices, n = p.length / 3, T = deck.thickness, at = (v: number, down: number): V3 => [p[v * 3], p[v * 3 + 1] - down, p[v * 3 + 2]];
  const s = deck.kind === 'pier' ? TIMBER : UNDER, open = (v: number): boolean => p[v * 3 + 1] - T - plan.relief.height(p[v * 3], p[v * 3 + 2]) > 0;
  const edges = new Set<number>(), parapets = new Set<number>();
  for (let i = 0; i < I.length; i += 3) {
    for (let e = 0; e < 3; e++) edges.add(I[i + e] * n + I[i + ((e + 1) % 3)]);
    if (open(I[i]) || open(I[i + 1]) || open(I[i + 2])) out.triangle(at(I[i], T), at(I[i + 2], T), at(I[i + 1], T), s, 175);
  }
  for (let i = 0; i < deck.parapets.length; i += 2) parapets.add(deck.parapets[i] * n + deck.parapets[i + 1]), parapets.add(deck.parapets[i + 1] * n + deck.parapets[i]);
  const side = (a: number, b: number, axis: 0 | 2): boolean => [0, TILE_SIZE].some((v) => Math.abs(p[a * 3 + axis] - v) < 0.05 && Math.abs(p[b * 3 + axis] - v) < 0.05);
  for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = I[i + e], b = I[i + ((e + 1) % 3)];
    if (edges.has(b * n + a) || parapets.has(a * n + b) || side(a, b, 0) || side(a, b, 2) || !(open(a) || open(b))) continue;
    out.quad(at(a, T), at(b, T), at(b, 0), at(a, 0), CONCRETE);
  }
}

/** Parapet edges joined to lines, the outside on the right. */
export function rims(deck: TileDeck): Path[] {
  const p = deck.positions, next = new Map<number, number>(), from = new Set<number>(), to = new Set<number>();
  for (let i = 0; i < deck.parapets.length; i += 2) next.set(deck.parapets[i], deck.parapets[i + 1]), from.add(deck.parapets[i]), to.add(deck.parapets[i + 1]);
  const out: Path[] = [], follow = (start: number): void => {
    const line = [start];
    for (let v = next.get(start); v !== undefined; v = next.get(v)) {
      next.delete(line[line.length - 1]);
      line.push(v);
      if (v === start) break;
    }
    if (line.length < 2) return;
    // Straight runs need no corner every four metres.
    const keep = line.filter((v, i) => {
      if (i === 0 || i === line.length - 1) return true;
      const a = line[i - 1] * 3, b = v * 3, c = line[i + 1] * 3, l = Math.hypot(p[c] - p[a], p[c + 2] - p[a + 2]);
      const t = Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2]) / (l || 1);
      return Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[c] - p[a])) > 0.03 * l || Math.abs(p[a + 1] + (p[c + 1] - p[a + 1]) * t - p[b + 1]) > 0.03;
    });
    const path = pathOf(keep.map((v) => p[v * 3]), keep.map((v) => p[v * 3 + 1]), keep.map((v) => p[v * 3 + 2]), line[0] === line[line.length - 1]);
    if (path.length > 0.3) out.push(path);
  };
  for (const v of from) if (!to.has(v)) follow(v);
  for (const v of from) if (next.has(v)) follow(v);
  return out;
}

const OUT = 0.08;

function edge(plan: Plan, deck: TileDeck, path: Path, ways: readonly BridgeWay[], seed: number, out: DeckOut): void {
  const T = deck.thickness, { solid, screens, boxes } = out, walks = GROUND[deck.ground].walk > 0.5;
  if (deck.kind === 'pier') {
    sweep(solid, path, [[0.05, -T], [0.05, 0.05], [-0.2, 0.05], [-0.2, 0]], TIMBER);
    for (let s = 1; s < path.length; s += 4) {
      const q = pointAt(path, s), r = [Math.cos(q.yaw), -Math.sin(q.yaw)], x = q.x - r[0] * 0.3, z = q.z - r[1] * 0.3, foot = Math.max(-14, plan.relief.height(x, z) - 0.5);
      solid.box(x, foot, z, 0.32, q.y - T - foot, 0.32, q.yaw, TIMBER);
    }
    return;
  }
  if (deck.kind === 'footbridge' || walks) {
    const paint = skin('metal-painted', PAINTS[Math.floor(seed * PAINTS.length)]), heavy = T > 0.8;
    sweep(solid, path, [[0, -T], [0.05, -T], [0.05, 0.14], [-0.05, 0.14], [-0.05, 0.02]], heavy ? CONCRETE : paint);
    railing(path, 0.14, 1.12, paint, solid, screens);
    boxes.along(path, 0, 0.06, -T, 1.15);
    return;
  }
  const solidWall = deck.kind === 'lid' || seed < 0.6, high = solidWall ? 0.84 : 0.3;
  const profile: Profile = [[0, -T], [0, -Math.min(T, 0.42)], [OUT, -Math.min(T, 0.42) + 0.03], [OUT, high], [-0.2, high], [-0.24, 0]];
  sweep(solid, path, profile, CONCRETE, true, [170, 150, 255, 255, 235]);
  const steel = skin('steel', '#a3a9ac');
  if (solidWall) {
    // A pipe on short posts on top of the wall.
    sweep(solid, path, [[-0.03, 1.02], [-0.03, 1.08], [-0.09, 1.08], [-0.09, 1.02]], steel, false);
    screen(screens, path, -0.06, high, 1.03, SCREEN.posts, steel.rgb);
  } else railing(path, high, 1.15, steel, solid, screens, -0.06);
  boxes.along(path, -0.06, 0.14, -T, 1.1);
  sidewalk(plan, path, ways, out);
}

function railing(path: Path, low: number, high: number, s: Skin, solid: SolidWriter, screens: MeshWriter, right = 0): void {
  screen(screens, path, right, low, high - 0.02, SCREEN.bars, s.rgb);
  sweep(solid, path, [[right + 0.03, high - 0.03], [right + 0.03, high + 0.03], [right - 0.03, high + 0.03], [right - 0.03, high - 0.03]], s, false);
}

const worldPoint = (plan: Plan, w: BridgeWay, i: number): V3 => [w.points[i * 3] - plan.tile.x, w.points[i * 3 + 1], w.points[i * 3 + 2] - plan.tile.z];

function overDeck(plan: Plan, w: BridgeWay, b: BuiltDeck): boolean {
  for (let i = 0, n = w.points.length / 3; i < n; i++) {
    const p = worldPoint(plan, w, i), q = worldPoint(plan, w, Math.min(n - 1, i + 1));
    for (const t of [0, 0.5]) {
      const hit = deckAt([b], p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t);
      if (hit && Math.abs(hit.y - p[1] - (q[1] - p[1]) * t) < 1.2) return true;
    }
  }
  return false;
}

/** Room between the carriageway and the parapet becomes a raised walk. */
function sidewalk(plan: Plan, path: Path, ways: readonly BridgeWay[], out: DeckOut): void {
  if (!ways.length) return;
  const room = path.x.map((x, i) => {
    let best = Infinity;
    for (const w of ways) for (let k = 0; k + 1 < w.points.length / 3; k++) {
      const a = worldPoint(plan, w, k), b = worldPoint(plan, w, k + 1), dx = b[0] - a[0], dz = b[2] - a[2];
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (path.z[i] - a[2]) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, path.z[i] - a[2] - dz * t) - w.width / 2);
    }
    return best;
  });
  const sorted = room.slice().sort((a, b) => a - b), usual = sorted[sorted.length >> 1];
  if (usual < 0.75 || usual > 7) return;
  const inner = { ...path, side: path.side.slice() };
  sweep(out.solid, inner, [[-0.2, 0.14 + DECK_LIFT], [-usual + 0.16, 0.14 + DECK_LIFT], [-usual, 0.14 + DECK_LIFT], [-usual, 0]], [PAVING, KERB, KERB], true);
  out.boxes.along(path, -usual / 2 - 0.1, usual / 2 - 0.1, 0, 0.14 + DECK_LIFT);
}

function supports(plan: Plan, deck: TileDeck, seed: number, out: DeckOut): void {
  const { solid, boxes } = out, P = deck.piers, foot = deck.kind === 'footbridge', body = foot && deck.thickness < 0.8 ? skin('metal-painted', PAINTS[Math.floor(seed * PAINTS.length)]) : CONCRETE;
  for (let i = 0; i + 4 < P.length; i += 5) {
    const [x, z, y, yaw, width] = [P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4]], hit = deckAt([{ deck, top: { triangles: triangleList(deck), lift: 0 }, bounds: [-1e9, -1e9, 1e9, 1e9] }], x, z);
    const top = Math.min(y, hit ? hit.y - deck.thickness : y) + 0.02, cap = foot ? 0.35 : Math.min(1.3, 0.6 + width * 0.05), deep = foot ? 0.5 : 1.6;
    const c = Math.cos(yaw), k = Math.sin(yaw), shafts = width > 9 ? [-0.29, 0.29] : [0], thick = foot ? 0.45 : width > 9 ? 1.25 : Math.min(1.7, Math.max(0.9, width * 0.2));
    if (top - plan.relief.height(x, z) < 1) continue;
    solid.box(x, top - cap, z, width * 0.92, cap, deep, yaw, body, true);
    for (const f of shafts) {
      const px = x + c * f * width, pz = z - k * f * width, ground = Math.max(-20, plan.relief.height(px, pz) - 0.6);
      column(solid, px, ground, pz, thick / 2, top - cap - ground, body);
      boxes.add(px, (ground + top - cap) / 2, pz, thick * 0.46, (top - cap - ground) / 2, thick * 0.46, 0, yaw);
    }
    if (!foot && hit) out.marks.rect(x, z, c, -k, width / 2 - 0.3, { kind: MARK.joint, half: 0.13, seed, amount: (width / 2) / 25 }, { triangles: triangleList(deck), lift: DECK_LIFT });
  }
}

const lists = new WeakMap<TileDeck, Float32Array>();
function triangleList(deck: TileDeck): Float32Array {
  let t = lists.get(deck);
  if (!t) {
    t = new Float32Array(deck.indices.length * 3);
    for (let i = 0; i < deck.indices.length; i++) t.set(deck.positions.subarray(deck.indices[i] * 3, deck.indices[i] * 3 + 3), i * 3);
    lists.set(deck, t);
  }
  return t;
}

/** Twelve-sided column. */
function column(out: SolidWriter, x: number, y: number, z: number, r: number, h: number, s: Skin): void {
  for (let i = 0; i < 12; i++) {
    const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI, p = (t: number, up: number): V3 => [x + Math.sin(t) * r, up, z + Math.cos(t) * r];
    out.quad(p(a, y), p(b, y), p(b, y + h), p(a, y + h), s, a * r, y);
  }
}

