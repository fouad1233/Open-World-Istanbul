import type { ModelBuilderApi, OpeningSpec } from '@contracts';
import type { PlanFloor, PlanOpening, PlanWall, RoomPlan } from '@contracts/ext/interiors.ts';

type B = ModelBuilderApi;
const TRIM = '#efe9dc';

export function drawPlan(b: B, plan: RoomPlan): void {
  for (const f of plan.floors) floor(b, f);
  for (const w of plan.walls) wall(b, w);
}

function floor(b: B, { min, max, y = 0, mat, tint, h, ceiling }: PlanFloor): void {
  const w = max[0] - min[0], d = max[1] - min[1], x = (min[0] + max[0]) / 2, z = (min[1] + max[1]) / 2;
  b.at(x, y, z, (c) => {
    // 4 mm higher than the thresholds of the walls, which would flicker through.
    c.mat(mat, tint).box(w, 0.1, d, { y: -0.096, skip: 'blrfk' });
    c.collideBox(w, 0.3, d, { y: -0.3 });
    if (h === undefined) return;
    const top = ceiling ?? { mat: 'plaster', tint: '#f4f0e6' };
    c.mat(top.mat, top.tint).ao(0.9).box(w, 0.1, d, { y: h, skip: 'tlrfk' }).ao(1);
    c.collideBox(w, 0.2, d, { y: h });
    if (top.beams) for (let i = 0; i < top.beams; i++) c.mat('wood-dark', '#5b3c27').box(0.11, 0.13, d, { x: -w / 2 + ((i + 0.5) * w) / top.beams, y: h - 0.13, bevel: 0.01 });
    if (top.rose) {
      // Plaster rose: flat rings and a wreath of leaves.
      c.mat('stucco-white', TRIM).at({ y: h, rx: Math.PI }, (k) => {
        k.lathe([[0.42, 0], [0.4, 0.018], [0.36, 0.012], [0.33, 0.026], [0.16, 0.014], [0.13, 0.034], [0, 0.03]], { segments: 36 });
        k.ring(16, 0.25, (p) => p.sphere(0.04, { y: 0.008, squash: 0.45, segments: 8 }));
      });
    }
  });
}

function wall(b: B, { from, to, h, t = 0.25, mat = 'plaster', tint = '#e9e0cc', dado, trim = TRIM, inner = false, openings = [] }: PlanWall): void {
  const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
  // The frame of `b.wall`: outside is -Z, the room is on +Z, and x runs against the way from `from` to `to`.
  b.at({ x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2, ry: Math.atan2(dz, -dx) }, (c) => {
    const hole = (o: PlanOpening, x: number): OpeningSpec => ({ x, y: o.y ?? 0, w: o.w, h: o.h, shape: o.fit === 'arch' ? 'segmental' : 'rect' });
    // `b.wall` has only one face: two of them back to back, each with half of the reveal.
    const half = { glass: 'none', frame: 'none', reveal: t / 2 };
    c.mat(mat, tint).wall(length, h, t / 2, openings.map((o) => hole(o, o.x)), { z: -t, ...half });
    c.at({ ry: Math.PI }, (k) => k.wall(length, h, t / 2, openings.map((o) => hole(o, length - o.x)), half));

    // Solid pieces between the gaps one can walk through.
    const gaps = openings.filter((o) => (o.y ?? 0) < 0.05).sort((p, q) => p.x - q.x);
    const pieces: Array<[number, number]> = [];
    let start = 0;
    for (const g of gaps) {
      pieces.push([start, g.x - g.w / 2]);
      start = g.x + g.w / 2;
      if (h > g.h) c.collideBox(g.w, h - g.h, t, { x: length / 2 - g.x, y: g.h, z: -t / 2 });
    }
    pieces.push([start, length]);
    for (const [a, e] of pieces) {
      const w = e - a, x = length / 2 - (a + e) / 2;
      if (w < 0.02) continue;
      c.collideBox(w, h, t, { x, z: -t / 2 });
      for (const side of inner ? [0, 1] : [0]) {
        const face = side ? -t : 0, out = side ? -1 : 1;
        if (dado) {
          // Panels stop at windows that reach further down.
          const low = openings.filter((o) => (o.y ?? 0) >= 0.05 && (o.y ?? 0) < dado.h && o.x > a && o.x < e);
          let s = a;
          for (const o of [...low, null]) {
            const stop = o ? o.x - o.w / 2 : e;
            if (stop - s > 0.02) c.mat(dado.mat, dado.tint).box(stop - s, dado.h, 0.02, { x: length / 2 - (s + stop) / 2, z: face + out * 0.01 }).mat('white', trim ?? TRIM).box(stop - s, 0.035, 0.035, { x: length / 2 - (s + stop) / 2, y: dado.h, z: face + out * 0.0175, bevel: 0.008 });
            if (o) {
              c.mat(dado.mat, dado.tint).box(o.w, o.y!, 0.02, { x: length / 2 - o.x, z: face + out * 0.01 });
              s = o.x + o.w / 2;
            }
          }
        }
        if (trim) c.mat('white', trim).box(w, 0.13, 0.028, { x, z: face + out * 0.014, bevel: 0.006 });
      }
    }
    if (trim) {
      const cornice = (z: number, out: number): void => void c.mat('stucco-white', trim).box(length, 0.05, 0.1, { y: h - 0.05, z: z + out * 0.05, bevel: 0.015 }).box(length, 0.07, 0.045, { y: h - 0.12, z: z + out * 0.0225, bevel: 0.012 });
      cornice(0, 1);
      if (inner) cornice(-t, -1);
    }
    // Everything in the openings: front to the room, the wall behind it.
    for (const o of openings) c.at({ x: length / 2 - o.x, y: o.y ?? 0, ry: Math.PI }, (k) => fit(k, o, t));
  });
}

