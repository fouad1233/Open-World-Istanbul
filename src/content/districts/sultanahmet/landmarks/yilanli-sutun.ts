import type { LandmarkBuilder, Vec3 } from '@contracts';

/**
 * Serpent Column: three bronze snakes twisted round each other, cast in 479 BC for Delphi from the shields of the Persians, brought here
 * by Constantine. Heads and upper third are lost; 5.35 m are left. Origin: axis of the column.
 */
const FOOT = 0.75, H = 5.35, COILS = 9.5;

export default {
  build(b) {
    b.mat('marble-grey').cylinder(0.95, 0.35, { segments: 20 }).cylinder(0.72, 0.4, { y: 0.35, segments: 20, top: 0.6 });
    b.mat('brass', '#5d6f57');
    const turns = b.lod === 0 ? 14 : 6;
    if (b.lod === 2) b.cylinder(0.33, H, { y: FOOT, top: 0.24, segments: 6 });
    else for (let snake = 0; snake < 3; snake++) {
      const path = Array.from({ length: Math.round(COILS * turns) + 1 }, (_, i): Vec3 => {
        const t = i / (COILS * turns), a = t * COILS * Math.PI * 2 + (snake * Math.PI * 2) / 3, r = 0.19 - 0.055 * t;
        return [Math.cos(a) * r, FOOT + 0.08 + t * (H - 0.2), Math.sin(a) * r];
      });
      b.tube(path, 0.135, { segments: b.lod ? 5 : 8 });
    }
    // Broken edge where the three necks once parted.
    if (b.detail) b.mat('brass', '#4b5a48').cylinder(0.19, 0.22, { y: FOOT + H - 0.22, top: 0.12, segments: 9 });
    b.mat('limestone', '#bdb29b').lathe([[2.75, 0], [2.75, 0.24], [2.35, 0.24], [2.35, 0]], { segments: 24, caps: false });
    if (b.detail) b.mat('iron-black').balustrade(Array.from({ length: 12 }, (_, i): Vec3 => [Math.cos((-i * Math.PI) / 6) * 2.55, 0.2, Math.sin((-i * Math.PI) / 6) * 2.55]), { style: 'bars', h: 0.95, closed: true });
    b.collideCylinder(2.6, 1.2).collideCylinder(0.6, 6);
    b.light([1.9, 0.4, -1.4], { color: '#ffd7a0', intensity: 120, range: 10, when: 'night', direction: [-0.4, 1, 0.3], angle: 0.6 });
    b.anchor('photo.1', [0, 0, -5], Math.PI).anchor('photo.2', [5, 0, 0], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
