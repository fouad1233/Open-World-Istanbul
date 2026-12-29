/**
 * Where the walls of a building stand and what every bay of them shows. The mesh, the relief near the player, the
 * colliders and the shop signs all read this one plan, so they cannot disagree.
 */
import type { TileData } from '@contracts';
import type { StreetGate } from '@contracts/ext/gateways.ts';
import { sampleHeight } from '../world/heights.ts';
import { EDGE } from '../world/tables.ts';
import { between, roll } from './dice.ts';
import { convexAt, ringsOf, shifted, type Ring } from './outline.ts';
import { BAY, GROUND_BAY, type BuildingSpec } from './types.ts';

/** `ground` stands under an overhang, `front` and `cheek` belong to a bay window block. */
export type WallRole = 'whole' | 'ground' | 'upper' | 'front' | 'cheek';

/** A straight piece of wall. Seen from outside, a is on the left; positions are tile-local metres. */
export interface WallRun {
  ax: number; az: number; bx: number; bz: number;
  length: number;
  /** Unit vectors along the wall and outwards. */
  tx: number; tz: number; nx: number; nz: number;
  y0: number; y1: number;
  /** Height of the ground floor level: rows are counted from here. */
  level: number;
  groundH: number;
  /** Storeys above `level`; higher rows stay blank. */
  floors: number;
  /** Where the run starts in the bay grid. */
  u0: number;
  bays: number;
  bayW: number;
  /** `BAY` and `GROUND_BAY` codes of eight bays, three bits each; they repeat on longer walls. */
  upper: number;
  ground: number;
  /** Terrain at both ends. */
  ga: number; gb: number;
  flags: number;
  role: WallRole;
  /** Ring and edge of the footprint. */
  ring: number;
  edge: number;
  seed: number;
}

/** Lid or belly of a part that stands out from the wall: four corners, counter-clockwise from above. */
export interface Plate { x: readonly [number, number, number, number]; z: readonly [number, number, number, number]; y: number; up: boolean; /** Meets the roof: covered by eaves or parapet. */ top: boolean }

/** A street through the house. Everything above `top` stands. */
export interface PlanGate extends StreetGate {
  /** Height of the ceiling, of the highest and of the lowest point of the street below it. */
  top: number; road: number; low: number;
}

export interface BuildingPlan {
  spec: BuildingSpec;
  /** Level of the entrance. */
  base: number;
  /** Lowest point of the walls. */
  foot: number;
  /** Top of the walls without parapet. */
  eaves: number;
  rings: Ring[];
  runs: WallRun[];
  plates: Plate[];
  gates: PlanGate[];
}

export const bayKind = (packed: number, i: number): number => (packed >> ((i & 7) * 3)) & 7;

export function packBays(kinds: readonly number[]): number {
  let out = 0;
  for (let i = 0; i < 8; i++) out |= (kinds[i % kinds.length] & 7) << (i * 3);
  return out;
}

/** Row of the ground floor or of the first storey a wall point belongs to, and the height where that row starts. */
export function rowBase(run: Pick<WallRun, 'level' | 'groundH'>, floorH: number, row: number): number {
  return run.level + (row <= 0 ? row * floorH : run.groundH + (row - 1) * floorH);
}

/** Metres a street needs under a house where there is room, and what ceiling and floor take above it. A low house gives what it has, 2.8 m at least (`tools/geo/gateways`). */
const CLEAR = 4.5, SLAB = 0.4;
/** Metres of plain wall between an opening and the first window above it. */
const LINTEL = 0.3;

