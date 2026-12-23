import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { dip, type Paint } from './paint.ts';
import type { Station } from './profile.ts';
import type { RailShell, Side } from './shell.ts';

/** A rectangle on the skin: `u` along the car (z, and on around the nose), `y` height above the rail. */
export interface Patch {
  u: readonly [number, number];
  y: readonly [number, number];
}

export interface Hole extends Patch {
  /** Radius of the corners. */
  round?: number;
  /** Glass in the hole. `null` = open. Default the glass of the sheet. */
  glass?: Paint | null;
  /** Black rubber around it, metres wide. */
  rim?: number;
}

export interface Zone extends Patch {
  paint: Paint;
}

export interface SheetOptions extends Patch {
  paint: Paint;
  /** Coloured fields; later ones lie on top. */
  zones?: readonly Zone[];
  holes?: readonly Hole[];
  /** Metres behind the outer skin; negative = in front. */
  inset?: number;
  /** Thickness of the wall seen in the holes. 0 = no reveal. */
  thick?: number;
  /** Seen from the inside. */
  inside?: boolean;
  glass?: Paint;
  /** Paint of the reveals. */
  edge?: Paint;
  /** Closes the ends of a loose panel, a door leaf, down to this depth. */
  ends?: number;
  /** From LOD 1 on holes are painted with this instead of being cut. */
  blind?: Paint;
}

/** Gathers triangles per surface, so a wall with many colours makes few calls. */
class Heap {
  readonly #parts = new Map<Paint, { p: number[]; n: number[]; uv: number[]; i: number[] }>();

  quad(paint: Paint, corners: readonly { p: Vec3; n: Vec3; uv: Vec2 }[], flip: boolean): void {
    let part = this.#parts.get(paint);
    if (!part) this.#parts.set(paint, (part = { p: [], n: [], uv: [], i: [] }));
    const at = part.p.length / 3;
    for (const c of corners) {
      part.p.push(...c.p);
      part.n.push(...(flip ? c.n.map((v) => -v) : c.n));
      part.uv.push(...c.uv);
    }
    for (let k = 1; k < corners.length - 1; k++) {
      const [a, b, c] = [corners[0]!.p, corners[k]!.p, corners[k + 1]!.p], n = corners[0]!.n;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
      const x: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...x) < 1e-9) continue;
      // The winding follows the normal, whatever side and direction the caller came from.
      const outward = x[0] * n[0] + x[1] * n[1] + x[2] * n[2] > 0;
      part.i.push(at, ...(outward !== flip ? [at + k, at + k + 1] : [at + k + 1, at + k]));
    }
  }

  flush(b: ModelBuilderApi): void {
    for (const [paint, { p, n, uv, i }] of this.#parts) if (i.length) dip(b, paint).mesh(p, i, { normals: n, uvs: uv });
  }
}

const sorted = (values: number[], lo: number, hi: number): number[] => {
  const out = values.filter((v) => v > lo + 1e-4 && v < hi - 1e-4).sort((a, b) => a - b).filter((v, i, all) => i === 0 || v - all[i - 1]! > 1e-4);
  return [lo, ...out, hi];
};
const inside = (r: Patch, u: number, y: number): boolean => u > r.u[0] && u < r.u[1] && y > r.y[0] && y < r.y[1];

