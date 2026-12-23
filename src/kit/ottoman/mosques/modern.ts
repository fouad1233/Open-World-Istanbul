import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { alem } from '../domes.ts';
import { capProfile } from '../shapes.ts';

/** Footprint and kind of a contemporary mosque. */
export interface ModernMosqueOptions {
  width: number;
  depth: number;
  seed?: number;
  /** `shell` metal dome shell over arched glass walls (Şakirin manner), `cube` pierced concrete box with a slab minaret. */
  kind?: 'shell' | 'cube';
}

/** Contemporary mosque: a metal shell over glass, or a pierced white cube, with a very thin minaret. Entrance to -Z. */
export function modernMosque(b: ModelBuilderApi, o: ModernMosqueOptions): void {
  const { width, depth } = o, court = depth > 18 ? depth * 0.28 : depth * 0.12, hall = Math.min(width * 0.94, depth - court - 0.4), z = depth / 2 - hall / 2 - 0.2;
  b.at(0, 0, 0, () => {
    b.mat('plaza-stone').box(width, 0.25, depth, { skip: 'b' });
    if (o.kind === 'cube') cube(b, hall, z);
    else shell(b, hall, z);
    // Reflecting pool and canopy in the forecourt.
    if (court > 4) b.mat('marble-grey').box(court * 0.7, 0.35, court * 0.7, { y: 0.2, z: -depth / 2 + court / 2, skip: 'b' }).mat('glass-dark', '#3a565e').box(court * 0.62, 0.02, court * 0.62, { y: 0.55, z: -depth / 2 + court / 2, skip: 'bfklr' });
    const h = Math.min(45, 12 + hall * 1.05), x = width / 2 - 0.9;
    for (const s of o.kind === 'cube' ? [1] : [1, -1]) b.at(s * x, 0.25, -depth / 2 + court, () => {
      b.mat('stucco-white').collideBox(1.2, h * 0.8, 1.2);
      if (o.kind === 'cube') {
        b.box(1.5, h, 0.4, { z: -0.6, skip: 'b' }).box(1.5, h * 0.92, 0.4, { z: 0.6, skip: 'b' });
        if (b.lod < 2) b.mat('wood-dark').box(1.2, 0.2, 1.1, { y: h * 0.7 }).mat('lamp', '#dff5e4').box(0.12, h * 0.86, 0.5, { y: 1, skip: 'tb' });
      } else {
        b.lathe([[0.62, 0], [0.5, h * 0.72], [0.36, h * 0.78], [0.05, h]], { segments: 10, caps: false });
        if (b.lod < 2) b.mat('steel').cylinder(1, 0.9, { y: h * 0.7, segments: 12, caps: false }).cylinder(1, 0.06, { y: h * 0.7, segments: 12 });
      }
      b.at(0, h, 0, () => b.lod < 2 && alem(b, 1.5, { fine: false }));
    });
    b.light([0, 3, z - hall / 2 - 2], { intensity: 160, range: 16 }).anchor('door.main', [0, 0.25, z - hall / 2 - 1]);
  });
}

