import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
/** Middle of the doors of train and screen, metres from the middle of the platform. */
export const DOORS = [-4.6, 0, 4.6] as const;
const LEAF = 0.72, TALL = 2.1, SILVER = '#c9d0d4', BLUE = '#1f5f9e';

/** Screen between platform and track at z = 0, `half` metres to both sides. Leaves are the nodes `screen.l` and `screen.r`. */
export function screen(b: B, half: number): void {
  b.mat('metal-painted', '#dfe4e6').box(half * 2, 0.62, 0.22, { y: TALL + 0.05, bevel: 0.015 }).mat('metal-painted', BLUE).box(half * 2, 0.06, 0.235, { y: TALL + 0.05 }).mat('steel').box(half * 2, 0.05, 0.14, { y: TALL }).box(half * 2, 0.09, 0.12);
  for (const x of DOORS) {
    for (const s of [-1, 1]) b.mat('steel').box(0.09, TALL, 0.16, { x: x + s * (LEAF + 0.06), bevel: 0.01 }).mat('led-green').box(0.05, 0.05, 0.01, { x: x + s * (LEAF + 0.06), y: TALL - 0.2, z: -0.083 });
    b.mat('line-yellow').box(LEAF * 2 + 0.2, 0.008, 0.36, { x, z: -0.36, skip: 'b' });
    for (const s of [-1, 1]) b.mat('line-white').at({ x: x + s * 1.02, y: 0.003, z: -0.65 }, (c) => c.box(0.1, 0.006, 0.5, { skip: 'b' })).tri([x + s * 1.02 - 0.17, 0.009, -0.82], [x + s * 1.02, 0.009, -1.06], [x + s * 1.02 + 0.17, 0.009, -0.82]).tri([x + s * 1.02 + 0.17, 0.009, -0.82], [x + s * 1.02, 0.009, -1.06], [x + s * 1.02 - 0.17, 0.009, -0.82]);
  }
  // Fixed panes between the doors.
  const edges = [-half, ...DOORS.flatMap((x) => [x - LEAF - 0.1, x + LEAF + 0.1]), half];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i]!, z = edges[i + 1]!, n = Math.max(1, Math.round((z - a) / 1.6));
    for (let k = 0; k < n; k++) b.mat('glass', '#dcebee').box((z - a) / n - 0.05, TALL - 0.09, 0.016, { x: a + ((k + 0.5) * (z - a)) / n, y: 0.09 }).mat('steel').box(0.05, TALL, 0.1, { x: a + (k * (z - a)) / n + 0.02 });
    b.mat('line-white').box(z - a - 0.1, 0.05, 0.02, { x: (a + z) / 2, y: 1.2 });
  }
  for (const [name, s] of [['screen.l', -1], ['screen.r', 1]] as const) b.node(name, [0, 0, 0], (c) => {
    for (const x of DOORS) c.at({ x: x + (s * LEAF) / 2, z: -0.035 }, (q) => q.mat('glass', '#dcebee').box(LEAF - 0.01, TALL - 0.06, 0.016, { y: 0.03 }).mat('glass', '#7f9198').box(0.03, TALL - 0.06, 0.03, { x: (-s * LEAF) / 2 + s * 0.02, y: 0.03 }).box(LEAF - 0.02, 0.06, 0.024, { y: 0.03 }));
  });
  b.collideBox(half * 2, 3, 0.24);
}

/** Tunnel behind the screen: rails, cables, a lamp here and there. Floor of the track 1.1 m below the platform. */
export function tunnel(b: B, half: number, depth: number, h: number): void {
  const w = half * 2;
  b.mat('concrete-dark', '#4a4c4e').box(w, 0.1, depth, { y: -1.2, z: depth / 2 }).box(w, h + 1.2, 0.15, { y: -1.2, z: depth + 0.075 }).box(w, 0.12, depth, { y: h, z: depth / 2 }).box(w, 1.1, 0.12, { y: -1.1, z: 0.05 });
  for (const s of [-1, 1]) b.mat('black').box(0.12, h + 1.2, depth, { x: s * (half + 0.06), y: -1.2, z: depth / 2 });
  for (const z of [0.95, 2.38]) b.mat('steel', '#8d8a86').box(w, 0.14, 0.07, { y: -1.05, z });
  for (let x = -half + 0.4; x < half; x += 0.8) b.mat('concrete', '#77787a').box(0.25, 0.08, 2.4, { x, y: -1.12, z: 1.66 });
  for (let i = 0; i < 4; i++) b.mat('rubber').box(w, 0.04, 0.05, { y: 0.4 + i * 0.12, z: depth - 0.04 });
  for (const x of [-half * 0.6, half * 0.6]) b.mat('led-white', '#dbe9ff').box(0.9, 0.05, 0.04, { x, y: 1.75, z: depth - 0.03 });
}