/** Part of the skin on one side: painted fields, cut openings with round corners, reveals and glass. */
export function sheet(b: ModelBuilderApi, shell: RailShell, side: Side, o: SheetOptions): void {
  const heap = new Heap(), { inset = 0, thick = 0, zones = [] } = o, cut = b.lod === 0, flip = o.inside ?? false;
  const holes = (o.holes ?? []).filter((h) => h.u[1] > o.u[0] && h.u[0] < o.u[1] && h.y[1] > o.y[0] && h.y[0] < o.y[1]);
  const [z0, z1] = shell.straight, bends = shell.bends();
  const us = sorted([...bends, ...holes.flatMap((h) => h.u), ...zones.flatMap((z) => z.u)], ...o.u);
  const rows = levels(shell, sorted([...holes.flatMap((h) => h.y), ...zones.flatMap((z) => z.y)], ...o.y), o.y);
  const paintAt = (u: number, y: number): Paint => {
    for (let i = zones.length - 1; i >= 0; i--) if (inside(zones[i]!, u, y)) return zones[i]!.paint;
    return o.paint;
  };
  const corner = (u: number, s: Station, at = inset): { p: Vec3; n: Vec3; uv: Vec2 } => ({ ...shell.point(u, s, side, at), uv: [u, s.y] });

  for (const [lo, hi] of rows) {
    const mid = (lo.y + hi.y) / 2;
    let open: { from: number; to: number; paint: Paint } | null = null;
    const close = (): void => {
      if (open) heap.quad(open.paint, [corner(open.from, lo), corner(open.to, lo), corner(open.to, hi), corner(open.from, hi)], flip);
      open = null;
    };
    for (let i = 0; i < us.length - 1; i++) {
      const [u0, u1] = [us[i]!, us[i + 1]!], u = (u0 + u1) / 2, hole = holes.find((h) => inside(h, u, mid));
      const paint = !hole ? paintAt(u, mid) : cut ? null : hole.glass === null ? null : (o.blind ?? null);
      // Cells of one colour melt together on the straight part only: on the nose the seam would gape.
      const straight = u0 >= z0 - 1e-4 && u1 <= z1 + 1e-4;
      const run = open as { from: number; to: number; paint: Paint } | null;
      if (run && run.paint === paint && straight && run.from >= z0 - 1e-4) run.to = u1;
      else {
        close();
        if (paint !== null) open = { from: u0, to: u1, paint };
      }
    }
    close();
  }

  if (cut) for (const h of holes) {
    const loop = rounded(h, shell, bends), middle = (a: Vec2, c: Vec2): boolean => beyond(shell, a[0]) && beyond(shell, c[0]);
    for (const f of loop.fillets) heap.quad(paintAt(f[0]![0], f[0]![1]), f.map(([u, y]) => corner(u, shell.station(y))), flip);
    if (thick > 0) {
      const edge = o.edge ?? '#1a1b1e', n = loop.line.length;
      for (let i = 0; i < n; i++) {
        const [a, c] = [loop.line[i]!, loop.line[(i + 1) % n]!];
        if (middle(a, c)) continue;
        const [sa, sc] = [shell.station(a[1]), shell.station(c[1])];
        const q = [corner(a[0], sa), corner(c[0], sc), corner(c[0], sc, inset + thick), corner(a[0], sa, inset + thick)];
        // Looks to the middle of the opening.
        const m = shell.point((h.u[0] + h.u[1]) / 2, (h.y[0] + h.y[1]) / 2, side, inset + thick / 2).p, face = facing(q[0]!.p, q[1]!.p, q[2]!.p, m);
        heap.quad(edge, q.map((v) => ({ ...v, n: face })), false);
      }
    }
    if (h.rim) {
      const n = loop.line.length, grow = rounded({ u: [h.u[0] - h.rim, h.u[1] + h.rim], y: [h.y[0] - h.rim, h.y[1] + h.rim], round: (h.round ?? 0) + h.rim }, shell, bends).line;
      if (grow.length === n) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (middle(loop.line[i]!, loop.line[j]!)) continue;
        heap.quad('rubber', [grow[i]!, grow[j]!, loop.line[j]!, loop.line[i]!].map(([u, y]) => corner(u, shell.station(y), inset - 0.006)), flip);
      }
    }
    const glass = h.glass === undefined ? o.glass : h.glass;
    if (glass) pane(heap, shell, side, h, glass, inset + Math.min(0.02, thick / 2));
  }
  if (cut && o.ends) for (const [u, look] of [[o.u[0], -1], [o.u[1], 1]] as const) for (const [lo, hi] of rows) {
    heap.quad('rubber', [corner(u, lo), corner(u, hi), corner(u, hi, o.ends), corner(u, lo, o.ends)].map((v) => ({ ...v, n: [0, 0, look] })), false);
  }
  heap.flush(b);
}