function shell(b: ModelBuilderApi, s: number, z: number): void {
  const r = s / 2, base = 0.25, n = b.lod === 0 ? 20 : b.lod === 1 ? 8 : 5;
  b.collideCylinder(r * 0.92, r, { z });
  b.at({ y: base, z }, () => {
    // Sphere cut by four vertical planes: the shell touches the ground only at four corners.
    const R = Math.hypot(r * 0.8, r * 0.8), steps = b.lod === 0 ? 14 : b.lod === 1 ? 5 : 2, H = R * 0.86, half = r * 0.8;
    const point = (a: number, t: number): Vec3 => {
      const prof = capProfile(R, H, steps), i = Math.min(steps, Math.round(t * steps)), [q, y] = prof[i]!, x = q * Math.cos(a), zz = -q * Math.sin(a), k = Math.min(1, half / Math.max(Math.abs(x), Math.abs(zz), 1e-6));
      // Points outside the square slide up along the sphere onto the cutting plane.
      const X = x * k, Z = zz * k, qq = Math.hypot(X, Z), c = (R * R + H * H) / (2 * H);
      return [X, k < 1 ? H - c + Math.sqrt(Math.max(0, c * c - qq * qq)) : y, Z];
    };
    b.mat('steel', '#a9b0b2');
    const sectors = b.lod === 0 ? 48 : b.lod === 1 ? 16 : 8;
    for (let i = 0; i < sectors; i++) for (let k = 0; k < steps; k++) {
      const a0 = Math.PI / 4 + (i / sectors) * Math.PI * 2, a1 = Math.PI / 4 + ((i + 1) / sectors) * Math.PI * 2, q = [point(a0, k / steps), point(a1, k / steps), point(a1, (k + 1) / steps), point(a0, (k + 1) / steps)] as const;
      // At the corners and at the crown two of the four points fall together.
      const own = q.filter((v, n) => q.findIndex((w) => Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) < 0.01) === n);
      if (own.length === 4) b.quad(...q);
      else if (own.length === 3) b.tri(own[0]!, own[1]!, own[2]!);
    }
    for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
      const c = (R * R + H * H) / (2 * H), edge = Array.from({ length: n + 1 }, (_, i): Vec2 => {
        const x = half * (1 - (2 * i) / n);
        return [x, Math.max(0, H - c + Math.sqrt(Math.max(0, c * c - half * half - x * x)))];
      });
      b.mat('curtain-wall', '#7d98a0').polygon([[half, 0], [-half, 0], ...edge.slice().reverse()].map(([x, y]): Vec3 => [x!, y!, -half + 0.5]));
      if (b.lod) return;
      b.mat('steel', '#8d9496');
      edge.slice(0, -1).forEach(([x, y], i) => b.quad([x, y, -half + 0.6], [edge[i + 1]![0], edge[i + 1]![1], -half + 0.6], [edge[i + 1]![0], edge[i + 1]![1], -half], [x, y, -half]));
      b.mat('white').repeat(7, [half / 4, 0, 0], () => b.box(0.1, H * 0.55, 0.1, { x: -half * 0.75, z: -half + 0.42, skip: 'b' }));
      if (k === 0) b.mat('wood-dark').box(2.6, 3.2, 0.2, { z: -half + 0.35, skip: 'kb' });
    });
  });
}

function cube(b: ModelBuilderApi, s: number, z: number): void {
  const h = s * 0.62;
  b.collideBox(s, h, s, { z });
  b.at({ y: 0.25, z }, () => {
    b.mat('stucco-white').box(s, h, s, { skip: 'b' });
    b.mat('steel', '#9aa0a2').at(0, h, 0, () => b.dome(s * 0.33, { rise: s * 0.2, segments: 32 }));
    b.at(0, h + s * 0.2, 0, () => b.lod < 2 && alem(b, 1.6, { fine: false }));
    // Staggered lozenge openings glow from inside.
    const n = b.lod === 0 ? 11 : 5;
    if (b.lod < 2) for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
      b.mat('glass-lit', '#5a6d72');
      const pitch = (s * 0.92) / n, rows = Math.floor((h * 0.8) / pitch);
      for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j % 2); i++) {
        const x = (i - (n - 1 - (j % 2)) / 2) * pitch, y = h * 0.14 + (j + 0.5) * pitch, q = pitch * 0.36;
        if (k === 0 && Math.abs(x) < 2.4 && y < 4.6) continue;
        b.quad([x + q, y, -s / 2 - 0.03], [x, y - q, -s / 2 - 0.03], [x - q, y, -s / 2 - 0.03], [x, y + q, -s / 2 - 0.03]);
      }
      if (k === 0) b.mat('wood-dark').box(3, 3.8, 0.2, { z: -s / 2 - 0.04, skip: 'kb' }).mat('stucco-white').box(4.4, 0.3, 2.4, { y: 4, z: -s / 2 - 1.2 });
    });
  });
}
