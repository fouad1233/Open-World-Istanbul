/** Thin things: picture cards and lattices. */
import type { CardOptions, LatticeOptions, Vec2 } from '@contracts';
import { quadOf } from './flat.ts';
import { inset, openingOutline } from './geometry2d.ts';
import { compose } from './matrix.ts';
import { FLAT, type Pen } from './pen.ts';

/** Quads with the picture 0..1 on them, seen from both sides. Foot at y = 0. */
export function card(p: Pen, w: number, h: number, opts: CardOptions = {}): void {
  p.need('w', w, 'h', h);
  const planes = Math.max(1, Math.round(opts.cross ?? 1));
  const { bend = 0, wave = 0, soft = 0, uv: [u0, v0, u1, v1] = [0, 0, 1, 1] } = opts;
  const fine = p.lod === 0 ? 1 : 0;
  const rows = bend && p.lod < 2 ? 2 + fine * 3 : 1, columns = wave && p.lod < 2 ? 3 + fine * 5 : 1;
  // Foliage and glass are drawn from both sides anyway.
  const back = !p.twoSided;
  p.placed(opts, () => {
    for (let k = 0; k < planes; k++) {
      p.inside(compose([0, 0, 0], [0, (Math.PI * k) / planes, 0], [1, 1, 1]), () => {
        for (const side of back ? [1, -1] : [1]) {
          let first = -1;
          for (let j = 0; j <= rows; j++) {
            const t = j / rows, a = bend * t;
            // The foot stands upright; the angle grows evenly to the tip.
            const y = Math.abs(bend) < 1e-4 ? h * t : (h * Math.sin(a)) / bend, z = Math.abs(bend) < 1e-4 ? 0 : (-h * (1 - Math.cos(a))) / bend;
            for (let i = 0; i <= columns; i++) {
              const s = i / columns, x = w / 2 - w * s, turn = s * Math.PI * 3;
              const dz = wave * s * Math.sin(turn), slope = wave ? (wave * (Math.sin(turn) + turn * Math.cos(turn))) / w : 0;
              // Normal of the sheet, then pulled outwards from the foot when the card is one leaf of many.
              const l = Math.hypot(slope, 1);
              let nx = (-slope / l) * side, ny = Math.sin(a) * side, nz = (-Math.cos(a) / l) * side;
              if (soft) {
                const r = Math.hypot(x, y + h * 0.15, z) || 1;
                nx += (x / r - nx) * soft;
                ny += ((y + h * 0.15) / r - ny) * soft;
                nz += (z / r - nz) * soft;
              }
              const id = p.vertex(x, y, z + dz, nx, ny, nz, u0 + (u1 - u0) * s, v0 + (v1 - v0) * t);
              if (first < 0) first = id;
            }
          }
          const row = columns + 1;
          for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
            const q = first + j * row + i;
            if (side > 0) {
              p.triangle(q, q + 1, q + row + 1);
              p.triangle(q, q + row + 1, q + row);
            } else {
              p.triangle(q, q + row + 1, q + 1);
              p.triangle(q, q + row, q + row + 1);
            }
          }
        }
      });
    }
  });
}

/** Bars that fill an outline: window grilles, wooden lattices, pierced marble. Standing on y = 0, centred in z. */
export function lattice(p: Pen, w: number, h: number, opts: LatticeOptions & { x?: number; y?: number; z?: number; ry?: number } = {}): void {
  p.need('w', w, 'h', h);
  if (p.lod === 2) return;
  const { pattern = 'grid', bar = 0.02, depth = 0.02, border = bar * 1.5 } = opts;
  const far = p.lod === 1;
  const given = opts.step ?? 0.14;
  const raw: Vec2 = typeof given === 'number' ? [given, given] : given;
  // From far away every second bar at double width looks the same.
  const step: Vec2 = far ? [raw[0] * 2, raw[1] * 2] : raw, width = far ? bar * 2 : bar;
  p.need('step', step[0], 'step', step[1], 'bar', bar);
  if ((w / step[0]) * (h / step[1]) > 20000) p.doubt(`a step of ${raw[0]} m gives thousands of bars; is it in metres?`);
  const outline = openingOutline(w, h, opts.shape, far ? 6 : 12);
  // Bars end under the border, so their square ends do not show outside of a curve.
  const field = border > 0 ? inset(outline, border / 2) : outline;
  p.placed(opts, () => {
    for (const [a, b] of lines(pattern, w, h, step)) for (const [q, r] of within(field, a, b)) slat(p, q, r, width, depth, far);
    if (border <= 0) return;
    const inner = inset(outline, border);
    const s = p.soup.start();
    const z = depth / 2 + (far ? 0 : 0.002);
    const ring = (pts: readonly Vec2[], at: number): number[] => pts.map(([x, y]) => s.point(x, y, at));
    const [of, nf, ob, nb] = [ring(outline, -z), ring(inner, -z), ring(outline, z), ring(inner, z)];
    outline.forEach((_, i) => {
      const j = (i + 1) % outline.length;
      s.quad(of[j]!, of[i]!, nf[i]!, nf[j]!);
      s.quad(ob[i]!, ob[j]!, nb[j]!, nb[i]!);
      if (far) return;
      s.quad(nf[j]!, nf[i]!, nb[i]!, nb[j]!);
      s.quad(of[i]!, of[j]!, ob[j]!, ob[i]!);
    });
    p.facets(FLAT);
  });
}

