import { BAY, bayKind, GROUND_BAY, rowBase, type BuildingPlan, type WallRun } from '@kit/facade/index.ts';
import { roll, shade } from '@kit/facade/dice.ts';
import { EDGE } from '@kit/world/index.ts';
import { SIDE, type Frame, type Soup } from '../shell/soup.ts';
import { HEADROOM } from '../shell/headroom.ts';
import type { RailKind, RailSoup } from './rails.ts';
import { airConditioner, dish, laundry, plants } from './things.ts';

export interface ReliefOut { main: Soup; fine: Soup; rails: RailSoup }

const { front, back, left, right, top, bottom } = SIDE;

/** Everything that stands out from the walls of one building. */
export function wallRelief(out: ReliefOut, plan: BuildingPlan): void {
  const { spec } = plan;
  for (const run of plan.runs) {
    if (run.flags & EDGE.party && run.role !== 'cheek') continue;
    const street = (run.flags & EDGE.street) !== 0, f: Frame = { x: run.ax, y: 0, z: run.az, tx: run.tx, tz: run.tz, nx: run.nx, nz: run.nz };
    if (run.role !== 'cheek') eachBay(run, spec.floorH, (i, row, base, kind) => bay(out, plan, run, f, i, row, base, kind, street));
    if (run.role !== 'ground') courses(out, plan, run, f, street);
    if (run.role === 'whole' || run.role === 'upper') gutter(out.fine, plan, run, f, street);
    if (run.role === 'front') brackets(out, plan, run, f);
  }
}

/** Calls `fn` for every bay that the shader shows, with its floor height. */
function eachBay(run: WallRun, floorH: number, fn: (i: number, row: number, base: number, kind: number) => void): void {
  if (!run.bays) return;
  const first = Math.ceil((run.y0 - run.level + 0.3) / floorH), length = run.bays * run.bayW, earth = (u: number): number => run.ga + ((run.gb - run.ga) * Math.min(1, Math.max(0, u / length)));
  for (let row = Math.min(0, first); row < run.floors; row++) {
    const base = rowBase(run, floorH, row);
    if (base < run.y0 - 0.2 || base > run.y1 - 1.5) continue;
    for (let i = 0; i < run.bays; i++) {
      const u = (i + 0.5) * run.bayW - run.u0;
      if (u < 0 || u > run.length) continue;
      if (Math.max(earth(i * run.bayW), earth((i + 1) * run.bayW)) - base > (row === 0 ? 0.92 : 0.7)) continue;
      fn(i, row, base, row === 0 ? bayKind(run.ground, i) + 8 : bayKind(run.upper, i));
    }
  }
}

function bay(o: ReliefOut, plan: BuildingPlan, run: WallRun, f: Frame, i: number, row: number, base: number, kind: number, street: boolean): void {
  const { spec } = plan, u = (i + 0.5) * run.bayW - run.u0, s = run.seed + row * 131 + i * 17, homes = spec.style === 'apartment' || spec.style === 'informal' || spec.style === 'estate' || spec.style === 'villa';
  if (kind === BAY.balcony && spec.balconies !== 'none' && run.role !== 'front') return balcony(o, plan, run, f, u, i, base, s, row, street);
  if (kind === BAY.withAc && homes) airConditioner(o.main, f, u + 0.32, base + 0.2, s);
  const old = spec.style === 'levantine' || spec.style === 'civic' || spec.style === 'timber' || spec.style === 'yali' || spec.style === 'rowhouse';
  if (kind === 8 + GROUND_BAY.window) {
    if (homes || spec.style === 'rowhouse' || spec.style === 'levantine') {
      const lev = spec.style === 'levantine', w = lev ? 0.58 : spec.style === 'rowhouse' ? 0.52 : spec.style === 'estate' ? 1 : 0.78;
      if (roll(run.seed, 5) < 0.75 && run.bayW > w * 2) o.rails.panel(f, u - w, 0.07, u + w, 0.07, base + (spec.style === 'estate' ? 0.45 : 0.85), base + (lev ? 3.1 : 2.45), 'grille', 0x2c2c2a);
    }
  } else if (kind === 8 + GROUND_BAY.door) return entrance(o, plan, run, f, u, base, s);
  if (old && street && kind > 0 && kind < 8 && kind !== BAY.stair) mouldings(o.fine, spec.style === 'levantine' || spec.style === 'civic', spec.trim, f, u, base, spec.style === 'levantine');
  if (homes && !street && kind > 0 && kind < 8 && run.bayW > 2.4 && roll(s, 9) < 0.05) {
    // On the pier between two windows, on an arm from the wall.
    const p = u + run.bayW / 2 - 0.3;
    dish(o.fine, f.x + f.tx * p + f.nx * 0.42, base + 1.6, f.z + f.tz * p + f.nz * 0.42, 0.4, s);
    o.fine.paint('steel', 0x8f9499).frame(f).box(p - 0.025, p + 0.025, base + 1.12, base + 1.17, 0, 0.42, front | left | right | top | bottom).box(p - 0.09, p + 0.09, base + 1.05, base + 1.24, 0, 0.02, front);
  }
  if (homes && kind === BAY.window && roll(s, 11) < 0.05) laundry(o.fine, f, u - 0.8, u + 0.8, base + 0.75, 0.45, s);
}

