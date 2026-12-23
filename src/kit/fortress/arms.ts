import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

/** Pyramid of stone or iron balls; `n` balls along one side. */
export function cannonballs(b: ModelBuilderApi, o: { n?: number; r?: number; stone?: boolean } = {}): void {
  const { n = 4, r = 0.16, stone = false } = o, places: Array<{ x: number; y: number; z: number }> = [];
  if (b.lod === 2) return;
  for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) for (let j = 0; j < n - k; j++) places.push({ x: (i - (n - k - 1) / 2) * r * 2, y: k * r * 1.42, z: (j - (n - k - 1) / 2) * r * 2 });
  b.instances(places, (c) => void c.mat(stone ? 'limestone-smooth' : 'iron-black', stone ? '#a9a091' : '#33312f').sphere(r, { segments: 10 }));
  b.collideBox(n * r * 2, n * r * 1.5, n * r * 2);
}

/** Old gun. */
export interface CannonOptions {
  /** `bombard` two-piece siege gun of 1453 to 1464 on timber blocks, `carriage` naval gun on four small wheels, `field` gun on two spoked wheels. */
  kind?: 'bombard' | 'carriage' | 'field';
  /** Length of the barrel. */
  l?: number;
  /** Elevation of the barrel in radians. */
  aim?: number;
}

/** Bronze or iron cannon that points to -Z, foot at y = 0. */
export function cannon(b: ModelBuilderApi, o: CannonOptions = {}): void {
  const kind = o.kind ?? 'bombard', l = o.l ?? (kind === 'bombard' ? 5.2 : 2.6), aim = o.aim ?? (kind === 'bombard' ? 0.04 : 0.09), seg = { segments: 20 };
  const barrel = (y: number, profile: readonly Vec2[], bore: number, mat: string, tint: string): void => void b.at({ y, rx: aim }, () => void b.at({ rx: -Math.PI / 2, z: l / 2 }, () => {
    b.mat(mat, tint).lathe(profile, seg);
    b.mat('black').at(0, l - 0.35, 0, () => void b.lathe([[0, 0], [bore, 0.02]], seg)).ao(0.5).lathe([[bore, l], [bore, l - 0.4]], seg).ao(1);
  }));
  b.at(0, 0, 0, () => {
    if (kind === 'bombard') {
      const R = 0.53, ring = (y: number, r: number): Vec2[] => [[r, y], [r + 0.07, y + 0.04], [r + 0.07, y + 0.14], [r, y + 0.18]];
      barrel(0.98, [[0, 0], [R * 0.82, 0], ...ring(0.1, R * 0.8), [R * 0.8, l * 0.36], ...ring(l * 0.37, R * 0.86), ...ring(l * 0.44, R), ...ring(l * 0.66, R), ...ring(l * 0.86, R), [R * 1.02, l], [0.33, l]], 0.33, 'brass', '#6d6a4a');
      b.mat('wood-weathered', '#6a543e');
      for (const z of [-l * 0.3, l * 0.05, l * 0.36]) {
        b.box(1.5, 0.3, 0.4, { z, skip: 'b' });
        for (const x of [1, -1]) b.box(0.34, 0.4, 0.4, { x: x * 0.52, y: 0.3, z, taper: [0.7, 1] });
      }
    } else {
      const y = kind === 'carriage' ? 0.72 : 1, R = 0.2;
      barrel(y, [[0, -0.28], [0.07, -0.25], [0.09, -0.16], [0.05, -0.08], [R * 1.15, 0], [R * 1.15, 0.12], [R, 0.16], [R * 0.9, l * 0.45], [R * 0.95, l * 0.47], [R * 0.7, l * 0.5], [R * 0.6, l * 0.9], [R * 0.85, l * 0.97], [R * 0.75, l], [0.07, l]], 0.07, 'iron-black', '#3a3a38');
      b.mat('wood-dark', kind === 'carriage' ? '#5b3d2a' : '#4a5a3c');
      if (kind === 'carriage') {
        for (const x of [1, -1]) b.at({ x: x * 0.27, z: 0.45, ry: Math.PI / 2 }, () => void b.at({ rx: Math.PI / 2 }, () => void b.at({ y: -0.045 }, () => void b.extrude([[-0.75, -0.2], [-0.75, -0.42], [-0.35, -0.55], [-0.1, -0.76], [0.85, -0.76], [0.85, -0.2]], 0.09))));
        for (const z of [-0.2, 0.95]) {
          b.box(0.95, 0.12, 0.12, { y: 0.14, z });
          for (const x of [1, -1]) b.at({ x: x * 0.42, y: 0.19, z, rz: Math.PI / 2 }, () => void b.cylinder(0.19, 0.1, { segments: 14, y: -0.05 }));
        }
      } else {
        for (const x of [1, -1]) {
          b.at({ x: x * 0.62, y: 0.68 }, () => {
            b.at({ rz: Math.PI / 2 }, () => void b.torus(0.62, 0.06, { segments: 22, y: -0.06 }).cylinder(0.12, 0.26, { y: -0.13, segments: 12 }));
            if (b.lod < 2) for (let i = 0; i < 10; i++) b.at({ rx: (i / 10) * Math.PI * 2 }, () => void b.box(0.05, 0.6, 0.06));
          });
          b.at({ x: x * 0.24, y: 0.55, z: 0.2, rx: 0.24 }, () => void b.box(0.09, 0.3, 2.2, { z: 0.9 }));
        }
        b.box(1.3, 0.12, 0.12, { y: 0.62 });
      }
    }
    b.collideBox(kind === 'bombard' ? 1.5 : 1.2, 1.3, l);
  });
}

/** Pavise-like timber hoarding: planked breastwork with shooting slots for a gun platform, `l` metres along x. */
export function gunPlatform(b: ModelBuilderApi, l = 6): void {
  b.at(0, 0, 0, () => {
    b.mat('wood-deck', '#7d6a54').box(l, 0.18, 4.6, { skip: 'b' }).collideBox(l, 0.18, 4.6);
    if (b.lod === 2) return;
    const post = (at: Vec3): void => void b.mat('wood-weathered', '#6a543e').box(0.2, 1.7, 0.2, { x: at[0], y: at[1], z: at[2] });
    for (let i = 0; i <= Math.round(l / 2); i++) post([-l / 2 + 0.1 + (i * (l - 0.2)) / Math.round(l / 2), 0.1, -2.1]);
    for (const x of [-1, 1]) b.mat('wood-weathered', '#75604a').box(l / 2 - 0.65, 1.3, 0.1, { x: x * (l / 4 + 0.32), y: 0.3, z: -2.22 });
    b.collideBox(l, 1.5, 0.2, { z: -2.2 });
  });
}