function fit(b: B, o: PlanOpening, t: number): void {
  const kind = o.fit ?? ((o.y ?? 0) > 0.05 ? 'window' : 'door'), { w, h } = o, frame = o.frame ?? TRIM;
  if (kind === 'hole' || kind === 'arch') return;
  if (kind === 'pane') {
    b.mat('iron-black', frame).box(w, 0.05, 0.08, { z: t - 0.06 }).box(w, 0.05, 0.08, { y: h - 0.05, z: t - 0.06 });
    const n = Math.max(1, Math.round(w / 1.9));
    for (let i = 0; i <= n; i++) b.box(0.05, h, 0.08, { x: -w / 2 + 0.025 + (i * (w - 0.05)) / n, z: t - 0.06 });
    b.mat('glass', '#ffffff').quad([w / 2, 0, t - 0.06], [-w / 2, 0, t - 0.06], [-w / 2, h, t - 0.06], [w / 2, h, t - 0.06]);
    drapes(b, o, t);
    return;
  }
  // Casing round the opening.
  b.mat('white', frame);
  for (const s of [-1, 1]) b.box(0.11, h + 0.11, 0.035, { x: s * (w / 2 + 0.055), z: -0.0175, bevel: 0.01 });
  b.box(w + 0.28, 0.05, 0.07, { y: h + 0.11, z: -0.035, bevel: 0.015 }).box(w + 0.22, 0.11, 0.035, { y: h, z: -0.0175, bevel: 0.01 });
  if (kind === 'door') {
    // Leaf folded back against the wall behind.
    b.box(0.03, h, t, { x: -w / 2 + 0.015, z: t / 2 }).box(0.03, h, t, { x: w / 2 - 0.015, z: t / 2 });
    b.at({ x: w / 2 - 0.03, z: t, ry: 0.14 }, (k) => {
      k.at({ x: 0.02, z: w / 2, ry: -Math.PI / 2 }, (l) => {
        l.box(w - 0.06, h - 0.04, 0.04, { y: 0.01 });
        for (const [y, ph] of [[0.15, h * 0.36], [h * 0.36 + 0.28, h * 0.48]] as const) for (const x of [-1, 1]) for (const z of [-0.024, 0.024]) l.box(w * 0.32, ph, 0.012, { x: x * w * 0.2, y, z, bevel: 0.01 });
        l.mat('brass').at({ x: -w / 2 + 0.1, y: 1.02 }, (g) => g.box(0.04, 0.16, 0.05).box(0.11, 0.018, 0.018, { x: 0.05, y: 0.1, z: -0.06 }).box(0.11, 0.018, 0.018, { x: 0.05, y: 0.1, z: 0.06 }));
      });
    });
    return;
  }
  const z = t * 0.62, bar = 0.055, over = h > 1.7 ? h * 0.27 : 0;
  // Lining of the reveal and the board on the sill.
  b.box(w + 0.16, 0.04, t * 0.62 + 0.13, { y: -0.04, z: t * 0.31 - 0.065, bevel: 0.01 });
  for (const s of [-1, 1]) b.box(0.02, h, z, { x: s * (w / 2 - 0.01), z: z / 2 });
  b.box(w, 0.02, z, { y: h - 0.02, z: z / 2 });
  const n = w > 1.5 ? 3 : w > 0.75 ? 2 : 1, each = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + each * (i + 0.5);
    for (const s of [-1, 1]) b.box(bar, h, bar, { x: x + s * (each / 2 - bar / 2), z });
    for (const y of [0, h - bar, ...(over ? [h - over] : [])]) b.box(each, bar, bar, { x, y, z });
    if (n > 1 && i) b.mat('brass').box(0.022, 0.09, 0.03, { x: x - each / 2 + 0.02, y: (h - over) * 0.45, z: z - 0.04 }).mat('white', frame);
  }
  b.mat('glass', '#ffffff').quad([w / 2, 0, z], [-w / 2, 0, z], [-w / 2, h, z], [w / 2, h, z]);
  drapes(b, o, t);
}

