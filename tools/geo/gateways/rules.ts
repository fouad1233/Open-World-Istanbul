/**
 * What happens to a house with a street for cars inside its footprint:
 *   gate  the street has house on both sides: it gets an opening and the upper floors stay
 *   back  the street only takes a side or a corner, because the map drew the house a little too far out: its wall moves back
 *   out   nothing worth building would be left
 */
import type { DistrictManifest, TileData, WorldIndex } from '../../../src/contracts/index.ts';
import type { StreetGate, StreetHouse, TileOpenings } from '../../../src/contracts/ext/gateways.ts';
import { buildingSpec, recordOf, styleBook } from '../../../src/kit/facade/index.ts';
import { BUILDING_KINDS, EDGE, groundIndex, osmKey, sampleHeight } from '../../../src/kit/world/index.ts';
import { areaOf, carve, openSides, spansIn, stripOf, within, without, type FlaggedRing, type Outline } from '../../../src/kit/world/passage.ts';
import { collisions, lengthOf, pieceOf, pointAt, ringsOf, type Course, type Streets } from './streets.ts';

/** Metres beside the carriageway without a pavement, and house that must stand beside a passage. */
const ROOM = 0.5, BESIDE = 0.8;
/** A passage has house on both sides for this share of its length. */
const ENCLOSED = 0.5;
/** A part of a house worth keeping, and the least share of the footprint. */
const PART = { wide: 2.4, area: 12 }, SHARE = 0.3;
/** Metres from the street to the eaves below which there is no gateway: 2.8 m clear and the ceiling. */
export const LOWEST = 3.2;
const SHEDS = new Set(['shed', 'garage', 'greenhouse']), ROAD = groundIndex('road'), COBBLE = groundIndex('road-cobble'), WALK = groundIndex('sidewalk'), HOUSE = groundIndex('building');

export interface Verdict { osm: number; tile: string; x: number; z: number; how: 'gate' | 'back' | 'out'; why: string; kind: string; area: number; floors: number; was: number[][]; house: StreetHouse | null }
interface City { /** Houses that landmarks replace. */ gone: ReadonlySet<string>; styles: Record<number, { id: string; style: DistrictManifest['style'] }>; overrides: Record<string, object>; neighbourhoods: WorldIndex['neighbourhoods'] }
interface Strip { line: number[]; left: number; right: number }
interface Lane extends Strip { half: number; strip: Outline; enclosed: boolean }

const round = (v: number): number => Math.round(v * 100) / 100;
const flatten = (r: Outline): number[] => r.x.flatMap((x, i) => [round(x), round(r.z[i]!)]);
const flagged = (r: FlaggedRing): number[] => r.x.flatMap((x, i) => [round(x), round(r.z[i]!), r.flags[i]!]);
const total = (rings: readonly Outline[]): number => rings.reduce((a, r) => a + areaOf(r), 0);