/** Straight lines of a pattern over a w x h field, x centred. */
function lines(pattern: NonNullable<LatticeOptions['pattern']>, w: number, h: number, [sx, sy]: Vec2): Array<[Vec2, Vec2]> {
  const out: Array<[Vec2, Vec2]> = [];
  // Bars sit in the middle of whole fields, so the pattern ends evenly at both sides.
  const spread = (length: number, step: number): number[] => {
    const n = Math.max(1, Math.round(length / step));
    return Array.from({ length: n - 1 }, (_, i) => (length * (i + 1)) / n);
  };
  if (pattern === 'grid' || pattern === 'vertical') for (const x of spread(w, sx)) out.push([[x - w / 2, 0], [x - w / 2, h]]);
  if (pattern === 'grid' || pattern === 'horizontal') for (const y of spread(h, sy)) out.push([[-w / 2, y], [w / 2, y]]);
  if (pattern === 'diamond') {
    const k = sy / sx, reach = w + h / k;
    for (let c = -Math.ceil(reach / sx); c <= Math.ceil(reach / sx); c++) {
      const x = c * sx;
      out.push([[x, 0], [x + h / k, h]], [[x, 0], [x - h / k, h]]);
    }
  }
  if (pattern === 'hex') {
    // Honeycomb of pierced marble: zigzags joined by uprights.
    const a = sx / Math.sqrt(3), rise = a * 1.5, rows = Math.ceil(h / rise) + 1, columns = Math.ceil(w / sx / 2) + 1;
    for (let r = 0; r <= rows; r++) {
      const y = r * rise, shift = r % 2 ? sx / 2 : 0;
      for (let c = -columns; c <= columns; c++) {
        const x = c * sx + shift;
        out.push([[x, y], [x + sx / 2, y + a / 2]], [[x, y], [x - sx / 2, y + a / 2]], [[x, y], [x, y - a]]);
      }
    }
  }
  return out;
}

/** Parts of the segment that lie inside the outline, which may have hollows (ogee). */
export function within(outline: readonly Vec2[], a: Vec2, b: Vec2): Array<[Vec2, Vec2]> {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const hits = [0, 1];
  let inside = 0;
  outline.forEach((c, i) => {
    const d = outline[(i + 1) % outline.length]!;
    const ex = d[0] - c[0], ey = d[1] - c[1], det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-12) return;
    const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / det, s = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / det;
    if (s < 0 || s >= 1) return;
    if (t > 0 && t < 1) hits.push(t);
    if (t <= 0) inside ^= 1;
  });
  hits.sort((x, y) => x - y);
  const out: Array<[Vec2, Vec2]> = [];
  for (let i = 1; i < hits.length; i++) {
    if (inside && hits[i]! - hits[i - 1]! > 1e-6) out.push([[a[0] + dx * hits[i - 1]!, a[1] + dy * hits[i - 1]!], [a[0] + dx * hits[i]!, a[1] + dy * hits[i]!]]);
    inside ^= 1;
  }
  return out;
}

/** One bar between two points of the panel: front, back and its two flanks. */
export function slat(p: Pen, a: Vec2, b: Vec2, width: number, depth: number, flat: boolean): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / l) * (width / 2), ny = ((b[0] - a[0]) / l) * (width / 2), z = depth / 2;
  const [ax, ay, bx, by] = [a[0], a[1], b[0], b[1]];
  quadOf(p, ax + nx, ay + ny, -z, bx + nx, by + ny, -z, bx - nx, by - ny, -z, ax - nx, ay - ny, -z);
  quadOf(p, ax - nx, ay - ny, z, bx - nx, by - ny, z, bx + nx, by + ny, z, ax + nx, ay + ny, z);
  if (flat) return;
  quadOf(p, ax + nx, ay + ny, z, bx + nx, by + ny, z, bx + nx, by + ny, -z, ax + nx, ay + ny, -z);
  quadOf(p, ax - nx, ay - ny, -z, bx - nx, by - ny, -z, bx - nx, by - ny, z, ax - nx, ay - ny, z);
}