/** Net close to the glass, heavy curtains gathered at the sides, a brass rod with knobs. */
function drapes(b: B, { w, h, y = 0, curtain, net }: PlanOpening, t: number): void {
  const fold = (width: number, height: number, folds: number, depth: number, x: number, z: number, foot: number): void => {
    const n = folds * 6, top: Array<readonly [number, number]> = Array.from({ length: n + 1 }, (_, i) => [x - width / 2 + (i / n) * width, z + Math.sin((i / 6) * Math.PI * 2) * depth]);
    for (let i = 0; i < n; i++) {
      const [ax, az] = top[i]!, [bx, bz] = top[i + 1]!;
      b.quad([bx, foot, bz], [ax, foot, az], [ax, foot + height, az], [bx, foot + height, bz]).quad([ax, foot, az], [bx, foot, bz], [bx, foot + height, bz], [ax, foot + height, az]);
    }
  };
  if (net) {
    b.mat('glass', '#faf5ea');
    fold(w * 0.98, h - 0.04, Math.round(w * 9), 0.018, 0, t * 0.3, 0.02);
  }
  if (!curtain) return;
  const foot = y > 0.7 ? -0.35 : -y + 0.03, height = h + 0.12 - foot, width = Math.min(0.5, w * 0.3);
  b.mat('fabric', curtain);
  for (const s of [-1, 1]) {
    fold(width, height, 5, 0.035, s * (w / 2 + 0.02), -0.12, foot);
    b.mat('brass').torus(0.075, 0.008, { x: s * (w / 2 + 0.03), y: foot + height * 0.45, z: -0.12, segments: 12 }).mat('fabric', curtain);
  }
  b.mat('brass').at({ x: -w / 2 - 0.35, y: h + 0.13, z: -0.12, rz: -Math.PI / 2 }, (c) => c.cylinder(0.013, w + 0.7, { segments: 8 }));
  for (const s of [-1, 1]) b.sphere(0.028, { x: s * (w / 2 + 0.36), y: h + 0.102, z: -0.12, segments: 10 }).box(0.02, 0.02, 0.12, { x: s * (w / 2 + 0.2), y: h + 0.12, z: -0.06 });
}
