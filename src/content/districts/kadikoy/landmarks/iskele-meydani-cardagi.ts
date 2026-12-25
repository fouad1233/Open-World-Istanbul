import type { LandmarkBuilder } from '@contracts';

const at = (i: number, r: number): [number, number] => [Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r];

/** The gazebo of the pier square: a low octagonal stage, eight iron posts, a lead roof with a finial. Open on all sides, people climb on it. */
export default {
  build(b) {
    b.solid((s) => s.mat('granite').cylinder(4.6, 0.18, { segments: 8 }).cylinder(4.2, 0.18, { y: 0.18, segments: 8 }));
    for (let i = 0; i < 8; i++) {
      const [x, z] = at(i, 3.6);
      b.mat('iron-black', '#2f4a44').cylinder(0.09, 3, { x, y: 0.36, z, segments: 8 });
      if (b.detail) b.box(0.3, 0.25, 0.3, { x, y: 0.36, z }).torus(0.22, 0.03, { x: x * 0.92, y: 3.05, z: z * 0.92 });
      b.collideBox(0.2, 3, 0.2, { x, y: 0.36, z });
    }
    b.mat('wood-painted', '#e8ddc4').cylinder(4.1, 0.3, { y: 3.36, segments: 8 });
    b.mat('lead').cylinder(4.3, 1, { y: 3.66, top: 1.6, segments: 8 }).dome(1.6, { y: 4.66, rise: 0.55, segments: 8 });
    b.mat('brass', '#6b5330').cylinder(0.05, 0.5, { y: 4.9 }).sphere(0.14, { y: 5.2 });
    b.light([0, 3.1, 0], { color: '#ffd9a0', intensity: 60, range: 12, when: 'night' });
    b.anchor('stage.1', [0, 0.36, 0], 0).anchor('sit.1', [0, 0.36, -3.9], 0).anchor('sit.2', [3.9, 0.36, 0], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
