import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';

type B = ModelBuilderApi;

/** Seat of a driver on a column, looking to -Z. */
export function driverSeat(b: B, paint: Paint = 'fabric#2d3238'): void {
  if (!b.detail) return;
  b.mat('metal-painted', '#3a3d41').cylinder(0.05, 0.34, { segments: 10 }).cylinder(0.2, 0.03, { segments: 16 });
  dip(b, paint).box(0.48, 0.11, 0.46, { y: 0.36, round: 0.04 }).at({ y: 0.46, z: 0.23, rx: 0.12 }, (s) => s.box(0.46, 0.6, 0.1, { round: 0.04 }).box(0.28, 0.17, 0.08, { y: 0.63, round: 0.035 }));
  b.mat('plastic', '#26282b').mirrorX((s) => s.box(0.06, 0.04, 0.3, { x: 0.27, y: 0.62, z: 0.02, bevel: 0.01 }).box(0.03, 0.2, 0.05, { x: 0.27, y: 0.43, z: 0.12 }));
}

/** Desk of a modern cab, `w` wide, its front edge at z = 0, reaching to -Z. Two screens, master controller, buttons, microphone. */
export function driverDesk(b: B, w: number, o: { h?: number; depth?: number; paint?: Paint } = {}): void {
  if (!b.detail) return;
  const { h = 0.78, depth = 0.62, paint = '#4a5058' } = o;
  dip(b, paint).box(w, 0.05, depth, { y: h - 0.05, z: -depth / 2, bevel: 0.015 });
  b.mat('plastic', '#34393f').box(w * 0.96, h - 0.06, 0.06, { z: -depth + 0.1 }).mirrorX((s) => s.box(0.05, h - 0.06, depth * 0.8, { x: w / 2 - 0.04, z: -depth / 2 }));
  // Raised instrument panel that leans to the driver.
  b.at({ y: h, z: -depth * 0.62, rx: 0.55 }, (p) => {
    p.mat('plastic', '#25292e').box(w * 0.94, 0.3, 0.05, { bevel: 0.012 });
    p.at({ z: 0.028, ry: Math.PI }, (s) => {
      for (const [x, c] of [[-0.2, '#6fd0ff'], [0.2, '#8dffb0']] as const) {
        s.mat('black').box(0.31, 0.23, 0.012, { x, y: 0.035 }).mat('led-white', '#123247').box(0.28, 0.2, 0.014, { x, y: 0.05 });
        s.mat('led-white', c).box(0.09, 0.09, 0.016, { x: x - 0.07, y: 0.12 });
        for (let i = 0; i < 4; i++) s.box(0.09, 0.012, 0.016, { x: x + 0.06, y: 0.08 + i * 0.04 });
      }
    });
  });
  b.at({ y: h, z: -0.14 }, (t) => {
    t.mat('plastic', '#1c1e21').box(0.13, 0.03, 0.2, { x: w * 0.3 }).mat('steel').box(0.02, 0.11, 0.02, { x: w * 0.3, y: 0.03 }).mat('plastic', '#b3161d').sphere(0.034, { x: w * 0.3, y: 0.15, segments: 10 });
    t.mat('plastic', '#b3161d').cylinder(0.035, 0.035, { x: -w * 0.36, segments: 12 });
    for (let i = 0; i < 8; i++) t.mat(['led-green', 'led-amber', 'led-red', 'led-white'][i % 4]!).cylinder(0.013, 0.014, { x: -w * 0.26 + (i % 4) * 0.05, z: i < 4 ? 0 : -0.06, segments: 8 });
    t.mat('iron-black').tube([[-w * 0.42, 0, -0.14], [-w * 0.42, 0.16, -0.13], [-w * 0.36, 0.24, -0.02]], 0.007, { segments: 5, elbow: 0.05 }).sphere(0.016, { x: -w * 0.36, y: 0.225, z: -0.02, segments: 8 });
  });
}

