import type { ModelBuilderApi } from '@contracts';

/** Span over the arc and depth of the wing, metres; the shoulders of the jumper are at the origin. */
const CELLS = 9, SPAN = 7.6, CHORD = 2.9, RADIUS = 6.2, HEIGHT = 5.6;
const COLOURS = ['#c8102e', '#f4f1ea', '#0f8f9a'];

/** Square parachute in red, white and the turquoise of İznik tiles. */
export function buildCanopy(b: ModelBuilderApi): void {
  const step = SPAN / CELLS / RADIUS;
  const cell = (i: number): { x: number; y: number; a: number } => {
    const a = (i - (CELLS - 1) / 2) * step;
    return { x: Math.sin(a) * RADIUS, y: HEIGHT + (Math.cos(a) - 1) * RADIUS, a };
  };
  for (let i = 0; i < CELLS; i++) {
    const { x, y, a } = cell(i);
    b.at({ x, y, rz: -a, rx: 0.06 }, (c) => {
      c.mat('fabric', COLOURS[Math.abs(i - 4) % 3]!);
      c.box(SPAN / CELLS + 0.03, 0.3, CHORD, { round: 0.14 });
      // Ribs between the cells and the open nose.
      c.mat('fabric', '#23262b').box(0.03, 0.2, CHORD * 0.96, { x: SPAN / CELLS / 2, y: -0.05 });
      c.box(SPAN / CELLS - 0.16, 0.13, 0.03, { y: 0.08, z: -CHORD / 2 - 0.005 });
    });
  }
  b.mat('fabric', '#d9d5ca');
  for (const i of [0, 2, 4, 6, 8]) {
    const { x, y } = cell(i), side = i < 4 ? -1 : i > 4 ? 1 : 0;
    for (const z of [-CHORD * 0.36, CHORD * 0.3]) {
      const ends = side ? [side * 0.24] : [-0.24, 0.24];
      for (const e of ends) b.tube([[e, 0.05, 0], [e + (x - e) * 0.12, 0.7, z * 0.1], [x, y, z]], 0.009, { segments: 4 });
    }
  }
  // Harness on the back.
  b.mat('fabric', '#23262b').box(0.34, 0.42, 0.13, { y: -0.42, z: 0.17, round: 0.05 });
}
