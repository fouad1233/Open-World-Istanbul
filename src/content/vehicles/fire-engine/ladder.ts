/**
 * Turntable and three-part ladder. Nodes: `turret` turns (y), `ladder` rises (x, positive lifts the tip, which lies forwards),
 * `ladder.2` and `ladder.3` slide out towards -z of their parent.
 */
import type { ModelBuilderApi, Vec3 } from '@contracts';

const STEEL = '#c9ced3', DARK = '#2b2e33';
export const SECTION = 7.05;
/** Height of the turntable deck and z of its axis. */
export const DECK = 2.42, AXIS = 3.0;

/** A part that moves close by and is plain geometry further away; drawn relative to its pivot. */
function hinge(b: ModelBuilderApi, name: string, at: Vec3, fn: (b: ModelBuilderApi) => void): void {
  if (b.detail) b.node(name, at, fn);
  else b.at(...at, fn);
}

/** Two trussed side walls and the rungs between them, from z = 0 to -`SECTION`. */
function section(b: ModelBuilderApi, width: number, tall: number, tint: string): void {
  const x = width / 2;
  b.mat('metal-painted', tint).ao(1);
  if (b.lod === 2) return void b.box(width, 0.12, SECTION, { z: -SECTION / 2 });
  b.mirrorX((c) => {
    c.box(0.055, 0.07, SECTION, { x, z: -SECTION / 2 }).box(0.04, 0.045, SECTION, { x, y: tall, z: -SECTION / 2 });
    const bays = b.detail ? 13 : 4, step = SECTION / bays;
    for (let i = 0; i <= bays; i++) c.box(0.026, tall, 0.026, { x, y: 0.05, z: -i * step });
    if (b.detail) for (let i = 0; i < bays; i++) c.at({ x, y: 0.05 + tall / 2, z: -(i + 0.5) * step, rx: (i % 2 ? 1 : -1) * Math.atan2(step, tall - 0.05) }, (d) => d.box(0.018, Math.hypot(step, tall - 0.05), 0.018, { y: -Math.hypot(step, tall - 0.05) / 2 }));
  });
  if (b.detail) {
    b.mat('metal-plate');
    for (let z = 0.15; z < SECTION; z += 0.3) b.box(width, 0.028, 0.045, { y: 0.02, z: -z });
  }
}

/** Rescue cage at the tip of the last section. */
function cage(b: ModelBuilderApi): void {
  if (b.lod === 2) return void b.mat('metal-painted', '#c5141b').box(1.3, 0.9, 0.6, { y: -0.25, z: -0.34 });
  b.mat('metal-plate').box(1.35, 0.05, 0.62, { y: -0.28, z: -0.36 });
  b.mat('metal-painted', '#e8b416').ao(1);
  const rail: Vec3[] = [[-0.66, 0.72, -0.06], [-0.66, 0.72, -0.66], [0.66, 0.72, -0.66], [0.66, 0.72, -0.06]];
  b.tube(rail, 0.028, { segments: b.detail ? 6 : 3, closed: true });
  for (const [x, , z] of rail) b.box(0.045, 1.0, 0.045, { x, y: -0.28, z });
  b.mat('metal-painted', '#c5141b').box(1.34, 0.34, 0.025, { y: -0.24, z: -0.66 }).mirrorX((c) => c.box(0.025, 0.34, 0.6, { x: 0.66, y: -0.24, z: -0.36 }));
  if (b.detail) b.mat('steel').cylinder(0.055, 0.26, { x: 0.45, y: 0.42, z: -0.7, segments: 8 }).mat('glass-lit', '#e8eef4').box(0.16, 0.1, 0.03, { x: -0.45, y: -0.14, z: -0.69 });
}

export function turntable(b: ModelBuilderApi): void {
  const seg = b.detail ? 24 : 10;
  b.mat('metal-painted', DARK).ao(0.8).cylinder(1.0, 0.1, { y: DECK - 0.1, z: AXIS, segments: seg });
  hinge(b, 'turret', [0, DECK, AXIS], (t) => {
    t.mat('metal-painted', '#c5141b').ao(1).box(1.5, 0.14, 1.9, { z: 0.05, bevel: t.detail ? 0.04 : 0 });
    // Cheeks that carry the ladder, and the counterweight behind them.
    t.mirrorX((c) => c.box(0.12, 0.66, 0.62, { x: 0.52, y: 0.12, z: 0.3, bevel: t.detail ? 0.03 : 0 }));
    t.box(1.1, 0.34, 0.42, { y: 0.12, z: 0.82, bevel: t.detail ? 0.06 : 0 });
    if (t.detail) {
      // Operator's seat and console on the left.
      t.mat('plastic', '#1d1f22').box(0.42, 0.08, 0.42, { x: -0.86, y: 0.42, z: 0.5, bevel: 0.02 }).box(0.42, 0.5, 0.08, { x: -0.86, y: 0.48, z: 0.73, bevel: 0.02 }).box(0.46, 0.2, 0.2, { x: -0.86, y: 0.72, z: 0.02, bevel: 0.03 });
      t.mat('led-amber').box(0.18, 0.015, 0.08, { x: -0.86, y: 0.92, z: 0.02 });
      t.mat('steel').tube([[-1.1, 0.14, 0.02], [-1.1, 0.72, 0.02], [-0.68, 0.72, 0.02]], 0.022, { segments: 5 });
      t.mirrorX((c) => c.mat('steel').tube([[0.4, 0.1, -0.55], [0.42, 0.55, 0.0]], 0.06, { segments: 8 }));
    }
    hinge(t, 'ladder', [0, 0.66, 0.35], (l) => {
      section(l, 0.9, 0.42, STEEL);
      hinge(l, 'ladder.2', [0, 0.07, -0.45], (m) => {
        section(m, 0.76, 0.34, STEEL);
        hinge(m, 'ladder.3', [0, 0.07, -0.45], (n) => {
          section(n, 0.62, 0.28, STEEL);
          n.at(0, -0.5, -SECTION, cage);
        });
      });
    });
  });
}