/** Sill and hood of a window of the old town. */
function mouldings(s: Soup, stone: boolean, trim: number, f: Frame, u: number, base: number, tall: boolean): void {
  const w = stone ? 0.68 : 0.56, low = stone ? 0.85 : 0.78, high = tall ? 3.24 : stone ? 3.4 : 2.62;
  s.paint('limestone-smooth', trim).frame(f).box(u - w, u + w, base + low - 0.09, base + low, 0, 0.14, front | top | bottom);
  s.box(u - w - 0.12, u + w + 0.12, base + high, base + high + 0.1, 0, stone ? 0.24 : 0.14, front | top | bottom | left | right);
}

/** Height of the street in front of the wall, `u` metres along the piece. */
const earthAt = (run: WallRun, u: number): number => run.ga + (run.gb - run.ga) * Math.min(1, Math.max(0, (u + run.u0) / (run.bays * run.bayW || run.length)));

/** True when bay `i` of the same wall has a balcony too and no bay window stands between. */
function joins(plan: BuildingPlan, run: WallRun, i: number): boolean {
  return i >= 0 && i < run.bays && bayKind(run.upper, i) === BAY.balcony && !plan.runs.some((r) => r.role === 'front' && r.edge === run.edge && r.ring === run.ring);
}

const overShops = (plan: BuildingPlan, run: WallRun): boolean => (run.flags & EDGE.shops) !== 0 && plan.runs.some((r) => r.role === 'ground' && r.edge === run.edge && r.ring === run.ring);