export function openTileHouses(tile: TileData, streets: Streets, city: City): { opened: Omit<TileOpenings, 'lids'>; verdicts: Verdict[] } {
  const b = tile.buildings, houses: StreetHouse[] = [], out: number[] = [], lay: number[][] = [], verdicts: Verdict[] = [];
  let styles: ReturnType<typeof styleBook> | undefined;
  for (let p = 0; p < b.count; p++) {
    const kind = BUILDING_KINDS[b.kind[p]!]!;
    if (kind === 'roof' || b.minHeight[p]! > 2.5) continue;
    const rings = ringsOf(tile, p), edges = streets.through(tile, rings, 0.3);
    if (!edges.length) continue;
    styles ??= styleBook(b, city.styles, city.neighbourhoods);
    const spec = buildingSpec(recordOf(b, p), styles[b.neighbourhood[p]!]!, city.overrides[osmKey(b.osm[p]!)]), courses = streets.courses(tile, rings, edges), eaves = b.yDoor[p]! + spec.height;
    const meets = (m: Made): number => collisions(streets, tile, rings, [...m.rings.flatMap((r) => r.x.flatMap((x, i) => (r.flags[i]! & EDGE.open ? [] : [[x, r.z[i]!, r.x[(i + 1) % r.x.length]!, r.z[(i + 1) % r.x.length]!]]))), ...m.gates.flatMap((g) => Array.from({ length: g.walls.length / 4 }, (_, k) => g.walls.slice(k * 4, k * 4 + 4)))]).length;
    // A landmark over a street that the map calls a tunnel stands on pavement, whatever it looks like.
    if (city.gone.has(osmKey(b.osm[p]!))) {
      if (streets.tunnel(edges)) for (const { line, width } of courses) lay.push(...sure(rings, { line, left: width / 2, right: width / 2 }, 'outside', 0).filter((r) => areaOf(r) > 0.2).map((r) => [WALK, ...flatten(r)]));
      continue;
    }
    let made = judge(tile, rings, courses, eaves, true);
    // The pavement goes first where it would cost the house.
    if (made.how !== 'gate') {
      const plain = judge(tile, rings, courses, eaves, false);
      if (made.how === 'out' || plain.how === 'gate') made = plain;
    }
    // Rings of streets, courtyards beside them: another answer to the question what is a passage may do.
    for (const [share, split] of [[ENCLOSED, true], [0.3, false], [0.3, true], [0.75, true], [0.1, true], [-1, true], [2, true]] as const) {
      if (made.how === 'out' || !meets(made)) break;
      const other = judge(tile, rings, courses, eaves, false, share, split);
      if (other.how !== 'out' && meets(other) < meets(made)) made = other;
    }
    if (made.how === 'back' && meets(made)) {
      // The last word: every street that touches the house, from end to end, piece by piece.
      const whole = edges.map((e): Course => ({ line: streets.line(e, tile.x, tile.z), width: streets.roads.edges.width[e]!, from: 0, to: lengthOf(streets.line(e, tile.x, tile.z)) })), other = judge(tile, rings, whole, eaves, false, 2, true);
      if (other.how !== 'out' && meets(other) < meets(made)) made = other;
    }
    if (SHEDS.has(kind) && total(rings) < 80) made = { ...made, how: 'out', why: 'sheds and garages', rings: [], gates: [] };
    const house = made.how === 'out' ? null : { osm: b.osm[p]!, rings: withDoor(made.rings).map(flagged), gates: made.gates };
    if (house) houses.push(house);
    else out.push(b.osm[p]!);
    lay.push(...made.lay);
    verdicts.push({ osm: b.osm[p]!, tile: tile.key, x: Math.round(tile.x + rings[0]!.x[0]!), z: Math.round(tile.z + rings[0]!.z[0]!), how: made.how, why: made.why, kind, area: Math.round(total(rings)), floors: spec.floors, was: rings.map(flatten), house });
  }
  return { opened: { houses, out, lay }, verdicts };
}

interface Made { how: Verdict['how']; why: string; rings: FlaggedRing[]; gates: StreetGate[]; lay: number[][] }

