import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { cushion, dip } from '@kit/boat/index.ts';

const VELVET = 'fabric#8e1626', GOLD = 'gold', W = 1.05, D = 1.55;

/** Oval outline of the kiosk roof, grown by a factor. */
const oval = (k: number, n: number): Vec2[] => Array.from({ length: n }, (_, i): Vec2 => {
  const a = (i / n) * Math.PI * 2;
  return [Math.cos(a) * (W + 0.22) * k, Math.sin(a) * (D + 0.22) * k];
});

/** The sultan's kiosk: carpet, divan, six gilded columns, curtains and a domed canopy with its crescent. */
export function drawKiosk(b: ModelBuilderApi, o: { y: number; z: number }): void {
  b.at({ y: o.y, z: o.z }, (m) => {
    const n = m.lod === 0 ? 24 : 10;
    dip(m, GOLD).box(W * 2 + 0.12, 0.34, D * 2 + 0.2, { bevel: 0.05 }).collideBox(W * 2, 0.34, D * 2);
    m.mat('carpet').box(W * 2 - 0.1, 0.02, D * 2 - 0.1, { y: 0.34, skip: 'b' });
    cushion(m, 1.7, 0.3, 0.75, { y: 0.36, z: 0.75, paint: VELVET });
    m.at({ y: 0.62, z: 1.14, rx: 0.14 }, (t) => cushion(t, 1.7, 0.7, 0.14, { paint: VELVET }));
    m.anchor('sit.1', [0, 0.68, 0.62]);
    for (const [i, x] of [-0.62, 0, 0.62].entries()) cushion(m, 0.4, 0.34, 0.14, { x, y: 0.68, z: 1.02, paint: i === 1 ? 'fabric#d9b44a' : 'fabric#1f5a45' });
    const posts: Vec2[] = [[W, -D], [W, 0], [W, D], [-W, -D], [-W, 0], [-W, D]];
    for (const [x, z] of posts) {
      if (z === 0 && m.lod > 0) continue;
      dip(m, GOLD).cylinder(0.045, 1.9, { x, y: 0.34, z, segments: 8 });
      if (m.lod === 0) m.sphere(0.085, { x, y: 0.75, z, segments: 8 }).sphere(0.075, { x, y: 1.95, z, segments: 8 });
    }
    // Canopy: a gilded cornice, a swelling velvet dome with gold ribs, finial and crescent.
    dip(m, GOLD).extrude(oval(1, n), 0.16, { y: 2.22 });
    dip(m, VELVET).extrude(oval(0.98, n), 0.34, { y: 2.38, taper: 0.8 }).extrude(oval(0.784, n), 0.28, { y: 2.72, taper: 0.62 }).extrude(oval(0.486, n), 0.18, { y: 3, taper: 0.3 });
    const rows: ReadonlyArray<readonly [k: number, y: number]> = [[0.99, 2.38], [0.79, 2.73], [0.5, 3.01], [0.16, 3.18]];
    if (m.lod < 2) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m.mat(GOLD).tube(rows.map(([k, y]): Vec3 => [Math.cos(a) * (W + 0.22) * k, y, Math.sin(a) * (D + 0.22) * k]), 0.028, { segments: 4 });
    }
    m.mat(GOLD).sphere(0.13, { y: 3.28, segments: 10 }).cylinder(0.02, 0.45, { y: 3.36, segments: 5 }).at({ y: 3.92, rx: Math.PI / 2 }, (t) => t.torus(0.1, 0.022, { segments: 10, start: 0.6, sweep: 5 }));
    if (m.lod > 0) return;
    // Cresting on the cornice, fringe with tassels below it.
    for (const [i, [x, z]] of oval(1, 36).entries()) {
      m.mat(GOLD).cone(0.045, i % 2 ? 0.14 : 0.24, { x, y: 2.38, z, segments: 5 }).box(0.03, 0.14, 0.03, { x: x * 0.99, y: 2.08, z: z * 0.99 });
    }
    dip(m, VELVET).mirrorX((s) => {
      for (const z of [-D + 0.02, D - 0.02]) s.lathe([[0.06, 0.34], [0.17, 0.75], [0.07, 1.15], [0.2, 2.2]], { x: W - 0.02, z, segments: 8, caps: false });
      s.mat(GOLD).torus(0.085, 0.022, { x: W - 0.02, y: 1.48, z: -D + 0.02, segments: 8 }).torus(0.085, 0.022, { x: W - 0.02, y: 1.48, z: D - 0.02, segments: 8 });
    });
    for (const z of [-D, D]) m.mat('led-amber').sphere(0.07, { y: 2.02, z, segments: 8 });
    m.light([0, 2, 0], { color: '#ffc27a', intensity: 18, range: 6 });
  });
}