/** Wall between cab and passengers with a door and a dark window, looking to -Z. `top` = width under a curved roof; `door` is the node of the leaf that turns about y. */
export function cabWall(b: B, names: Names, o: { w: number; h: number; top?: number; door: string; at?: number; doorW?: number; paint?: Paint; glass?: Paint }): void {
  const { w, h, at = 0, doorW = 0.66, paint = '#d9dcdd', glass = 'glass#39444b' } = o;
  const left = at - doorW / 2, right = at + doorW / 2;
  const slim = (w - (o.top ?? w)) / 2, low = h * 0.62;
  for (const [x0, x1] of [[-w / 2, left], [right, w / 2]] as const) if (x1 - x0 > 0.03) b.collideBox(x1 - x0, h, 0.06, { x: (x0 + x1) / 2 });
  const panels = (p: B): void => [[-w / 2, left], [right, w / 2]].forEach(([x0, x1]) => side(p, x0!, x1!));
  const side = (b: B, x0: number, x1: number): void => {
    if (x1 - x0 < 0.03) return;
    const m = (x0 + x1) / 2, k = x1 - x0, pane = k > 0.4;
    dip(b, paint).box(k, pane ? 1.05 : h, 0.05, { x: m });
    if (!pane) return;
    b.box(k, h - 1.85, 0.05, { x: m, y: 1.85 }).box(0.06, 0.8, 0.05, { x: x0 + 0.03, y: 1.05 }).box(0.06, 0.8, 0.05, { x: x1 - 0.03, y: 1.05 });
    dip(b, glass).box(k - 0.1, 0.8, 0.012, { x: m, y: 1.05 });
  };
  if (b.detail) {
    if (slim < 0.01) panels(b);
    else b.clip([1, -1].map((s) => ({ at: [(s * w) / 2, low, 0], normal: [s * (h - low), slim, 0] })), panels, { cap: true });
  }
  b.collideBox(doorW, h, 0.06, { x: at });
  if (!b.detail) return;
  b.node(names.node(o.door), [right, 0, 0], (d) => {
    dip(d, paint).box(doorW - 0.02, 1.05, 0.045, { x: -doorW / 2, y: 0.01 }).box(doorW - 0.02, h - 1.85, 0.045, { x: -doorW / 2, y: 1.85 }).box(0.09, 0.8, 0.045, { x: -0.055, y: 1.05 }).box(0.09, 0.8, 0.045, { x: -doorW + 0.055, y: 1.05 });
    dip(d, glass).box(doorW - 0.18, 0.8, 0.012, { x: -doorW / 2, y: 1.05 });
    d.mat('steel').at({ x: -doorW + 0.07, y: 1 }, (g) => g.box(0.02, 0.05, 0.1, { z: 0 }).box(0.11, 0.02, 0.02, { x: 0.045, y: 0.015, z: -0.05 }).box(0.11, 0.02, 0.02, { x: 0.045, y: 0.015, z: 0.05 }));
  });
}

/** Where the driver sits, and the eye point for the view from the cab. */
export function driverPlace(b: B, seat: Vec3, eye: Vec3): void {
  b.anchor('seat.driver', seat).anchor('view.cab', eye);
}

/** Controller stand of an old tram: brass top with a crank, hand brake wheel beside it. Foot at y = 0, driver behind (+Z). */
export function tramController(b: B, names: Names, crank: string): void {
  if (!b.detail) return;
  b.mat('metal-painted', '#23262a').box(0.34, 0.92, 0.3, { bevel: 0.05 }).mat('brass').lathe([[0.17, 0], [0.18, 0.03], [0.12, 0.05], [0, 0.055]], { y: 0.92, segments: 20 });
  for (let i = 0; i < 9; i++) b.at({ y: 0.965, ry: -1 + i * 0.28 }, (m) => m.mat('white').box(0.012, 0.006, 0.03, { z: -0.12 }));
  b.node(names.node(crank), [0, 0.97, 0], (c) => c.mat('brass').cylinder(0.02, 0.06, { segments: 10 }).box(0.2, 0.02, 0.035, { x: 0.08, y: 0.05 }).mat('wood-dark').cylinder(0.018, 0.1, { x: 0.17, y: 0.07, segments: 8 }));
  b.at({ x: -0.42 }, (h) => {
    h.mat('metal-painted', '#23262a').cylinder(0.035, 1, { segments: 10 }).cylinder(0.09, 0.05, { segments: 12 });
    h.mat('brass').at({ y: 1 }, (w) => {
      w.torus(0.17, 0.013, { y: 0.03, segments: 20 }).cylinder(0.03, 0.06, { segments: 10 });
      for (let i = 0; i < 4; i++) w.at({ ry: (i * Math.PI) / 2 }, (s) => s.box(0.16, 0.014, 0.02, { x: 0.08, y: 0.02 }));
    });
  });
}