function judge(tile: TileData, whole: FlaggedRing[], courses: readonly Course[], eaves: number, walks: boolean, share = ENCLOSED, split = false): Made {
  const lanes = courses.map((c) => laneOf(tile, whole, c, walks, share)).flatMap((l) => (split ? straight(l) : [l])), lay = lanes.flatMap((l, k) => paving(tile, whole, l, lanes.slice(0, k))), out = (why: string): Made => ({ how: 'out', why, rings: [], gates: [], lay }), least = Math.max(16, total(whole) * SHARE);
  let rings = whole;
  const through: Lane[] = [], back = (l: Lane): void => void (rings = largest(sure(rings, l, 'outside', EDGE.street)));
  for (const l of lanes) if (!l.enclosed) back(l);
  for (const l of lanes) if (l.enclosed && rings.length) {
    const inside = walkAlong(l.line, 0.5).filter(([x, z]) => within(rings, x, z));
    if (!inside.length) continue;
    if (eaves - Math.max(...inside.map(([x, z]) => sampleHeight(tile.heights, x, z))) >= LOWEST) through.push(l);
    else back(l);
  }
  if (!rings.length) return out('nothing left');
  const good = parts(rings, through.map((l) => l.strip)).filter((q) => q.wide >= PART.wide && q.area >= PART.area).reduce((a, q) => a + q.area, 0);
  if (good < least) return out(good ? 'too little left' : 'slivers');
  if (!through.length) return { how: 'back', why: '', rings, gates: [], lay };
  const gates = through.map((l, k): StreetGate => {
    let area = sure(rings, l, 'inside', EDGE.open);
    for (const o of through.slice(0, k)) area = sure(area, o, 'outside', EDGE.open);
    const walls: number[] = [], others = through.filter((o) => o !== l);
    l.strip.x.forEach((ax, i) => {
      const j = (i + 1) % l.strip.x.length, az = l.strip.z[i]!, dx = l.strip.x[j]! - ax, dz = l.strip.z[j]! - az, len = Math.hypot(dx, dz) || 1;
      for (const [p, q] of without(spansIn(rings, ax, az, ax + dx, az + dz), others.flatMap((o) => spansIn([o.strip], ax, az, ax + dx, az + dz)))) if (q - p > 0.05) walls.push(...[ax + (dx * p) / len, az + (dz * p) / len, ax + (dx * q) / len, az + (dz * q) / len].map(round));
    });
    return { area: area.filter((r) => areaOf(r) > 0.3).map(flatten), walls, line: l.line.map(round) };
  });
  return { how: 'gate', why: '', rings: openSides(rings, through.map((l) => l.strip), EDGE.open, EDGE.party), gates, lay };
}

/** Where a corner of the strip lies on a wall `carve` loses its way; a few millimetres more or less, and it finds it. */
function sure(rings: readonly FlaggedRing[], { line, left, right }: Strip, what: 'inside' | 'outside', flags: number): FlaggedRing[] {
  let out: FlaggedRing[] = [];
  for (const d of [0.002, 0.009, -0.006, 0.017, -0.013, 0.031]) {
    const strip = stripOf(line, left + d, right + d * 1.3), inside = carve(rings, strip, 'inside', flags), outside = carve(rings, strip, 'outside', flags);
    out = what === 'inside' ? inside : outside;
    if (Math.abs(total(inside) + total(outside) - total(rings)) < 0.05 + total(rings) * 2e-4) break;
  }
  return out;
}

/** The same lane from straight pieces with square ends: a street that turns back on itself has no single strip. */
function straight(l: Lane): Lane[] {
  const { line } = l, last = line.length - 4;
  return Array.from({ length: line.length / 2 - 1 }, (_, i) => {
    const k = i * 2, dx = line[k + 2]! - line[k]!, dz = line[k + 3]! - line[k + 1]!, d = Math.hypot(dx, dz) || 1, a = k ? (l.half + ROOM) / d : 0, b = k < last ? (l.half + ROOM) / d : 0, own = [line[k]! - dx * a, line[k + 1]! - dz * a, line[k + 2]! + dx * b, line[k + 3]! + dz * b];
    return { ...l, line: own, strip: stripOf(own, l.left + 0.002 + i * 1e-3, l.right + 0.003 + i * 1e-3) };
  });
}

/** The strip a street takes. */
function laneOf(tile: TileData, rings: readonly FlaggedRing[], course: Course, walks: boolean, share: number): Lane {
  // Through a house the street counts from wall to wall, along a house as far as it touches it.
  const { line, width, from, to } = course, beyond = 2 * width + 4, a = Math.max(0, from - beyond), short = laneAlong(tile, rings, { line: pieceOf(line, a, Math.min(lengthOf(line), to + beyond)), width, from: from - a, to: to - a }, walks, share);
  return short.enclosed ? short : { ...laneAlong(tile, rings, course, walks, share), enclosed: false };
}

