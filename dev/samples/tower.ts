import type { ModelBuilderApi } from '@contracts';

/** Small demo of the modelling language; also the smoke test of the viewer. */
export default function tower(b: ModelBuilderApi): void {
  b.mat('limestone').cylinder(8, 36, { top: 7.6, segments: 48 }).collideCylinder(8, 45);
  b.mat('limestone-pale').at(0, 36, 0, (t) => {
    t.sweep([[0, 0], [0.5, 0.3], [0.5, 0.7], [0, 0.9]], Array.from({ length: 48 }, (_, i) => [7.6 * Math.cos((i / 48) * Math.PI * 2), 0, -7.6 * Math.sin((i / 48) * Math.PI * 2)] as const), { closed: true });
    t.ring(14, 7.2, (r) => r.arch(1.6, 4.2, 0.8, { shape: 'round', pier: 0.8, top: 0.9 }));
    t.mat('glass-lit').cylinder(6.4, 5, { segments: 28 });
  });
  b.at(0, 41.2, 0, (t) => {
    t.mat('limestone-pale').cylinder(8.3, 0.4, { segments: 48 });
    if (b.detail) t.mat('iron-black').ring(48, 8.1, (r) => r.box(0.05, 1.1, 0.05, { y: 0.4 }));
    t.mat('iron-black').at(0, 1.4, 0, (r) => r.torus(8.1, 0.05, { segments: 48 }));
    t.mat('limestone').cylinder(6.6, 4.4, { segments: 36, y: 0.4 });
    t.mat('lead').at(0, 4.8, 0, (r) => r.cone(7.6, 13, { segments: 36 }).mat('gold').at(0, 12.8, 0, (g) => g.sphere(0.5).cylinder(0.12, 3).at(0, 1.6, 0, (s) => s.sphere(0.3))));
  });
  b.at({ z: -8 }, (d) => d.mat('limestone-pale').arch(2, 3.4, 1, { shape: 'round', pier: 0.7, top: 0.8 }).mat('wood-dark').box(1.9, 3, 0.2, { z: 0.3 }).sign('GALATA', 3.2, 0.6, { y: 3.5, z: -0.52, background: '#6b1e1e' }));
  b.light([0, 38, -9], { intensity: 200, range: 40 }).anchor('door.main', [0, 0, -9]);
}
