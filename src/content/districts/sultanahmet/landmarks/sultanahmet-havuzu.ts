import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';

/** The round pool of the park between the two great mosques. Radius 13 m (map). Origin: middle; −Z = north, towards Hagia Sophia. */
const R = 13;

/** Falling path of a water jet that starts at y = 0.4 and flies `reach` metres inwards. */
const flight = (reach: number, rise: number, n: number): Vec3[] => Array.from({ length: n + 1 }, (_, i): Vec3 => { const t = i / n; return [0, 0.4 + rise * 4 * t * (1 - t), reach * t]; });

const TULIPS = ['#c8202f', '#f0c233', '#e58ab0'];

/** A bed of tulips in one colour, planted in rows. */
function tulips(b: ModelBuilderApi, color: string): void {
  b.mat('dirt', '#6b5238').box(3.6, 0.12, 1.1).mat('grass', '#6f9a52').box(3.4, 0.2, 0.9, { y: 0.1 });
  if (b.lod) { b.mat('leaves', color).box(3.3, 0.1, 0.85, { y: 0.3 }); return; }
  for (let i = 0; i < 36; i++) {
    const x = -1.6 + (i % 12) * 0.29 + b.random(-0.05, 0.05), z = -0.36 + Math.floor(i / 12) * 0.34 + b.random(-0.06, 0.06), h = b.random(0.1, 0.2);
    b.mat('leaves', '#5f8a45').cylinder(0.012, h, { x, y: 0.29, z, segments: 3, caps: false }).mat('fabric', color).lathe([[0.012, 0], [0.045, 0.03], [0.04, 0.08], [0, 0.11]], { x, y: 0.28 + h, z, segments: 5, caps: false });
  }
}

export default {
  build(b) {
    const sides = b.lod === 0 ? 48 : b.lod === 1 ? 24 : 10;
    b.mat('marble-grey').lathe([[R + 0.45, -0.6], [R + 0.45, 0.4], [R + 0.5, 0.42], [R + 0.5, 0.52], [R - 0.1, 0.52], [R - 0.1, 0.1]], { segments: sides, caps: false });
    b.mat('glass-dark', '#5f8e98').cylinder(R - 0.05, 0.03, { y: 0.3, segments: sides });
    if (b.lod === 2) b.mat('white', '#e4f3f5').cylinder(0.25, 6.9, { y: 0.3, top: 0.05, segments: 4 });
    else {
      b.mat('marble').lathe([[1.6, 0.2], [1.6, 0.55], [0.5, 0.62], [0.5, 1], [1.1, 1.15], [1.15, 1.28], [0.9, 1.28], [0.4, 1.15]], { segments: 24, caps: false });
      b.mat('white', '#e4f3f5');
      const n = b.lod ? 5 : 9, r = b.lod ? 3 : 4;
      // The middle jet, a crown around it and a ring that shoots inwards from the edge.
      b.cylinder(0.12, 6.2, { y: 1, top: 0.03, segments: 7 }).cylinder(0.3, 2.2, { y: 1, top: 0.06, segments: 7 });
      b.ring(b.lod ? 8 : 16, 0.9, () => b.at({ ry: Math.PI }, () => b.tube(flight(2.6, 2.5, n), 0.035, { segments: r })));
      b.ring(b.lod ? 12 : 28, R - 1.4, () => b.tube(flight(4.4, 2, n), 0.032, { segments: r }));
      if (b.detail) for (let i = 0; i < 46; i++) { const a = b.random(0, 6.283), d = b.random(5.5, 8.2); b.at({ x: Math.cos(a) * d, y: 0.335, z: Math.sin(a) * d }, () => b.cylinder(b.random(0.15, 0.4), 0.008, { segments: 8 })); }
      for (const [k, color] of TULIPS.entries()) {
        const beds = Array.from({ length: 4 }, (_, i) => { const a = ((i * 3 + k) * Math.PI) / 6; return { x: Math.sin(a) * (R + 2.7), z: -Math.cos(a) * (R + 2.7), ry: -a }; });
        b.instances(beds, (p) => tulips(p, color));
      }
    }
    b.collideCylinder(R + 0.5, 0.5);
    b.light([0, 1.2, 0], { color: '#bfe6ff', intensity: 420, range: 18, when: 'night' });
    b.ring(4, R * 0.7, (_, i) => b.light([0, 0.6, 0], { color: i % 2 ? '#8fd0ff' : '#ffd9a0', intensity: 160, range: 11, when: 'night' }));
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * Math.PI) / 4; b.anchor(`sit.${i + 1}`, [Math.sin(a) * (R + 0.3), 0.52, -Math.cos(a) * (R + 0.3)], -a); }
    b.anchor('photo.1', [0, 0, R + 5], 0);
  },
} satisfies LandmarkBuilder;