/** Past the middle of a face: a windscreen reaches there so that both halves of it meet without a frame. */
const beyond = (shell: RailShell, u: number): boolean => (shell.hasNose('front') && u < shell.range[0] + 0.002) || (shell.hasNose('rear') && u > shell.range[1] - 0.002);

/** Glass that follows the skin. */
function pane(heap: Heap, shell: RailShell, side: Side, h: Patch, glass: Paint, inset: number): void {
  const [lo_, hi_] = shell.range, us = sorted(shell.bends(), Math.max(lo_, h.u[0]), Math.min(hi_, h.u[1]));
  for (const [lo, hi] of levels(shell, [...h.y], h.y)) for (let i = 0; i < us.length - 1; i++) {
    heap.quad(glass, [[us[i]!, lo], [us[i + 1]!, lo], [us[i + 1]!, hi], [us[i]!, hi]].map(([u, s]) => ({ ...shell.point(u as number, s as Station, side, inset), uv: [u as number, (s as Station).y] })), false);
  }
}

/** Rows of the sheet: pairs of stations, so a sharp edge keeps its two normals. */
function levels(shell: RailShell, extra: number[], [lo, hi]: readonly [number, number]): Array<readonly [Station, Station]> {
  const out: Array<readonly [Station, Station]> = [], all = shell.stations;
  for (let i = 0; i < all.length - 1; i++) {
    const a = all[i]!, b = all[i + 1]!;
    if (b.y - a.y < 1e-5 || b.y <= lo || a.y >= hi) continue;
    const mix = (y: number): Station => {
      const t = (y - a.y) / (b.y - a.y);
      return { x: a.x + (b.x - a.x) * t, y, nx: a.nx + (b.nx - a.nx) * t, ny: a.ny + (b.ny - a.ny) * t };
    };
    const ys = sorted(extra, Math.max(a.y, lo), Math.min(b.y, hi));
    for (let k = 0; k < ys.length - 1; k++) if (ys[k + 1]! - ys[k]! > 1e-5) out.push([mix(ys[k]!), mix(ys[k + 1]!)]);
  }
  return out;
}

/** Outline of an opening, and the four corner pieces that make it round. */
function rounded(h: Hole, shell: RailShell, bends: readonly number[]): { line: Vec2[]; fillets: Vec2[][] } {
  const [[u0, u1], [y0, y1]] = [h.u, h.y], r = Math.min(h.round ?? 0, (u1 - u0) / 2, (y1 - y0) / 2);
  const corners = [[u0, y0, 1, 1, Math.PI], [u1, y0, -1, 1, 1.5 * Math.PI], [u1, y1, -1, -1, 0], [u0, y1, 1, -1, 0.5 * Math.PI]] as const;
  const line: Vec2[] = [], fillets: Vec2[][] = [], [z0, z1] = shell.straight;
  const between = (a: Vec2, b: Vec2): void => {
    // On the nose the long edges have to bend with the skin.
    if (Math.abs(a[1] - b[1]) > 1e-4 || (Math.min(a[0], b[0]) >= z0 && Math.max(a[0], b[0]) <= z1)) return;
    const [lo, hi] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], mids = bends.filter((u) => u > lo + 0.01 && u < hi - 0.01).sort((p, q) => (p - q) * Math.sign(b[0] - a[0]));
    for (const u of mids) line.push([u, a[1]]);
  };
  corners.forEach(([cu, cy, du, dy, from]) => {
    if (r < 0.005) {
      if (line.length) between(line[line.length - 1]!, [cu, cy]);
      line.push([cu, cy]);
      return;
    }
    const steps = r > 0.1 ? 4 : 3, arc = Array.from({ length: steps + 1 }, (_, i): Vec2 => {
      const a = from + (i / steps) * (Math.PI / 2);
      return [cu + du * r + Math.cos(a) * r, cy + dy * r + Math.sin(a) * r];
    });
    if (line.length) between(line[line.length - 1]!, arc[0]!);
    line.push(...arc);
    for (let i = 0; i < steps; i++) fillets.push([[cu, cy], arc[i]!, arc[i + 1]!]);
  });
  between(line[line.length - 1]!, line[0]!);
  return { line, fillets };
}