export function planBuilding(tile: TileData, i: number, wanted: BuildingSpec, shopShare = 1): BuildingPlan {
  const passages = tile.gates?.filter((g) => g.building === i) ?? [];
  // Behind a street the ground floor stands under the upper ones, and no kit knows of streets.
  const spec: BuildingSpec = passages.length ? { ...wanted, recess: 0, special: null } : wanted;
  const b = tile.buildings, rings = ringsOf(b, i), base = b.yDoor[i], lift = b.minHeight[i], eaves = base + Math.max(spec.height, lift + 0.4);
  const foot = lift > 0 ? base + lift : Math.min(b.yBase[i], base) - 0.5, plan: BuildingPlan = { spec, base, foot, eaves, rings: passages.length ? rings.map(withoutMouths) : rings, runs: [], plates: [], gates: passages.map((g) => ceilingOf(tile, g, eaves)) };
  if (!rings.length) return plan;
  const seed = spec.seed, top = eaves + spec.parapet, shops = lift <= 0 && spec.floors > 0 && roll(seed, 40) < shopShare && !['villa', 'industrial', 'school'].includes(spec.style);

  rings.forEach((ring, r) => {
    const n = ring.x.length, street = ring.flags.map((f) => !ring.hole && (f & EDGE.street) !== 0 && (f & EDGE.party) === 0);
    const inner = spec.recess > 0 && lift <= 0 && street.some(Boolean) ? shifted(ring, street.map((s) => (s ? spec.recess : 0)), 1.6) : null;
    const ground = ring.x.map((x, k) => sampleHeight(tile.heights, x, ring.z[k])), first = base + spec.groundH;

    for (let e = 0; e < n; e++) {
      const f = (e + 1) % n, flags = ring.flags[e] & (ring.hole ? EDGE.open : 255), party = (flags & EDGE.party) !== 0, own = mixSeed(seed, r * 64 + e);
      const make = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, role: WallRole): WallRun => {
        const length = Math.hypot(bx - ax, bz - az) || 1e-3, tx = (bx - ax) / length, tz = (bz - az) / length;
        return { ax, az, bx, bz, length, tx, tz, nx: -tz, nz: tx, y0, y1, level: base, groundH: spec.groundH, floors: spec.floors, u0: 0, bays: 0, bayW: length, upper: 0, ground: 0, ga: ground[e], gb: ground[f], flags, role, ring: r, edge: e, seed: own };
      };
      if (flags & EDGE.open && plan.gates.length) {
        // Wall above an opening: a plain strip up to the next storey, then windows of its own.
        const looks = [ring.flags[(e + n - 1) % n], ring.flags[f]].some((q) => (q & (EDGE.street | EDGE.open)) === EDGE.street) ? EDGE.street : 0, gate = gateAt(plan.gates, (ring.x[e] + ring.x[f]) / 2, (ring.z[e] + ring.z[f]) / 2), at = { level: base, groundH: spec.groundH };
        let row = 1;
        while (rowBase(at, spec.floorH, row) < gate.top + LINTEL) row++;
        const over = rowBase(at, spec.floorH, row), whole = over > eaves - 1.4, strip = make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], gate.top, whole ? top : over, 'whole');
        plan.runs.push({ ...strip, bays: 1, flags: flags | looks });
        if (whole) continue;
        const high = { ...make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], over, top, 'upper'), flags: flags | looks };
        layUpperFloors(high, spec, party);
        plan.runs.push(high);
        continue;
      }
      const trading = shops && !party && !ring.hole && (flags & EDGE.shops) !== 0;
      const back = inner !== null && (street[e] || street[(e + n - 1) % n] || street[f]), cut = first < eaves - 0.5 && foot < first;
      const uneven = Math.max(Math.abs(ground[e] - base), Math.abs(ground[f] - base)) > 0.3;
      if ((back || trading) && cut) {
        const low = inner ? make(inner.x[e], inner.z[e], inner.x[f], inner.z[f], foot, first, 'ground') : make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], foot, first, 'ground');
        layGroundFloor(plan.runs, low, spec, party, trading);
        const high = make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], first, top, 'upper');
        layUpperFloors(high, spec, party);
        plan.runs.push(high);
        if (inner && street[e]) plan.plates.push({ x: [ring.x[e], ring.x[f], inner.x[f], inner.x[e]], z: [ring.z[e], ring.z[f], inner.z[f], inner.z[e]], y: first, up: false, top: false });
      } else if (trading && uneven) {
        // One storey on a slope: every shop has its own floor under the common roof.
        layGroundFloor(plan.runs, make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], foot, top, 'ground'), spec, party, true, eaves);
      } else {
        const run = make(ring.x[e], ring.z[e], ring.x[f], ring.z[f], foot, top, 'whole');
        layUpperFloors(run, spec, party);
        run.ground = packBays(groundKinds(run, spec, party, trading));
        if (lift > 0) run.ground = run.upper;
        plan.runs.push(run);
      }
      if (street[e] && lift <= 0) addProjection(plan, plan.runs[plan.runs.length - 1], spec, ring, e, top);
    }
  });
  return plan;
}

