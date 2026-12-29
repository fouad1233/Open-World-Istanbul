import { roll, shade } from '@kit/facade/dice.ts';
import type { BuildingPlan, PlanGate, WallRun } from '@kit/facade/index.ts';
import { EDGE } from '@kit/world/index.ts';
import { spansIn } from '@kit/world/passage.ts';
import { lid } from './roof.ts';
import { SIDE, type Soup } from './soup.ts';

/** Metres between the beams of a ceiling, and between its lamps. */
const BEAMS = 3.4, LAMPS = 7;
/** Height of the painted lower part of the walls, and how far a beam hangs down: 4.2 m stay clear. */
const DADO = 1.25, BEAM = 0.28;
/** Light deep inside, light at the mouth, metres over which it fades. */
const DEEP = 0.3, MOUTH = 0.85, FADE = 3.2;
const { front, back, left, right, top, bottom } = SIDE;

/** Everything of a gateway but the wall above it: side walls, ceiling with beams and lamps, frame in the facade. `lamps` gets x, y, z. */
export function buildGates(s: Soup, plan: BuildingPlan, lamps: number[]): void {
  const mouths = plan.runs.filter((r) => r.flags & EDGE.open && plan.gates.some((g) => g.top === r.y0));
  for (const g of plan.gates) {
    inside(s, plan, g, mouths);
    ceiling(s, plan, g, mouths, lamps);
  }
  for (const m of mouths) if (!(m.flags & EDGE.party)) frame(s, plan, m, mouths);
}

/** The sky reaches a few metres into a passage. */
function light(mouths: readonly WallRun[], x: number, z: number): number {
  let d = Infinity;
  for (const m of mouths) {
    const u = Math.min(m.length, Math.max(0, (x - m.ax) * m.tx + (z - m.az) * m.tz));
    d = Math.min(d, Math.hypot(m.ax + m.tx * u - x, m.az + m.tz * u - z));
  }
  return DEEP + (MOUTH - DEEP) * Math.exp(-d / FADE);
}

function inside(s: Soup, plan: BuildingPlan, { walls: w, top: y1, low, road }: PlanGate, mouths: readonly WallRun[]): void {
  const { spec } = plan, paint = shade(spec.wall, 0.86), dado = shade(spec.trim, 0.52), rows = [[low - 0.5, road + DADO, dado], [road + DADO, y1, paint]] as const;
  for (let i = 0; i < w.length; i += 4) {
    const ax = w[i]!, az = w[i + 1]!, dx = w[i + 2]! - ax, dz = w[i + 3]! - az, l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 2.2)), nx = -dz / l, nz = dx / l;
    for (const [y0, y, color] of rows) {
      let a = -1, b = -1;
      for (let k = 0; k <= n; k++) {
        const x = ax + (dx * k) / n, z = az + (dz * k) / n, u = (l * k) / n;
        s.paint('plaster', color, light(mouths, x, z));
        const c = s.vertex(x, y0, z, nx, 0, nz, u, y0), d = s.vertex(x, y, z, nx, 0, nz, u, y);
        if (k) {
          s.tri(a, c, d);
          s.tri(a, d, b);
        }
        [a, b] = [c, d];
      }
    }
  }
}

function ceiling(s: Soup, plan: BuildingPlan, { area, line, top: y, road }: PlanGate, mouths: readonly WallRun[], lamps: number[]): void {
  const rings = area.map((r) => ({ x: r.filter((_, i) => i % 2 === 0), z: r.filter((_, i) => i % 2) })), tone = shade(plan.spec.trim, 0.82);
  for (const r of rings) lid(s.paint('plaster', tone, 0.42), [r], y, -1);
  const every = (step: number, fn: (x: number, z: number, tx: number, tz: number) => void): void => {
    for (let i = 0; i + 2 < line.length; i += 2) {
      const ax = line[i]!, az = line[i + 1]!, dx = line[i + 2]! - ax, dz = line[i + 3]! - az, l = Math.hypot(dx, dz);
      for (const [p, q] of spansIn(rings, ax, az, ax + dx, az + dz)) for (let k = 0, n = Math.max(1, Math.round((q - p) / step)); k < n; k++) {
        const u = p + ((k + 0.5) * (q - p)) / n;
        fn(ax + (dx * u) / l, az + (dz * u) / l, dx / l, dz / l);
      }
    }
  };
  if (y - road > 4.2 + BEAM - 0.01) every(BEAMS, (x, z, tx, tz) => {
    // Across the street from wall to wall.
    const own = spansIn(rings, x - tz * 40, z + tx * 40, x + tz * 40, z - tx * 40).find(([p, q]) => p < 40.01 && q > 39.99);
    if (own) s.paint('plaster', tone, light(mouths, x, z) * 0.8).frame({ x: x - tz * 40, y, z: z + tx * 40, tx: tz, tz: -tx, nx: tx, nz: tz }).box(own[0], own[1], -BEAM, 0, -0.16, 0.16, front | back | bottom);
  });
  every(LAMPS, (x, z, tx, tz) => {
    const f = { x, y, z, tx, tz, nx: -tz, nz: tx };
    s.paint('metal-painted', 0x4a4b4a, 0.6).frame(f).box(-0.42, 0.42, -0.07, 0, -0.1, 0.1, front | back | left | right).paint('lamp', 0xffdfae).box(-0.38, 0.38, -0.12, -0.07, -0.07, 0.07, front | back | left | right | bottom);
    lamps.push(x, y - 0.35, z);
  });
}

/**
 * Posts in the corners of the opening and a head above it; many posts are painted black and yellow because somebody has hit them.
 * Where the wall has a corner in the middle of an opening the street goes on: no post there.
 */
function frame(s: Soup, plan: BuildingPlan, m: WallRun, mouths: readonly WallRun[]): void {
  const { spec } = plan, L = m.length, stone = ['levantine', 'civic', 'ottoman', 'yali', 'timber'].includes(spec.style), low = Math.min(m.ga, m.gb) - 0.4, high = Math.max(m.ga, m.gb), look = (): Soup => s.paint(stone ? 'limestone-smooth' : 'concrete', stone ? spec.trim : shade(spec.trim, 0.78));
  const goesOn = (x: number, z: number): boolean => mouths.some((o) => o !== m && Math.min(Math.hypot(o.ax - x, o.az - z), Math.hypot(o.bx - x, o.bz - z)) < 0.05), first = goesOn(m.ax, m.az), last = goesOn(m.bx, m.bz);
  if (L < 2.6 && !first && !last) return;
  s.frame({ x: m.ax, y: 0, z: m.az, tx: m.tx, tz: m.tz, nx: m.nx, nz: m.nz });
  look().box(0, L, m.y0, m.y0 + 0.26, 0, 0.08, front | top | bottom | left | right);
  const warned = !stone && roll(spec.seed, 91) < 0.4;
  for (const [u0, u1, inner, free] of [[0, 0.22, right, first], [L - 0.22, L, left, last]] as const) {
    if (free) continue;
    look().box(u0, u1, warned ? high + 1.2 : low, m.y0, -0.22, 0.08, front | back | left | right);
    if (warned) for (let k = -2; k < 6; k++) s.paint('metal-painted', k % 2 ? 0x1f1f1f : 0xd9a514, 0.85).box(u0, u1, high + k * 0.2, high + (k + 1) * 0.2, -0.22, 0.08, front | back | inner | (inner === right ? left : right));
  }
}