/** One car, 15 m of a longer train, side at z = 0, floor at y = 0, going +X. Open from the platform side. Its leaves: `train.l`, `train.r`. */
export function train(b: B): void {
  const l = 14.6, d = 2.6, sill = 0.95, head = 1.95, roof = 2.45;
  b.node('train', [0, 0, 0], (c) => {
    c.mat('metal-painted', '#e9ecec').box(l, 0.12, d, { y: -0.14, z: d / 2 }).mat('iron-black').box(l - 1, 0.7, d - 0.5, { y: -0.85, z: d / 2 });
    // Side towards the platform: panels between the doors, windows in them.
    const edges = [-l / 2, ...DOORS.flatMap((x) => [x - LEAF, x + LEAF]), l / 2];
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i]!, z = edges[i + 1]!, m = (a + z) / 2, wide = z - a;
      c.mat('metal-painted', SILVER).box(wide, sill, 0.07, { x: m, z: 0.035, bevel: 0.006 }).mat('metal-painted', BLUE).box(wide, 0.16, 0.076, { x: m, y: 0.62, z: 0.034 }).mat('metal-painted', '#e2b82a').box(wide, 0.035, 0.077, { x: m, y: 0.8, z: 0.034 });
      c.mat('metal-painted', SILVER).box(wide, 0.16, 0.07, { x: m, y: head, z: 0.035 }).box(0.16, head - sill, 0.07, { x: a + 0.08, y: sill, z: 0.035 }).box(0.16, head - sill, 0.07, { x: z - 0.08, y: sill, z: 0.035 });
      if (wide > 2) c.box(0.12, head - sill, 0.07, { x: m, y: sill, z: 0.035 });
      // Bench along the wall behind the window, seen from its back, and riders' poles.
      c.mat('plastic', '#2f6f9e').box(wide - 0.25, 0.5, 0.05, { x: m, y: 0.42, z: 0.12 }).box(wide - 0.25, 0.06, 0.42, { x: m, y: 0.42, z: 0.32, bevel: 0.01 });
    }
    c.mat('metal-painted', SILVER).box(l, roof - head - 0.16, 0.07, { y: head + 0.16, z: 0.035 }).mat('led-amber').box(1.4, 0.09, 0.006, { x: 2.3, y: head + 0.24, z: -0.003 });
    // Inside: far wall with windows and seats, ceiling with light, poles and straps.
    c.mat('plastic', '#e6e9e6').box(l, roof, 0.06, { z: d - 0.03 }).box(l, 0.05, d, { y: roof - 0.05, z: d / 2 }).mat('rubber', '#5b6468').box(l, 0.012, d - 0.1, { z: d / 2 });
    for (const z of [0.8, 1.8]) c.mat('led-white', '#f6fbff').box(l - 0.4, 0.02, 0.16, { y: roof - 0.075, z });
    for (let i = 0; i < 4; i++) c.mat('iron-black').box(2.6, 0.85, 0.02, { x: -5.4 + i * 3.6, y: 1.0, z: d - 0.07, bevel: 0.01 });
    for (let i = 0; i < 24; i++) c.mat('plastic', i % 6 === 5 ? '#d9a02a' : '#2f6f9e').box(0.46, 0.06, 0.42, { x: -6.6 + i * 0.52 + Math.floor(i / 6) * 0.35, y: 0.42, z: d - 0.3, bevel: 0.015 }).box(0.46, 0.44, 0.05, { x: -6.6 + i * 0.52 + Math.floor(i / 6) * 0.35, y: 0.48, z: d - 0.1, bevel: 0.015 });
    for (const x of DOORS) for (const s of [-1, 1]) c.mat('steel').cylinder(0.018, roof - 0.06, { x: x + s * 0.95, z: 0.62, segments: 8 }).cylinder(0.018, roof - 0.06, { x: x + s * 0.95, z: d - 0.62, segments: 8 });
    for (const z of [0.62, d - 0.62]) {
      c.mat('steel').box(l - 0.6, 0.026, 0.026, { y: 2.02, z });
      for (let i = 0; i < 20; i++) c.mat('plastic', '#e2b82a').box(0.02, 0.2, 0.03, { x: -6.6 + i * 0.69, y: 1.83, z }).box(0.11, 0.025, 0.03, { x: -6.6 + i * 0.69, y: 1.82, z });
    }
    // Ends: cab in front, plain wall at the back.
    c.mat('metal-painted', SILVER).box(0.06, roof, d, { x: -l / 2 + 0.03, z: d / 2 }).box(0.1, 1.05, d, { x: l / 2 - 0.05, z: d / 2 }).box(0.1, 0.35, d, { x: l / 2 - 0.05, y: roof - 0.35, z: d / 2 }).mat('iron-black').box(0.08, 1.06, d - 0.1, { x: l / 2 - 0.05, y: 1.05, z: d / 2 }).mat('metal-painted', BLUE).box(0.12, 0.2, d + 0.02, { x: l / 2 - 0.05, y: 0.55, z: d / 2 });
    for (const z of [0.35, d - 0.35]) c.mat('headlight').box(0.03, 0.12, 0.3, { x: l / 2 + 0.01, y: 0.32, z });
    for (const [name, s] of [['train.l', -1], ['train.r', 1]] as const) c.node(name, [0, 0, 0], (leaf) => {
      for (const x of DOORS) leaf.at({ x: x + (s * LEAF) / 2, z: 0.1 }, (q) => {
        q.mat('metal-painted', BLUE).box(LEAF - 0.006, 0.9, 0.04).box(LEAF - 0.006, 0.2, 0.04, { y: 1.9 }).box(0.1, 1.0, 0.04, { x: -LEAF / 2 + 0.053, y: 0.9 }).box(0.1, 1.0, 0.04, { x: LEAF / 2 - 0.053, y: 0.9 }).mat('rubber').box(0.02, 2.1, 0.045, { x: (-s * LEAF) / 2 + s * 0.012 });
      });
    });
  });
}