function balcony(o: ReliefOut, plan: BuildingPlan, run: WallRun, f: Frame, u: number, i: number, base: number, s: number, row: number, street: boolean): void {
  const { spec } = plan, lev = spec.style === 'levantine' || spec.style === 'rowhouse' || spec.style === 'timber' || spec.style === 'yali', kind = spec.balconies;
  const half = Math.min(run.bayW / 2 - 0.04, lev ? 1.05 : spec.style === 'estate' ? 1.9 : 1.6), d = lev ? 0.72 : spec.style === 'estate' ? 1.35 : 0.95 + roll(spec.seed, 60) * 0.3, H = 0.98;
  // Neighbouring balconies grow together.
  const joinL = !lev && joins(plan, run, i - 1), joinR = !lev && joins(plan, run, i + 1), u0 = joinL ? u - run.bayW / 2 : u - half, u1 = joinR ? u + run.bayW / 2 : u + half, ends = (joinL ? 0 : left) | (joinR ? 0 : right);
  if (base + 2 > run.y1) return;
  // On a slope the first floor may lie at the height of somebody's head: there the door only gets a railing in its frame.
  const lowest = base - (lev ? 0.68 : 0.16);
  if (lowest - Math.max(earthAt(run, u0), earthAt(run, u1)) < HEADROOM) {
    o.rails.panel(f, u - Math.min(half, 0.8), 0.06, u + Math.min(half, 0.8), 0.06, base + 0.1, base + H, 'bars', 0x2b2b2a);
    return;
  }
  const m = o.main.paint(lev ? 'limestone-smooth' : 'plaster', lev ? spec.trim : shade(spec.trim, 0.96)).frame(f);
  m.box(u0, u1, base - 0.16, base + 0.02, 0, d, front | ends | top);
  o.main.paint('plaster', shade(spec.trim, 0.82), 0.55).box(u0, u1, base - 0.16, base + 0.02, 0, d, bottom);
  // Above a shop the sign board takes the place of the brackets.
  if (lev && !(row === 1 && overShops(plan, run))) for (const k of [u0 + 0.18, u1 - 0.18]) o.fine.paint('limestone-smooth', spec.trim).frame(f).box(k - 0.08, k + 0.08, base - 0.42, base - 0.16, 0, d * 0.7, front | left | right | bottom).box(k - 0.08, k + 0.08, base - 0.68, base - 0.42, 0, d * 0.35, front | left | right | bottom);
  const tone = kind === 'glass' ? 0x9aa0a4 : roll(spec.seed, 61) < 0.7 ? 0x2b2b2a : spec.joinery;
  if (kind === 'solid') {
    const c = roll(spec.seed, 62) < 0.6 ? spec.wall : spec.trim;
    o.main.paint(spec.surface === 'facade-mosaic' ? 'facade-mosaic' : 'plaster', c).box(u0, u1, base + 0.02, base + H, d - 0.1, d, front | back);
    if (!joinL) o.main.box(u0, u0 + 0.1, base + 0.02, base + H, 0, d - 0.1, left | right);
    if (!joinR) o.main.box(u1 - 0.1, u1, base + 0.02, base + H, 0, d - 0.1, left | right);
    o.main.paint('concrete', shade(spec.trim, 0.95)).box(u0 - (joinL ? 0 : 0.02), u1 + (joinR ? 0 : 0.02), base + H, base + H + 0.05, d - 0.13, d + 0.03, front | top);
    if (!joinL) o.main.box(u0 - 0.02, u0 + 0.12, base + H, base + H + 0.05, 0, d - 0.13, top | left);
    if (!joinR) o.main.box(u1 - 0.12, u1 + 0.02, base + H, base + H + 0.05, 0, d - 0.13, top | right);
  } else {
    const look: RailKind = kind === 'glass' ? 'glass' : kind === 'belly' ? 'belly' : 'bars', e = d - 0.04;
    o.rails.panel(f, u0, e, u1, e, base + 0.02, base + H, look, tone);
    if (!joinL) o.rails.panel(f, u0 + 0.03, 0, u0 + 0.03, e, base + 0.02, base + H, look, tone);
    if (!joinR) o.rails.panel(f, u1 - 0.03, e, u1 - 0.03, 0, base + 0.02, base + H, look, tone);
    o.main.paint('metal-painted', tone).box(u0, u1, base + H - 0.02, base + H + 0.03, e - 0.03, e + 0.03, front | top);
    if (!joinL) o.main.box(u0, u0 + 0.05, base + H - 0.02, base + H + 0.03, 0, e, top | left);
    if (!joinR) o.main.box(u1 - 0.05, u1, base + H - 0.02, base + H + 0.03, 0, e, top | right);
  }
  // Half of Istanbul has glazed its balconies.
  if (!lev && spec.style !== 'estate' && roll(run.seed, 300 + row * 9 + Math.round(u)) < 0.16) {
    const h = Math.min(2.55, plan.eaves - base - 0.1);
    for (const [a, da, b, db] of [[u0 + 0.05, d - 0.05, u1 - 0.05, d - 0.05], [u0 + 0.05, 0, u0 + 0.05, d - 0.05], [u1 - 0.05, d - 0.05, u1 - 0.05, 0]] as const) o.rails.panel(f, a, da, b, db, base + H, base + h, 'glazing', spec.joinery);
    o.main.paint('metal-painted', spec.joinery).box(u0, u1, base + h, base + h + 0.1, 0, d + 0.02, front | left | right | top | bottom);
    return;
  }
  const r = roll(s, 1) * (street ? 1 : 2);
  if (lev || spec.style === 'estate') {
    if (r < 0.3) plants(o.fine, f, u0 + 0.1, u1 - 0.1, base + 0.02, d - 0.22, s);
    return;
  }
  if (r < 0.11) laundry(o.fine, f, u0 + 0.05, u1 - 0.05, base + 1.9, d - 0.15, s);
  else if (r < 0.27) plants(o.fine, f, u0 + 0.1, u1 - 0.1, base + 0.02, d - 0.24, s);
  if (roll(s, 2) < 0.09) dish(o.fine, f.x + f.tx * (u1 - 0.3) + f.nx * (d + 0.1), base + 1.45, f.z + f.tz * (u1 - 0.3) + f.nz * (d + 0.1), 0.38, s);
  if (roll(s, 3) < 0.12) airConditioner(o.fine, f, u0 + 0.5, base + 2.02, s);
}

function entrance(o: ReliefOut, plan: BuildingPlan, run: WallRun, f: Frame, u: number, base: number, s: number): void {
  const { spec } = plan, length = run.bays * run.bayW, ground = run.ga + (run.gb - run.ga) * Math.min(1, Math.max(0, (u + run.u0) / length)), drop = base - ground;
  const lev = spec.style === 'levantine' || spec.style === 'civic', w = lev ? 1.1 : spec.style === 'apartment' || spec.style === 'estate' ? 1.05 : 0.8, steps = Math.min(6, Math.max(1, Math.round(drop / 0.17)));
  o.main.paint(spec.style === 'apartment' ? 'terrazzo' : 'limestone', 0xb9b2a3).frame(f);
  if (drop > 0.07) for (let k = 0; k < steps; k++) o.main.box(u - w, u + w, ground - 0.4, base - (k * drop) / steps - 0.01, 0, 0.35 + k * 0.29, front | left | right | top);
  if (spec.style === 'apartment' || spec.style === 'estate' || spec.style === 'school') {
    if (roll(spec.seed, 63) < 0.55 && run.role === 'whole') o.main.paint('concrete', shade(spec.trim, 0.94)).box(u - 1.25, u + 1.25, base + 2.78, base + 2.93, 0, 0.95, front | left | right | top | bottom);
    o.main.paint('lamp', 0xffdca8).box(u - 0.12, u + 0.12, base + 2.62, base + 2.7, 0.05, 0.22, front | left | right | bottom);
  } else {
    o.main.paint('lamp', 0xffd9a2).box(u + w + 0.03, u + w + 0.11, base + 2.05, base + 2.2, 0.07, 0.15, 63 - top).paint('iron-black').box(u + w + 0.01, u + w + 0.13, base + 2.2, base + 2.24, 0, 0.17, 63);
    if (roll(s, 4) < 0.35) plants(o.fine, f, u + w, u + w + 0.7, ground, 0.3, s);
  }
}