function ceilingOf(tile: TileData, gate: StreetGate, eaves: number): PlanGate {
  const { walls: w, area } = gate;
  let road = -Infinity, low = Infinity;
  const look = (x: number, z: number): void => {
    const y = sampleHeight(tile.heights, x, z);
    [road, low] = [Math.max(road, y), Math.min(low, y)];
  };
  for (const r of area) for (let i = 0; i < r.length; i += 2) look(r[i], r[i + 1]);
  for (let i = 0; i < w.length; i += 4) for (let k = 0; k <= 8; k++) look(w[i] + ((w[i + 2] - w[i]) * k) / 8, w[i + 1] + ((w[i + 3] - w[i + 1]) * k) / 8);
  return { area, walls: w, line: gate.line, road, low, top: Math.min(road + CLEAR, eaves - SLAB) };
}

/** The gate an opening in the wall belongs to: the one whose ground begins there. */
function gateAt(gates: readonly PlanGate[], x: number, z: number): PlanGate {
  let best = gates[0], least = Infinity;
  if (gates.length > 1) for (const g of gates) for (const r of g.area) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], t = Math.min(1, Math.max(0, ((x - r[i]) * dx + (z - r[i + 1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(r[i] + dx * t - x, r[i + 1] + dz * t - z);
    if (d < least) [best, least] = [g, d];
  }
  return best;
}

/** Corners that only mark the ends of an opening are none for the roof. */
function withoutMouths(ring: Ring): Ring {
  const n = ring.x.length, out: Ring = { x: [], z: [], flags: [], hole: ring.hole };
  let solid = 0;
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n, j = (i + 1) % n, ax = ring.x[i] - ring.x[h], az = ring.z[i] - ring.z[h], bx = ring.x[j] - ring.x[i], bz = ring.z[j] - ring.z[i], bend = Math.abs(ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1), last = out.x.length - 1;
    if ((ring.flags[h] | ring.flags[i]) & EDGE.open && bend < 0.02 && ax * bx + az * bz > 0) {
      if (last >= 0 && out.flags[last] & EDGE.open) out.flags[last] = ring.flags[i];
      else if (last < 0) solid = ring.flags[i];
      continue;
    }
    out.x.push(ring.x[i]);
    out.z.push(ring.z[i]);
    out.flags.push(ring.flags[i]);
  }
  const last = out.x.length - 1;
  if (last >= 0 && out.flags[last] & EDGE.open && solid) out.flags[last] = solid;
  return last > 1 ? out : ring;
}

const mixSeed = (seed: number, k: number): number => Math.floor(roll(seed, 900 + k) * 4294967295) >>> 0;

function setGrid(run: WallRun, wanted: number): void {
  run.bays = run.length < 1.3 ? 0 : Math.max(1, Math.round(run.length / wanted));
  run.bayW = run.bays ? run.length / run.bays : run.length;
}

/** Windows and balconies of the upper floors: mirrored on the street, busier and plainer at the back. */
function layUpperFloors(run: WallRun, spec: BuildingSpec, party: boolean): void {
  if (party) return;
  setGrid(run, spec.bay);
  if (!run.bays) return;
  const street = (run.flags & EDGE.street) !== 0, s = run.seed, n = Math.min(run.bays, 8), kinds = new Array<number>(n).fill(BAY.window);
  if (run.bayW < spec.bay * 0.62) kinds.fill(run.bayW < 1.5 ? BAY.narrow : BAY.small);
  else {
    const half = Math.ceil(n / 2), balconies = spec.balconies !== 'none', homes = spec.style === 'apartment' || spec.style === 'estate' || spec.style === 'informal' || spec.style === 'villa';
    const wants = street ? 0.38 : homes ? 0.1 : 0.04;
    for (let i = 0; i < half; i++) {
      const r = roll(s, i);
      let kind: number = r < 0.3 ? BAY.wide : BAY.window;
      if (balconies && roll(s, 10 + i) < wants) kind = BAY.balcony;
      else if (homes && !street && r > 0.72) kind = r > 0.8 ? BAY.small : BAY.withAc;
      else if (homes && r > 0.88) kind = BAY.withAc;
      else if (!street && r > 0.9) kind = BAY.blank;
      kinds[i] = kind;
      // Homes are often lopsided at the back, never on the street.
      kinds[n - 1 - i] = !street && roll(s, 20 + i) < 0.4 ? BAY.window : kind;
    }
    // A flat without any balcony on the street looks wrong in Istanbul.
    if (street && balconies && homes && n > 1 && !kinds.includes(BAY.balcony) && roll(s, 30) < 0.7) kinds[n > 2 ? half - 1 : 0] = BAY.balcony;
    if (street && balconies && spec.style === 'levantine' && !kinds.includes(BAY.balcony)) kinds[half - 1] = BAY.balcony;
  }
  run.upper = packBays(kinds);
}

function groundKinds(run: WallRun, spec: BuildingSpec, party: boolean, trading: boolean): number[] {
  if (party || !run.bays) return [0];
  const s = run.seed, n = Math.min(run.bays, 8), street = (run.flags & EDGE.street) !== 0, door = (run.flags & EDGE.door) !== 0;
  const kinds = Array.from({ length: n }, (_, i): number => {
    const r = roll(s, 50 + i);
    if (trading) return r < 0.13 ? GROUND_BAY.shutter : r < 0.32 ? GROUND_BAY.cafe : GROUND_BAY.shop;
    if (spec.style === 'industrial') return r < 0.35 ? GROUND_BAY.garage : r < 0.7 ? GROUND_BAY.window : GROUND_BAY.blank;
    if (street) return r < 0.05 && run.bayW > 2.6 && spec.style !== 'levantine' ? GROUND_BAY.garage : GROUND_BAY.window;
    return r < 0.55 ? GROUND_BAY.window : r < 0.75 ? GROUND_BAY.vent : GROUND_BAY.blank;
  });
  if (door && run.bayW > 1.1) kinds[trading || n < 3 ? (roll(s, 60) < 0.5 ? 0 : n - 1) : Math.floor(n / 2)] = GROUND_BAY.door;
  return kinds;
}

/**
 * Shops step down a steep street one by one, each with a level floor. On a side where the street lies deeper than the
 * entrance they have their own floor too, never one that hangs above the pavement.
 */
function layGroundFloor(out: WallRun[], run: WallRun, spec: BuildingSpec, party: boolean, trading: boolean, ceiling = run.y1): void {
  if (party) {
    out.push(run);
    return;
  }
  setGrid(run, trading ? between(run.seed, 61, 3.1, 4.3) : spec.bay);
  const kinds = groundKinds(run, spec, party, trading), slope = Math.abs(run.gb - run.ga) > 0.3, off = Math.abs((run.ga + run.gb) / 2 - run.level) > 0.3;
  const steps = run.bays > 0 && (trading ? slope || off : slope && run.bays <= 8 && (run.flags & EDGE.door) !== 0);
  if (!steps) {
    run.ground = packBays(kinds);
    out.push(run);
    return;
  }
  for (let i = 0; i < run.bays; i++) {
    const p = i / run.bays, q = (i + 1) / run.bays, ga = run.ga + (run.gb - run.ga) * p, gb = run.ga + (run.gb - run.ga) * q, first = ceiling;
    const at = (k: number): [number, number] => [run.ax + (run.bx - run.ax) * k, run.az + (run.bz - run.az) * k], [ax, az] = at(p), [bx, bz] = at(q);
    let level = (ga + gb) / 2 + 0.04, headroom = first - level, floors = 1, kind = kinds[i % kinds.length];
    if (headroom < 2.5) kind = GROUND_BAY.blank;
    if (headroom > spec.groundH * 1.75) {
      // Room for a mezzanine above the shop.
      floors = 1 + Math.floor((headroom - spec.groundH) / spec.floorH + 0.25);
      headroom = headroom - (floors - 1) * spec.floorH;
    }
    if (kind === GROUND_BAY.blank && headroom < 0.5) level = first - spec.groundH;
    out.push({ ...run, ax, az, bx, bz, length: run.bayW, ga, gb, level, groundH: Math.max(0.5, headroom), floors, bays: 1, ground: packBays([kind]), upper: packBays([BAY.window]), seed: mixSeed(run.seed, i) });
  }
}

/** Closed bays that hang over the street from the first floor up (cumba, çıkma). */
function addProjection(plan: BuildingPlan, run: WallRun, spec: BuildingSpec, ring: Ring, e: number, top: number): void {
  if (spec.projection === 'none' || spec.floors < 2 || run.bays < 1 || run.length < 3.2 || run.bayW < 1.4) return;
  if (!convexAt(ring, e) || !convexAt(ring, (e + 1) % ring.x.length)) return;
  const n = run.bays, s = run.seed, spans: Array<[number, number]> = [], margin = 0.3;
  if (spec.projection === 'wide' || n === 1) spans.push([margin, run.length - margin]);
  else if (spec.projection === 'pair' && n >= 4) {
    const k = Math.max(1, Math.floor(n / 3.2));
    spans.push([margin, k * run.bayW], [(n - k) * run.bayW, run.length - margin]);
  } else {
    const k = n % 2 ? (n >= 5 && run.bayW < 2.6 ? 3 : 1) : 2, from = (n - k) / 2;
    spans.push([Math.max(margin, from * run.bayW), Math.min(run.length - margin, (from + k) * run.bayW)]);
  }
  const lower = plan.base + spec.groundH, storeys = spec.floors - 1, short = storeys > 1 && spec.style !== 'apartment' && spec.style !== 'estate' && roll(s, 70) < 0.45;
  const y1 = short ? lower + (storeys - 1) * spec.floorH : top, d = spec.projectionDepth;
  // Balconies do not hang on a bay window; it has windows all over.
  const front = packBays(Array.from({ length: Math.min(8, n) }, (_, i) => (bayKind(run.upper, i) === BAY.balcony || bayKind(run.upper, i) === BAY.blank ? BAY.window : bayKind(run.upper, i))));
  for (const [u0, u1] of spans) {
    const lx = run.ax + run.tx * u0, lz = run.az + run.tz * u0, rx = run.ax + run.tx * u1, rz = run.az + run.tz * u1;
    const flx = lx + run.nx * d, flz = lz + run.nz * d, frx = rx + run.nx * d, frz = rz + run.nz * d;
    const wall = (ax: number, az: number, bx: number, bz: number, role: WallRole): WallRun => {
      const length = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / length, tz = (bz - az) / length;
      return { ...run, ax, az, bx, bz, length, tx, tz, nx: -tz, nz: tx, y0: lower, y1, level: plan.base, groundH: spec.groundH, floors: spec.floors, role, ground: 0 };
    };
    plan.runs.push({ ...wall(flx, flz, frx, frz, 'front'), u0, bays: run.bays, bayW: run.bayW, upper: front });
    const glazed = d > 0.6 && spec.style !== 'apartment' ? packBays([BAY.narrow]) : 0;
    plan.runs.push({ ...wall(lx, lz, flx, flz, 'cheek'), u0: 0, bays: 1, bayW: d, upper: glazed }, { ...wall(frx, frz, rx, rz, 'cheek'), u0: 0, bays: 1, bayW: d, upper: glazed });
    const x = [flx, frx, rx, lx] as const, z = [flz, frz, rz, lz] as const;
    plan.plates.push({ x, z, y: lower, up: false, top: false }, { x, z, y: y1, up: true, top: !short });
  }
}