function laneAlong(tile: TileData, rings: readonly FlaggedRing[], { line: known, width, from, to }: Course, walks: boolean, share: number): Lane {
  const line = [...known], half = width / 2, n = line.length, end = (i: number, j: number): void => {
    if (!within(rings, line[i]!, line[i + 1]!)) return;
    const dx = line[i]! - line[j]!, dz = line[i + 1]! - line[j + 1]!, l = Math.hypot(dx, dz) || 1;
    // Room for the nose of a car where the street stops inside, and for the outer corner where it turns off.
    [line[i], line[i + 1]] = [line[i]! + (dx * (half + ROOM)) / l, line[i + 1]! + (dz * (half + ROOM)) / l];
  };
  end(0, 2);
  end(n - 2, n - 4);
  const [a, b] = walks ? pavement(tile, known, half, from, to) : [0, 0], left = half + (a || ROOM), right = half + (b || ROOM), measure = (l: readonly number[]): number => {
    let m = 0;
    for (let i = 0; i + 2 < l.length; i += 2) for (const [p, q] of spansIn(rings, l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!)) m += q - p;
    return m;
  };
  // Is there house beyond both side walls?
  const wide = stripOf(line, left + BESIDE, right + BESIDE), side = (from: number, to: number): number[] => wide.x.slice(from, to).flatMap((x, i) => [x, wide.z[from + i]!]), way = measure(line);
  return { line, half, left, right, strip: stripOf(line, left + 0.002, right + 0.003), enclosed: Math.min(measure(side(0, wide.half)), measure(side(wide.half, wide.x.length))) > way * share };
}

/** Width of the pavements left and right of a street where it enters and leaves the house; 0 = none. */
function pavement(tile: TileData, line: readonly number[], half: number, from: number, to: number): [number, number] {
  const ends = [from - 1.6, to + 1.6].filter((s) => s > 0 && s < lengthOf(line)).map((s) => pointAt(line, s)), at = (x: number, z: number): number => tile.ground[Math.min(511, Math.max(0, Math.floor(z))) * 512 + Math.min(511, Math.max(0, Math.floor(x)))]!;
  const width = (side: 1 | -1): number => {
    const each = ends.map((e) => {
      let o = half + 0.3;
      while (o < half + 2.6 && at(e.x + e.tz * o * side, e.z - e.tx * o * side) === WALK) o += 0.2;
      return o - half - 0.3;
    });
    return each.length && Math.min(...each) >= 0.8 ? Math.min(2, Math.min(...each)) : 0;
  };
  return [width(1), width(-1)];
}

/** Asphalt and pavement where the house stood on them, unless the map has them already. */
function paving(tile: TileData, rings: readonly FlaggedRing[], l: Lane, before: readonly Lane[]): number[][] {
  const at = (x: number, z: number): number => tile.ground[Math.min(511, Math.max(0, Math.floor(z))) * 512 + Math.min(511, Math.max(0, Math.floor(x)))]!, all = walkAlong(l.line, 0.5), inside = all.filter(([x, z]) => within(rings, x, z)), outside = all.filter(([x, z]) => !within(rings, x, z));
  if (inside.filter(([x, z]) => at(x, z) !== HOUSE).length > inside.length * 0.75) return [];
  const cobble = outside.filter(([x, z]) => at(x, z) === COBBLE).length > outside.length / 2, lanes: Array<[number, Strip]> = [], kerbL = l.left > l.half + ROOM + 0.01, kerbR = l.right > l.half + ROOM + 0.01;
  lanes.push([cobble ? COBBLE : ROAD, { line: l.line, left: kerbL ? l.half : l.left, right: kerbR ? l.half : l.right }]);
  if (kerbL) lanes.push([WALK, { line: l.line, left: l.left, right: -l.half }]);
  if (kerbR) lanes.push([WALK, { line: l.line, left: -l.half, right: l.right }]);
  return lanes.flatMap(([ground, strip]) => {
    let area = sure(rings, strip, 'inside', 0);
    for (const o of before) area = sure(area, o, 'outside', 0);
    return area.filter((r) => areaOf(r) > 0.2).map((r) => [ground, ...flatten(r)]);
  });
}