/** String courses and the cornice below the roof. */
function courses(o: ReliefOut, plan: BuildingPlan, run: WallRun, f: Frame, street: boolean): void {
  const { spec } = plan, L = run.length;
  if (spec.bands && street && run.role !== 'cheek') for (let row = 1; row < spec.floors; row++) {
    const y = rowBase({ level: plan.base, groundH: spec.groundH }, spec.floorH, row);
    if (y - 0.2 < run.y0 + 0.05 || y > run.y1 - 0.5) continue;
    o.fine.paint('limestone-smooth', spec.trim).frame(f).box(0, L, y - 0.2, y, 0, 0.07, front | top | bottom);
  }
  // The cornice runs on above a gateway, not along its lintel.
  if (run.flags & EDGE.open && run.y1 < plan.eaves - 0.1) return;
  const rich = spec.style === 'levantine' || spec.style === 'civic' || spec.style === 'ottoman';
  if (!rich || (!street && run.role !== 'front' && run.role !== 'cheek')) return;
  const y = Math.min(plan.eaves, run.y1);
  o.main.paint('limestone-smooth', spec.trim).frame(f).box(0, L, y - 0.5, y - 0.36, 0, 0.1, front | bottom | top | left | right).box(0, L, y - 0.2, y - 0.06, 0, 0.26, front | bottom | left | right).box(0, L, y - 0.06, y + 0.06, 0, 0.38, front | bottom | top | left | right);
  if (run.role !== 'cheek' && roll(spec.seed, 65) < 0.5) for (let u = 0.45; u < L - 0.3; u += 0.9) o.fine.box(u - 0.09, u + 0.09, y - 0.36, y - 0.2, 0, 0.24, front | left | right | bottom);
}

function gutter(s: Soup, plan: BuildingPlan, run: WallRun, f: Frame, street: boolean): void {
  const { spec } = plan, L = run.length;
  if (spec.style === 'glass-tower' || spec.floors > 12 || L < 2.5 || run.flags & EDGE.open) return;
  if (!street && roll(run.seed, 6) < 0.5) return;
  const u = roll(run.seed, 7) < 0.5 ? 0.14 : L - 0.14, low = Math.max(run.y0, run.role === 'upper' ? run.y0 : run.ga + (run.gb - run.ga) * (u / L)), c = roll(spec.seed, 64) < 0.5 ? 0xc9c7bf : shade(spec.wall, 0.8);
  s.paint('metal-painted', c).frame(f).box(u - 0.05, u + 0.05, low, plan.eaves - 0.1, 0.03, 0.13, front | left | right);
}

/** Wooden or stone supports under a bay window. */
function brackets(o: ReliefOut, plan: BuildingPlan, run: WallRun, f: Frame): void {
  const { spec } = plan, d = spec.projectionDepth, L = run.length, shops = overShops(plan, run);
  if (!['timber', 'yali', 'rowhouse', 'levantine'].includes(spec.style)) return;
  const n = Math.max(2, Math.round(L / 1.6) + 1);
  o.main.paint(spec.style === 'levantine' ? 'limestone-smooth' : 'wood-painted', spec.trim).frame(f);
  for (let k = 0; k < n; k++) {
    const u = 0.12 + ((L - 0.24) * k) / (n - 1);
    o.main.box(u - 0.07, u + 0.07, run.y0 - 0.2, run.y0, -d, -0.05, front | left | right | bottom);
    if (!shops) o.main.box(u - 0.06, u + 0.06, run.y0 - 0.42, run.y0 - 0.2, -d, -d * 0.45, front | left | right | bottom).box(u - 0.05, u + 0.05, run.y0 - 0.64, run.y0 - 0.42, -d, -d * 0.74, front | left | right | bottom);
  }
  o.main.box(-0.03, L + 0.03, run.y0 - 0.02, run.y0 + 0.14, -0.02, 0.05, front | bottom | top | left | right);
}