function facing(a: Vec3, b: Vec3, c: Vec3, to: Vec3): Vec3 {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const x: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x) || 1;
  const s = (to[0] - a[0]) * x[0] + (to[1] - a[1]) * x[1] + (to[2] - a[2]) * x[2] < 0 ? -1 / l : 1 / l;
  return [x[0] * s, x[1] * s, x[2] * s];
}

/** A painted band between two lines `[u, y]` with the same number of points: swooshes and sloping colour edges. Lies on the skin. */
export function swoosh(b: ModelBuilderApi, shell: RailShell, side: Side, top: readonly Vec2[], bottom: readonly Vec2[], paint: Paint, lift = 0.005): void {
  const heap = new Heap(), bends = shell.bends();
  for (let i = 0; i < top.length - 1; i++) {
    const [t0, t1, b0, b1] = [top[i]!, top[i + 1]!, bottom[i]!, bottom[i + 1]!];
    const cuts = sorted(bends.map((u) => (u - t0[0]) / (t1[0] - t0[0] || 1)), 0, 1), down = Math.max(1, b.lod === 2 ? 1 : Math.ceil(Math.max(t0[1] - b0[1], t1[1] - b1[1]) / 0.35));
    const at = (k: number, v: number): { p: Vec3; n: Vec3; uv: Vec2 } => {
      const u = (t0[0] + (t1[0] - t0[0]) * k) * (1 - v) + (b0[0] + (b1[0] - b0[0]) * k) * v, y = (t0[1] + (t1[1] - t0[1]) * k) * (1 - v) + (b0[1] + (b1[1] - b0[1]) * k) * v;
      return { ...shell.point(u, y, side, -lift), uv: [u, y] };
    };
    for (let c = 0; c < cuts.length - 1; c++) for (let r = 0; r < down; r++) heap.quad(paint, [at(cuts[c]!, (r + 1) / down), at(cuts[c + 1]!, (r + 1) / down), at(cuts[c + 1]!, r / down), at(cuts[c]!, r / down)], false);
  }
  heap.flush(b);
}

/** Flat end of a car: the cross-section with a passage cut out. Looks out of the car. */
export function endWall(b: ModelBuilderApi, shell: RailShell, z: number, dir: 1 | -1, paint: Paint, o: { gap?: { w: number; y: readonly [number, number] }; inside?: Paint; from?: number; thick?: number } = {}): void {
  const heap = new Heap(), { gap, thick = 0.08 } = o, from = o.from ?? shell.sill;
  const rows = levels(shell, gap ? [...gap.y] : [], [from, shell.top]);
  for (const [paintOf, at, look] of [[paint, z, dir], ...(o.inside ? [[o.inside, z - dir * thick, -dir]] : [])] as Array<[Paint, number, number]>) for (const [lo, hi] of rows) {
    const mid = (lo.y + hi.y) / 2, open = gap && mid > gap.y[0] && mid < gap.y[1] ? gap.w / 2 : 0;
    for (const s of open ? [1, -1] : [1]) {
      const q: Vec2[] = open ? [[open * s, lo.y], [lo.x * s, lo.y], [hi.x * s, hi.y], [open * s, hi.y]] : [[-lo.x, lo.y], [lo.x, lo.y], [hi.x, hi.y], [-hi.x, hi.y]];
      heap.quad(paintOf, q.map(([x, y]) => ({ p: [x, y, at + y * shell.lean], n: [0, 0, look], uv: [x, y] })), false);
    }
  }
  if (gap && o.inside) {
    const h = gap.w / 2, [y0, y1] = gap.y, a = z, c = z - dir * thick;
    for (const s of [1, -1]) heap.quad(o.inside, [[a, y0], [c, y0], [c, y1], [a, y1]].map(([q, y]) => ({ p: [h * s, y!, q! + y! * shell.lean], n: [-s, 0, 0], uv: [q!, y!] })), false);
    heap.quad(o.inside, [[-h, a], [h, a], [h, c], [-h, c]].map(([x, q]) => ({ p: [x!, y1, q! + y1 * shell.lean], n: [0, -1, 0], uv: [x!, q!] })), false);
  }
  heap.flush(b);
}