/** Tile picture over the platform, w x h, lower edge at y = 0, front to -Z: the strait with tulips, in the colours of İznik. */
export function mural(b: B, w: number, h: number): void {
  const COBALT = '#1d4f9c', TURQUOISE = '#2f9aa0', RED = '#c23a2b', GREEN = '#2f7a55';
  b.mat('tile-white', '#f1efe6').box(w, h, 0.06, { z: -0.03 }).mat('iznik', COBALT);
  b.mat('tile-white', COBALT).box(w, 0.12, 0.075, { z: -0.037 }).box(w, 0.12, 0.075, { y: h - 0.12, z: -0.037 }).mat('tile-white', TURQUOISE).box(w, 0.05, 0.078, { y: 0.16, z: -0.039 }).box(w, 0.05, 0.078, { y: h - 0.21, z: -0.039 });
  let lift = 0;
  /** Flat shape, corners x, y as one sees it from the front. */
  const flat = (tone: string, points: ReadonlyArray<readonly [number, number]>, step = 0.004): void => {
    lift += step;
    b.at({ z: -0.055, rx: -PI / 2 }, (c) => c.mat('tile-white', tone).extrude(points.map(([x, y]) => [-x, y] as [number, number]), 0.01 + lift));
  };
  const arc = (x: number, y: number, r: number, from: number, to: number, n: number, sy = 1): [number, number][] => Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * sy];
  });
  const sea = 1.35;
  flat('#e6a53a', arc(-3.6, 3.35, 0.72, 0, 2 * PI, 26));
  flat('#f1efe6', arc(-3.6, 3.35, 0.58, 0, 2 * PI, 26));
  flat('#e6a53a', arc(-3.6, 3.35, 0.5, 0, 2 * PI, 26));
  // Hills behind, mosque, tower, bridge.
  flat('#a9cfd0', [...Array.from({ length: 29 }, (_, i): [number, number] => [w / 2 - (i * w) / 28, sea + 0.75 + Math.sin(i * 0.55) * 0.28 + Math.sin(i * 1.3) * 0.12]), [-w / 2, sea], [w / 2, sea]]);
  flat(COBALT, [[1.7, sea], [1.7, sea + 0.75], [1.5, sea + 0.75], [1.5, sea + 1.0], ...arc(0.4, sea + 1.0, 0.85, 0.25, PI - 0.25, 14, 1.05), [-0.7, sea + 1.0], [-0.7, sea + 0.75], [-0.9, sea + 0.75], [-0.9, sea]]);
  for (const x of [-1.3, 2.1, -0.95, 1.75]) {
    const t = Math.abs(x - 0.4) > 1.5 ? 2.55 : 2.2;
    flat(COBALT, [[x + 0.07, sea], [x + 0.07, sea + t * 0.62], [x + 0.12, sea + t * 0.66], [x + 0.05, sea + t * 0.72], [x + 0.05, sea + t * 0.86], [x, sea + t], [x - 0.05, sea + t * 0.86], [x - 0.05, sea + t * 0.72], [x - 0.12, sea + t * 0.66], [x - 0.07, sea + t * 0.62], [x - 0.07, sea]], 0.0004);
  }
  flat(TURQUOISE, [[-5.0, sea], [-5.0, sea + 1.5], [-4.9, sea + 1.55], [-4.9, sea + 1.72], [-5.3, sea + 2.35], [-5.7, sea + 1.72], [-5.7, sea + 1.55], [-5.6, sea + 1.5], [-5.6, sea]]);
  for (const x of [3.6, 6.4]) flat(RED, [[x + 0.09, sea], [x + 0.06, sea + 2.1], [x - 0.06, sea + 2.1], [x - 0.09, sea]], 0.0004);
  const cable = arc(5.0, sea + 2.85, 1.42, PI, 2 * PI, 16, 1.25);
  flat(RED, [...cable, ...cable.map(([x, y]): [number, number] => [x, y + 0.055]).reverse()], 0.0004);
  flat(RED, [[w / 2 - 0.02, sea + 0.8], [w / 2 - 0.02, sea + 0.9], [3.0, sea + 0.9], [3.0, sea + 0.8]], 0.0004);
  for (let i = 1; i < 8; i++) flat(RED, [[3.6 + i * 0.35 + 0.012, sea + 0.85], [3.6 + i * 0.35 + 0.012, sea + 2.85 - Math.sin((i / 8) * PI) * 1.75], [3.6 + i * 0.35 - 0.012, sea + 2.85 - Math.sin((i / 8) * PI) * 1.75], [3.6 + i * 0.35 - 0.012, sea + 0.85]], 0.0002);
  // Waves in three rows, scales like on old plates.
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 14; i++) {
    const x = -w / 2 + (i + (r % 2) / 2) * (w / 14), y = sea - 0.12 - r * 0.26;
    if (Math.abs(x) > w / 2 - 0.5) continue;
    for (const [k, tone] of [[1, r % 2 ? TURQUOISE : COBALT], [0.72, '#f1efe6'], [0.5, r % 2 ? COBALT : TURQUOISE]] as const) flat(tone, arc(x, y - 0.25, 0.5 * k, 0, PI, 9, 0.75), 0.0002);
  }
  // Tulips in front.
  for (const [x, t, s] of [[-6.2, 1.5, 1], [-4.4, 1.15, 0.9], [-2.6, 1.6, 1.1], [2.75, 1.35, 1], [4.3, 1.1, 0.85], [6.3, 1.5, 1]] as const) {
    flat(GREEN, [[x + 0.03, 0.24], [x + 0.03, t], [x - 0.03, t], [x - 0.03, 0.24]], 0.0003);
    for (const k of [-1, 1]) {
      const leaf: [number, number][] = [[x, 0.3], [x + k * 0.26 * s, 0.6], [x + k * 0.36 * s, t * 0.85], [x + k * 0.14 * s, t * 0.55]];
      flat(GREEN, k > 0 ? leaf : leaf.reverse(), 0.0002);
    }
    flat(RED, [[x, t - 0.06], [x + 0.17 * s, t + 0.06], [x + 0.2 * s, t + 0.3 * s], [x + 0.14 * s, t + 0.72 * s], [x + 0.07 * s, t + 0.42 * s], [x, t + 0.8 * s], [x - 0.07 * s, t + 0.42 * s], [x - 0.14 * s, t + 0.72 * s], [x - 0.2 * s, t + 0.3 * s], [x - 0.17 * s, t + 0.06]], 0.0003);
    flat('#f1efe6', [[x, t + 0.05], [x + 0.05 * s, t + 0.2 * s], [x, t + 0.4 * s], [x - 0.05 * s, t + 0.2 * s]], 0.0003);
  }
}