function walkAlong(line: readonly number[], step: number): Array<[number, number]> {
  const l = lengthOf(line), n = Math.max(1, Math.round(l / step));
  return Array.from({ length: n }, (_, i) => pointAt(line, ((i + 0.5) / n) * l)).map((p) => [p.x, p.z]);
}

/** The largest outline with its courtyards. */
function largest(rings: readonly FlaggedRing[]): FlaggedRing[] {
  const outer = rings.filter((r) => areaOf(r) > 0).sort((p, q) => areaOf(q) - areaOf(p))[0];
  return outer ? [outer, ...rings.filter((r) => areaOf(r) < 0 && within([outer], r.x[0]!, r.z[0]!))] : [];
}

/** Connected parts of a house beside its passages, from a raster of half a metre: area and widest place. */
function parts(rings: readonly Outline[], strips: readonly Outline[]): Array<{ area: number; wide: number }> {
  const S = 0.5, { x, z } = rings[0]!, x0 = Math.min(...x), z0 = Math.min(...z), nx = Math.ceil((Math.max(...x) - x0) / S) + 2, nz = Math.ceil((Math.max(...z) - z0) / S) + 2, D = new Float32Array(nx * nz), out: Array<{ area: number; wide: number }> = [];
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const px = x0 + (i - 0.5) * S, pz = z0 + (j - 0.5) * S, c = j * nx + i;
    if (within(rings, px, pz) && !strips.some((s) => within([s], px, pz))) D[c] = Math.min(D[c - 1]! + 1, D[c - nx]! + 1, D[c - nx - 1]! + 1.4, D[c - nx + 1]! + 1.4);
  }
  for (let c = nx * nz - nx - 2; c > nx; c--) if (D[c]) D[c] = Math.min(D[c]!, D[c + 1]! + 1, D[c + nx]! + 1, D[c + nx + 1]! + 1.4, D[c + nx - 1]! + 1.4);
  const seen = new Uint8Array(nx * nz);
  for (let first = 0; first < D.length; first++) {
    if (!D[first] || seen[first]) continue;
    const stack = [first];
    let n = 0, r = 0;
    seen[first] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      n++;
      r = Math.max(r, D[c]!);
      for (const o of [c - 1, c + 1, c - nx, c + nx]) if (D[o] && !seen[o]) {
        seen[o] = 1;
        stack.push(o);
      }
    }
    out.push({ area: n * S * S, wide: 2 * r * S });
  }
  return out;
}

/** Every house has one entrance: it moves to the longest wall that looks at a street when its own wall is gone. */
function withDoor(rings: FlaggedRing[]): FlaggedRing[] {
  const long = (r: FlaggedRing, i: number): number => Math.hypot(r.x[(i + 1) % r.x.length]! - r.x[i]!, r.z[(i + 1) % r.x.length]! - r.z[i]!), all = rings[0]!.x.map((_, i) => i), outline = rings[0]!, flags = [...outline.flags], doors = all.filter((i) => flags[i]! & EDGE.door).sort((p, q) => long(outline, q) - long(outline, p));
  for (const i of doors.slice(1)) flags[i] = flags[i]! & ~EDGE.door;
  if (!doors.length || long(outline, doors[0]!) < 1.4) {
    const best = all.filter((i) => !(flags[i]! & (EDGE.open | EDGE.party))).sort((p, q) => long(outline, q) + (flags[q]! & EDGE.street ? 1000 : 0) - long(outline, p) - (flags[p]! & EDGE.street ? 1000 : 0))[0];
    if (best !== undefined) {
      for (const i of doors) flags[i] = flags[i]! & ~EDGE.door;
      flags[best] = flags[best]! | EDGE.door;
    }
  }
  return [{ ...outline, flags }, ...rings.slice(1)];
}
