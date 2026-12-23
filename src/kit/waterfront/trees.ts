import type { ModelBuilderApi, Vec3 } from '@contracts';

export interface PlaneTreeOptions {
  h?: number;
  /** Diameter of the crown. */
  spread?: number;
  /** Radius of the trunk; the old ones of Emirgan and Çengelköy have 1 m and more. */
  trunk?: number;
  color?: string;
  /** Cards of leaves at full detail. */
  leaves?: number;
  /** Iron props under the lowest boughs of a very old tree. */
  props?: boolean;
}

/** Old plane tree with patchy bark and a wide crown that shades a tea garden. */
export function planeTree(b: ModelBuilderApi, o: PlaneTreeOptions = {}): void {
  const { h = 14, spread = 13, trunk = 0.55, color = '#6f8f3e', leaves = 150 } = o, fork = h * 0.27, r = spread / 2;
  b.collideCylinder(trunk * 1.1, fork + 1);
  if (b.lod === 2) {
    b.mat('bark-plane').cylinder(trunk, h * 0.5, { segments: 5, caps: false, top: trunk * 0.5 }).mat('hedge', color).sphere(r * 0.96, { y: h * 0.34, squash: (h * 0.66) / (r * 2), segments: 7 });
    return;
  }
  const n = b.detail ? 14 : 6;
  b.mat('bark-plane').lathe([[trunk * 1.55, -0.1], [trunk * 1.12, 0.35], [trunk, 1], [trunk * 0.94, fork * 0.8], [trunk * 1.05, fork + 0.1], [0, fork + 0.25]], { segments: n });
  const boughs = 6, tips: Vec3[] = [];
  for (let i = 0; i < boughs; i++) {
    const a = (i * Math.PI * 2) / boughs + b.random(-0.35, 0.35), k = b.random(0.5, 0.68), top = h * b.random(0.6, 0.78);
    const [cx, cz] = [Math.cos(a), Math.sin(a)], mid: Vec3 = [cx * r * k * 0.5, fork + (top - fork) * 0.42, cz * r * k * 0.5], end: Vec3 = [cx * r * k, top, cz * r * k];
    b.tube([[cx * trunk * 0.4, fork - 0.3, cz * trunk * 0.4], [mid[0] * 0.5, fork + (mid[1] - fork) * 0.4, mid[2] * 0.5], mid], trunk * 0.4, { segments: b.detail ? 8 : 4, elbow: b.detail ? 0.8 : 0 });
    b.tube([mid, end], trunk * 0.24, { segments: b.detail ? 6 : 3 });
    if (b.detail) for (const s of [-1, 1]) b.tube([mid, [mid[0] + Math.cos(a + s * 0.8) * r * 0.36, mid[1] + h * 0.16, mid[2] + Math.sin(a + s * 0.8) * r * 0.36]], trunk * 0.14, { segments: 4 });
    tips.push(end);
    if (o.props && b.detail && i % 2 === 0) b.mat('metal-painted', '#4c5a50').tube([[mid[0], 0, mid[2]], [mid[0], mid[1] - trunk * 0.3, mid[2]]], 0.06, { segments: 8 }).mat('bark-plane');
  }
  const count = b.detail ? leaves : Math.ceil(leaves / 4), size = b.detail ? 2.3 : 4.4, cy = h * 0.66, half = h * 0.34;
  for (let i = 0; i < count; i++) {
    // Even directions on a flattened ball, thinner on the underside, with the boughs as swellings.
    const u = 1 - (1.62 * (i + 0.5)) / count, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - u * u)), k = b.random(0.62, 0.98) * (1 + 0.12 * Math.sin(a * 3));
    const y = cy + u * half * k;
    b.mat('leaves-plane', b.random() < 0.3 ? '#86a24c' : b.random() < 0.4 ? '#557534' : color).ao(0.55 + 0.45 * Math.max(0, (u + 0.6) / 1.6));
    b.at({ x: Math.cos(a) * q * r * k, y: y - size / 2, z: Math.sin(a) * q * r * k, ry: a + b.random(-1, 1), rx: b.random(-0.5, 0.5), rz: b.random(-0.5, 0.5) }, (c) => c.card(size, size, { cross: b.detail ? 2 : 1, soft: 0.8 }));
  }
  b.ao(1);
}
